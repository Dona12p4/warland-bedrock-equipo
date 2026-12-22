import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const root=new URL('../',import.meta.url),file=n=>fs.readFileSync(new URL('packs/behavior_packs/WARLAND_BP/scripts/'+n,root),'utf8');
const policy=await import('data:text/javascript;base64,'+Buffer.from(file('past-policy.js')).toString('base64'));
assert.equal(policy.inPast({get dimension(){throw Error('removed')}}),false);
assert.equal(policy.memoryAt(9.25),true);assert.equal(policy.memoryAt(27.5),false);
assert.equal(policy.cameraAt(9.25).position[1]>300,true);
assert.equal(policy.cameraAt(10).position[1]>300,true);
assert.equal(policy.cameraAt(27.5).position[1]<100,true);
for(let t=0;t<27.5;t+=.1)assert(policy.memoryAt(t));
for(let t=27.5;t<policy.PAST.duration;t+=.1)assert(!policy.memoryAt(t));
assert(policy.inPastBounds({x:250,y:64,z:-783}));
assert(policy.inPastBounds({x:1274,y:64,z:-783}));
assert(!policy.inPastBounds({x:800,y:64,z:-783}));
assert(!policy.inPastBounds({x:250,y:2,z:-783}));
assert(!policy.validReturn({dimension:policy.PAST.dimension,location:{x:0,y:60,z:0},mode:'survival'}));
assert(!policy.validReturn({dimension:'minecraft:overworld',location:{x:NaN,y:60,z:0},mode:'survival'}));
assert(policy.validReturn({dimension:'minecraft:overworld',location:{x:0,y:60,z:0},mode:'creative'}));
assert(!policy.pastAdmin('DanielGamerSC impostor'));
assert.equal(policy.shotAt(13.77).index,1);
assert.equal(policy.shotAt(policy.ACTOR_START).index,6);
assert.equal(policy.SHOTS.at(-1).t+policy.SHOTS.at(-1).d,policy.PAST.duration);
const makeEvents=()=>new Proxy({}, {get(o,k){return o[k]??=( {callbacks:[],subscribe(f){this.callbacks.push(f)}} )}});
const before=makeEvents(),after=makeEvents(),startup=makeEvents(),timeouts=[],intervals=[],commands=[],players=[],actors=[];
const props=new Map(),effects=[],logs=[];let runtimeClock=100000;
const dims=new Map();
for(const id of [policy.PAST.dimension,'minecraft:overworld'])dims.set(id,{id,runCommand(c){commands.push(c);return {successCount:1}},getBlock({x,y,z}){if(id==='minecraft:overworld'&&y>=(x===1240&&z===-1368?72:65))return {isAir:true,isLiquid:false,typeId:'minecraft:air'};if(x===353&&z===-742&&(y===63||y===64))return {isAir:true,isLiquid:false,typeId:'minecraft:air'};return {isAir:false,isLiquid:false,typeId:'minecraft:stone'}},getEntities(){return actors.filter(e=>e.isValid)},spawnParticle(...a){effects.push(a)},spawnEntity(typeId,location){const e={id:'actor-'+actors.length,dimension:this,typeId,location,isValid:true,setRotation(){},animations:[],playAnimation(n,o){this.animations.push({n,o})},props:new Map(),setProperty(k,v){this.props.set(k,v)},getProperty(k){return this.props.get(k)},remove(){this.isValid=false}};actors.push(e);return e;}});
const world={beforeEvents:before,afterEvents:after,getAllPlayers:()=>players,getDynamicProperty:k=>props.get(k),setDynamicProperty:(k,v)=>props.set(k,v),getDimension:id=>dims.get(id)};
const system={currentTick:100,beforeEvents:startup,run:f=>timeouts.push(f),runTimeout:f=>timeouts.push(f),runInterval:(f,t)=>intervals.push({f,t})};
class Player{
 constructor(name){Object.assign(this,{name,id:name,isValid:true,typeId:'minecraft:player',dimension:dims.get('minecraft:overworld'),location:{x:10,y:65,z:20},mode:'creative',properties:new Map(),tags:new Set(),enabled:new Map([['camera',true],['movement',true]]),messages:[]});
 this.inputPermissions={isPermissionCategoryEnabled:c=>this.enabled.get(c),setPermissionCategory:(c,v)=>this.enabled.set(c,v)};
 this.views=[];this.sounds=[];this.particles=[];this.titles=[];
 this.camera={fade(o){assert(Object.values(o.fadeTime).every(t=>t>=0&&t<=10),'Native fade times must be between 0 and 10');},clear(){},resetFov(){},setCamera:(preset,options)=>this.views.push({preset,...options}),setFov(){}};
 this.onScreenDisplay={setTitle:(t)=>this.titles.push(t),updateSubtitle(){},setActionBar:t=>{this.hint=t},getHiddenHudElements:()=>[],setHudVisibility(){}};
 }
 setPropertyOverrideForEntity(a,k,v){(this.overrides??=new Map()).set(a.id+':'+k,v)}
 getDynamicProperty(k){return this.properties.get(k)} setDynamicProperty(k,v){this.properties.set(k,v)}
 hasTag(t){return this.tags.has(t)} addTag(t){this.tags.add(t)} removeTag(t){this.tags.delete(t)}
 getEffect(n){return this[n]} addEffect(n,d,o){this[n]={duration:d,amplifier:o.amplifier}} removeEffect(n){delete this[n]}
 getComponent(){return {currentValue:20}} getGameMode(){return this.mode} setGameMode(v){this.mode=v}
 getRotation(){return {x:0,y:20}} sendMessage(t){this.messages.push(t)} runCommand(c){commands.push(c)} playSound(id,options){this.sounds.push({id,...options});return {id:String(this.sounds.length),stop(){},fade(){}}}
 teleport(l,o={}){this.location={...l};if(o.dimension)this.dimension=o.dimension}
 tryTeleport(l,o){assert.equal(o.checkForBlocks,true);this.teleport(l,o);return true}
 clearVelocity(){}
 spawnParticle(...a){this.particles.push(a)}
}
const ctx=vm.createContext({...policy,MolangVariableMap:class{setFloat(){}},BlockPermutation:{resolve:id=>({type:{id}})},Date:{now:()=>runtimeClock},world,system,Player,GameMode:{Creative:'creative',Adventure:'adventure',Survival:'survival',Spectator:'spectator'},HudVisibility:{Hide:0,Reset:1},InputPermissionCategory:{Camera:'camera',Movement:'movement'},EasingType:{Linear:'Linear'},CommandPermissionLevel:{Any:0},CustomCommandStatus:{Success:0,Failure:1},ActionFormData:class{},console:{warn:x=>logs.push(x)}});
const arrivalIntervals=[];
const arrivalCtx=vm.createContext({...ctx,system:{...system,get currentTick(){return system.currentTick},runInterval:(f,t)=>arrivalIntervals.push({f,t})},MolangVariableMap:class{setFloat(){}}});
for(const name of ['past-arrival-policy.js','past-arrival.js'])vm.runInContext(file(name).replace(/^import .+;\r?\n/gm,'').replace(/\bexport /g,''),arrivalCtx);
const arrival=vm.runInContext('({PAST_ARRIVAL,pastArrivalFrame,pastArrivalLight,pastArrivalActive,startPastArrival,stopPastArrival,recoverPastArrival,pastArrivalDebug})',arrivalCtx);
Object.assign(ctx,arrival);
const passages=vm.createContext({...ctx});
for(const module of ['past-passages-policy.js','past-passages.js']){
 vm.runInContext(file(module).replace(/^import .+;\r?\n/gm,'').replace(/\bexport /g,''),passages);
}
Object.assign(ctx,vm.runInContext('({away,passageTick,forgetRoute,cleanupRoutes})',passages));
for(const name of ['protected-food.js','chat-notice.js','past-music.js','past-travel.js','past-shore.js','past-intro-policy.js','past-palm-path.js','past-lighting.js','past-guide-route.js','past-encounter.js','past-bridge-path.js','past-coloso-rise.js','past-guide-motion.js','past-path-lighting.js','past-environment.js','past-storm.js','past.js'])vm.runInContext(file(name).replace(/^import .+;\r?\n/gm,'').replace(/\bexport /g,''),ctx);
const api=vm.runInContext('({recoverPastCamera,enterPast,exitPast,startPastFilm,stopPastFilm,pastDebug,unstuckPast,createPastMusic,escapeProbe,createPastWind,createPastGuide,stormActive,PAST_GUIDE,PAST_WIND,registerPastLobbyTransfer})',ctx);
const defaultEntry=api.enterPast;
// Existing film/travel checks use its explicit skip path; default entry is
// exercised with the new arrival controller below.
api.enterPast=(p,normal=false)=>defaultEntry(p,normal,true);
async function pump(promise){let done=false,error,result;promise.then(v=>{done=true;result=v},e=>{done=true;error=e});for(let i=0;i<500&&!done;i++){for(const f of timeouts.splice(0))f();await Promise.resolve();}assert(done,'async operation failed to settle');if(error)throw error;return result;}
for(const f of after.worldLoad.callbacks)f();
const a=new Player('DanielGamerSC'),b=new Player('visitor');players.push(a,b);
// One late column at the crown must hold both entrants. Never publish a
// partial stage, even when the former single probe at the gate succeeded.
const loadingDim=dims.get(policy.PAST.dimension),getReady=loadingDim.getBlock;
let attempts=0;
loadingDim.getBlock=function(v){
 if(v.x===248&&v.z===-728&&v.y===320&&++attempts<4){
  assert.equal(a.dimension.id,'minecraft:overworld');assert.equal(b.dimension.id,'minecraft:overworld');
  return undefined;
 }
 return getReady(v);
};
// Two simultaneous entrants must share one reservation, not remove one another's chunks.
assert.deepEqual(await pump(Promise.all([api.enterPast(a),api.enterPast(b)])),[true,true]);
assert.equal(commands.filter(c=>c.startsWith('tickingarea add')).length,1);
assert.equal(attempts,4);loadingDim.getBlock=getReady;
assert.equal(a.mode,'creative');assert.equal(a.dimension.id,policy.PAST.dimension);
for(const name of ['playerBreakBlock','playerPlaceBlock','playerInteractWithBlock','playerInteractWithEntity']){
 const blocked={player:b,cancel:false};before[name].callbacks.forEach(f=>f(blocked));assert(blocked.cancel,name);
 const editing={player:a,cancel:false};before[name].callbacks.forEach(f=>f(editing));assert(!editing.cancel,'admin creative '+name);
 const outside={player:new Player('outside'),cancel:false};before[name].callbacks.forEach(f=>f(outside));assert(!outside.cancel,name);
}
const patrol=intervals.find(x=>x.t===20).f;
for(const mode of ['creative','survival','adventure','spectator']){a.setGameMode(mode);for(let i=0;i<4;i++)patrol();assert.equal(a.mode,mode,'admin mode overwritten');}
a.setGameMode('creative');a.location={x:450,y:205,z:-790};patrol();assert.equal(a.location.x,450,'creative admin snapped to trail');
a.location={...policy.PAST.spawn};
b.setGameMode('creative');b.nameTag='DanielGamerSC';patrol();assert.equal(b.mode,'adventure','nameTag impersonation became admin');
const useAdmin={source:a,cancel:false};before.itemUse.callbacks.forEach(f=>f(useAdmin));assert(!useAdmin.cancel,'creative admin item use');
const useVisitor={source:b,cancel:false};before.itemUse.callbacks.forEach(f=>f(useVisitor));assert(useVisitor.cancel,'visitor item use lost protection');
for(const [id,allowed] of [['bread',true],['milk_bucket',true],['chorus_fruit',false],['water_bucket',false]]){
 const event={source:b,itemStack:{typeId:'minecraft:'+id,getComponent:key=>['bread','chorus_fruit'].includes(id)&&key==='minecraft:food'},cancel:false};
 before.itemUse.callbacks.forEach(f=>f(event));assert.equal(event.cancel,!allowed,id);
}
for(const f of after.playerSpawn.callbacks)f({player:a});for(const f of timeouts.splice(0))f();assert.equal(a.mode,'creative','reconnect lost admin mode');
assert.equal(await pump(api.enterPast(b,true)),false,'regular player entered intact preview');
assert.equal(await pump(api.exitPast(a)),true);assert.equal(a.mode,'creative');assert.equal(a.location.x,10);
assert.equal(api.pastDebug().regions.length,1,'remaining visitor lost loaded region');
assert.equal(await pump(api.exitPast(b)),true);assert.equal(api.pastDebug().regions.length,0);
a.enabled.set('camera',false);assert.equal(await pump(api.enterPast(a)),false);a.enabled.set('camera',true);
a.addTag('warland_lobby_cinematic');assert.equal(await pump(api.enterPast(a)),false);a.removeTag('warland_lobby_cinematic');
assert.equal(await pump(api.startPastFilm(a,false,true)),true);assert.equal(a.mode,'spectator');assert(!a.enabled.get('movement'));
api.stopPastFilm(a);assert.equal(a.mode,'creative');assert(a.enabled.get('movement'));assert.equal(a.titles.at(-1),'WL_PAST|OFF','Explicit UI reset must replace the cached film packet');assert(!a.hasTag(policy.PAST.filmTag));assert.equal(actors.filter(e=>e.isValid).length,0);
await pump(api.startPastFilm(a,false,true));props.set('warland:heart_overlay_v1',true);api.stopPastFilm(a,'heart');
assert(a.getDynamicProperty(policy.PAST.filmKey),'recovery record must survive a higher priority death overlay');
a.dimension=dims.get('minecraft:overworld');a.location={x:10,y:65,z:20};props.set('warland:heart_overlay_v1',false);
intervals.find(x=>x.t===20).f();assert.equal(a.mode,'creative');assert(!a.getDynamicProperty(policy.PAST.filmKey));assert(!a.getDynamicProperty(policy.PAST.returnKey));
const explode={dimension:dims.get(policy.PAST.dimension),cancel:false};before.explosion.callbacks.forEach(f=>f(explode));assert(explode.cancel);
const item={source:b,cancel:false};before.itemUse.callbacks.forEach(f=>f(item));assert(!item.cancel,'normal world item use was blocked');
console.log('PASS: policy, simultaneous visitors, read-only scope, return, cancellation, input ownership, death recovery.');
let clock=0;const soundCalls=[],mc=api.createPastMusic(()=>clock),listener=new Player('listener');listener.dimension=dims.get(policy.PAST.dimension);listener.playSound=(id,o)=>{soundCalls.push([id,o.volume]);assert.equal(o.loopCount,-1);return {id:"loop",stop(){},fade(){}}};
mc.update(listener);clock=64000;mc.update(listener);assert.equal(soundCalls.length,1,'music restarted when cinema ended');assert.equal(soundCalls[0][1],.8);
clock=302000;mc.update(listener);assert.equal(soundCalls.length,1,'native loop must not restart the musical bed');
listener.dimension=dims.get('minecraft:overworld');mc.update(listener);assert(!listener.getDynamicProperty('warland:past_music_v1'));
const cell=solid=>({typeId:solid?'minecraft:stone':'minecraft:air',isAir:!solid,isLiquid:false});
const flat={getBlock:({y})=>cell(y<64)};
assert.equal(api.escapeProbe(flat,{x:0,y:64,z:0}).trapped,false);
const pit={getBlock:({x,y,z})=>cell(y<60||(y<64&&(Math.abs(x)>1||Math.abs(z)>1)))};
assert.equal(api.escapeProbe(pit,{x:0,y:60,z:0}).trapped,true);
const steps={getBlock:({x,y,z})=>cell(y<(Math.abs(z)<=1&&x>=0?Math.min(64,60+x):64))};
assert.equal(api.escapeProbe(steps,{x:0,y:60,z:0}).trapped,false,'ordinary steps must be escapable');
assert.equal(api.escapeProbe({getBlock:()=>undefined},{x:0,y:60,z:0}).trapped,false,'unloaded terrain is not proof of entrapment');
assert.equal(api.escapeProbe(flat,{x:0,y:64,z:0},1).trapped,false,'exhausted budget is not proof of entrapment');
console.log('PASS: persistent ambient, individual exit, invalid entities, flash timing, enclosed pits, steps and bounded search.');
// Preview cover must expire by itself before playback. No second fade is
// required to replace the first on clients that ignore overlapping fades.
const covers=[],nativeFade=a.camera.fade;
a.camera.fade=o=>{covers.push(o.fadeTime);nativeFade(o)};
runtimeClock=200000;await pump(api.startPastFilm(a,false,true));
assert.equal(covers.length,2,'dimension transfer followed by the preview warmup');
assert.equal(covers[0].holdTime,.4);
assert.equal(covers[1].holdTime+covers[1].fadeOutTime,3);
assert.equal(actors.find(e=>e.isValid).animations.length,1,'frame zero starts alongside the audio, independent of the next tick');
a.camera.fade=nativeFade;
const filmTick=intervals.find(x=>x.t===1).f,filmStart=runtimeClock;
const soundtrackCount=a.sounds.filter(s=>s.id==='warland.past.ambient').length;
for(const time of [0,1,5,8,12,14.4,policy.ACTOR_VANISH-policy.ACTOR_START-.01]){
 runtimeClock=filmStart+time*1000;system.currentTick+=4;filmTick();
 const view=a.views.at(-1);assert.equal(view.preset,'warland:past_film');
 assert.equal(view.location.y>300,false,'Colossus camera at '+time);
 assert.equal(actors.filter(e=>e.isValid).length,1,'actor vanished early at '+time);
}
runtimeClock=filmStart+(policy.ACTOR_VANISH-policy.ACTOR_START)*1000+.01;filmTick();assert.equal(actors.filter(e=>e.isValid).length,1,'Keep hidden actor long enough to emit client departure');
assert(liveClock(actors[actors.length-1])>=14.533333,'Native clock reaches TP');
runtimeClock=filmStart+(policy.ACTOR_DESPAWN-policy.ACTOR_START)*1000+.01;filmTick();assert.equal(actors.filter(e=>e.isValid).length,0,'Retire the hidden actor after the TP');
function liveClock(e){return e.getProperty('warland:performance_time')}
assert(!effects.some(e=>e[0]==='warland:past_departure'),'Do not duplicate the client animation departure cloud on the server');
runtimeClock=filmStart+(policy.PAST.duration-policy.ACTOR_START)*1000+1;filmTick();
assert.equal(a.mode,'creative');assert(a.enabled.get('movement'));assert.equal(a.titles.at(-1),'WL_PAST|OFF','Explicit UI reset must replace the cached film packet');
assert(!a.hasTag(policy.PAST.filmTag));assert.equal(api.pastDebug().film,null);
assert.equal(a.sounds.filter(s=>s.id==='warland.past.ambient').length,soundtrackCount,'film completion restarted ambient');
assert(a.getDynamicProperty('warland:past_music_v1'),'film completion stopped exploring soundtrack');
await pump(api.exitPast(a));assert(!a.getDynamicProperty('warland:past_music_v1'),'ambient survived leaving dimension');
// Recovery never records the trapped location again after teleporting.
await pump(api.enterPast(a));a.setGameMode('adventure');const entrance={...a.location};
const walkDimension=dims.get(policy.PAST.dimension),oldBlocks=walkDimension.getBlock;
walkDimension.getBlock=flat.getBlock;a.location={x:300.5,y:64,z:-780.5};
for(let i=0;i<3;i++){system.currentTick+=20;intervals.find(x=>x.t===20).f();}
const safe={...a.location};a.location={x:303.5,y:60,z:-780.5};
assert(api.unstuckPast(a,true));assert.deepEqual(a.location,safe,'automatic recovery lost the walked safe point');
// A broad sealed room can exceed the local search radius. Manual recovery
// must reach the entrance even when a different last-safe point was recorded.
a.location={x:305.5,y:64,z:-780.5};assert(api.unstuckPast(a));assert.deepEqual(a.location,policy.PAST.entrance);
walkDimension.getBlock=oldBlocks;
console.log('PASS: two full acts, seven cuts, instant TP, continued music, exit cleanup and two recovery routes.');
// Light changes restore only their own air cells and never erase later edits.
ctx.BlockPermutation={resolve:typeId=>({typeId})};
const lamps=new Map(),lampDimension={getBlock(at){const key=JSON.stringify(at);if(!lamps.has(key))lamps.set(key,{permutation:{typeId:'minecraft:air'},get typeId(){return this.permutation.typeId},get isAir(){return this.typeId==='minecraft:air'},setPermutation(p){this.permutation=p}});return lamps.get(key)}};
const light=vm.runInContext('createPastLighting()',ctx);light.update(lampDimension,8);
assert([...lamps.values()].some(b=>b.typeId.startsWith('minecraft:light_block')),'palm produced no native light');
light.clear();assert([...lamps.values()].every(b=>b.isAir),'temporary palm light remained after cancellation');
light.update(lampDimension,8);const lit=[...lamps.values()].find(b=>!b.isAir);lit.setPermutation({typeId:'minecraft:stone'});light.clear();assert.equal(lit.typeId,'minecraft:stone','cleanup erased a later block');
console.log('PASS: palm lighting, cancellation cleanup and occupied-cell preservation.');

// El Pasado is explored on foot; entering never owns the camera or becomes light.
await pump(api.exitPast(a));
const beforeParticles=a.particles.length;
assert(await pump(defaultEntry(a)));
assert(!arrival.pastArrivalActive(a));assert.equal(a.mode,'creative');
assert(a.enabled.get('movement')&&a.enabled.get('camera'));
assert(Math.hypot(a.location.x-api.PAST_GUIDE.at.x,a.location.z-api.PAST_GUIDE.at.z)>100);
assert(!a.particles.slice(beforeParticles).some(e=>e[0].startsWith('warland:past_arrival')));
const visitAgain=intervals.find(x=>x.t===20).f;
for(let i=0;i<5;i++){system.currentTick+=20;visitAgain()}
assert.equal(a.dimension.id,policy.PAST.dimension,'No automatic portal exit at entry');
// The authoring reference waits >44 seconds before acting. Its clock must stay
// at zero throughout this wait, then follow the scene rather than entity age.
await pump(api.startPastFilm(a,false,true));
let liveActor=actors.find(e=>e.isValid);
assert.equal(liveActor.getProperty('warland:performance_time'),0);
filmTick();assert.equal(liveActor.animations.length,1,'explicit client start exactly once');
runtimeClock+=8000;filmTick();assert.equal(liveActor.animations.length,1,'no restarting every server tick');
assert.equal(liveActor.getProperty('warland:performance'),true);
assert(Math.abs(liveActor.getProperty('warland:performance_time')-8)<.001);
const c=policy.cameraAt(policy.ACTOR_START+8),dx=c.position[0]-policy.PAST.actorAt.x,dz=c.position[2]-policy.PAST.actorAt.z;
assert(dx>=4&&dx<=4.25&&dz>=3&&dz<=3.4&&c.fov===55,'Keep the approved three-quarter movie, independent of exploration facing');
api.stopPastFilm(a);await pump(api.exitPast(a));
console.log('PASS: free exploration, distant white exit, no forced flight and delayed actor clock.');
// Test the explicit arrival independently of the default walk-in.
assert(await pump(defaultEntry(a)));
{
 const cmd=a.dimension.runCommand,loc={...a.location};
 a.dimension.runCommand=()=>({successCount:0});
 try{
  assert.equal(arrival.startPastArrival(a),false);
  assert.deepEqual(a.location,loc);assert(!arrival.pastArrivalActive(a));assert(a.enabled.get('movement'));assert(a.enabled.get('camera'));
 }finally{a.dimension.runCommand=cmd}
}
assert(arrival.startPastArrival(a));
const arrivalTick=arrivalIntervals.find(i=>i.t===2).f;
const entryTick=system.currentTick;
props.set('warland:heart_overlay_v1',true);system.currentTick=entryTick+44;arrivalTick();
assert(arrival.pastArrivalDebug().some(s=>s.id===a.id&&s.emissions>0),'global overlay broke a different viewer arrival');
assert(!a.enabled.get('camera')&&!a.enabled.get('movement'));
system.currentTick=entryTick+40+arrival.PAST_ARRIVAL.ticks;arrivalTick();
assert(!arrival.pastArrivalActive(a));assert(a.enabled.get('camera')&&a.enabled.get('movement'));
assert.deepEqual(a.location,{...policy.PAST.spawn});
props.set('warland:heart_overlay_v1',false);await pump(api.exitPast(a));

// A visitor spawns inside the city, outside the gate trigger. Returning through
// the light triggers immediately and must preserve the original location.
const gate=api.createPastGuide(),gp=new Player('gate');gp.dimension=dims.get(policy.PAST.dimension);
gp.location={...policy.PAST.spawn};assert(!gate.ready(gp,0));assert(!gate.ready(gp,100));
gp.location={...api.PAST_GUIDE.at};assert(!gate.ready(gp,100));assert(!gate.emit(gp),'exit must be dark before encounter');gp.setDynamicProperty('warland:past_bridge_seen_v1',true);assert(gate.ready(gp,101));assert(gate.ready(gp,120));assert(gate.ready(gp,121));
assert(gate.ready(gp,122));assert(!gate.ready(gp,150,false),'busy/dead visitor triggered exit');
gp.addTag(policy.PAST.filmTag);assert(!gate.ready(gp,200));assert(!gate.ready(gp,240));gp.removeTag(policy.PAST.filmTag);
gp.location.x+=policy.PAST.normalOffset;assert(!gate.ready(gp,300));assert(!gate.ready(gp,320),'intact preview must not expose the beacon');assert(!gate.emit(gp));
gp.location.y+=20;assert(!gate.ready(gp,400),'light shaft teleported a flying visitor');

let windClock=0;const wc=api.createPastWind(()=>windClock),wl=new Player('wind');wl.dimension=dims.get(policy.PAST.dimension);wl.location={...policy.PAST.spawn};
assert(api.stormActive(wl));wc.update(wl,true);assert.equal(wl.sounds.length,1);
windClock=23999;wc.update(wl,true);assert.equal(wl.sounds.length,1,'overlapping wind loop');
windClock=24000;wc.update(wl,true);assert.equal(wl.sounds.length,2);
wl.addTag(policy.PAST.filmTag);assert(!api.stormActive(wl));assert(!api.stormActive(wl,{playing:true,memory:true}));assert(api.stormActive(wl,{playing:true,memory:false}));
wc.update(wl,false);assert(!wl.getDynamicProperty(api.PAST_WIND.key));
wl.removeTag(policy.PAST.filmTag);wl.location.x+=1024;assert(!api.stormActive(wl),'intact preview has a storm');
wl.location.x-=1024;wc.update(wl,true);wl.getComponent=()=>({currentValue:0});wc.update(wl,true);assert(!wl.getDynamicProperty(api.PAST_WIND.key),'dead visitor retained wind');
wl.getComponent=()=>({currentValue:20});wl.setDynamicProperty(api.PAST_WIND.key,true);const freshWind=api.createPastWind(()=>windClock);const beforeStops=commands.length;freshWind.update(wl,true);
assert(commands.slice(beforeStops).includes('stopsound @s warland.past.wind'),'reconnect duplicated wind');
wl.dimension=dims.get('minecraft:overworld');freshWind.update(wl,true);assert(!wl.getDynamicProperty(api.PAST_WIND.key));

const visit=()=>{for(const x of intervals.filter(x=>[1,5,20].includes(x.t)))x.f()};
await pump(api.exitPast(a));const gateOrigin={...a.location};await pump(api.enterPast(a));
assert.equal(await pump(api.exitPast(a,true)),false,'missing Lobby component lost the return record');
assert(a.getDynamicProperty(policy.PAST.returnKey));
const lobbyDestination={x:1240.5,y:72,z:-1367.5};let lobbyPlays=0;
api.registerPastLobbyTransfer(async(p,mode,valid)=>{assert(valid());lobbyPlays++;p.teleport(lobbyDestination,{dimension:dims.get('minecraft:overworld')});p.setGameMode(mode);return true});
a.setDynamicProperty('warland:past_bridge_seen_v1',true);a.location={...api.PAST_GUIDE.at};system.currentTick+=20;visit();system.currentTick+=20;visit();
await pump(Promise.resolve().then(async()=>{for(let i=0;i<10;i++){for(const f of timeouts.splice(0))f();await Promise.resolve()}}));
assert.equal(a.dimension.id,'minecraft:overworld','walking into guide did not return');assert.deepEqual(a.location,lobbyDestination);assert.notDeepEqual(a.location,gateOrigin);assert.equal(lobbyPlays,1);assert.equal(a.mode,'creative');
assert(!a.getDynamicProperty(api.PAST_WIND.key));assert(a.getDynamicProperty('warland:past_music_v1'),'music must survive the lobby handoff');

dims.get(policy.PAST.dimension).getBlock=({y})=>cell(y<63);
await pump(api.startPastFilm(a));let from=a.particles.length;visit();
assert(!a.particles.slice(from).some(e=>e[0].startsWith('warland:past_ash')),'intact opening emitted ash');
assert(!a.getDynamicProperty(api.PAST_WIND.key),'intact opening played wind');
runtimeClock+=vm.runInContext('PAST_INTRO.glitchAt',ctx)*1000+5;filmTick();visit();assert(a.getDynamicProperty(api.PAST_WIND.key));
assert(a.particles.slice(from).some(e=>e[0]==='warland:past_ash'),'ruined act missing storm');
api.stopPastFilm(a);assert(a.getDynamicProperty(api.PAST_WIND.key),'exploring lost wind after film');
await pump(api.exitPast(a));
console.log('PASS: gate dwell/return, intact gate, protected film, storm act boundary, wind loop/reconnect/death/exit.');

// A simultaneous explorer must not make the gate visible in someone else's film.
await pump(api.startPastFilm(a,false,true));await pump(api.enterPast(b));b.setDynamicProperty('warland:past_bridge_seen_v1',true);
let filmParticles=a.particles.length,explorerParticles=b.particles.length,globalEffects=effects.length;
visit();assert(!a.particles.slice(filmParticles).some(e=>e[0].startsWith('warland:past_guide')),'gate leaked into film');
assert(b.particles.slice(explorerParticles).some(e=>e[0].startsWith('warland:past_guide')),'explorer lost return guide');
assert(!effects.slice(globalEffects).some(e=>e[0].startsWith('warland:past_guide')),'gate was broadcast');
const emitter=api.createPastGuide();assert.equal(emitter.emit(a),false);assert.equal(emitter.emit(b),true);
api.stopPastFilm(a);filmParticles=a.particles.length;visit();assert(a.particles.slice(filmParticles).some(e=>e[0].startsWith('warland:past_guide')),'guide did not resume after movie');
await pump(api.exitPast(a));await pump(api.exitPast(b));
console.log('PASS: guide is private, hidden in both film acts, and returns while exploring.');

// A failed first shot needs one retry. A voluntary cancellation does not.
const resumeCalls=[];
if(typeof ctx.registerPastFilmRecovery==='function')ctx.registerPastFilmRecovery((p,reason)=>resumeCalls.push([p.id,reason]));
// The default introduction shows the real player and releases control at the
// same dry position, without entering the archived Colossus shot.
const introPolicy=vm.runInContext('PAST_INTRO',ctx),introDimension=dims.get(policy.PAST.dimension),previousBlocks=introDimension.getBlock;
introDimension.getBlock=({y})=>cell(y<63);
a.setDynamicProperty('warland:first_journey_v1','film');
assert(await pump(api.startPastFilm(a,true)));
props.set('warland:heart_overlay_v1',true);
api.stopPastFilm(a,'error');
assert(!a.getDynamicProperty(policy.PAST.filmKey),'foreign heart must not delay recovery on a film error');
assert.notEqual(a.mode,'spectator');assert(a.enabled.get('camera')&&a.enabled.get('movement'));
assert.deepEqual(resumeCalls,[[a.id,'error']]);
props.set('warland:heart_overlay_v1',false);
assert(await pump(api.startPastFilm(a,true)));
api.stopPastFilm(a);
assert.deepEqual(resumeCalls,[[a.id,'error'],[a.id,'cancelled']],'explicit stop is distinct from a retry');
await pump(api.exitPast(a));a.setGameMode('creative');
const notes=p=>p.sounds.filter(s=>s.id==='note.pling').length;
const firstMessages=a.messages.length,firstNotes=notes(a),otherNotes=notes(b);
const thunderCount=()=>commands.filter(cmd=>cmd==='weather thunder').length;
const beforeGlitch=thunderCount();
a.setDynamicProperty('warland:past_bridge_seen_v1',true);
const introFades=[],beforePortal=commands.length;
a.camera.fade=o=>{introFades.push(o.fadeTime);nativeFade(o)};
assert(await pump(api.startPastFilm(a,true)));
assert.equal(introFades.length,2);
const arrivalStops=commands.slice(beforePortal).filter(s=>s.startsWith('stopsound'));
for(const sound of ['portal.portal','portal.travel','portal.trigger'])assert(arrivalStops.includes('stopsound @s '+sound));
assert(!arrivalStops.some(s=>s==='stopsound @s'||s.includes('@a')),'never clear all sounds or other players');
assert(introFades[1].holdTime>=2.6 && introFades[1].holdTime+introFades[1].fadeOutTime<5,'black through preload and settle, clear before the gate');
const firstFrameTime=runtimeClock;
// A second player's heart must not release the camera in mid-air.
props.set('warland:heart_overlay_v1',true);
runtimeClock+=5150;filmTick();
assert(api.pastDebug().film?.intro,'another death cancelled the first movie');
assert.equal(a.mode,'spectator');assert(!a.enabled.get('movement')&&!a.enabled.get('camera'));
assert.equal(a.getDynamicProperty('warland:first_journey_v1'),'film');
props.set('warland:heart_overlay_v1',false);
assert.equal(introFades.length,2,'no second blackout at the gate');
a.camera.fade=nativeFade;
runtimeClock=firstFrameTime;
assert.equal(a.messages.length,firstMessages,'no instruction on entry or while loading');
const introStart=runtimeClock;assert(api.pastDebug().film.intro);assert.equal(actors.filter(e=>e.isValid).length,0);
assert.equal(thunderCount(),beforeGlitch,'no storm before ruins');
// Sample just before, at, and after ordinary edits: no tween between shots.
for(const boundary of [13+23/30,introPolicy.panAt,introPolicy.panEnd]){
 runtimeClock=introStart+(boundary-.06)*1000;filmTick();
 runtimeClock=introStart+(boundary-.02)*1000;filmTick();assert(!a.views.at(-1).easeOptions,'camera anticipates a cut');
 runtimeClock=introStart+(boundary+.01)*1000;filmTick();assert(!a.views.at(-1).easeOptions,'camera flies between shots');
}
const cueBegin=a.sounds.length;
for(const t of [27.49,27.51,27.66,27.76,27.91,27.97]){
 runtimeClock=introStart+(t+introPolicy.panEnd-introPolicy.panAt)*1000;filmTick();assert.equal(a.mode,'spectator');
}
runtimeClock=introStart+(introPolicy.revealAt+.05)*1000;filmTick();
assert.equal(thunderCount(),beforeGlitch,'glitch must not affect Overworld weather');
assert.equal(a.views.at(-1).preset,'minecraft:first_person','the reveal must follow the body');
assert.equal(a.views.at(-1).location,undefined);
const anchoredViews=a.views.length;
runtimeClock=introStart+(introPolicy.duration-.03)*1000;filmTick();
assert.equal(a.views.length,anchoredViews,'no late free-camera packets while revealing the cave');
let clearA=0,clearB=0;
const clearA0=a.camera.clear,clearB0=b.camera.clear;
a.camera.clear=()=>{clearA++};
b.camera.clear=()=>{clearB++};
assert.equal(a.sounds.slice(cueBegin).filter(s=>s.id==='warland.past.glitch').length,1);
assert.equal(a.sounds.slice(cueBegin).filter(s=>s.id==='ambient.weather.thunder'&&s.pitch===1).length,1);
assert.equal(a.mode,'adventure');assert.deepEqual(a.location,{...introPolicy.spawn});assert(!a.enabled.get('movement'));
assert.equal(a.messages.length,firstMessages,'no hint during cave reveal');
assert.equal(notes(a),firstNotes,'no note during reveal');
assert(api.pastDebug().film.revealed.includes(a.name));assert.equal(api.pastDebug().film.presentation,'native');
// The world overlay can start on the very last frame too.
props.set('warland:heart_overlay_v1',true);
runtimeClock=introStart+introPolicy.duration*1000+1;filmTick();
assert(!a.getDynamicProperty(policy.PAST.filmKey),'a completed story must not leave deferred teleport data');
assert(!a.hasTag(policy.PAST.filmTag));assert(a.enabled.get('camera'));
props.set('warland:heart_overlay_v1',false);patrol();
assert.equal(api.pastDebug().film,null);assert(a.enabled.get('movement'));assert.deepEqual(a.location,{...introPolicy.spawn});
assert.equal(a.getDynamicProperty('warland:first_journey_v1'),'guide');
assert.equal(a.getDynamicProperty('warland:past_bridge_seen_v1'),undefined);
assert.deepEqual(a.messages.slice(firstMessages),['§6[Dios]§f: Sigue la luz']);assert.equal(a.hint,'§fBusca la luz');
assert.equal(notes(a),firstNotes+1);assert.equal(notes(b),otherNotes);
assert.equal(clearA,1);
const otherHint=b.hint,otherChat=b.messages.length;
for(let i=0;i<12;i++){
 a.hint=null;system.currentTick+=20;patrol();
 assert.equal(a.hint,'§fBusca la luz','hint should outlive a normal action bar packet');
}
assert.equal(notes(a),firstNotes+1);assert.equal(a.messages.length,firstMessages+1);
assert.equal(b.hint,otherHint);assert.equal(b.messages.length,otherChat);assert.equal(notes(b),otherNotes);
const walkedFromCave={...a.location,x:a.location.x-1};
a.teleport(walkedFromCave);
for(const f of timeouts.splice(0))f();
assert.equal(clearA,4,'repeat release per listener after the last packet');
assert.deepEqual(a.location,walkedFromCave,'camera cleanup must not move the body back');
assert.equal(clearB,0);
a.camera.clear=()=>{throw Error('camera busy')};
assert(api.recoverPastCamera(a));
assert.equal(commands.at(-1),'camera @s clear');
a.camera.clear=()=>{clearA++};
a.addTag(policy.PAST.filmTag);
for(const f of timeouts.splice(0))f();
assert.equal(clearA,4,'stale release cannot clear a new film');
a.removeTag(policy.PAST.filmTag);
a.camera.clear=clearA0;b.camera.clear=clearB0;
introDimension.getBlock=previousBlocks;await pump(api.exitPast(a));
assert.equal(a.hint,'','no stale prompt after an explicit exit');
assert.equal(api.pastDebug(a).lightHintAt,undefined);
a.hint='another HUD';patrol();assert.equal(a.hint,'another HUD');
console.log('PASS: same-scene reveal, real body before control, no Colossus and no return to old spawn.');

// Real runtime: sight-gated encounter, cancellation, concurrent spectators,
// persistent completion and exact restoration to each approach position.
const bridge=vm.runInContext('BRIDGE',ctx),bridgeTick=intervals.at(-1).f;
assert.deepEqual(JSON.parse(JSON.stringify(bridge.at)),{x:275,y:62,z:-782});assert.equal(bridge.yaw,90);
for(const p of [a,b]){await pump(api.enterPast(p));p.setDynamicProperty(bridge.key,undefined);p.location={x:292.5,y:62,z:-781.5};p.getHeadLocation=()=>({...p.location,y:p.location.y+1.62});p.getViewDirection=()=>{const h=p.getHeadLocation(),d={x:bridge.at.x-h.x,y:bridge.at.y+4.3-h.y,z:bridge.at.z-h.z},n=Math.hypot(d.x,d.y,d.z);return {x:d.x/n,y:d.y/n,z:d.z/n}};}
introDimension.getBlockFromRay=()=>({block:{typeId:'minecraft:stone'}});
for(let i=0;i<9;i++){system.currentTick+=5;bridgeTick();}
assert(!api.pastDebug().film,'obscured actor triggered camera');
assert.equal(api.pastDebug().bridgeRest.state,2);
for(let i=0;i<32;i++){system.currentTick+=5;bridgeTick();}
assert.equal(api.pastDebug().bridgeRest.state,3,'rise must finish before the gaze dwell test');
assert(!api.pastDebug().film,'standing alone must not claim camera');
introDimension.getBlockFromRay=()=>undefined;
const bridgeViews=[a.getViewDirection,b.getViewDirection];
for(const p of [a,b])p.getViewDirection=()=>({x:0,y:0,z:1});
for(let i=0;i<9;i++){system.currentTick+=5;bridgeTick();}assert(!api.pastDebug().film,'looking away triggered camera');
for(const [i,p]of [a,b].entries())p.getViewDirection=bridgeViews[i];
system.currentTick+=5;bridgeTick();assert(!api.pastDebug().film,'first glimpse cannot trigger immediately');
for(const p of [a,b])p.getViewDirection=()=>({x:0,y:0,z:1});
system.currentTick+=20;bridgeTick();
for(const [i,p]of [a,b].entries())p.getViewDirection=bridgeViews[i];
system.currentTick+=20;bridgeTick();assert(!api.pastDebug().film,'interrupted glance was counted as continuous');
const originalPositions=[{...a.location},{...b.location}];
for(let i=0;i<7;i++){system.currentTick+=5;bridgeTick();}
await pump(Promise.resolve().then(async()=>{for(let i=0;i<10;i++){for(const f of timeouts.splice(0))f();await Promise.resolve()}}));
assert.equal(api.pastDebug().sceneCount,2);
for(const p of [a,b]){
 const state=api.pastDebug(p);assert(state.film?.bridge);
 assert.equal(state.film.viewers.length,1);assert.equal(state.film.viewers[0],p.name);
 assert.equal(p.overrides.get(state.actorId+':warland:visible'),true);
 assert(!p.overrides.has(api.pastDebug(p===a?b:a).actorId+':warland:visible'));
}
api.stopPastFilm(a,'cancelled');assert(!a.getDynamicProperty(bridge.key));assert(api.pastDebug().film,'one cancelled viewer stopped the other');
api.stopPastFilm(b,'cancelled');assert(!b.getDynamicProperty(bridge.key));
assert.deepEqual(a.location,originalPositions[0]);assert.deepEqual(b.location,originalPositions[1]);
const bridgeFades=[],bridgeSoundCount=()=>a.sounds.filter(s=>s.id==='warland.past.colossus').length;
a.camera.fade=o=>{bridgeFades.push(o.fadeTime);nativeFade(o)};
const priorCount=bridgeSoundCount();
const interrupted=api.startPastFilm(a,false,true,true);
for(let i=0;i<20&&!api.pastDebug().film;i++)await Promise.resolve();
assert(api.pastDebug().film?.bridge);
const interruptedActor=actors.find(e=>e.isValid);
for(let i=0;i<2;i++){for(const f of timeouts.splice(0))f();await Promise.resolve()}
runtimeClock+=12000;filmTick();
assert.equal(bridgeSoundCount(),priorCount);
assert.equal(interruptedActor.animations.length,0);
const shotStorm=intervals.find(x=>x.t===5&&x.f.toString().includes('emitPastAsh')).f;
const ashStart=a.particles.length;
shotStorm();
const lensAsh=a.particles.slice(ashStart).find(e=>e[0]==='warland:past_ash_near');
assert(lensAsh&&lensAsh[1].x!==a.location.x,'the ash should follow the travelling lens');
assert.deepEqual(a.location,originalPositions[0]);
api.stopPastFilm(a);api.stopPastFilm(b);
assert.equal(await pump(interrupted),false);
assert.equal(interruptedActor.animations.length,0,'cancelled opening must not launch a stale reel');
assert(await pump(api.startPastFilm(a,false,true,true)));const bridgeStart=runtimeClock;
assert(!api.pastDebug(b).film);
runtimeClock+=4000;
assert(await pump(api.startPastFilm(b,false,true,true)));
assert.equal(api.pastDebug().sceneCount,2);
assert.notEqual(api.pastDebug(a).actorId,api.pastDebug(b).actorId);
assert.equal(bridgeSoundCount(),priorCount+1);
assert.equal(bridgeFades.length,0,'bridge opens directly without the intro blackout');
a.camera.fade=nativeFade;
filmTick();assert.equal(actors.filter(e=>e.isValid).length,2);
for(const e of actors.filter(e=>e.isValid))assert.equal(e.animations[0].o.players.length,1);
runtimeClock=bridgeStart+19000;filmTick();
assert(a.getDynamicProperty(bridge.key));assert(!b.getDynamicProperty(bridge.key));
assert(api.pastDebug(b).film?.playing);assert(!api.pastDebug(a).film);
assert.equal(a.hint,'§fBusca la luz','prompt resumes when the Titan releases control');
assert.equal(a.messages.slice(firstMessages).filter(t=>t==='§6[Dios]§f: Sigue la luz').length,1,'Titan must not repeat the private message');
runtimeClock=bridgeStart+23000;filmTick();
for(const [i,p] of [a,b].entries()){assert.equal(p.getDynamicProperty(bridge.key),true);assert.deepEqual(p.location,originalPositions[i]);assert(p.enabled.get('movement'));assert(api.createPastGuide().emit(p));}
for(let i=0;i<9;i++){system.currentTick+=5;bridgeTick();}assert(!api.pastDebug().film,'completed players replay encounter');
console.log('PASS: bridge line of sight, dwell, cohort, cancellation, completion and exact return.');
assert.equal(thunderCount(),beforeGlitch,'bridge must not trigger weather');

// An explicit completed intro re-arms only the requesting player's full walk.
// Failed/cancelled previews and the separate Colossus reel keep checkpoints.
a.setDynamicProperty('warland:first_journey_v1','complete');
introDimension.getBlock=({y})=>cell(y<63);
const playCount=p=>p.sounds.filter(s=>s.id==='warland.past.ambient').length;
const otherBefore=playCount(b),beforeRespawn=playCount(a);
after.playerSpawn.callbacks.forEach(f=>f({player:a,initialSpawn:false}));
await pump(Promise.resolve());
assert.equal(playCount(a),beforeRespawn+1,'same dimension respawn renews stale background music');
assert.equal(playCount(b),otherBefore,'respawn restarted another viewer');
a.hint=null;const replayMessages=a.messages.length,replayNotes=notes(a);
assert(await pump(api.startPastFilm(a)));api.stopPastFilm(a,'cancelled');
assert.equal(playCount(a),beforeRespawn+2,'explicit intro in the same dimension must replace the previous handle');
assert.equal(a.messages.length,replayMessages);assert.equal(notes(a),replayNotes);
assert.equal(a.getDynamicProperty(bridge.key),true);assert.equal(a.getDynamicProperty('warland:first_journey_v1'),'complete');
assert(await pump(api.startPastFilm(a)));const replayStart=runtimeClock;
assert.equal(playCount(a),beforeRespawn+3);
// A stall can skip the entire reveal. Land and attach once before finishing.
runtimeClock=replayStart+(introPolicy.duration+.25)*1000;filmTick();
assert.equal(a.views.at(-1).preset,'minecraft:first_person');assert.deepEqual(a.location,{...introPolicy.spawn});
runtimeClock+=50;filmTick();
assert.equal(playCount(a),beforeRespawn+3,'cave transition must not restart the track');
assert.equal(playCount(b),otherBefore,'replay must not affect the companion');
assert.equal(thunderCount(),beforeGlitch,'jump to reveal leaves the Overworld alone');
assert.deepEqual(a.messages.slice(replayMessages),['§6[Dios]§f: Sigue la luz']);assert.equal(a.hint,'§fBusca la luz');
assert.equal(notes(a),replayNotes+1);
assert.equal(a.getDynamicProperty(bridge.key),undefined);assert.equal(a.getDynamicProperty('warland:first_journey_v1'),'guide');
assert.equal(b.getDynamicProperty(bridge.key),true,'replay reset another player');
assert.deepEqual(a.location,{...introPolicy.spawn});assert(!api.createPastGuide().emit(a),'exit unlocked before replayed encounter');
system.currentTick+=5;bridgeTick();assert.equal(actors.filter(e=>e.isValid).length,1,'replay did not respawn the encounter actor');
assert.deepEqual(JSON.parse(JSON.stringify(actors.find(e=>e.isValid).location)),{x:275,y:62,z:-782});
introDimension.getBlock=previousBlocks;
a.setDynamicProperty(bridge.key,true);a.setDynamicProperty('warland:first_journey_v1','complete');bridgeTick();
patrol();assert.equal(a.hint,'');assert.equal(notes(a),replayNotes+1);
console.log('PASS: full intro replay re-arms encounter and locked exit for one player only; cancellation preserves checkpoints.');

// A previously completed walk must work from the direct command/menu too.
// The internal transfer for reconnect and archive previews keeps the checkpoint.
const shortcutMessages=a.messages.length;
assert(await pump(defaultEntry(a,false,true)));bridgeTick();
assert.equal(a.getDynamicProperty(bridge.key),true);assert(api.createPastGuide().emit(a));
a.enabled.set('camera',false);assert(!await pump(defaultEntry(a,false)));a.enabled.set('camera',true);
assert.equal(a.getDynamicProperty(bridge.key),true,'failed entry erased progress');
assert(await pump(defaultEntry(a,false)));bridgeTick();
assert.equal(a.getDynamicProperty(bridge.key),undefined);assert.equal(b.getDynamicProperty(bridge.key),true);
assert.equal(a.getDynamicProperty('warland:first_journey_v1'),'complete');
assert.equal(a.messages.length,shortcutMessages,'direct walk leaked a premature instruction');
assert(!api.createPastGuide().emit(a));assert(!api.pastDebug().film);
assert.equal(api.pastDebug().bridgeRest.state,1,'the walk skipped the kneeling actor');
const walker=actors.find(e=>e.isValid);assert.equal(walker.getProperty('warland:rest_state'),1);
a.location={x:325,y:62,z:-782};system.currentTick+=5;bridgeTick();
assert.equal(walker.getProperty('warland:rest_state'),1);
a.location={x:310,y:62,z:-782};system.currentTick+=5;bridgeTick();
assert.equal(walker.getProperty('warland:rest_state'),2);
a.setDynamicProperty(bridge.key,true);bridgeTick();assert(!walker.isValid);
console.log('PASS: completed visitor can repeat the bridge at 35 blocks, without a duplicate hint or a global reset.');

// Persistence must not depend on the world's absolute tick parity. Loading an
// odd saved tick used to miss every modulo-40 write in the two-tick callback.
const shoreTick=intervals.find(x=>x.t===2).f,shoreBlocks=introDimension.getBlock;
introDimension.getBlock=({y})=>cell(y<63);b.isOnGround=true;b.location={x:354.5,y:63,z:-741.5};
system.currentTick=10001;shoreTick();
assert.equal(JSON.parse(b.getDynamicProperty('warland:past_dry_ground_v1')).x,354.5);
b.location.x=352.5;system.currentTick+=42;shoreTick();
assert.equal(JSON.parse(b.getDynamicProperty('warland:past_dry_ground_v1')).x,352.5);
introDimension.getBlock=shoreBlocks;
console.log('PASS: dry checkpoint persists and refreshes on odd ticks.');

const cross=api.createPastGuide();gp.location={...api.PAST_GUIDE.at,x:api.PAST_GUIDE.at.x-3};assert(!cross.ready(gp,600));gp.location.x+=6;assert(cross.ready(gp,601),'Fast crossing missed the core');
const noTrail=gp.particles.length;cross.emit(gp);assert(!gp.particles.slice(noTrail).some(v=>v[0].startsWith('warland:past_path_')),'Removed moving guide is still emitted');

// Every participant gets a private storm; a nearby crowd must neither amplify
// the first viewer's particles nor starve visitors after the old four-cell cap.
const ashVisitors=Array.from({length:20},(_,i)=>{
 const p=new Player('ash_'+i);p.dimension=dims.get(policy.PAST.dimension);
 p.location={x:250+(i%5)*30,y:64,z:-780+Math.floor(i/5)*12};return p;
});
const excluded=['intact','other_dimension','dead','waiting_film'].map(name=>{
 const p=new Player(name);p.dimension=dims.get(policy.PAST.dimension);p.location={x:250,y:64,z:-780};return p;
});
excluded[0].location.x+=policy.PAST.normalOffset;
excluded[1].dimension=dims.get('minecraft:overworld');
excluded[2].getComponent=()=>({currentValue:0});
excluded[3].addTag(policy.PAST.filmTag);
const savedPlayers=players.splice(0,players.length,...ashVisitors,...excluded);
const oldTick=system.currentTick,stormTick=intervals.find(x=>x.t===5&&x.f.toString().includes('emitPastAsh')).f;
const worldParticleCount=effects.length,commandCount=commands.length;
try{
 system.currentTick=120;stormTick();
 for(const p of ashVisitors){
  assert.deepEqual(p.particles.map(e=>e[0]),['warland:past_ash','warland:past_ash_near','warland:past_ash_far','warland:past_drift']);
  const far=p.particles[2][1];assert.equal(far.x,p.location.x);assert.equal(far.z,p.location.z);
 }
 for(const p of excluded)assert.equal(p.particles.length,0,'storm leaked into '+p.name);
 ashVisitors[19].location.x+=7;system.currentTick+=5;stormTick();
 assert.equal(ashVisitors[19].particles.filter(e=>e[0]==='warland:past_ash_far').at(-1)[1].x,ashVisitors[19].location.x,'outer layer stopped following the last player');
 const cold=ashVisitors[0],count=cold.particles.length;
 cold.dimension.isChunkLoaded=()=>false;stormTick();
 assert.equal(cold.particles.length,count,'an unloaded cave was sent ash');
 delete cold.dimension.isChunkLoaded;stormTick();assert(cold.particles.length>count);
 assert.equal(effects.length,worldParticleCount,'private ash was broadcast to other players');
 assert.equal(commands.length,commandCount,'ash must not load chunks or modify the world');
}finally{players.splice(0,players.length,...savedPlayers);system.currentTick=oldTick;}
console.log('PASS: 20 private ash fields, no four-viewer limit, moving centers and intact/death/film/dimension exclusions.');

// All safe landings lost while the player is outside. No stale coordinates
// may be replayed. A verified dry origin can be used without rewarding a skip.
{
 const actor=new Player('Escape'),d=dims.get(policy.PAST.dimension),origin=dims.get('minecraft:overworld');
 const action=vm.runInContext('({recoverFirstOrigin,recoverFirstGuide,escapeLanding,menu,registerPastFilmRecovery})',ctx);
 const stage='warland:first_journey_v1',savedBlocks=d.getBlock,overBlocks=origin.getBlock;
 const previousForm=ctx.ActionFormData,choices=[],actions=[];
 const saved={location:{x:11.5,y:65,z:11.5},dimension:origin.id,mode:'survival',rotation:{x:0,y:42}};
 actor.setDynamicProperty(stage,'film');actor.setDynamicProperty(policy.PAST.returnKey,JSON.stringify(saved));
 actor.dimension=d;actor.location={x:352.5,y:340,z:-743.5};actor.setGameMode('adventure');players.push(actor);
 try{
  d.getBlock=()=>cell(true);origin.getBlock=()=>cell(true);
  const air={...actor.location};
  assert.equal(await pump(api.unstuckPast(actor)),false);assert.deepEqual(actor.location,air);
  assert.equal(await pump(action.recoverFirstOrigin(actor)),false);assert.deepEqual(actor.location,air);
  assert.equal(await pump(action.recoverFirstGuide(actor,()=>true)),false);
  assert.equal(await pump(api.startPastFilm(actor,true)),false);assert.equal(actor.mode,'adventure');
  assert.equal(actor.getDynamicProperty(policy.PAST.filmKey),undefined);assert.deepEqual(actor.location,air);
  origin.getBlock=({y})=>cell(y<65);
  assert.equal(await pump(action.recoverFirstOrigin(actor)),true);assert.deepEqual(actor.location,saved.location);
  assert.equal(actor.dimension,origin);assert.equal(actor.mode,'survival');
  assert.equal(actor.getDynamicProperty(stage),'film');assert.equal(actor.getDynamicProperty(policy.PAST.returnKey),undefined);
  assert.equal(actor.getDynamicProperty(bridge.key),undefined);
  ctx.ActionFormData=class{title(){return this}body(){return this}button(n){choices.push(n);return this}async show(){return {canceled:false,selection:0}}};
  action.registerPastFilmRecovery((p,reason)=>actions.push([p.id,reason]));
  const beta='warland:beta_fresh_start_v1',pause='warland:journey_paused_v1';
  props.set(beta,true);
  await action.menu(actor);
  assert.equal(choices[0],'Continuar la introducción');assert.deepEqual(actions,[[actor.id,'continue']]);
  // When a beta closes, a paused record must not hide the normal cave menu.
  choices.length=0;props.delete(beta);actor.setDynamicProperty(pause,true);
  ctx.ActionFormData.prototype.show=async()=>({canceled:true});
  await action.menu(actor);
  assert.equal(choices[0],'Desde la cueva · repetir el puente');
  assert.equal(actor.getDynamicProperty(pause),true);assert.equal(actor.getDynamicProperty(stage),'film');
  actor.setDynamicProperty(pause,undefined);
  d.getBlock=({y})=>cell(y<63);
  assert.equal(await pump(action.recoverFirstGuide(actor,()=>false)),'waiting');assert.deepEqual(actor.location,saved.location);
  let reads=0;
  assert.equal(await pump(action.recoverFirstGuide(actor,()=>++reads===1)),false);assert.deepEqual(actor.location,saved.location);
  assert.equal(reads,2);
 }finally{d.getBlock=savedBlocks;origin.getBlock=overBlocks;players.pop();ctx.ActionFormData=previousForm}
}
console.log('PASS: blocked cave, unsafe origin, verified refuge, manual continuation and stale ticket.');

// Safety checks must still hold at the instant of travel. Do not rely on
// the caller's original dimension, an older session or a shared landing.
{
 const d=dims.get('minecraft:overworld'),past=dims.get(policy.PAST.dimension);
 const chunks=new Map();
 const original=d.getBlock,cmd=d.runCommand,stage='warland:first_journey_v1',key=policy.PAST.returnKey;
 const {recoverFirstOrigin,invalidateOrigin}=vm.runInContext('({recoverFirstOrigin,invalidateOrigin})',ctx);
 let locked=false,seen=[],leases=new Set(),reads=true;
 const actor=(id,x)=>{
  const p=new Player(id);
  p.dimension=past;p.location={x:353.5,y:63,z:-742.5};p.mode='adventure';
  p.setDynamicProperty(stage,'film');
  p.setDynamicProperty(key,JSON.stringify({dimension:d.id,rotation:{x:0,y:0},mode:'survival',location:{x,y:65,z:45.5}}));
  return p;
 };
 d.runCommand=c=>{
  const parts=c.split(' ');seen.push(c);
  if(c.startsWith('tickingarea add ')){leases.add(parts.at(-2));chunks.set(parts.at(-2),Number(parts[2])>>4);}
  if(c.startsWith('tickingarea remove '))leases.delete(parts.at(-1));
  return {successCount:1};
 };
 d.getBlock=({x,y})=>{
  if(!reads||![...leases].some(id=>chunks.get(id)===(x>>4)))return undefined;
  return cell(y<65||x===3021||locked);
 };
 try{
  const p=actor('north',3020.5),q=actor('south',3021.5),r=actor('west',-700.5);
  const companion=actor('same',3022.5);
  const work=[recoverFirstOrigin(p),recoverFirstOrigin(q),api.exitPast(r),api.exitPast(companion)];
  assert.deepEqual(await pump(Promise.all(work)),[true,false,true,true]);
  assert.equal(p.location.x,3020.5);assert.equal(r.location.x,-700.5);assert.equal(q.dimension,past);
  assert.ok(q.getDynamicProperty(key));assert.equal(leases.size,0);
  assert.equal(seen.filter(s=>s.startsWith('tickingarea add ')).length,2);
  for(const how of ['leave','respawn','moved','dimension','guard','story','saved','timeout','gate','heart','blocks','collision']){
   const a=actor('return-'+how,501.5);
   reads=how!=='timeout';locked=false;
   const trip=api.exitPast(a);
   assert.equal(leases.size,1);
   if(how==='leave'||how==='respawn')invalidateOrigin(a.id);
   if(how==='moved')a.location.x+=3;
   if(how==='dimension')a.dimension=d;
   if(how==='guard')a.enabled.set('camera',false);
   if(how==='story')a.setDynamicProperty(stage,'guide');
   if(how==='saved')a.setDynamicProperty(key,'{}');
   if(how==='gate')a.addTag('warland_lobby_cinematic');
   if(how==='heart')props.set('warland:heart_overlay_v1',true);
   if(how==='blocks')a.camera.fade=()=>{locked=true};
   if(how==='collision')a.tryTeleport=()=>false;
   assert.equal(await pump(trip),false,how);
   assert.notEqual(a.location.x,501.5,how);assert.ok(a.getDynamicProperty(key),how);assert.equal(leases.size,0,how);
   props.set('warland:heart_overlay_v1',false);
  }
  reads=true;locked=false;
  const old=actor('replacement',401.5),fresh=actor('replacement',901.5);
  const prev=api.exitPast(old);invalidateOrigin(old.id);
  const next=api.exitPast(fresh);
  assert.deepEqual(await pump(Promise.all([prev,next])),[false,true]);assert.equal(fresh.location.x,901.5);
  assert.equal(old.dimension,past);assert.equal(leases.size,0);
  assert.equal(vm.runInContext('originJobs.size+originLocks.size+originLoads.size',ctx),0);
  const delayed=actor('delayed',412.5);
  let changed=false,delay=40;
  delayed.tryTeleport=(at,{dimension})=>{
   const cross=()=>{
    assert.equal(leases.size,1);assert.ok(delayed.getDynamicProperty(key));
    if(--delay>0){system.runTimeout(cross,1);return}
    delayed.teleport(at,{dimension});changed=true;
   };
   system.runTimeout(cross,1);
   return true;
  };
  assert.ok(await pump(api.exitPast(delayed)));assert.equal(changed,true);
  assert.equal(delayed.dimension,d);assert.equal(delayed.mode,'survival');assert.equal(leases.size,0);
  const blocked=actor('locked',404.5);blocked.enabled.set('movement',false);
  assert.equal(await pump(api.exitPast(blocked)),false);assert.match(blocked.messages.at(-1),/cancelado/);
  console.log('PASS: disjoint destinations, shared origin, no movement after interrupt or reconnect, release on timeout and collision.');
 }finally{d.getBlock=original;d.runCommand=cmd}
}

{
 const beta='warland:beta_fresh_start_v1',stage='warland:first_journey_v1',fallback=new Player('walker-without-home');
 fallback.dimension=dims.get(policy.PAST.dimension);fallback.location={x:353.5,y:63,z:-742.5};
 fallback.setGameMode('adventure');fallback.setDynamicProperty(stage,'guide');
 props.set(beta,true);
 assert.equal(await pump(api.exitPast(fallback,true)),true);
 assert.equal(fallback.mode,'survival');assert.equal(fallback.getDynamicProperty(stage),'complete');
 props.delete(beta);
}

// The transfer callback may cross dimensions after the personal busy lock is acquired.
// Exercise the actual patrol and music, including the tick after a cancelled handoff.
{
 const p=new Player('r117'),outside={x:352.5,y:340,z:-743.5};
 p.dimension=dims.get(policy.PAST.dimension);p.location={...outside};p.setGameMode('adventure');
 const ctl=vm.runInContext('({music,busy})',ctx);
 const prior=vm.runInContext('lobbyTransfer',ctx);
 const stage='warland:first_journey_v1';p.setDynamicProperty(stage,'guide');
 players.push(p);let moves=0,phase='',locked=false;
 const realMove=p.teleport.bind(p);p.teleport=(...args)=>{moves++;realMove(...args)};
 try{
  api.registerPastLobbyTransfer(async actor=>{
   locked=ctl.busy.has(actor.id);phase=ctl.music.debug(actor)?.phase;
   patrol();
   actor.dimension=dims.get('minecraft:overworld');
   return false;
  });
  assert.equal(await pump(api.exitPast(p,true)),false);
  assert(locked);assert.equal(phase,'transfer');
  assert.equal(moves,0);assert.deepEqual(p.location,outside);
  assert.equal(ctl.music.debug(p),null);
  assert.equal(ctl.busy.has(p.id),false);assert.equal(p.getDynamicProperty(stage),'guide');
  console.log('PASS RB-3 RB-5: patrol left transfer alone and failed arrival outside released music.');
 }finally{players.pop();api.registerPastLobbyTransfer(prior)}
}
