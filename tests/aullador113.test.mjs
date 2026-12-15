import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {entries} from '../packs/behavior_packs/WARLAND_BP/scripts/bitacora-guide.js';

const read=path=>fs.readFileSync(path,'utf8');
function testMob(){
 const src=read('packs/behavior_packs/WARLAND_GargantaAbierta_BP/scripts/main.js').split('system2.runInterval(')[0].replace(/^import .*$/gm,'');
 const entities=new Map(),hits=[];
 const ctx=vm.createContext({world2:{getEntity:id=>entities.get(id)},provokedTarget(){},registerRetaliation(){}});
 vm.runInContext(src,ctx);
 const dimension={id:'end',getBlockFromRay:()=>dimension.cover,getEntities:()=>[]};
 const e={id:'caller',dimension,location:{x:0,y:0,z:0},setRotation(){},getProperty(){return false},triggerEvent(){}};
 function entity(id,x){
  const p={typeId:'minecraft:player',isValid:true,id,dimension,location:{x,y:0,z:0},getHeadLocation(){return this.location},addTag(){},
   getGameMode(){return this.mode??'survival'},getComponent:()=>({currentValue:20}),applyDamage(n,src){hits.push([id,n,src.damagingEntity.id]);return true}};
  entities.set(id,p);return p;
 }
 const p=entity('victim',6),other=entity('witness',22);
 const step=t=>ctx.stepGarganta(e,[p,other],t);
 const s=step(0);
 assert.ok(ctx.beginScream(e,s,p,1));
 return {p,e,ctx,other,s,hits,step,dimension};
}
test('Directed pulse ignores distance and cover within the existing lock, one hit only',()=>{
 const {p,step,hits,dimension}=testMob();
 p.location.x=40;dimension.cover=true;
 step(39);assert.equal(hits.length,0);step(40);step(42);
 assert.deepEqual(hits,[['victim',12,'caller']]);
});
test('Local splash keeps range, line of sight, and never duplicates the primary hit',()=>{
 for(const [x,cover,count] of [[14,false,2],[14.01,false,1],[7,true,1]]){
  const {other,step,hits,dimension}=testMob();
  other.location.x=x;dimension.cover=cover;step(40);step(41);
  assert.equal(hits.length,count);
  assert.equal(hits.filter(r=>r[0]==='victim').length,1);
 }
});
test('A lost target cannot receive directed damage by reentering after lock loss',()=>{
 for(const change of [p=>p.location.x=40.1,p=>p.dimension={id:'nether'},p=>p.mode='spectator',p=>p.mode='creative',p=>p.isValid=false,p=>p.getComponent=()=>({currentValue:0})]){
  const {p,s,step,hits,dimension}=testMob();change(p);step(10);
  assert.equal(s.target,null);
  Object.assign(p,{dimension,isValid:true,mode:'survival',getComponent:()=>({currentValue:20})});p.location.x=24;
  step(40);assert.deepEqual(hits,[]);
 }
});
test('Called ally retains its own range until expiry, distant blocked hunt can scream',()=>{
 for(const expiry of [40,41]){
  const {s,p,ctx,e,step,hits}=testMob();
  s.calledUntil=expiry;p.location.x=64;step(40);assert.equal(hits.length,expiry===41?1:0);
  p.location.x=32;assert.equal(ctx.trackBlocked(s,e,p,50),false);assert.equal(ctx.trackBlocked(s,e,p,130),true);
 }
});
test('Wall guard distinguishes a sonic alarm from a melee hit and respects other cancellations',()=>{
 let guard;
 const ctx=vm.createContext({world:{beforeEvents:{entityHurt:{subscribe(fn){guard=fn}}}}});
 vm.runInContext(read('packs/behavior_packs/WARLAND_BP/scripts/mob-hit-guard.js').replace(/^import .*$/gm,''),ctx);
 const {e,p,dimension}=testMob();dimension.cover=true;
 const event={cancel:false,damageSource:{cause:'entityAttack',damagingEntity:e},hurtEntity:p};
 e.typeId='warland:garganta_abierta_prototype';
 e.getProperty=key=>key==='warland:phase'?2:0;
 guard(event);assert.equal(event.cancel,false);
 event.cancel=true;guard(event);assert.equal(event.cancel,true);
 event.cancel=false;e.typeId='warland:palpador_prototype';guard(event);assert.equal(event.cancel,true);
 event.cancel=false;e.typeId='warland:garganta_abierta_prototype';e.getProperty=()=>0;
 guard(event);assert.equal(event.cancel,true);
});
function hud(){
 const system={currentTick:1},ctx=vm.createContext({world:{getDynamicProperty:()=>system.heart},system,combatVisualActive:()=>system.busy});
 vm.runInContext((read('packs/behavior_packs/WARLAND_BP/scripts/hud-timing.js')+'\n'+read('packs/behavior_packs/WARLAND_BP/scripts/discovery-hud.js')).replace(/^import .*$/gm,'').replace(/\bexport /g,'')+
  '\nglobalThis.enqueue=enqueueDiscovery;globalThis.leave=leaveDiscovery;',ctx);
 function player(id){
  const log=[],props=new Map();
  return {id,isValid:true,log,getDynamicProperty:k=>props.get(k),setDynamicProperty:(k,v)=>props.set(k,v),hasTag:()=>system.film,
   getComponent:()=>({currentValue:10}),onScreenDisplay:{setTitle:msg=>log.push(msg)},playSound:id=>log.push(id)};
 }
 return {ctx,system,player,update:t=>{system.currentTick=t;ctx.updateDiscoveries()}};
}
test('Two discoveries stay private, survive deferral, close independently and persist',()=>{
 const {ctx,system,player,update}=hud(),a=player('a'),b=player('b');
 ctx.enqueue(a,'s1','Candil');ctx.enqueue(a,'s1','Candil');ctx.enqueue(a,'s2','Aullador');
 system.film=true;update(2);system.film=false;system.busy=true;update(4);
 system.busy=false;system.heart=true;update(8);assert.deepEqual(a.log,[]);
 system.heart=false;update(10);update(85);assert.deepEqual(a.log,['WL_BADGE|Candil','random.levelup']);
 update(86);update(92);update(168);ctx.leave('a');ctx.enqueue(a,'s1','Candil');update(200);
 assert.deepEqual(a.log,['WL_BADGE|Candil','random.levelup','WL_BADGE|OFF','WL_BADGE|Aullador','random.levelup','WL_BADGE|OFF']);
 assert.deepEqual(b.log,[]);
 ctx.enqueue(b,'s1','Candil',true);update(202);update(278);ctx.enqueue(b,'s1','Candil',true);update(286);
 assert.equal(b.log.length,3);assert.equal(b.getDynamicProperty('warland:discovery_medals_1'),undefined);
 ctx.enqueue(b,'s1','Candil');update(290);assert.equal(b.log.length,5);
});
test('Each guardian increments Safari once, prize items and wave helpers never count as fauna',()=>{
 const badges=[],ctx=vm.createContext({world:{getDynamicProperty(){}},GameMode:{Survival:'s'},enqueueDiscovery:(p,id,label)=>badges.push([p.id,id,label])});
 for(const file of ['warland3/domain','forge-metals','guide-events','bitacora-guide','guide-recipes','guide-visual','guide-links','bitacora','global-goals']){
  vm.runInContext(read('packs/behavior_packs/WARLAND_BP/scripts/'+file+'.js').replace(/^import .*$/gm,'').replace(/\bexport /g,''),ctx);
 }
 function mock(id){
  const props=new Map();
  return {id,typeId:'minecraft:player',isValid:true,getGameMode:()=>'s',getDynamicProperty:k=>props.get(k),setDynamicProperty:(k,v)=>props.set(k,v)};
 }
 const p=mock(1),q=mock(2),count=player=>ctx.goals(player,{}).find(r=>r[0]==='scout')[2];
 for(const key of ['astado','astado','oleaje_guardian','corona_resina','perla_tormenta','quebramareas'])ctx.observe(p,'warland:'+key);
 assert.equal(count(p),2);assert.equal(count(q),0);
 assert.deepEqual([...new Set(badges.map(r=>r[2]))],['El Astado','Quebramareas']);
});
test('Every species has a distinct portrait, a dark plate, a label and an explicit off packet',()=>{
 const ui=JSON.parse(read('packs/resource_packs/WARLAND_UmbralLoading_RP/ui/hud_screen.json'));
 const panels=Object.assign({},...ui.root_panel.modifications[0].value);
 assert.equal(panels.warland_badge_data.property_bag['#wl_badge_saved'],'WL_BADGE|OFF');
 const cards=Object.entries(panels).filter(([key])=>key.startsWith('wl_discovery_'));
 assert.equal(cards.length,53);
 const names=new Set(),images=new Set();
 for(const [key,b] of cards){
  const [id,name,,texture]=entries.find(([id])=>id.split(':').at(-1)===key.slice(13));
  const plate=b.controls[0].plate, parts=Object.assign({},...plate.controls);
  const baseBindings=structuredClone(panels.warland_personal_hud.bindings);
  const rule=baseBindings.find(v=>v.target_property_name==='#visible');
  rule.source_property_name="("+rule.source_property_name+" and ((#hud_title_text_string - 'WL_SALA') = #hud_title_text_string) and (not (#hud_title_text_string = '§6FASE II')))";
  assert.deepEqual(plate.bindings,baseBindings);
  assert.equal(parts.headline.text,id.startsWith('atlas_')?'¡Bioma descubierto!':'¡Logro desbloqueado!');
  assert.equal(parts.species.text,name);
  assert.equal(parts.portrait.texture,texture);
  assert.doesNotMatch(JSON.stringify(plate),/wl_badge_saved|\$wl_/);
  assert.equal(b.bindings[0].source_control_name,'warland_badge_data');
  assert.equal(b.bindings[0].target_property_name,'#visible');
  assert.equal(b.bindings[0].source_property_name,"(#wl_badge_saved = 'WL_BADGE|"+name+"')");
  names.add(name);images.add(texture);
 }
 assert.equal(names.size,53);assert.equal(images.size,53);
});
