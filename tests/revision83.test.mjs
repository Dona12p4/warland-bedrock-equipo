import {motionMap} from './support/gestures.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const dir='packs/behavior_packs/';
const text=f=>fs.readFileSync(f,'utf8');
const source=(bp,name)=>text(dir+'WARLAND_'+bp+'_BP/scripts/'+name+'.js').replace(/^import .*$/gm,'').replace(/\bexport /g,'');
const read=f=>JSON.parse(text(f));
const {createCaverns,localToWorld}=vm.runInNewContext(source('Dark','umbral-caverns')+';({createCaverns,localToWorld})');
function env(data=new Map()){
 const store={getDynamicProperty:k=>data.get(k),setDynamicProperty:(k,v)=>data.set(k,v)};
 return {store,hash:()=>.66,arrival:{x:-800,z:-500},recorded:()=>false,surfaceAt:()=>({floor:72,solid:false})};
}
test('El circuito 48² conserva la clave y la huella en ambos sentidos',()=>{
 for(const i of [-6,0,6])for(const version of [1,2]){
  const data=new Map([['warland:cave1_'+i+'_0','1,68,42,'+version]]);
  const cv=createCaverns(env(data)),site=cv.admit(i*3+2,2);
  assert.equal(site.version,version);assert.equal(localToWorld(site,0,0).x,i*48+47);
  assert.equal(cv.admit(i*3+5,3),null);assert.equal(data.size,1);
 }
});
test('Las provincias de la cuadrícula original conservan su mineral y sus separaciones axiales',()=>{
 const cv=createCaverns(env()),ids=new Set();
 for(let i=-9;i<=9;i++){
  const site=cv.admit(i*9,0);
  if(i%3){assert.equal(site,null);continue}
  ids.add(site.kind);let ore=0;const types=new Set();
  for(let x=0;x<9;x++)for(let z=0;z<9;z++){
   const cx=i*9+x;assert.equal(cv.saved(cx,z),site);ore+=cv.pockets(cx,z).length;
   for(const _ of cv.draw(site,cx,z,(_x,lo,_z,hi,id)=>{assert(lo>=6&&hi>=lo);types.add(id)})){}
  }
  assert.equal(ore,site.kind==='opal'?6:0);
  assert(!types.has('warland:umbral_abanico'));
  assert.equal(types.has('warland:umbral_resina'),site.kind==='garden');
  assert.equal(types.has('warland:umbral_fulgurita'),site.kind==='pool');
 }
 assert.equal(ids.size,3);
});
test('Si se exploró una esquina no se talla ninguna provincia sobre la zona',()=>{
 for(let i=0;i<9;i++)for(let j=0;j<9;j++){
  const cv=createCaverns({...env(),recorded:(x,z)=>x===i&&z===j});
  assert.equal(cv.admit(0,0),null);
 }
});
test('Al romper el soporte caen el tallo y el hongo. Si no hay sombrero se conserva la raíz',()=>{
 const s=source('Dark','cave-life'),calls=[];
 const under=vm.runInNewContext(s.slice(s.indexOf('const caps='),s.indexOf('world.afterEvents.playerBreakBlock.subscribe(({block'))+';unsupported');
 const d={runCommand:x=>calls.push(x)},ft=['rootwood','rootwood','sombrilla'];
 const block={isAir:true,x:12,y:45,z:-142,above:n=>({typeId:'warland:umbral_'+ft[n-1]})};
 under(d,block);assert.deepEqual(calls,[48,47,46].map(y=>'setblock 12 '+y+' -142 air destroy'));
 calls.length=0;ft.pop();under(d,block);assert.equal(calls.length,0);
 ft.splice(0,2,'glowcap');under(d,block);assert.equal(calls.length,1);
});
test('Una cuenta delegada puede perder el acceso durante la carga. El contador solo usa cifras',()=>{
 const d={id:'minecraft:the_end',spawnParticle(){}},cues=[],tags={subscribe(){}};
 let target,allowed=true,job;
 const who={id:'tester',getDynamicProperty(){},isValid:true,hasTag:()=>false,getComponent:()=>({currentValue:10}),dimension:d,location:{x:1,y:12,z:7},onScreenDisplay:{setActionBar:q=>cues.push(q)},teleport:loc=>target=loc};
 const system={currentTick:0,runInterval:f=>{job=f;return 1},clearRun(){}};
 const world={getDimension:()=>({}),afterEvents:{worldLoad:tags,playerLeave:tags,entityDie:tags,playerDimensionChange:tags}};
 const travel=vm.runInNewContext(source('Lobby','player-visit')+';visitLobby',{world,system,cfg:{spawn:{x:55}},safeArrival:()=>true,arrivalActive:()=>false});
 assert.throws(()=>travel(who),/grieta/);
 travel(who,()=>allowed);allowed=false;system.currentTick=201;job();assert(!target);
 cues.length=0;allowed=true;travel(who,()=>allowed);
 for(let i=0;i<200;i++){system.currentTick++;job()}
 assert.equal(target.x,55);assert.deepEqual(cues.slice(0,10),Array.from({length:10},(_,i)=>'§f'+(10-i)));
});
test('Animaciones completas, huesos existentes y camuflaje independiente del ataque',()=>{
 for(const id of ['regente_visor','pescador','cascajo','voltaica','sierpe','candil','mordebrote']){
  const rp='packs/resource_packs/WARLAND_Dark_RP/';
  const c=read(rp+'entity/'+id+'.entity.json')['minecraft:client_entity'].description;
  const rig=read(rp+'models/entity/'+id+'.geo.json')['minecraft:geometry'][0].bones;
  const bones=new Set(rig.map(b=>b.name));assert.equal(bones.size,rig.length);
  const m=read(rp+'animations/'+id+'.animation.json').animations;
  for(const clip of motionMap(id).clips)for(const n of Object.keys(m[clip].bones))assert(bones.has(n),clip+'/'+n);
  if(id==='regente_visor')for(const a of ['techo','pared'])assert(m[c.animations[a]].bones.cabeza.scale[0]<.1);
  if(id==='pescador'){
   const climb=m[c.animations.trepar].bones;
   for(const side of ['I','D'])for(let j=0;j<4;j++)for(const part of ['muslo','rodilla','tarso'])assert.ok(climb[part+side+j]);
  }
  if(id==='mordebrote')assert.equal(Object.keys(m[c.animations.carrera].bones).filter(k=>k.startsWith('raicilla_')).length,8);
 }
});

test('La ruta de exploración respeta las grutas existentes y no genera chunks',()=>{
 const data=new Map(),cv=createCaverns(env(data));
 const trail=vm.runInNewContext(source('Dark','cave-trails')+';caveTrails',{localToWorld,caveHabitats:[{id:'garden',name:'Jardín'}]})(cv,()=>true);
 const site=cv.admit(0,0),pos=localToWorld(site,5,7),messages=[],effects=[];
 const p={location:{...pos,y:73},onScreenDisplay:{setActionBar:t=>messages.push(t)},spawnParticle:id=>effects.push(id)};
 assert.equal(trail(p,10,false),undefined);assert.equal(messages.length,0);assert.equal(effects.length,4);
 assert.match(trail(p,30,true),/Jardín · Entrada · 0 m/);
 p.location={...localToWorld(site,72,73),y:site.y+4};
 assert.match(trail(p,50,true),/Jardín · Sala · 0 m/);
 assert.equal(data.size,1);
 const name='warland:crater3_0_0',old=data.get(name).split(',').slice(0,5).join(',');
 const legacy=createCaverns(env(new Map([[name,old]]))).saved(0,0);
 assert.equal(legacy.spire,false);assert.equal(site.spire,true);
 assert.deepEqual(localToWorld(site,5,7),localToWorld(legacy,5,7));
});

test('El apoyo en espectador carga una sola zona temporal y se retira al salir o caducar',()=>{
 const start=vm.runInNewContext(source('Dark','cave-trails')+';spectatorSupport',{localToWorld,caveHabitats:[]});
 const events={},commands=[];
 const dim={id:'minecraft:the_end',isChunkLoaded:()=>false,runCommand:s=>{commands.push(s);return {successCount:1}}};
 const system={currentTick:0,runInterval:f=>events.watch=f};
 const world={getDimension:()=>dim,afterEvents:{worldLoad:{subscribe:f=>events.load=f},playerLeave:{subscribe:f=>events.exit=f}}};
 const call=start(world,system);
 const a={id:'a',dimension:dim,location:{x:-296,z:5}},b={...a,id:'b'};
 for(const t of [10,30]){call(a,t);call(b,t)}
 assert.deepEqual(commands,[]);
 call(a,50);call(b,50);assert.deepEqual(commands,['tickingarea add -336 64 -32 -257 64 47 wl_cave_observer true']);
 events.exit({playerId:'b'});assert.equal(commands.length,1);
 events.exit({playerId:'a'});assert.equal(commands.at(-1),'tickingarea remove wl_cave_observer');
 for(let t=210;t<=580;t+=20){system.currentTick=t;call(a,t);events.watch()}
 assert.equal(commands.filter(s=>s.includes(' add ')).length,2);
 assert.equal(commands.at(-1),'tickingarea remove wl_cave_observer');
});
