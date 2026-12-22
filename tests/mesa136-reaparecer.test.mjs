import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';
const src=name=>readFileSync('packs/behavior_packs/WARLAND_BP/scripts/'+name+'.js','utf8').replace(/^import .*;\r?\n/gm,'').replace(/\bexport /g,'');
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

const marker='warland:journey_paused_v1';
function start(){
 const x=introFixture(),{p,c,world,system}=x;
 c.PAST.dimension='past';p.typeId='minecraft:player';p.dimension.id='past';
 c.requestFirstJourney(p,true);
 const hooks=world.afterEvents;
 return {...x,
  die(){p.dimension.id='past';hooks.entityDie.fn?.({deadEntity:p})},
  spawn(initialSpawn=false){hooks.playerSpawn.fn({player:p,initialSpawn})},
  cross(){p.dimension.id='overworld';hooks.playerDimensionChange.fn({player:p,fromDimension:{id:'past'}})},
  time(n){system.currentTick+=n},
  assertPaused(yes){
   assert.equal(p.getDynamicProperty(marker)===true,yes);
   assert.equal(x.pending(),yes?0:1);assert.equal(x.messages.filter(t=>t.includes('/warland:pasado')).length,yes?1:0);
   assert.equal(p.getDynamicProperty(introStage),'film');
  }
 };
}
for(const order of ['first_spawn','first_dimension','delayed_spawn','two_deaths','duplicate_death','duplicate_spawn']){
 test('PZ-2c · cruce sin marca de corazón en '+order,()=>{
  const h=start();h.die();
  if(order==='duplicate_death')h.die();
  h.time(order==='delayed_spawn'?700:3);
  if(order==='first_dimension'){h.cross();h.spawn()}
  else{
   h.spawn();
   if(order==='two_deaths'){h.time(5);h.die();h.time(3);h.spawn()}
   if(order==='duplicate_spawn')h.spawn();
   h.cross();
  }
  h.assertPaused(false);
 });
}
test('PZ-2c · segunda salida voluntaria tras el cruce de recuperación',()=>{
 const h=start();h.die();h.spawn();h.cross();h.assertPaused(false);h.time(2);h.cross();h.assertPaused(true);
});
test('PZ-2c · muerte y reaparición en El Pasado no excusan una salida voluntaria posterior',()=>{
 const h=start();h.die();h.time(30);h.spawn();h.time(4);h.cross();h.assertPaused(true);
});
test('PZ-2c · la reconexión no reutiliza la muerte anterior',()=>{
 const h=start();h.die();h.world.afterEvents.playerLeave.fn({playerId:h.p.id});h.spawn(true);h.c.requestFirstJourney(h.p,true);h.cross();h.assertPaused(true);
});
test('PZ-2c · la muerte ajena no otorga inmunidad a un traslado manual',()=>{
 const h=start();h.world.afterEvents.entityDie.fn?.({deadEntity:{id:'other',getDynamicProperty:()=>undefined,isValid:true,typeId:'minecraft:player',dimension:{id:'past'}}});h.cross();h.assertPaused(true);
});
test('PZ-2c · con salida explícita de la intro se respeta la decisión',()=>{
 const h=start();h.die();h.spawn();h.c.recover(h.p,'exit');h.assertPaused(true);
});
test('PZ-2c · los traslados del lobby siguen sin pausar',()=>{
 const h=start();h.p.tags.add('warland_lobby_arrival');h.cross();h.assertPaused(false);
});

test('PZ-2c · la notificación de cruce llega al tick siguiente, como en el servidor',()=>{
 const h=start();h.die();h.time(25);h.spawn();h.time(1);h.cross();h.assertPaused(false);
});
test('PZ-2c · una segunda señal de reaparición no alarga el permiso de cruce',()=>{
 const h=start();h.die();h.spawn();h.time(3);h.spawn();h.cross();h.assertPaused(true);
});
test('PZ-2c · una muerte en otra dimensión no protege la salida voluntaria',()=>{
 const h=start();h.p.dimension.id='overworld';h.world.afterEvents.entityDie.fn?.({deadEntity:h.p});h.spawn();h.cross();h.assertPaused(true);
});
