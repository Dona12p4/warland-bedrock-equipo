import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source=name=>readFileSync('packs/behavior_packs/WARLAND_Venue_BP/scripts/'+name+'.js','utf8')
 .replace(/^import .*$/gm,'').replace(/export /g,'');
const policy=source('config/Zephyr')+'\n'+source('core/ZephyrGlide')+'\n'+source('bedrock/MobilityPolicy')+'\n'+source('bedrock/EquipmentHud');
const end='minecraft:the_end', over='minecraft:overworld', nether='minecraft:nether';
function runtime(name, body, extra={}){
 const events={},players=[],listeners=new Proxy({},{get:(_,key)=>({subscribe:fn=>events[key]=fn})});
 const system={currentTick:1,runInterval:fn=>events.tick=fn};
 const env={world:{beforeEvents:listeners,afterEvents:listeners},system,tickPlayers:()=>players,
  AbilityClock:class{now(){return 0}},remainingCooldown:()=>0,GameMode:{Spectator:'s',Creative:'c'},
  EquipmentSlot:{Feet:'Feet',Chest:'Chest'},InputButton:{Jump:'jump'},ButtonState:{Released:'up'},...extra};
 const api=runInNewContext(policy+'\n'+source('bedrock/'+name)+'\n'+body,env);
 return {api,events,system,players};
}
function person(id,dim){
 const item={hasItem:()=>true,typeId:'minecraft:leather_boots',getDynamicProperty:()=>2,getItem:()=>({})};
 const equipment={getEquipment:()=>item,getEquipmentSlot:()=>item};
 return {id,isValid:true,dimension:{id:dim},location:{x:0,y:70,z:0},isSprinting:true,isOnGround:true,item,
  getComponent:name=>name.includes('equippable')?equipment:undefined,getGameMode:()=>'survival',
  getDynamicProperty:()=>undefined,getEffect(){return this.effect},removeEffect(){this.effect=undefined},
  addEffect(_,duration,opts){return this.effect={duration,...opts}},startItemCooldown(){},playAnimation(){},playSound(){},
  getRotation:()=>({y:0}),getViewDirection:()=>({x:0,y:0,z:1}),getVelocity:()=>({x:0,y:0,z:0}),inputInfo:{getMovementVector:()=>({x:0,y:1})},
  impulses:[],applyImpulse(v){this.impulses.push(v)}};
}
test('An equipped cloak folds at the border, cannot reopen and wears only outside',()=>{
 let wear=0;
 const {api,players,events}=runtime('ZephyrCloak','registerZephyrCloak(()=>true);flights',{
  zephyrDiagnostic:()=>'normal',announceZephyrDiagnostic:()=>{},flightMark:()=>{},
  cameraLease:()=>undefined,usesReducedCameraMotion:()=>false,actionBar:()=>true,
  isZephyrWing:()=>false,Z:{cloak:'warland_meteor:zephyr_cloak',glideSink:[.05]},
  wearMobilityItem:()=>{wear++;return false},readRiftRank:()=>0,
  observeGlideVelocity:(_,velocity)=>({velocity}),glideCeiling:a=>a,glideImpulse:()=>({z:.3})});
 const p=person('A',over);players.push(p);p.isOnGround=false;p.item.typeId='warland_meteor:zephyr_cloak';
 const open=()=>{for(const newButtonState of ['up','down'])events.playerButtonInput({player:p,button:'jump',newButtonState})};
 open();events.tick();assert.equal(p.impulses.length,1);assert.equal(wear,1);
 p.dimension.id=end;events.playerDimensionChange({player:p});
 for(let i=0;i<3;i++){open();events.tick()}
 assert.equal(api.size,0);assert.equal(p.impulses.length,1);assert.equal(wear,1);
 p.dimension.id=nether;open();events.tick();assert.equal(p.impulses.length,2);
});
test('Kinetic jump releases only the boot effect, preserving other effects and players',()=>{
 const {players,events}=runtime('KineticLeap','registerKineticLeap()');
 const a=person('A',nether), b=person('B',end);
 players.push(a,b);events.tick();assert.equal(a.effect.amplifier,2);assert.equal(b.effect,undefined);
 a.dimension.id=end;events.playerDimensionChange({player:a});assert.equal(a.effect,undefined);
 b.dimension.id=over;events.tick();assert.equal(b.effect.amplifier,2);
 events.effectAdd({entity:b,effectType:'minecraft:jump_boost'});b.effect={amplifier:2,duration:180};
 b.dimension.id=end;events.playerDimensionChange({player:b});events.tick();
 assert.equal(b.effect.duration,180);assert.equal(a.effect,undefined);
});
test('Primordial terrain assist is blocked for every supported material only in the Umbral',()=>{
 const terrain=runInNewContext(source('equipment/PrimordialTotem')+'\n({canopyBlocks,canopyImpulse})');
 const {api}=runtime('PrimordialTotem','canopy',terrain);
 for(const material of terrain.canopyBlocks){
  const p=person('A',end);p.dimension.getBlock=()=>({typeId:material});
  api(p);assert.equal(p.impulses.length,0);p.dimension.id=over;api(p);assert.equal(p.impulses.length,1);
 }
});
test('The quest owns the lower HUD during the walk, per player',()=>{
 const show=runInNewContext(policy+'\nshowEquipmentHint');
 const p=person('A','warland:el_pasado'),out=[];
 p.onScreenDisplay={setActionBar:s=>out.push(s)};p.hasTag=()=>false;
 p.getDynamicProperty=()=>'guide';show(p,'cooldown');assert.deepEqual(out,[]);
 p.getDynamicProperty=()=>'complete';show(p,'ok');assert.deepEqual(out,['ok']);
 p.dimension.id=end;show(p,'blocked');assert.equal(out.at(-1),'blocked');
});

// Exercise the three visibility checks against a Bedrock-style grid budget.
// The ability simulations separately verify the resulting hit and effects.
const reached=runInNewContext(source('bedrock/ColossusReach')+'\ntraceColossusPath;');
for(const [file,key,short] of [['ColossusGear','unobstructed',.05],['Equipment','visible',.01],['PrimordialTotem','clearSight',.1]]){
 const src=source('bedrock/'+file),i=src.indexOf('function '+key+'(');
 assert.ok(i>=0);
 const fn=runInNewContext(src.slice(i,src.indexOf('\n}',i)+2)+'\n'+key+';',{traceColossusPath:reached});
 const see=(dim,a,b)=>fn(dim,a,key==='unobstructed'?b:{getHeadLocation:()=>b});
 const start={x:200.88,y:204.5,z:200.5},end={x:203.43,y:204.5,z:201.82};
 test(file+' respects diagonal cover before an effect',()=>{
  const calls=[];
  const dim={getBlockFromRay:(from,dir,opts)=>{
   calls.push(opts);
   if(Math.floor(opts.maxDistance)<3)return;
   return {block:{x:202,y:204,z:201},face:'West',faceLocation:{x:0,y:.5,z:.08}};
  }};
  assert.equal(see(dim,start,end),false);
  assert.equal(calls.length,1);
  assert.equal(calls[0].includePassableBlocks,false);
  assert.equal(calls[0].includeLiquidBlocks,false);
 });
 test(file+' keeps its short-distance guard and ignores contacts past the target',()=>{
  let n=0;
  const dim={getBlockFromRay:()=>{n++;return {block:{x:204,y:204,z:202},face:'West',faceLocation:{x:0,y:.5,z:.11}}}};
  assert.equal(see(dim,start,{...start,x:start.x+short*.95}),true);
  assert.equal(n,0);
  assert.equal(see(dim,start,end),true);
  assert.equal(n,1);
  assert.equal(see({getBlockFromRay:()=>undefined},start,end),true);
 });
}

function simulateHeraldCover(timing) {
 const cast=[],hits=[];
 let update,covered=timing==='start';
 const system={currentTick:1,runInterval:fn=>{update=fn;return 1},clearRun(){}};
 const dimension={id:'minecraft:overworld',getBlockFromRay:(from,dir,opts)=>{
  if(dir.z>0||!covered)return;
  cast.push(opts);
  if(Math.floor(opts.maxDistance)<3)return;
  return {block:{x:202,y:204,z:199},face:'West',faceLocation:{x:0,y:.45,z:.92}};
 }};
 const actor=(id,x,y,z)=>({id,isValid:true,typeId:id,dimension,location:{x,y,z},
   getProperty:()=>true,setProperty(){},getDynamicProperty(){},setRotation(){},
   getGameMode:()=>0,applyDamage:()=>hits.push(id)});
 const boss=actor('boss',200.88,203,200.5),core=actor('core',203.08,205.45,204);
 const target=actor('minecraft:player',203.43,203,199.18);
 const {followHerald,stopHeraldDuel}=runInNewContext(
   source('bedrock/ColossusReach')+'\n'+source('core/HeraldDuel')+'\n'+source('bedrock/HeraldDuel')+
   '\n;({followHerald,stopHeraldDuel})',
   {system,world:{getDifficulty:()=>'Normal'},GameMode:{Survival:0,Adventure:1},
    EntityDamageCause:{entityAttack:'melee'},VOID_RIFT_CONFIG:{waves:{heraldCoreDamage:24}}});
 followHerald(boss,core,[target],'herald');
 for(let t=2;t<=70;t++){
  system.currentTick=t;
  if(t===36&&timing==='windup')covered=true;
  if(t%6===0)followHerald(boss,core,[target],'herald');
  update();
 }
 stopHeraldDuel('herald');
 if(timing) assert.ok(cast.length>0);
 return hits;
}
test('Heraldo chooses the exposed crystal when the defender is already covered',()=>{
 assert.deepEqual(simulateHeraldCover('start'),['core']);
});
test('Heraldo can hit in the open but cannot redirect a committed blow through cover',()=>{
 assert.deepEqual(simulateHeraldCover(null),['minecraft:player']);
 assert.deepEqual(simulateHeraldCover('windup'),[]);
});

function fluidImpactView(obstacles) {
 const calls=[],settings={cameraHeight:22,cameraTerrainClearance:4,maxSightDistance:64,sightStopRadius:6,
   cameraOffsets:[{x:18,z:18},{x:-18,z:18},{x:0,z:2}]};
 const aim={x:200.5,y:192,z:200.5};
 const dim={heightRange:{min:-64,max:320},isChunkLoaded:()=>true,getTopmostBlock:()=>({location:{y:191}}),
  getBlockFromRay(a,d,o){
   const obstacle=obstacles[calls.length];
   calls.push(o);
   if(!obstacle||Math.floor(o.maxDistance)<38)return;
   const len=Math.hypot(a.x-aim.x,a.y-aim.y,a.z-aim.z)-obstacle;
   const pt={},block={},faceLocation={};
   for(const axis of ['x','y','z']){
    pt[axis]=a[axis]+len*d[axis];
    block[axis]=Math.floor(pt[axis]);faceLocation[axis]=pt[axis]-block[axis];
   }
   return {block,faceLocation,face:'Up'};
  }};
 const raw=source('bedrock/Presentation');
 const code=raw.slice(raw.indexOf('function fluidCameraTrack('),raw.indexOf('function sceneCameraPose('));
 const choose=runInNewContext(source('bedrock/ColossusReach')+'\n'+code+'\nfluidCameraTrack',{
  world:{getDimension:()=>dim},PRESENTATION_V3:{fluidHandoff:settings},
  cameraPointClear:()=>true,cameraPoseForEvent:()=>({facingLocation:aim}),visualSettledTick:()=>200});
 const choice=choose({dimension:'overworld',center:{...aim,y:187},fluidSurfaceY:192});
 return {calls,slot:settings.cameraOffsets.indexOf(choice.offset)};
}
test('Water impact camera checks both diagonals before using the overhead shot',()=>{
 assert.equal(fluidImpactView([9]).slot,1);
 const {calls,slot}=fluidImpactView([9,9]);assert.equal(slot,2);
 assert.equal(calls.length,3);
 assert(calls.every(o=>o.includePassableBlocks===true&&o.includeLiquidBlocks===false));
});
test('Water impact clips the ray to exactly six blocks before the subject',()=>{
 assert.equal(fluidImpactView([5.998]).slot,0);
 assert.equal(fluidImpactView([6.002]).slot,1);
 assert.equal(fluidImpactView([6]).slot,1);
 assert.equal(fluidImpactView([]).slot,0);
});

function hookDiagonal() {
 const raw=source('bedrock/MoltHook');
 const fn=n=>{const i=raw.indexOf('function '+n+'(');assert(i>=0);return raw.slice(i,raw.indexOf('\n}',i)+2)};
 const api=runInNewContext(source('bedrock/ColossusReach')+'\n'+
  ['hookHitPoint','routeFailure','aim'].map(fn).join('\n')+'\n;({routeFailure,aim})',{
   hookDistance:(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z),
   sameCell:(a,b)=>a.x===b.x&&a.y===b.y&&a.z===b.z,C:{minRange:2},
   Direction:{Up:'Up',East:'East',South:'South'},notes:{blocked:'blocked',lost:'lost'},rayOptions:{},hookLanding:()=>({})});
 const eye={x:200.5,y:204.62,z:200.5},dir={x:15/Math.hypot(15,13),y:0,z:13/Math.hypot(15,13)};
 const states={age:1},calls=[];
 const hit=(dx,dz,y=204)=>({block:{x:200+dx,y,z:200+dz,location:{x:200+dx,y,z:200+dz},
  typeId:'minecraft:stone',permutation:{getAllStates:()=>states}},face:'West',
  faceLocation:{x:0,y:.62,z:.5+(dx-.5)*13/15-dz}});
 const pillar=hit(15,13);
 const d={getBlock:()=>({matches:(t,s)=>t===pillar.block.typeId&&s===states}),
  getBlockFromRay:(e,v,o)=>{calls.push(o);return o.maxDistance>=28?pillar:undefined}};
 const p={dimension:d,location:{...eye,y:203},getHeadLocation:()=>eye,getViewDirection:()=>dir,
  getBlockFromViewDirection:o=>d.getBlockFromRay(eye,dir,o)};
 const c={player:p,cell:pillar.block.location,type:pillar.block.typeId,states,range:25,landing:{},
  anchor:api.aim(p,32).anchor};
 return {p,d,c,calls,hit,...api};
}
test('Molt Hook measures range at the visible face even on diagonals',()=>{
 const {aim,p,d,c,hit,calls}=hookDiagonal();
 assert.equal(aim(p,25).cell,c.cell);
 assert.equal(aim(p,18),undefined);
 assert(calls.every(o=>o.includePassableBlocks===false&&o.includeLiquidBlocks===false));
 d.getBlockFromRay=()=>hit(1,0);
 assert.equal(aim(p,25),undefined);
 d.getBlockFromRay=()=>hit(24,20);
 assert.equal(aim(p,25),undefined);
 assert(aim(p,32));
});
test('Molt Hook checks the moving rope over its entire diagonal and preserves the anchor',()=>{
 const {routeFailure,d,c,hit}=hookDiagonal();
 assert.equal(routeFailure(c),undefined);
 d.getBlockFromRay=(e,v,o)=>o.maxDistance>=24?hit(13,11):undefined;
 assert.equal(routeFailure(c),'blocked');
 assert.equal(routeFailure({...c,states:{age:2}}),'lost');
 assert.equal(routeFailure({...c,range:15}),'lost');
 d.getBlockFromRay=()=>hit(16,13);
 assert.equal(routeFailure(c),undefined);
});

function cloakEffects(){
 const {api,events,system}=runtime('ZephyrCloak','registerZephyrCloak(()=>true);({flights,support})',{
  Z:{slowTicks:12,slowRefresh:5},flightMark:()=>{}});
 const setup=id=>{
  const p=person(id,over),f={slow:false};
  api.flights.set(p.id,f);
  p.addEffect=(effectType,duration,{amplifier})=>{
   events.effectAdd?.({entity:p,effectType,cancel:false});
   p.effect={duration,amplifier};return p.effect;
  };
  return {p,f,use:on=>api.support(p,f,on)};
 };
 return {setup,system,events};
}
test('Zephyr relinquishes replaced slow falling without disturbing another player',()=>{
 const {setup,system}=cloakEffects();
 const a=setup('A'),b=setup('B');
 a.use(true);b.use(true);
 a.p.addEffect('minecraft:slow_falling',13,{amplifier:0});
 
 b.use(false);assert.equal(b.p.effect,undefined);
 a.use(false);assert.equal(a.p.effect?.duration,13);
 a.p.effect=undefined;system.currentTick+=20;a.use(true);
 assert.equal(a.p.effect.amplifier,0);assert.equal(a.p.effect.duration,12);
 a.use(false);assert.equal(a.p.effect,undefined);
});
test('Zephyr ignores short higher levels, including a missing event on dimension change',()=>{
 const {setup,system}=cloakEffects();const a=setup('A');
 a.use(true);a.p.effect={duration:8,amplifier:1};
 system.currentTick+=5;a.use(true);a.use(false);
 assert.equal(a.p.effect?.amplifier,1);
});
test('Zephyr preserves same-strength extensions even if the engine sends no event',()=>{
 const {setup,system}=cloakEffects();const a=setup('A');
 a.use(true);system.currentTick++;
 a.p.effect={amplifier:0,duration:12};
 a.use(false);assert.equal(a.p.effect?.duration,12);
 a.use(true);system.currentTick+=6;a.p.effect.duration=6;
 a.use(true);assert.equal(a.p.effect.duration,6);
});

function armedBoots(){
 const uses=[];
 const {players,events,system}=runtime('KineticLeap','registerKineticLeap()',{reserveCooldown:(_,key,now,ms)=>uses.push(ms)});
 const p=person('K',over);players.push(p);events.tick();
 assert.equal(p.effect.duration,8);
 return {p,events,system,uses};
}
test('Kinetic boots preserve one extra tick when stopping or entering the End',()=>{
 for(const endTrip of [false,true]){
  const {p,events,system}=armedBoots();system.currentTick++;
  p.effect.duration=8; // replenished one tick after equipping
  if(endTrip){p.dimension.id=end;events.playerDimensionChange({player:p})}
  else{p.isSprinting=false;events.tick()}
  assert.equal(p.effect?.duration,8);
 }
});
test('Kinetic boots never renew a foreign jump effect even when only three ticks remain',()=>{
 const {p,events,system}=armedBoots();system.currentTick+=6;p.effect.duration=3;
 events.tick();assert.equal(p.effect.duration,3);
 system.currentTick+=3;p.effect=undefined;events.tick();assert.equal(p.effect.duration,8);
 p.isSprinting=false;events.tick();assert.equal(p.effect,undefined);
});
test('A jump supplied by a replacement boost does not spend the boots cooldown',()=>{
 for(const external of [true,false]){
  const {p,events,system,uses}=armedBoots();system.currentTick++;
  p.effect.duration=external?8:7;p.isOnGround=false;p.isJumping=true;p.location.y+=.6;
  events.tick();assert.deepEqual(uses,external?[]:[5000]);assert.equal(p.effect?.duration,external?8:undefined);
 }
});

function geodeFilter(){
 const raw=source('bedrock/ColossusGear');
 const from=raw.indexOf('world.beforeEvents.effectAdd.subscribe(');
 const until=raw.indexOf('world.beforeEvents.entityHurt.subscribe(',from);
 assert(from>=0&&until>from);
 class Player{constructor(armor){this.armor=armor}}
 let apply;
 runInNewContext(raw.slice(from,until),{Player,suit:p=>p.armor,
   world:{beforeEvents:{effectAdd:{subscribe:f=>apply=f}}}});
 return (effectType,armor='geode',entity=new Player(armor),cancel=false)=>{
  const e={effectType,entity,cancel};apply(e);return e.cancel;
 };
}
test('Geode armour blocks Bedrock names and namespaced slowness at the source',()=>{
 const blocks=geodeFilter();
 for(const name of ['minecraft:slowness','slowness','Slowness','Slowness II','Slowness III','Slowness V','Lentitud','Lentitud IV'])
  assert.equal(blocks(name),true,name);
});
test('Geode protection leaves other effects, players and entities alone',()=>{
 const blocks=geodeFilter();
 for(const name of ['Speed II','Slow Falling','minecraft:slow_falling','Mining Fatigue III','other:slowness','Slowness Aura','Lentitud mineral'])
  assert.equal(blocks(name),false,name);
 for(const set of [null,'astral_light','chitin','astral_dark'])
  assert.equal(blocks('Slowness II',set),false);
 assert.equal(blocks('Slowness',null,{armor:'geode'}),false);
 assert.equal(blocks('Speed',null,{},true),true);
});
