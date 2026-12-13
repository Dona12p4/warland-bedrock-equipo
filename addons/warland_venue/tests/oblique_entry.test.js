import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {visualPositionForEvent,impactTick,visualSettledTick,cameraPoseForEvent} from '../src/events/meteor/PresentationPlan.js';
import {contactCorridor} from '../src/events/meteor/ContactCorridor.js';
import {initialState} from '../src/core/Types.js';
import {assertState} from '../src/core/Rules.js';
import {Journal} from '../src/core/Persistence.js';
const center={x:0,y:0,z:0},base={center,impactV3:true,fallHeight:120,sceneWarmupTicks:40,visualOffsetY:6};
test('Entrada: inclinación visible, contacto/tiempos conservados y registros anteriores exactos',()=>{
 assert.deepEqual(visualPositionForEvent(base,0),{x:18,y:120,z:-7});
 for(const height of [48,80,120,384]){
  const old={...base,fallHeight:height},e={...old,obliqueEntry:true},p=visualPositionForEvent(e,0);
  assert.ok(Math.abs(Math.hypot(p.x,p.z)-Math.min(40,height*.4))<1e-8);
  assert.equal(p.y,height);assert.equal(impactTick(e),impactTick(old));
  assert.deepEqual(visualPositionForEvent(e,impactTick(e)),visualPositionForEvent(old,impactTick(old)));
  assert.deepEqual(visualPositionForEvent(e,visualSettledTick(e)),visualPositionForEvent(old,visualSettledTick(old)));
  for(let t=0;t<=impactTick(e);t++){
   const p=visualPositionForEvent(e,t),aim=cameraPoseForEvent(e,t).facingLocation;
   assert.equal(aim.x,p.x);assert.equal(aim.z,p.z);
   assert.deepEqual(visualPositionForEvent({...old,obliqueEntry:false},t),visualPositionForEvent(old,t));
  }
 }
});
test('Corredor: nueva posición incluida, reserva48 suficiente y caché no mezcla trayectorias',()=>{
 for(const height of [48,120,384]){
  const old={...base,fallHeight:height},e={...old,obliqueEntry:true},a=contactCorridor(old),b=contactCorridor(e);
  assert.notEqual(a,b);if(height>48)assert.notDeepEqual(a.bounds,b.bounds);
  const p=visualPositionForEvent(e,0);
  assert.ok(b.columns.some(c=>Math.abs(c.x-p.x)<1&&Math.abs(c.z-p.z)<1));
  assert.ok(b.columns.every(c=>Math.abs(c.x)<=48&&Math.abs(c.z)<=48));
  assert.ok(b.cells.length<100000&&b.columns.length<1000);
  assert.deepEqual(contactCorridor(old).bounds,a.bounds);
 }
});
function state(){const s=initialState();s.schema=6;s.event={...base,center:{x:0,y:64,z:0},obliqueEntry:true,id:'test',type:'meteor',slot:1,dimension:'minecraft:overworld',phase:'survey',short:true,clue:{x:0,z:0},createdAt:0,deadline:120000,hadImpact:false,hadWrites:false,cursor:0,pendingEnd:0,cleanupCursor:0,adaptiveCrater:true,formationV2:true,terrainPolicy:'body_on_surface',contactDestruction:true,fluidHandoff:true,groupedClear:true,sceneElapsed:0,clearCursor:0,clearPendingEnd:0,cells:[]};return s;}
test('Diario6: conserva trayectoria al recargar; no reinterpreta diario5 ni acepta bandera corrupta',()=>{
 const data=new Map(),db={getDynamicProperty:k=>data.get(k),setDynamicProperty:(k,v)=>data.set(k,v)};
 const j=new Journal(db,assertState,'inclination'),s=state();assertState(s);j.write(s);
 assert.deepEqual(j.read(),s);
 for(const mutate of [s=>s.schema=5,s=>s.event.obliqueEntry='yes',s=>s.event.groupedClear=false,s=>delete s.event.obliqueEntry]){
  const c=structuredClone(s);mutate(c);assert.throws(()=>assertState(c));
 }
 const legacy=structuredClone(s);legacy.schema=5;delete legacy.event.obliqueEntry;assertState(legacy);j.write(legacy);assert.equal(j.read().event.obliqueEntry,undefined);
});
test('Material: sombreado visual sin luz emitida; partículas finitas y sin emisor continuo',()=>{
 const parent=path.resolve(import.meta.dirname,'..'),root=path.basename(parent)==='.test'?path.dirname(parent):parent;
 for(const name of ['rock','core']){
  const b=JSON.parse(fs.readFileSync(path.join(root,`behavior_packs/blocks/${name}.json`)))['minecraft:block'];
  assert.equal(b.components['minecraft:light_emission'],0);
  for(const c of [b.components,...b.permutations.map(p=>p.components)])for(const m of Object.values(c['minecraft:material_instances']??{})){
   assert.equal(m.face_dimming,true);assert.equal(m.ambient_occlusion,1);assert.equal(m.render_method,'opaque');
  }
 }
 for(const name of ['polvo_fractura','escombros_impacto','onda_astral','chispas_aterrizaje']){
  const c=JSON.parse(fs.readFileSync(path.join(root,`resource_packs/particles/${name}.json`))).particle_effect.components;
  assert.ok(c['minecraft:emitter_rate_instant'].num_particles<=112);assert.ok(c['minecraft:particle_lifetime_expression'].max_lifetime<=1.2);
  assert.equal(c['minecraft:emitter_rate_steady'],undefined);
 }
});
