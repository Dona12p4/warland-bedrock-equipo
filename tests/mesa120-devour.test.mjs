import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=readFileSync('packs/behavior_packs/WARLAND_Dark_BP/scripts/devour.js','utf8')
 .replace(/^import .*;\r?\n/gm,'').replace(/^export /gm,'');
function fixture(){
 const handlers={},noop=()=>{},ev=k=>({subscribe(fn){handlers[k]=fn;}});
 let overlay=false;
 const pos={x:3,y:63,z:5},dim={id:'minecraft:overworld',getBlock:()=>({isAir:true}),
  spawnEntity:()=>({isValid:true,teleport:noop,setProperty:noop,remove(){this.isValid=false}}),
  getEntities:()=>[],getPlayers:()=>[],playSound:noop};
 const world={getDimension:()=>dim,getDynamicProperty:key=>key==='warland:heart_overlay_v1'&&overlay,
  beforeEvents:{entityHurt:ev('hurt')},afterEvents:{playerSpawn:ev('spawn'),playerLeave:ev('leave'),entityDie:ev('died')}};
 const later=[];
 const system={currentTick:0,run:fn=>fn(),runTimeout:(fn,delay)=>later.push({fn,at:system.currentTick+delay}),runInterval:fn=>handlers.tick=fn,beforeEvents:{startup:ev('start')}};
 const cfg={devour:{transferTick:91,cooldownTicks:0,seconds:6.4}};
 const permissions={Movement:true,Camera:true},titles=[],props=new Map(),tps=[];
 const a={id:'shadow',isValid:true,location:{...pos},dimension:dim,getComponent:()=>({currentValue:10}),triggerEvent:noop,
  getRotation:()=>({x:0,y:0}),teleport:noop};
 const p={id:'viewer',isValid:true,typeId:'minecraft:player',dimension:dim,location:{...pos},life:20,
  getRotation:a.getRotation,getComponent:()=>({currentValue:p.life}),hasTag:()=>false,getGameMode:()=>'survival',
  playAnimation:noop,spawnParticle:noop,sendMessage:noop,teleport(loc){tps.push(loc);},
  camera:{clear:noop,fade:noop,setCamera:noop},onScreenDisplay:{setTitle(x){titles.push(x)}},
  setDynamicProperty(k,v){props.set(k,v)},getDynamicProperty:k=>props.get(k),
  inputPermissions:{isPermissionCategoryEnabled:k=>permissions[k],setPermissionCategory(k,v){permissions[k]=v}}};
 const runtime=vm.runInNewContext(source+'\n;({startCapture,installDevour,captureSnapshot})',
   {world,system,cfg,InputPermissionCategory:{Movement:'Movement',Camera:'Camera'},console});
 runtime.installDevour({enter:noop,ready:noop});
 return {p,a,tps,permissions,titles,props,handlers,overlay:v=>{overlay=v;},
   start:travel=>runtime.startCapture(a,p,travel),count:()=>runtime.captureSnapshot().victims.length,
   tick:n=>{while(later.length&&later[0].at<=n){const job=later.shift();system.currentTick=job.at;job.fn()}
    system.currentTick=n;handlers.tick();}};
}
const flush=()=>new Promise(resolve=>setImmediate(resolve));
test('A death during capture releases both actors without pulling the victim back to the capture',async()=>{
 const f=fixture();assert.ok(await f.start(()=>assert.fail('transfer')));
 f.p.life=0; f.tick(3);assert.equal(f.count(),0);assert.equal(f.tps.length,0);
 assert.equal(JSON.parse(f.props.get('warland:devour_recovery')).noReturn,true);
 f.p.life=20;f.handlers.spawn({player:f.p,initialSpawn:false});
 assert.equal(f.tps.length,0);assert.equal(f.props.get('warland:devour_recovery'),undefined);
 assert.deepEqual(f.permissions,{Movement:true,Camera:true});
});
test('An instant death and respawn cannot resume the previous hold',async()=>{
 const f=fixture();assert.ok(await f.start(()=>false)); f.p.life=0;
 f.handlers.died?.({deadEntity:f.p});f.p.life=20;f.handlers.spawn({player:f.p,initialSpawn:false});f.tick(2);
 assert.equal(f.count(),0);assert.equal(f.tps.length,0);
});
test('An await for terrain must not accept a dead victim',async()=>{
 const f=fixture();let still;
 assert.ok(await f.start((p,back,valid)=>{still=valid;return new Promise(()=>{});}));
 f.tick(91); assert.equal(still(),true);f.p.life=0;assert.equal(still(),false);
});
test('Late completion from an old hold cannot release a new hold with the same player ID',async()=>{
 const f=fixture();let complete,valid;
 assert.ok(await f.start((p,back,v)=>{valid=v;return new Promise(r=>{complete=r;});}));
 f.tick(91);f.tick(201);assert.equal(f.count(),0);assert.ok(await f.start(()=>false));
 const stale=valid(); complete(false);await flush();
 assert.equal(f.count(),1);assert.equal(stale,false);
 assert.deepEqual(f.permissions,{Movement:false,Camera:false});
});
test('After a global heart, the shroud resumes only once and does not interrupt the heart',async()=>{
 const f=fixture();assert.ok(await f.start(()=>false));f.overlay(true);f.tick(3);f.tick(62);
 assert.deepEqual(f.titles,['WL_DEVOUR|ON']);f.overlay(false);f.tick(63);f.tick(64);
 assert.deepEqual(f.titles,['WL_DEVOUR|ON','WL_DEVOUR|ON']);
});
test('Rescue by defeating the captor still returns the player alive',async()=>{
 const f=fixture();assert.ok(await f.start(()=>false));f.a.getComponent=()=>({currentValue:0});
 f.tick(5);assert.equal(f.count(),0);assert.equal(f.tps.length,1);assert.equal(f.tps[0].x,3);
 assert.equal(f.props.get('warland:devour_recovery'),undefined);
});
test('Successful crossing still completes exactly once and frees the controls',async()=>{
 const f=fixture();let visits=0;assert.ok(await f.start((p,back,v)=>{assert.ok(v());visits++;return true;}));
 f.tick(91);await flush();f.tick(100);f.tick(128);assert.equal(visits,1);assert.equal(f.count(),0);
 assert.deepEqual(f.permissions,{Movement:true,Camera:true});
});
test('If the heart was already playing, a capture does not replace its first frames',async()=>{
 const f=fixture();f.overlay(true);assert.ok(await f.start(()=>false));
 f.tick(10);assert.deepEqual(f.titles,[]);f.overlay(false);f.tick(11);f.tick(12);
 assert.deepEqual(f.titles,['WL_DEVOUR|ON']);
});
test('A spectator, a player with a pending death or a dead player cannot start a new capture',async()=>{
 const f=fixture();f.p.life=0;assert.equal(await f.start(()=>false),false);
 f.p.life=20;f.props.set('warland:heart_death_v1','{}');assert.equal(await f.start(()=>false),false);
 f.props.clear();f.p.getGameMode=()=>'Spectator';assert.equal(await f.start(()=>false),false);
 assert.equal(f.count(),0);assert.equal(f.tps.length,0);assert.equal(f.props.size,0);
});
test('A normal disconnect releases the captor and keeps recovery for the next login',async()=>{
 const f=fixture();assert.ok(await f.start(()=>false));f.p.isValid=false;
 f.handlers.leave({playerId:f.p.id}); assert.equal(f.count(),0);
 f.p.isValid=true; f.handlers.spawn({player:f.p,initialSpawn:true});
 assert.equal(f.tps.length,1);assert.equal(f.props.get('warland:devour_recovery'),undefined);
 assert.deepEqual(f.permissions,{Movement:true,Camera:true});
});
test('A camera error cannot also disable movement after a rescue',async()=>{
 const f=fixture();assert.ok(await f.start(()=>false));f.p.camera.clear=()=>{throw Error('camera busy');};
 f.a.isValid=false; f.tick(16);
 assert.deepEqual(f.permissions,{Movement:true,Camera:true});
});
test('A transient zero health on the spawn callback cannot strand a viewer',async()=>{
 const f=fixture();assert.ok(await f.start(()=>false));
 f.p.life=0; f.handlers.died({deadEntity:f.p});f.handlers.spawn({player:f.p,initialSpawn:false});
 assert.ok(f.props.get('warland:devour_recovery'));
 f.tick(3);f.p.life=20;f.tick(10);
 assert.deepEqual(f.permissions,{Movement:true,Camera:true});
 assert.equal(f.props.get('warland:devour_recovery'),undefined);
 assert.equal(f.tps.length,0);
});
test('Recovery also survives a transient missing health component at spawn',async()=>{
 const f=fixture();assert.ok(await f.start(()=>false));
 f.p.life=0; f.handlers.died({deadEntity:f.p});f.p.life=20;
 const component=f.p.getComponent;
 f.p.getComponent=()=>{throw Error('settling')};f.handlers.spawn({player:f.p,initialSpawn:false});
 f.tick(6);f.p.getComponent=component;f.tick(30);
 assert.equal(f.tps.length,0);assert.deepEqual(f.permissions,{Movement:true,Camera:true});
 assert.equal(f.props.get('warland:devour_recovery'),undefined);
});
test('External travel wins over an aborted capture',async()=>{
 const f=fixture();assert.ok(await f.start(()=>false));
 f.p.dimension={id:'minecraft:nether'}; f.tick(2);
 assert.equal(f.count(),0);assert.equal(f.tps.length,0);
 assert.deepEqual(f.permissions,{Movement:true,Camera:true});
});
test('Pending recovery has no authority over a later capture',async()=>{
 const f=fixture();assert.ok(await f.start(()=>false));
 f.p.life=0;f.handlers.died({deadEntity:f.p});f.handlers.spawn({player:f.p,initialSpawn:false});
 f.p.life=20;assert.ok(await f.start(()=>false));f.tick(7);
 assert.deepEqual(f.permissions,{Movement:false,Camera:false});assert.equal(f.count(),1);
 assert.equal(f.tps.length,1);
});
