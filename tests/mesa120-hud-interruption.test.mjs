import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=file=>fs.readFileSync('packs/behavior_packs/WARLAND_BP/scripts/'+file+'.js','utf8').replace(/^import .*$/gm,'').replace(/\bexport /g,'');
function setup(){
 const system={currentTick:0,heart:false},busy=new Set();
 const c=vm.createContext({system,world:{getDynamicProperty:k=>k==='warland:heart_overlay_v1'&&system.heart},combatVisualActive:id=>busy.has(id)});
 vm.runInContext(source('hud-timing')+'\n'+source('discovery-hud'),c);
 const tick=t=>{system.currentTick=t;c.updateDiscoveries()};
 function make(id){
  const props=new Map(),tx=[],audio=[],writes=[];
  const player={id,props,tx,audio,writes,isValid:true,health:20,getComponent:()=>({currentValue:player.health}),hasTag:()=>player.film,
   getDynamicProperty:k=>props.get(k),setDynamicProperty:(k,v)=>{writes.push(k);props.set(k,v)},
   onScreenDisplay:{setTitle(text){if(player.fail)throw Error('HUD unavailable');tx.push([system.currentTick,text])}},
   playSound:s=>audio.push(s)};
  return player;
 }
 return {c,tick,make,busy,system};
}
for(const gate of ['heart','devour','dead','film','pendingDeath']){
 test('A badge obscured by '+gate+' recovers only the unseen interval, preserving order and one sound per discovery',()=>{
  const {c,tick,make,system}=setup(),a=make('a'),b=make('b');
  c.enqueueDiscovery(a,'warland:impostor','Impostor');
  c.enqueueDiscovery(a,'warland:candil','Candil');
  c.enqueueDiscovery(b,'warland:candil','Candil');
  tick(2);
  const toggle=value=>{
   if(gate==='heart')system.heart=value;
   if(gate==='film')a.film=value;
   if(gate==='dead')a.health=value?0:20;
   if(gate==='devour')a.props.set('warland:devour_recovery',value?'active':undefined);
   if(gate==='pendingDeath')a.props.set('warland:heart_death_v1',value?'waiting':undefined);
  };
  toggle(true);
  for(let t=18;t<120;t+=2)tick(t);
  assert.deepEqual(a.tx,[[2,'WL_BADGE|Impostor']]);
  if(gate!=='heart')assert.deepEqual(b.tx.at(-1),[78,'WL_BADGE|OFF']);
  toggle(false);tick(120);
  assert.equal(c.discoveryStatus('a')?.until,180);
  assert.equal(a.audio.length,1);assert.equal(a.writes.filter(k=>k==='warland:discovery_medals_1').length,1);
  assert.deepEqual(a.writes.filter(k=>k==='warland:discovery_resume_v1'),['warland:discovery_resume_v1','warland:discovery_resume_v1']);
  assert.equal(c.discoveryStatus('a')?.current,'warland:impostor');
  c.enqueueDiscovery(a,'warland:impostor','Impostor');
  tick(178);assert.equal(c.discoveryStatus('a').current,'warland:impostor');
  tick(180);tick(186);tick(262);
  assert.deepEqual(a.tx.slice(-3),[[180,'WL_BADGE|OFF'],[186,'WL_BADGE|Candil'],[262,'WL_BADGE|OFF']]);
  assert.equal(a.audio.length,2);assert.equal(a.writes.filter(k=>k==='warland:discovery_medals_1').length,2);
  assert.equal(c.discoveryStatus('a'),undefined);
 });
}
test('Two interruptions and a failed restore keep the preview private and never steal a combat packet',()=>{
 const {c,tick,make,busy}=setup(),a=make('a');
 c.enqueueDiscovery(a,'a','Aullador',true);tick(2);a.film=true;tick(12);a.film=false;
 busy.add(a.id);tick(30);busy.delete(a.id);a.fail=true;tick(46);
 a.fail=false;tick(80);assert.equal(c.discoveryStatus('a')?.until,146);
 a.health=0;tick(96);a.health=20;tick(130);assert.equal(c.discoveryStatus('a')?.until,180);
 tick(180);assert.equal(c.discoveryStatus('a'),undefined);
 assert.deepEqual(a.tx,[[2,'WL_BADGE|Aullador'],[80,'WL_BADGE|Aullador'],[130,'WL_BADGE|Aullador'],[180,'WL_BADGE|OFF']]);
 assert.equal(a.audio.length,1);assert.equal(a.writes.length,0);
});
test('An already completed discovery is not replayed when a cinematic only covers its OFF tick',()=>{
 const {c,tick,make}=setup(),a=make('a');
 c.enqueueDiscovery(a,'a','Candil');tick(2);a.film=true;tick(78);a.film=false;tick(180);
 assert.equal(c.discoveryStatus('a'),undefined);
 assert.deepEqual(a.tx,[[2,'WL_BADGE|Candil'],[180,'WL_BADGE|OFF']]);
});

test('A five tick dimension refresh restores the outstanding badge once, without a second receipt',()=>{
 const {c,make,tick,system}=setup(),a=make('a');
 c.enqueueDiscovery(a,'x','Candil');tick(2);
 system.currentTick=22;c.switchDiscoveryDimension(a);
 tick(26);assert.equal(a.tx.length,1);tick(28);assert.equal(c.discoveryStatus('a').until,84);
 tick(84);assert.equal(a.audio.length,1);assert.equal(c.discoveryStatus('a'),undefined);
});
test('Rejoining while covered preserves a real receipt, without persisting previews or trusting bad data',()=>{
 const {c,make,tick,system}=setup(),a=make('a'),key='warland:discovery_resume_v1';
 c.enqueueDiscovery(a,'warland:impostor','Impostor');tick(2);system.heart=true;tick(20);
 c.leaveDiscovery(a.id);c.resumeDiscovery(a);tick(44);assert.equal(a.tx.length,1);
 system.heart=false;tick(46);assert.equal(c.discoveryStatus('a').until,104);assert.equal(a.props.get(key),undefined);tick(104);
 assert.equal(a.audio.length,1);assert.equal(a.writes.filter(k=>k==='warland:discovery_medals_1').length,1);
 for(const raw of ['{','["fake","Fake",65]','["warland:impostor","Impostor",999]']){
  a.props.set(key,raw);c.resumeDiscovery(a);assert.equal(a.props.get(key),undefined);assert.equal(c.discoveryStatus('a'),undefined);
 }
 c.enqueueDiscovery(a,'x','Candil',true);tick(120);system.heart=true;tick(130);assert.equal(a.props.get(key),undefined);
});
test('Arcade panel interrupts a badge and the final four ticks do not flash again',()=>{
 const {c,make,tick}=setup(),a=make('a');
 c.enqueueDiscovery(a,'a','Candil');tick(2);
 const panels=vm.runInContext('roomPanels',c);panels.set('a',{});tick(74);tick(120);panels.clear();tick(122);
 assert.deepEqual(a.tx,[[2,'WL_BADGE|Candil'],[122,'WL_BADGE|OFF']]);assert.equal(c.discoveryStatus('a'),undefined);
});
