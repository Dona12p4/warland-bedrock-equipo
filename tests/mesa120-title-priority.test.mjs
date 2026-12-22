import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
function source(name,pack='WARLAND'){
 return fs.readFileSync('packs/behavior_packs/'+pack+'_BP/scripts/'+name+'.js','utf8').replace(/^import .*$/gm,'').replace(/\bexport /g,'');
}
function lab(){
 const tasks=[],listeners={},tx=[],flags=new Set(),day=new Date(Date.now()-18000000).toISOString().slice(0,10);
 const mission={progress:61000},system={currentTick:100,runInterval(){},runTimeout(f,n){tasks.push({f,t:this.currentTick+n})}};
 const p={id:'p',isValid:true,dimension:{id:'one'},getGameMode:()=>1,getComponent:()=>({currentValue:20}),hasTag:k=>flags.has(k),
  getDynamicProperty:k=>k==='warland:book_pin'?day+':easy':flags.has(k),
  onScreenDisplay:{setTitle:s=>tx.push([system.currentTick,s])}};
 const world={getAllPlayers:()=>[p],getDynamicProperty:k=>flags.has(k),scoreboard:{getObjectiveAtDisplaySlot(){}},
  afterEvents:new Proxy({},{get(_,k){return {subscribe:f=>(listeners[k]??=[]).push(f)}}})};
 const c=vm.createContext({world,system,GameMode:{Survival:1},DisplaySlotId:{Sidebar:0},chargeAt:t=>Math.min(t/12,1),creatures:{sample:{name:'Jefe'}},trialCombat:{openingMultiplier:1}});
 for(const k of ['hud-timing','java-combat-visuals','eclipse-hud','personal-hud'])vm.runInContext(source(k),c);
 vm.runInContext(source('bedrock/TrialSignals','WARLAND_Venue'),c);
 c.registerPhaseTitle(c.showBossPhase);
 const {update}=c.registerPersonalHud(()=>({days:{[day]:{easy:mission}},balance:14}));
 const combat=c.createCombatVisuals();
 const phase=()=>c.trialSignals({dimension:{getPlayers:()=>[p]},location:{}},'sample',[],'phase',{},system.currentTick);
 function tick(n){system.currentTick=n;for(const task of tasks)if(task.t===n)task.f()}
 const attack=Object.freeze({s:Object.freeze({lastReset:99,last:99}),weapon:{speed:1.6}});
 return {tx,p,system,flags,c,tick,phase,mission,update,attack,swing:()=>combat.update(p,attack,true),listeners};
}
test('Phase II lasts 31 ticks despite changing mission, combat and arcade packets',()=>{
 const {tx,p,c,tick,phase,mission,update,attack,swing}=lab();
 update();tick(101);phase();
 for(let i=101;i<=131;i++){
  tick(i);swing();if(i===120)mission.progress+=1000;if(i%5===0)update();c.panel(p,'sala','abierto');
  assert.ok(c.phaseSlot('p',i));assert.ok(!c.phaseSlot('q',i));
 }
 assert.equal(tx.length,2);assert.deepEqual(tx[1],[101,'§6FASE II']);
 tick(132);swing();assert.equal(c.phaseSlot('p',132),false);
 tick(135);update();tick(140);update();
 assert.equal(tx.length,3);assert.match(tx.at(-1)[1],/1:02\/10:00/);assert.equal(attack.s.lastReset,99);
});
test('Heart, film, room and devour remain higher priority and an attack cannot break capture',()=>{
 const {c,p,phase,tx,flags,swing}=lab();
 for(const flag of ['warland:heart_overlay_v1','warland_past_film','warland:devour_recovery','warland:heart_death_v1']){
  flags.add(flag);phase();if(flag==='warland:devour_recovery')swing();flags.delete(flag);
 }
 assert.equal(tx.length,0);c.panel(p,'sala','panel');phase();assert.deepEqual(tx,[[100,'WL_SALA4|panel']]);
 c.releasePanel(p);swing();assert.match(tx.at(-1)[1],/^WL_ATK/);
});
test('Opening or closing badge has its packet before phase, player leave clears the reservation',()=>{
 for(const edge of [100,24]){
  const {p,c,tx,phase,tick,listeners}=lab();
  c.planBadge(p.id,edge,edge+76);phase();assert.equal(tx.length,0);tick(104);assert.deepEqual(tx,[[104,'§6FASE II']]);
  for(const f of listeners.playerLeave)f({playerId:p.id});
  assert.equal(c.phaseSlot(p.id,105),false);
 }
 const {p,c,tx,phase,tick}=lab();c.planBadge(p.id,100,176);phase();p.dimension.id='two';tick(104);assert.equal(tx.length,0);
});
test('Heart overlay allows the full market countdown without portal refresh or blank exit',()=>{
 const {system,p,tx,flags}=lab(),trips=[];
 const code=source('lobby-gates','WARLAND_Lobby'),inside=new Map(),g={key:'tienda'};
 const c=vm.createContext({system,inside,funTravel:undefined,MARKET_HOLD:40,world:{getDynamicProperty:k=>flags.has(k)},
  marketGate:(player,back,leave,active)=>{assert.ok(active());trips.push(system.currentTick);leave()}});
 vm.runInContext(code.slice(code.indexOf("const tag='warland_lobby_gate'"),code.indexOf('world.afterEvents.playerLeave')),c);
 Object.assign(p,{addTag:k=>flags.add(k),removeTag:k=>flags.delete(k),getEffect(){},addEffect(){},playSound(){},spawnParticle(){},getHeadLocation(){},runCommand(){}});
 c.contact(p,g);flags.add('warland:heart_overlay_v1');
 for(let t=102;t<=140;t+=2){system.currentTick=t;c.contact(p,g)}
 assert.equal(inside.size,0);assert.deepEqual(trips,[140]);assert.deepEqual(tx,[[100,'WL_GATE|tienda0']]);
 system.currentTick=180;c.contact(p,g);flags.clear();system.currentTick=192;c.contact(p,g);
 assert.deepEqual(tx[1],[192,'WL_GATE|tienda1']);
});

test('A second queued badge cannot take the same tick as a deferred boss phase in either callback order',()=>{
 for(const first of [false,true]){
  const {p,c,phase,tick,tx,system}=lab();
  c.planBadge(p.id,100,100);phase();
  const badge=()=>{if(!c.phaseSlot(p.id,104)){tx.push([104,'badge']);c.planBadge(p.id,104,180)}};
  system.currentTick=104;
  if(first)badge();tick(104);if(!first)badge();
  assert.deepEqual(tx,[[104,'§6FASE II']]);assert(!c.phaseSlot(p.id,135));
 }
 const {p,c,phase,tick,tx,listeners}=lab();
 c.planBadge(p.id,100,100);phase();
 for(const f of listeners.playerLeave)f({playerId:p.id});
 tick(104);assert.equal(tx.length,0);
});

test('A badge due to close two ticks before the retry does not swallow the pending announcement',()=>{
 const {p,c,phase,tick,tx}=lab();
 c.planBadge(p.id,24,101);phase();
 tick(102);if(!c.phaseSlot(p.id,102))c.planBadge(p.id,102,102);
 tick(104);assert.deepEqual(tx,[[104,'§6FASE II']]);
});

test('The combat extension of a badge on the triggering tick cannot swallow the deferred title',()=>{
 const {p,c,phase,tick,tx,system}=lab();
 let fighting=false;
 c.combatVisualActive=()=>fighting;
 c.p=p;p.setDynamicProperty=()=>{};p.playSound=()=>{};
 vm.runInContext('(()=>{'+source('discovery-hud')+';globalThis.cards={updateDiscoveries,enqueueDiscovery}})()',c);
 c.cards.enqueueDiscovery(p,'first','Uno',true);c.cards.updateDiscoveries();
 // Simulate the final closing packet deferred by an occupied channel.
 fighting=true;system.currentTick=180;c.cards.updateDiscoveries();phase();
 tick(182);c.cards.updateDiscoveries();tick(184);
 assert.equal(tx.filter(([,s])=>s==='§6FASE II').length,1);
});

test('Arcade keeps its title through a swing and the initial meter cleanup, only for that player',()=>{
 for(const kind of ['rodillos','ruleta','memoria','reflejos','sala']){
  for(const first of ['swing','clear']){
   const {p,c,tx,tick,attack,swing,mission,update}=lab();
   const visual=c.createCombatVisuals(),other=[];
   const q={...p,id:'other',onScreenDisplay:{setTitle:t=>other.push(t)}};
   c.panel(p,kind,'credit');
   assert.match(tx[0][1],/^WL_SALA/);
   tick(102);
   visual.update(q,attack,true);
   assert.match(other[0],/^WL_ATK\|\d/);
   if(first==='swing')swing();
   else visual.update(p,attack,false);
   mission.progress+=1000;
   update();
   assert.equal(tx.length,1,kind+' '+first+' replaced the room');
   assert.equal(c.combatVisualActive(p.id),false);
   assert.equal(attack.s.lastReset,99);
   tick(103);
   c.releasePanel(p);
   assert.equal(tx.at(-1)[1],' ');
   assert.equal(vm.runInContext('inPanel',c)(p.id),false);
   swing();
   assert.equal(tx.at(-1)[1],'WL_ATK|'+Math.round(4/12*20)*5);
   tick(130);swing();update();
   assert.match(tx.at(-1)[1],/1:02\/10:00/);
  }
 }
});

function gateEffects(){
 const system={currentTick:100},inside=new Map(),flags=new Set();
 let effect;
 const p={id:'p',addTag:k=>flags.add(k),removeTag:k=>flags.delete(k),hasTag:k=>flags.has(k),getDynamicProperty(){},
  playSound(){},spawnParticle(){},getHeadLocation(){},runCommand(){},onScreenDisplay:{setTitle(){}},
  getEffect(){return effect&&effect.end>system.currentTick?{amplifier:effect.level,duration:effect.end-system.currentTick}:undefined},
  addEffect(name,duration,{amplifier}){assert.equal(name,'nausea');effect={end:system.currentTick+duration,level:amplifier}},
  removeEffect(name){assert.equal(name,'nausea');effect=undefined}};
 const code=source('lobby-gates','WARLAND_Lobby');
 const c=vm.createContext({system,inside,world:{getDynamicProperty(){}},MARKET_HOLD:40,marketGate:undefined,funTravel:undefined});
 vm.runInContext(code.slice(code.indexOf("const tag='warland_lobby_gate'"),code.indexOf('world.afterEvents.playerLeave')),c);
 return {enter:()=>c.contact(p,{key:'tienda'}),leave:()=>c.leave(p),at:t=>system.currentTick=t,
  apply:(end,level=0)=>effect={end,level},fx:()=>effect};
}
test('Gate nausea clears or refreshes only its own pulse',()=>{
 const g=gateEffects();g.enter();assert.deepEqual(g.fx(),{end:250,level:0});
 g.at(162);g.enter();assert.deepEqual(g.fx(),{end:312,level:0});
 g.at(165);g.leave();assert.equal(g.fx(),undefined);
 const other=gateEffects();other.apply(250);other.enter();other.leave();assert.equal(other.fx().end,250);
});
test('Gate nausea leaves external close renewals intact on departure',()=>{
 for(const extension of [1,2,3,4,30]){
  const g=gateEffects();g.enter();g.at(110);g.apply(250+extension);g.at(112);g.leave();
  assert.deepEqual(g.fx(),{end:250+extension,level:0});
 }
});
test('Gate nausea leaves next external level or expiry intact during a long charge',()=>{
 for(const [end,level] of [[251,0],[252,0],[253,0],[250,1]]){
  const g=gateEffects();g.enter();g.at(110);g.apply(end,level);g.at(164);g.enter();
  assert.deepEqual(g.fx(),{end,level});g.leave();assert.deepEqual(g.fx(),{end,level});
 }
});
