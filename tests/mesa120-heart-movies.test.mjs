import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';
const src=name=>readFileSync(new URL('../packs/behavior_packs/WARLAND_BP/scripts/'+name+'.js',import.meta.url),'utf8').replace(/^import .*;\r?\n/gm,'').replace(/\bexport /g,'');
const hooks=()=>new Proxy({},{get(o,k){return o[k]??={subscribe(fn){this.fn=fn}}}});
function fixture(){
 const players=[],props=new Map();
 function player(id,...tags){
  const state=new Map(),p={id,name:id,tags:new Set(tags),titles:[],audio:[],isValid:true,
   hasTag:k=>p.tags.has(k),getComponent:()=>({currentValue:20}),getGameMode:()=>'adventure',
   getDynamicProperty:k=>state.get(k),setDynamicProperty:(k,v)=>state.set(k,v),
   getRotation:()=>({x:0,y:0}),getHeadLocation:()=>({x:1,y:64,z:1}),dimension:{id:'minecraft:overworld'},
   onScreenDisplay:{setTitle:t=>p.titles.push(t)},playSound:s=>p.audio.push(s)};
  players.push(p);return p;
 }
 const world={afterEvents:hooks(),getAllPlayers:()=>players,getDynamicProperty:k=>props.get(k),setDynamicProperty:(k,v)=>props.set(k,v)};
 const system={currentTick:1,afterEvents:hooks(),runInterval(f){system.loop=f}};
 const c=vm.createContext({world,system,originReturnState:()=>1,console:{warn(){}}});
 return {c,world,system,props,player};
}
test('The heart runs for the audience and the victim without overwriting the movie or its sound',()=>{
 const f=fixture(),{c,system,player}=f;
 const a=player('movie','warland_past_film'),b=player('victim','warland_past_film'),d=player('arrival','warland_past_arrival'),e=player('visitor'),l=player('lobby','warland_lobby_cinematic'),w=player('waiting','warland_lobby_respawn_pending');
 vm.runInContext(src('heart-death')+"\nloaded=true;queue.push({id:'victim',name:'victim'});startNext()",c);
 for(let i=1;i<=60;i++){
  if(i===26){a.tags.clear();d.tags.clear();l.tags.clear()}
  system.currentTick++;system.loop();
 }
 for(const p of [a,d,l]){assert.deepEqual(p.titles,[]);assert.deepEqual(p.audio,[])}
 for(const p of [b,e,w]){
  assert.equal(p.titles.length,61);assert.equal(p.titles[0],'WL_HEART|F00|');assert.equal(p.titles.at(-1),'WL_HEART|OFF|');
  assert.deepEqual(p.audio,['warland.player.heart_break']);
 }
 vm.runInContext("queue.push({id:'visitor',name:'visitor'});startNext()",c);
 for(const p of [a,d,l])assert.equal(p.titles[0],'WL_HEART|F00|','the exclusion only lasts one broadcast');
});

test('Only an interrupted entry retries once after a real respawn has settled',async()=>{
 const {c,player,world,system}=fixture(),p=player('in-story'),done=player('finished');
 const key='warland:first_journey_v1',filmKey='warland:past_film_v1',gate='warland:heart_death_v1';
 p.setDynamicProperty(key,'film');p.setDynamicProperty(gate,'pending');p.setDynamicProperty(filmKey,'record');
 done.setDynamicProperty(key,'complete');
 const starts=[];
 Object.assign(c,{registerPastFilmRecovery:fn=>c.recover=fn,PAST:{filmKey,filmTag:'warland_past_film'},restoreLoading:()=>undefined,
  inPast:()=>true,releaseRoom:()=>{},startPastFilm:async viewer=>{starts.push(viewer.id);return true;}});
 vm.runInContext(src('first-journey'),c);
 const run=async t=>{system.currentTick=t;system.loop();await new Promise(r=>setImmediate(r));};
 const spawn=initialSpawn=>world.afterEvents.playerSpawn.fn({player:p,initialSpawn});
 spawn(true);await run(40);assert.equal(vm.runInContext('pending.size',c),0);
 world.afterEvents.playerSpawn.fn({player:done,initialSpawn:false});spawn(false);spawn(false);c.recover(p);
 await run(95);assert.deepEqual(starts,[]);assert.equal(vm.runInContext('pending.size',c),1);
 p.setDynamicProperty(gate,undefined);await run(145);assert.deepEqual(starts,[]);
 p.setDynamicProperty(filmKey,undefined);await run(185);await run(220);
 assert.deepEqual(starts,['in-story']);assert.equal(vm.runInContext('pending.size',c),0);
});

const introStage='warland:first_journey_v1',faults='warland:first_film_failures_v1';
function introFixture(){
 const {c,player,world,system,props}=fixture(),p=player('Ana');
 const starts=[],messages=[],rescue=[],filmKey='warland:past_film_v1';
 p.setDynamicProperty(introStage,'film');
 p.setDynamicProperty('warland:welcome_hud_107',true);
 props.set('warland:beta_fresh_start_v1',true);
 p.camera={fade(){}};p.sendMessage=t=>messages.push(t);
 Object.assign(c,{registerPastFilmRecovery:fn=>c.recover=fn,PAST:{filmKey,filmTag:'warland_past_film'},restoreLoading:()=>undefined,
  inPast:()=>true,releaseRoom:()=>{},startPastFilm:async viewer=>{starts.push(viewer.id);return true;},
  recoverFirstOrigin:()=>false,recoverFirstGuide:async (viewer,valid)=>{assert(valid());rescue.push(viewer.id);if(c.blocked)return false;viewer.setDynamicProperty(introStage,'guide');return true}});
 vm.runInContext(src('first-journey'),c);
 const run=async (ticks=50)=>{system.currentTick+=ticks;system.loop();await new Promise(r=>setImmediate(r))};
 const pending=()=>vm.runInContext('pending.size',c);
 return {c,p,run,world,system,starts,messages,rescue,pending,props};
}
test('Two errors during different shots survive reconnect and lead to the guide without another blackout',async()=>{
 const {c,p,run,world,starts,rescue,pending}=introFixture();
 c.requestFirstJourney(p,true);await run();
 c.recover(p,'error');assert.equal(p.getDynamicProperty(faults),1);
 world.afterEvents.playerLeave.fn({playerId:p.id});c.requestFirstJourney(p,true);await run();
 assert.equal(starts.length,2);
 c.recover(p,'error');await run();await run(500);
 assert.equal(starts.length,2);assert.equal(rescue.length,1);assert.equal(pending(),0);
 assert.equal(p.getDynamicProperty(faults),undefined);assert.equal(p.getDynamicProperty(introStage),'guide');
});
test('An attached preload failure counts once, all blocked cells leave one manual option, never an endless job',async()=>{
 const {c,p,run,starts,rescue,pending,messages,world}=introFixture();
 c.blocked=true;
 c.startPastFilm=async v=>{starts.push(v.id);c.recover(v,'error');return false};
 c.requestFirstJourney(p,true);await run();assert.equal(p.getDynamicProperty(faults),1);
 await run();await run();await run(800);
 assert.equal(starts.length,2);assert.equal(rescue.length,1);assert.equal(pending(),0);
 assert.equal(p.getDynamicProperty(introStage),'film');assert.equal(messages.length,1);assert.match(messages[0],/warland:pasado/);
 world.afterEvents.playerSpawn.fn({player:p,initialSpawn:false});await run();assert.equal(pending(),0);
 c.startPastFilm=async v=>{starts.push(v.id);return true};
 c.recover(p,'continue');c.recover(p,'continue');await run();await run();
 assert.equal(starts.length,3);assert.equal(p.getDynamicProperty(faults),undefined);assert.equal(pending(),0);
});
test('Cancellation even inside preload pauses until one explicit continuation, without spending budget',async()=>{
 const {c,p,run,starts,messages,pending,world}=introFixture();
 c.startPastFilm=async v=>{starts.push(v.id);c.recover(v,'cancelled');return false};
 c.requestFirstJourney(p,true);await run();await run();
 assert.match(messages[0],/en pausa/);assert.equal(p.getDynamicProperty(faults),undefined);
 world.afterEvents.playerSpawn.fn({player:p,initialSpawn:false});await run();
 assert.equal(starts.length,1);assert.equal(pending(),0);
 c.startPastFilm=async v=>{starts.push(v.id);return true};c.recover(p,'continue');await run();
 assert.equal(starts.length,2);assert.equal(pending(),0);
});
test('A foreign death defers the next attempt and a successful film clears the first error',async()=>{
 const {c,p,run,starts,props,pending}=introFixture();
 c.requestFirstJourney(p,true);await run();c.recover(p,'error');
 props.set('warland:heart_overlay_v1',true);await run();await run();
 assert.equal(starts.length,1);assert.equal(p.getDynamicProperty(faults),1);
 props.delete('warland:heart_overlay_v1');await run();c.recover(p,'finished');await run();
 assert.equal(starts.length,2);assert.equal(p.getDynamicProperty(faults),undefined);assert.equal(pending(),0);
});
test('Cave landing checks both head and feet and refuses a non-solid floor or unavailable chunks',()=>{
 const c=vm.createContext({});
 vm.runInContext(src('past-travel'),c);
 const at={x:353.5,y:63,z:-741.5},testWith=f=>c.safeLanding({getBlock:({y})=>f(y)},at);
 const block=y=>y===62?{isSolid:true,typeId:'minecraft:stone'}:{isAir:true,typeId:'minecraft:air'};
 assert.equal(testWith(block),true);
 for(const y of [63,64]){
  assert.equal(testWith(v=>v===y?{...block(v),isWaterlogged:true}:block(v)),false);
  assert.equal(testWith(v=>v===y?{typeId:'minecraft:water',isLiquid:true}:block(v)),false);
 }
 assert.equal(testWith(v=>({...block(v),isSolid:false})),false);
 assert.equal(testWith(()=>{throw Error('unloaded')}),false);
});

test('Slow terrain twice and a busy transfer never spend a camera retry or skip the story',async()=>{
 const {c,p,run,starts,rescue,pending}=introFixture();
 c.startPastFilm=async v=>{
  starts.push(v.id);
  if(starts.length===1)throw Error('region timeout');
  if(starts.length===2){c.recover(v,'loading');return false}
  if(starts.length===3)return false;
  return true;
 };
 c.requestFirstJourney(p,true);await run();
 await run(39);assert.equal(starts.length,1);await run(1);
 await run(79);assert.equal(starts.length,2);await run(1);
 await run(159);assert.equal(starts.length,3);await run(1);
 assert.equal(starts.length,4);assert.equal(pending(),0);
 assert.equal(p.getDynamicProperty(faults),undefined);assert.equal(p.getDynamicProperty(introStage),'film');assert.equal(rescue.length,0);
});
test('Permanent load delay eventually pauses with the checkpoint untouched and only a manual retry',async()=>{
 const {c,p,run,starts,rescue,pending,messages}=introFixture();
 c.inPast=()=>false;
 let trips=0,back=0;
 c.enterPast=async()=>{trips++;return false};
 c.recoverFirstOrigin=()=>{back++};
 c.requestFirstJourney(p,true);
 for(let i=0;i<10;i++)await run(300);
 assert.equal(pending(),0);assert.equal(trips,4);assert.equal(back,1);
 assert.equal(messages.length,1);assert.match(messages[0],/warland:pasado/);
 assert.equal(p.getDynamicProperty(faults),undefined);assert.equal(p.getDynamicProperty(introStage),'film');assert.equal(rescue.length,0);
 c.inPast=()=>true;c.recover(p,'continue');await run();
 assert.equal(starts.length,1);
});
test('Delayed access to a dry recovery does not unlock the bridge or force another camera',async()=>{
 const {c,p,run,starts,pending,messages}=introFixture();
 p.setDynamicProperty(faults,2);let calls=0;
 c.recoverFirstGuide=async v=>{if(++calls<3)return 'waiting';v.setDynamicProperty(introStage,'guide');return true};
 c.requestFirstJourney(p,true);await run();await run(40);assert.equal(pending(),1);
 assert.equal(p.getDynamicProperty(introStage),'film');assert.equal(starts.length,0);await run(80);
 assert.equal(calls,3);assert.equal(pending(),0);assert.equal(messages.length,0);assert.equal(p.getDynamicProperty(faults),undefined);
});

test('Health captions follow the ledger for simultaneous deaths, native respawn and either event order',()=>{
 const {c,world,system,player}=fixture(),a=player('Uno'),b=player('Dos'),e=player('Público');
 for(const p of [a,b,e]){
  p.addTag=tag=>p.tags.add(tag);p.removeTag=tag=>p.tags.delete(tag);p.location={x:0,y:64,z:0};
  p.onScreenDisplay.setTitle=(key,opts)=>p.titles.push([key,opts.subtitle]);
 }
 Object.assign(c,{GameMode:{Adventure:'adventure',Survival:'survival',Creative:'creative'}});
 vm.runInContext(src('heart-death')+'\nloaded=true;',c);
 c.playerDied(a);c.recordHeartLoss(a,{lostHealth:1});c.recordHeartLoss(b,{lostHealth:0});c.playerDied(b);
 assert.equal(c.heartDebug().active.caption,'Uno perdió medio corazón');
 system.currentTick++;system.loop();assert.equal(e.titles.at(-1)[1],'Uno perdió medio corazón');
 for(let i=0;i<59;i++){system.currentTick++;system.loop()}
 assert.equal(c.heartDebug().active.caption,'Dos ha muerto');
 assert.equal(e.titles.at(-1)[1],'Dos ha muerto');assert.equal(e.audio.length,2);
 assert.equal(e.titles.some(([,label])=>label==='Dos perdió un corazón'),false);
 for(let i=0;i<60;i++){system.currentTick++;system.loop()}
 c.playerDied(e);c.recordHeartLoss(e,{lostHealth:2});assert.equal(c.heartDebug().active.caption,'Público perdió un corazón');
});
test('Insurance and health receipts survive a disconnect, stay private, wait for the end of the scene and deliver once',()=>{
 const {c,world,system,player}=fixture(),a=player('Uno'),b=player('Dos'),sent=[];
 a.removeTag=tag=>a.tags.delete(tag);a.tags.add('warland_lobby_cinematic');
 c.notifyPlayer=(p,text)=>sent.push([p.id,text]);vm.runInContext(src('heart-death')+'\nloaded=true;',c);
 c.queueHeartNotice(a,'insurance','Seguro consumido.');c.queueHeartNotice(a,'health','Has perdido medio corazón.');
 const step=()=>{system.currentTick++;system.loop()};
 a.setDynamicProperty('warland:heart_death_v1','persisted');step();assert.equal(sent.length,0);
 world.afterEvents.playerLeave.fn({playerId:a.id});
 a.setDynamicProperty('warland:heart_death_v1',undefined);c.playerRespawned(a,true);
 step();assert.equal(sent.length,0);a.tags.clear();
 vm.runInContext("queue.push({id:'Dos',name:'Dos'});startNext()",c);
 for(let i=0;i<60;i++)step();assert.equal(sent.length,0);step();step();
 assert.deepEqual(sent,[['Uno','Seguro consumido.'],['Uno','Has perdido medio corazón.']]);
 assert.equal(a.getDynamicProperty('warland:death_notices_v1'),undefined);
 assert.equal(b.getDynamicProperty('warland:death_notices_v1'),undefined);
});

function quickRespawn(){
 const {c,player,system,world}=fixture(),a=player('Eco'),b=player('Otro'),sent=[],modes=[],at=[],pos=x=>({x,y:64,z:0});
 world.getDimension=id=>({id});
 for(const p of [a,b])Object.assign(p,{
  location:pos(1),addTag:t=>p.tags.add(t),removeTag:t=>p.tags.delete(t),
  setGameMode:m=>{if(p===a)modes.push(m)},teleport:pt=>{if(p===a)at.push(pt.x)},getSpawnPoint(){},
 });
 Object.assign(c,{GameMode:{Adventure:'adventure',Survival:'survival',Creative:'creative',Spectator:'spectator'},notifyPlayer:(p,text)=>sent.push([p.id,text])});
 vm.runInContext(src('heart-death')+'\nloaded=true;',c);
 return {a,b,c,modes,at,sent,steps:n=>{while(n--){system.currentTick++;system.loop()}}};
}
for(const before of [false,true])for(const delay of [false,true]){
 test('Double respawn preserves both losses, the latest spawn and original mode. First callback health='+before+' queued='+delay,()=>{
  const {a,b,c,modes,at,sent,steps}=quickRespawn();
  if(delay){c.playerDied(b);c.recordHeartLoss(b,{lostHealth:0})}
  c.playerDied(a);c.recordHeartLoss(a,{lostHealth:2});
  c.playerDied(a); // duplicate dispatch of the same death
  c.queueHeartNotice(a,'health','1 de vida · pérdida 2');c.queueHeartNotice(a,'insurance','Seguro consumido.');
  c.playerRespawned(a,false);steps(1);
  if(before)c.recordHeartLoss(a,{lostHealth:0});
  c.playerDied(a);
  if(!before)c.recordHeartLoss(a,{lostHealth:0});
  c.queueHeartNotice(a,'health','1 de vida · mínimo');
  assert.equal(c.heartDebug().queued,delay?2:1);
  a.location={x:11,y:64,z:0};c.playerRespawned(a,false);steps(1);
  assert.equal(modes.length,0);
  steps(delay?58:0);
  assert.equal(c.heartDebug().active.caption,'Eco perdió un corazón');
  steps(delay?60:58);
  assert.equal(c.heartDebug().active.caption,'Eco ha muerto');
  steps(119);assert.equal(sent.length,0);assert.equal(modes.at(-1),'spectator');
  steps(3);assert.equal(modes.at(-1),'adventure');assert.equal(at.at(-1),11);
  assert.equal(a.getDynamicProperty('warland:heart_death_v1'),undefined);
  assert.deepEqual(sent,[['Eco','Seguro consumido.'],['Eco','1 de vida · pérdida 2'],['Eco','1 de vida · mínimo']]);
  assert.equal(a.audio.length,delay?3:2);
 });
}
test('A failed native health sync cannot attach a stale receipt to a later purchase',()=>{
 const {c,system,world}=fixture(),messages=[],audit=[],calls=[],timers=[];
 c.Player=class{};const p=Object.assign(new c.Player(),{id:'x',name:'X',getComponent(){return hp},triggerEvent:t=>calls.push(t)});
 const hp={effectiveMax:20,currentValue:1,setCurrentValue:n=>hp.currentValue=n},a={maximumHealth:2,insurance:false};
 world.beforeEvents=hooks();system.run=system.runTimeout=fn=>timers.push(fn);
 const flush=()=>{let n=0;while(timers.length){assert.ok(n++<20);timers.shift()()}};
 vm.runInContext(src('warland3/domain')+'\n'+src('warland3/health'),c);
 const health=c.registerPlayerHealth({ensure:()=>p,ready:()=>true,season:()=>({firstMandateAt:1}),repo:{mutate:(_,f)=>f(a),get:()=>a},
  message:(_,t)=>messages.push(t),audit:k=>audit.push(k)});
 world.afterEvents.entityDie.fn({deadEntity:p});world.afterEvents.entityDie.fn({deadEntity:p});
 world.afterEvents.playerSpawn.fn({player:p,initialSpawn:false});flush();
 assert.equal(a.maximumHealth,1);assert.equal(calls.length,3);assert.ok(audit.includes('health_apply_failed'));
 assert.equal(messages.length,1);assert.match(messages[0],/Has perdido medio corazón/);
 hp.effectiveMax=a.maximumHealth=3;health.restore(p,true,2);flush();
 assert.equal(messages.length,1);assert.equal(audit.at(-1),'health_applied');
});

test('Pending film or guide remains paused after return, respawn and reconnect, and resumes on one explicit tap',async()=>{
 for(const stage of ['film','guide',undefined]){
  const {c,p,run,world,pending,starts}=introFixture(),flag='warland:journey_paused_v1',trips=[];
  p.setDynamicProperty(introStage,stage);p.setDynamicProperty('warland:past_bridge_seen_v1',true);
  c.inPast=()=>false;c.away=()=>false;
  c.enterPast=async(v,normal,preserve)=>{trips.push([normal,preserve]);return true};
  c.requestFirstJourney(p,true);c.recover(p,'returned');
  assert.equal(p.getDynamicProperty(flag),true);assert.equal(pending(),0);
  world.afterEvents.playerSpawn.fn({player:p,initialSpawn:false});await run(200);
  world.afterEvents.playerLeave.fn({playerId:p.id});c.requestFirstJourney(p,true);await run(200);
  assert.equal(pending(),0);assert.equal(trips.length,0);assert.equal(p.getDynamicProperty(introStage),stage);
  c.recover(p,'continue');c.recover(p,'continue');assert.equal(pending(),1);
  if(stage!==undefined){
   await run(100);assert.deepEqual(trips,[[false,true]]);
   assert.equal(starts.length,stage==='film'?1:0);
   assert.equal(p.getDynamicProperty('warland:past_bridge_seen_v1'),true);
  }else assert.ok(vm.runInContext('pending.values().next().value.notice',c));
 }
});
test('A paused visitor cannot record the market island as a return to the ordinary world',()=>{
 const {c,p,pending,messages}=introFixture();
 c.PAST.dimension='past';p.dimension.id='past';c.inPast=()=>false;c.waitingInPast=()=>false;
 c.recover(p,'returned');c.recover(p,'continue');
 assert.equal(pending(),0);assert.equal(p.getDynamicProperty('warland:journey_paused_v1'),true);
 assert.match(messages.at(-1),/lobby/);
});

test('While paused the normal menu and mission shortcut both lead to one continuation. Stale dialogs do not launch anything',async()=>{
 for(const entry of ['profile','main']){
  const first='warland:first_journey_v1',pause='warland:journey_paused_v1';
  const {c,p,world}=introFixture(),calls=[],buttons=[],messages=[];
  c.registerMenuInput=()=>{};c.operator=()=>false;c.system.beforeEvents=hooks();
  c.ItemLockMode={inventory:1};c.ItemStack=class{constructor(typeId){this.typeId=typeId}};
  const items=[{typeId:'minecraft:diamond'},undefined,{typeId:'minecraft:apple'}];
  const inv={size:3,getItem:i=>items[i],setItem:(i,value)=>items[i]=value};
  p.getComponent=id=>id==='minecraft:inventory'?{container:inv}:{currentValue:20};
  c.FormCancelationReason={UserBusy:'busy'};
  let stale=false;
  c.ActionFormData=class{
   title(){return this}
   button(t){buttons.push(t);return this}
   async show(){if(stale)p.setDynamicProperty(first,'complete');return {selection:0,canceled:false}}
  };
  c.continueFirstJourney=v=>calls.push(v.id);
  const def=src('inventory-menu');
  const menu=vm.runInContext('(()=>{'+def+'\nreturn createInventoryMenu})()',c)({ready:()=>true,message:(_,t)=>messages.push(t),w3:{ensure(){throw Error('regular path opened')}}});
  p.setDynamicProperty(first,'guide');menu.giveItems(p);await menu.open(p,entry);
  assert.equal(items[1],undefined);assert.equal(messages.length,1);assert.match(messages[0],/introducción/);
  p.setDynamicProperty(pause,true);menu.giveItems(p);await menu.open(p,entry);
  assert.equal(items[1]?.typeId,'warland:administracion');assert.deepEqual(calls,[p.id]);assert.deepEqual(buttons,['Continuar el recorrido']);
  assert.equal(items[0].typeId,'minecraft:diamond');assert.equal(items[2].typeId,'minecraft:apple');
  stale=true;p.setDynamicProperty(first,'film');await menu.open(p,entry);
  assert.deepEqual(calls,[p.id]);assert.deepEqual(buttons,['Continuar el recorrido','Continuar la introducción']);
  assert.equal(messages.length,1);
 }
});

test('Leaving in a retry gap pauses the route, but an active death or normal lobby arrival does not',async()=>{
 for(const state of ['outside','death','arrival']){
  const {c,p,world,run,pending,starts,messages}=introFixture();
  c.PAST.dimension='past';p.dimension.id='overworld';
  c.requestFirstJourney(p,true);
  if(state==='death')p.setDynamicProperty('warland:heart_death_v1','active');
  if(state==='arrival')p.tags.add('warland_lobby_arrival');
  world.afterEvents.playerDimensionChange.fn({player:p,fromDimension:{id:'past'}});
  await run(200);
  assert.equal(pending(),state==='outside'?0:1);
  assert.equal(messages.filter(t=>t.includes('/warland:pasado')).length,state==='outside'?1:0);
  assert.equal(p.getDynamicProperty('warland:journey_paused_v1')===true,state==='outside');
  assert.equal(starts.length,0);
 }
});
test('Paused walk keeps its status when beta is disabled, and never enqueues two continuations',()=>{
 const {c,p,props,messages,pending}=introFixture();
 const flag='warland:journey_paused_v1',beta='warland:beta_fresh_start_v1';
 c.recover(p,'returned');props.delete(beta);c.recover(p,'continue');
 assert.match(messages.at(-1),/desactivada/);assert.equal(p.getDynamicProperty(flag),true);assert.equal(pending(),0);
 props.set(beta,true);c.recover(p,'continue');c.recover(p,'continue');
 assert.match(messages.at(-1),/transición/);assert.equal(pending(),1);
});

test('PZ-8 · la pausa no se toca durante el regreso ni se bloquea al resto',()=>{
 const {c,p,messages,pending}=introFixture();c.recover(p,'returned');
 c.originReturnState=()=>false;
 assert.equal(c.continueFirstJourney(p),false);assert.equal(pending(),0);
 assert.equal(p.getDynamicProperty('warland:journey_paused_v1'),true);assert.match(messages.at(-1),/transición/);
 c.originReturnState=()=>1;
 assert.equal(c.continueFirstJourney(p),true);assert.equal(pending(),1);
});
test('PZ-8 · Bitácora retira Continuar durante regreso y descarta respuesta anterior',async()=>{
 for(const mode of ['during','after','retry','ready']){
  const {c,p}=introFixture(),calls=[],messages=[];let stamp=mode==='during'?false:{},shown=0;
  c.recover(p,'returned');c.originReturnState=()=>stamp;
  c.registerMenuInput=()=>{};c.operator=()=>false;c.system.beforeEvents=hooks();
  c.system.runTimeout=f=>f();c.FormCancelationReason={UserBusy:'busy'};
  c.ActionFormData=class{
   title(){return this}
   button(){return this}
   async show(){
    shown++;if(mode==='after'||mode==='retry')stamp={};
    if(mode==='retry'&&shown===1)return {canceled:true,cancelationReason:'busy'};
    return {selection:0,canceled:false}
   }
  };
  c.continueFirstJourney=v=>calls.push(v.id);
  const menu=vm.runInContext('(()=>{'+src('inventory-menu')+'\nreturn createInventoryMenu})()',c)({ready:()=>true,message:(_,t)=>messages.push(t)});
  await menu.open(p,'main');
  assert.equal(shown,mode==='during'?0:1,mode);
  if(mode==='during')assert.match(messages[0],/regres/i);
  assert.equal(calls.length,mode==='ready'?1:0,mode);
 }
});
