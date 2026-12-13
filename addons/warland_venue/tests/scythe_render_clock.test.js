import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const root=path.resolve(import.meta.dirname,'../../');
const {EQUIPMENT_RESOURCES,SCYTHE_ATTACK_SECONDS}=await import(pathToFileURL(path.join(root,'tools/equipment_assets.mjs')));
const scripts=EQUIPMENT_RESOURCES['resource_packs/attachables/void_scythe.json']['minecraft:attachable'].description.scripts;

// Evalúa las expresiones realmente emitidas, dentro del subconjunto aritmético
// compartido con JS. No pretende ser un parser Molang ni validar Bedrock.
function harness(){
 const v={},t={},math={...Math,min:Math.min,max:Math.max,clamp:(x,a,b)=>Math.min(b,Math.max(a,x))};
 const compile=s=>new Function('v','t','q','math','raw','equipped',s
   .replaceAll("c.owning_entity->q.is_item_name_any('slot.weapon.mainhand', 'warland_meteor:void_scythe')",'equipped')
   .replaceAll('c.owning_entity->v.attack_time','raw'));
 for(const s of scripts.initialize)compile(s)(v,t,{},math,0,true);
 const steps=scripts.pre_animation.slice(0,1).map(compile);
 return (raw,dt=1/60,equipped=true)=>{
  for(const step of steps)step(v,t,{delta_time:dt},math,raw,equipped);
  return v.venue_scythe_phase;
 };
}

test('Reloj visual: avanza entre muestras nativas sin cambiar el ciclo a 30/60/120/240 fps',()=>{
 for(const fps of [30,60,120,240]){
  const step=harness(),dt=1/fps;
  let previous=step(1/14,dt),heldSamples=0;
  for(let frame=1;frame<Math.floor(.6*fps);frame++){
   const elapsed=frame/fps;
   const raw=Math.min(13/14,(1+Math.floor(elapsed*20))/14);
   const actual=step(raw,dt);
   const expected=Math.min(1,1/14+elapsed/SCYTHE_ATTACK_SECONDS);
   assert.ok(Math.abs(actual-expected)<1e-10);
   assert.ok(actual>previous && actual-previous<=dt/SCYTHE_ATTACK_SECONDS+1e-10);
   if(frame>1&&Math.floor(elapsed*20)===Math.floor((frame-1)/fps*20))heldSamples++;
   previous=actual;
  }
  assert.ok(heldSamples>0,'muestras nativas repetidas sí tienen poses intermedias');
  assert.equal(step(0,dt),0,'fin nativo vuelve exactamente al reposo');
 }
});

test('Reloj visual: reposo, cancelación/cambio de ítem y vuelta al arma no dejan fase residual',()=>{
 const step=harness();
 for(let i=0;i<90;i++)assert.equal(step(0),0);
 step(.1);step(.2);
 assert.equal(step(.4,1/60,false),0);
 assert.equal(step(0),0);
 assert.equal(step(.1),.1);
 assert.equal(step(0),0,'cancelación nativa inmediata');
});

test('Reloj visual: no reinicia con fase constante o pequeña regresión; detecta ciclo nuevo',()=>{
 const step=harness();step(.1);
 for(let i=0;i<120;i++)step(.1);
 assert.equal(step(.1),1,'mantener una señal no inventa ataques repetidos');
 const other=harness();other(.45);const a=other(.45);const b=other(.44);
 assert.ok(b>a,'pequeño retroceso no reinicia el corte');
 other(.95);assert.equal(other(.05),.05,'vuelta de ciclo sin fotograma a cero');
 assert.equal(other(0),0);
});

test('Reloj visual: salto de render queda acotado y ambos clips comparten la fase',()=>{
 const step=harness();step(.1);assert.equal(step(.5,3),1);assert.equal(step(0),0);
 const animations=EQUIPMENT_RESOURCES['resource_packs/animations/void_scythe.animation.json'].animations;
 for(const view of ['first','third'])assert.equal(animations[`animation.warland_venue.scythe.attack_${view}_person`].anim_time_update,'v.venue_scythe_phase');
 assert.ok(scripts.pre_animation[0].includes(`/ ${SCYTHE_ATTACK_SECONDS}`));
});

test('R19 solo cambia el reloj: claves, reposos y geometría idénticos a R18',()=>{
 const source=path.resolve(root,'../models_src/items/weapons');
 for(const name of ['void_scythe.animation.json','void_scythe.geo.json','guadana.bbmodel','barrido.config.json']){
  assert.equal(fs.readFileSync(path.join(source,'revision_19',name),'utf8'),fs.readFileSync(path.join(source,'revision_18',name),'utf8'),name);
 }
});
