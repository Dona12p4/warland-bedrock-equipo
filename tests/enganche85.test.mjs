import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const load = file => fs.readFileSync(new URL('../packs/'+file,import.meta.url),'utf8');
const logic=load('behavior_packs/WARLAND_Dark_BP/scripts/cave-life.js');
const hooks=logic.slice(logic.indexOf('const clinging=new Map()'),logic.indexOf('function attackHead('));
function setup(){
 const event=()=>({subscribe(fn){this.send=fn}});
 const afterEvents={playerSwingStart:event(),playerLeave:event()},beforeEvents={entityHurt:event()};
 const queued=[],system={currentTick:0,run:f=>queued.push(f)};
 const messages=[],hp={currentValue:40,setCurrentValue(h){this.currentValue=h}};
 const target={id:'one',getBlockFromViewDirection:()=>undefined,typeId:'minecraft:player',location:{x:0},onScreenDisplay:{setActionBar(s){messages.push(s)}}};
 const mob={typeId:'warland:pescador',id:'m',location:{x:0},isValid:true,getComponent:()=>hp};
 const s={target,mob,mode:'grip',hits:0};
 const source={Attack:'hit',None:'air',Mine:'mine',UseItem:'use'};
 const ctx={system,world:{afterEvents,beforeEvents},s,EntitySwingSource:source,EntityDamageCause:{entityAttack:'melee'},
  active:a=>a&&!a.dead,range:(a,b)=>Math.abs(a.x-b.x),actors:new Map([[mob.id,s]]),sfx(){},pose(m,k){m.pose=k}};
 vm.runInNewContext(hooks+'\nclinging.set(s.target.id,s);this.links=clinging;',ctx);
 function swing(player=target,swingSource='air'){afterEvents.playerSwingStart.send({player,swingSource})}
 function hit(player=target,cause='melee'){
  const e={hurtEntity:mob,damageSource:{damagingEntity:player,cause}};
  beforeEvents.entityHurt.send(e);
  return e.cancel;
 }
 function step(n=1){system.currentTick+=n;for(const f of queued.splice(0))f()}
 return {target,mob,hp,messages,s,links:ctx.links,step,swing,hit,leave:()=>afterEvents.playerLeave.send({playerId:target.id})};
}
test('Pescador acepta veinte golpes al aire y descarta uso, minería y golpes repetidos en el mismo tick',()=>{
 const a=setup();
 a.swing(a.target,'mine');a.swing(a.target,'use');assert.equal(a.s.hits,0);
 for(let i=1;i<=19;i++){
  a.swing();a.swing(a.target,'hit');assert.equal(a.hit(),true);a.step(1);
  assert.equal(a.hp.currentValue,40-i*.5);assert.equal(a.s.hits,i);a.step(3);
 }
 assert.equal(a.s.mode,'grip');assert.equal(a.links.size,1);
 a.swing();assert.equal(a.hp.currentValue,30);assert.equal(a.s.mode,'retreat');assert.equal(a.mob.pose,9);
 assert.equal(a.links.size,0);assert.equal(a.messages.length,20);a.step(5);a.swing();assert.equal(a.hp.currentValue,30);
});
test('Pescador solo registra ayuda cercana y directa, suelta al desconectarse y conserva un punto mínimo',()=>{
 const a=setup(),friend={...a.target,id:'two',location:{x:6}};
 a.swing(friend);a.hit(friend);a.step();assert.equal(a.s.hits,0);
 friend.location.x=2;a.hit(friend,'arrow');a.step();assert.equal(a.s.hits,0);
 a.hp.currentValue=1;a.hit(friend);a.step();assert.equal(a.s.hits,1);assert.equal(a.hp.currentValue,1);
 a.leave();assert.equal(a.s.mode,'retreat');assert.equal(a.links.size,0);
});
test('Mordebrote oculta las patas, ojos y colmillos, dejando corola, pétalos y polen',()=>{
 const clips=JSON.parse(load('resource_packs/WARLAND_Dark_RP/animations/mordebrote.animation.json')).animations;
 const b=clips['animation.warland.mordebrote.brote'].bones;
 const tiny=Object.keys(b).filter(k=>b[k].scale?.every?.(a=>a<.01));
 assert.deepEqual(tiny.filter(n=>!n.startsWith('raicilla_')).sort(),['colmillos_altos','colmillos_bajos','ojos']);
 assert.equal(tiny.filter(n=>n.startsWith('raicilla_')).length,8);
 assert.ok(b.ancla.scale[1]<.5&&b.ancla.position[1]<0);
 const rc=JSON.parse(load('resource_packs/WARLAND_Dark_RP/render_controllers/mordebrote.json')).render_controllers['controller.render.warland.mordebrote'];
 assert.deepEqual(rc.part_visibility.map(a=>Object.keys(a)[0]),['ojos','colmillos_*','raicilla_*']);
 assert.equal(Object.keys(b).filter(k=>k.startsWith('petalo_')).length,6);
 assert.deepEqual(b.polen.scale,[1,1,1]);
 assert(b.corola&&b.labio);
});
