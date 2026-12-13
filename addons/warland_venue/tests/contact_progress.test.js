import test from 'node:test';
import assert from 'node:assert/strict';
import {initialState,sameBlock} from '../src/core/Types.js';
import {assertState} from '../src/core/Rules.js';
import {formationProgress,applyFormationProgress} from '../src/core/FormationProgress.js';
import {Journal} from '../src/core/Persistence.js';
import {surfaceStates} from '../src/events/meteor/SurfaceMaterial.js';
const own={type:'warland_meteor:rock',states:{'warland_meteor:slot':1}},air={type:'minecraft:air',states:{}};
function state(){
 const s=initialState();s.schema=3;s.event={id:'contact',type:'meteor',slot:1,center:{x:0,y:64,z:0},dimension:'minecraft:overworld',phase:'falling',
  short:true,clue:{x:0,z:0},createdAt:0,deadline:1000,hadImpact:false,hadWrites:false,cursor:0,pendingEnd:0,cleanupCursor:0,
  impactV3:true,adaptiveCrater:true,formationV2:true,terrainPolicy:'body_on_surface',contactDestruction:true,sceneElapsed:42,visualComplete:false,
  contactPlan:{bodyEnd:1,gates:[{tick:60,end:1}]},cells:[{p:{x:0,y:64,z:0},kind:'meteor',before:air,after:own}]};return s;
}
test('Contacto: el diario3 conserva intención, reloj y rollback con delta compatible',()=>{
 const s=state(),values=new Map(),store={getDynamicProperty:k=>values.get(k),setDynamicProperty:(k,v)=>values.set(k,v)},journal=new Journal(store,assertState,'test',applyFormationProgress);
 journal.write(s);s.event.pendingEnd=1;s.event.hadWrites=true;s.event.sceneElapsed=59;journal.patch(formationProgress(s.event,new Map()));
 const read=journal.read();assert.equal(read.event.cursor,0);assert.equal(read.event.pendingEnd,1);assert.equal(read.event.sceneElapsed,59);assert.equal(read.event.hadImpact,false);
 assert.throws(()=>applyFormationProgress(read,{...formationProgress(s.event,new Map()),kind:'formation_v1'}),/event/);
 assert.throws(()=>applyFormationProgress(read,{...formationProgress(s.event,new Map()),sceneElapsed:41}),/clock/);
});
test('Contacto: valida límites propios, gates y masa antes del relevo; legacy conserva su volumen',()=>{
 const s=state();assert.doesNotThrow(()=>assertState(s));s.event.cells[0].p={x:23,y:190,z:-13};assert.doesNotThrow(()=>assertState(s));
 s.event.cells[0].p.x=33;assert.throws(()=>assertState(s),/cell/);s.event.cells[0].p.x=23;
 s.event.contactPlan.bodyEnd=0;assert.throws(()=>assertState(s),/contact-plan/);s.event.contactPlan.bodyEnd=1;
 s.event.contactPlan.gates.push({tick:50,end:1});assert.throws(()=>assertState(s),/gate/);
});
test('Materiales: defaults visuales no impiden retirar0.1.10, una variante distinta sí difiere',()=>{
 const defaults={'warland_meteor:surface_a':0,'warland_meteor:surface_b':0,'warland_meteor:surface_c':0};
 assert.equal(sameBlock(own,{...own,states:{...own.states,...defaults}}),true);
 assert.equal(sameBlock(own,{...own,states:{...own.states,...surfaceStates({x:0,y:4,z:0})}}),false);
 assert.equal(sameBlock({type:'otro:bloque',states:{}},{type:'otro:bloque',states:defaults}),false);
});
