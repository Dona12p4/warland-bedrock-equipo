import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const parent=path.resolve(import.meta.dirname,'..'),root=path.basename(parent)==='.test'?path.dirname(parent):parent;
const {makeDaggersScripts}=await import(pathToFileURL(path.resolve(root,'../models_src/items/weapons/shadow_daggers/revision_10/reloj.mjs')).href);
const {DAGGERS_ATTACK_SECONDS,DAGGERS_ITEM}=await import(pathToFileURL(path.join(root,'tools/daggers_assets.mjs')).href);
// Evaluador acotado de las expresiones generadas: sólo números, flags y consultas simuladas.
// No acredita Molang ni el render del cliente; ejecuta el texto fuente, no una copia del algoritmo.
function renderer(seconds=DAGGERS_ATTACK_SECONDS){
  const scripts=makeDaggersScripts(seconds),v={},t={};
  const math={min:Math.min,max:Math.max,clamp:(n,a,b)=>Math.max(a,Math.min(b,n))};
  const run=(line,frame={})=>{
    const js=line.replaceAll('c.is_first_person','frame.fp')
      .replaceAll("c.owning_entity->q.is_item_equipped('off_hand')",'frame.offhand')
      .replaceAll("c.owning_entity->q.is_item_name_any('slot.weapon.mainhand', 'warland_meteor:shadow_daggers')",'frame.equipped')
      .replaceAll('c.owning_entity->v.attack_time','frame.raw')
      .replaceAll('q.delta_time','frame.dt');
    Function('v','t','math','frame',js)(v,t,math,frame);
  };
  scripts.initialize.forEach(s=>run(s));
  return {v,frame(raw,dt=1/60,extra={}){
    const frame={raw,dt,equipped:true,offhand:false,fp:true,...extra};
    scripts.pre_animation.forEach(s=>run(s,frame));return {...v};
  }};
}
test('Dagas reloj: duración única de BP también gobierna el gesto, sin alterar el ataque nativo',()=>{
  const components=DAGGERS_ITEM['minecraft:item'].components;
  assert.equal(components['minecraft:cooldown'].duration,DAGGERS_ATTACK_SECONDS);
  assert.equal(components['minecraft:swing_duration'].value,DAGGERS_ATTACK_SECONDS);
  for(const seconds of [DAGGERS_ATTACK_SECONDS,.5,1]){
    const r=renderer(seconds);r.frame(.1,0);assert.ok(Math.abs(r.frame(.1,.05).venue_daggers_phase-(.1+.05/seconds))<1e-12);
  }
  for(const seconds of [0,-1,Infinity,NaN])assert.throws(()=>makeDaggersScripts(seconds),RangeError);
});
test('Dagas reloj: raw repetido no congela el gesto y la señal nativa queda disponible para reinicios',()=>{
  const r=renderer();r.frame(.15,0);let last=r.v.venue_daggers_phase;
  for(let i=0;i<5;i++){
    const s=r.frame(.15);assert.equal(s.venue_daggers_raw_attack,.15);
    assert.ok(s.venue_daggers_phase>last);assert.ok(Math.abs(s.venue_daggers_phase-last-1/60/DAGGERS_ATTACK_SECONDS)<1e-12);last=s.venue_daggers_phase;
  }
  const stopped=r.frame(0);assert.equal(stopped.venue_daggers_phase,0);assert.equal(stopped.venue_daggers_raw_attack,0);
});
test('Dagas reloj: wrap, cambio de ítem y frames tardíos no dejan una pose persistente',()=>{
  const r=renderer();r.frame(.85,0);const wrapped=r.frame(.05);assert.equal(wrapped.venue_daggers_phase,.05);
  assert.equal(r.frame(.5,2).venue_daggers_phase,1);
  assert.equal(r.frame(.9,0,{equipped:false}).venue_daggers_phase,0);
  assert.equal(r.frame(.2,0).venue_daggers_phase,.2);
  const before=r.v.venue_daggers_phase;assert.equal(r.frame(.2,-1).venue_daggers_phase,before);
  assert.equal(r.frame(-1).venue_daggers_phase,0);
});
test('Dagas reloj: cámara y secundaria no reinician fase ni transfieren daño a la copia izquierda',()=>{
  const r=renderer();r.frame(.2,0);
  const tp=r.frame(.2,0,{fp:false,offhand:true});assert.equal(tp.venue_daggers_phase,.2);assert.equal(tp.venue_daggers_left,false);
  const fp=r.frame(.2,0,{fp:true});assert.equal(fp.venue_daggers_phase,.2);assert.equal(fp.venue_daggers_left,true);
  const s=makeDaggersScripts(DAGGERS_ATTACK_SECONDS);assert.deepEqual(s.animate,['compensation','hold']);
  assert.ok(!/applyDamage|startCooldown|first_person_item_rotation_factor|bone_orientation|life_time/.test(JSON.stringify(s)));
  assert.equal(s.pre_animation.filter(x=>x.includes('->v.attack_time')).length,1);
});
