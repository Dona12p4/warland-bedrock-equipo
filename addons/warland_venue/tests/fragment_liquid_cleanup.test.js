import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareFracturedSceneSteps,finishFracturedSceneSteps} from '../src/events/meteor/FracturedScenePlan.js';
import {craterSurveyCells} from '../src/events/meteor/CraterSurvey.js';
import {contactCorridor,corridorSurveyColumns} from '../src/events/meteor/ContactCorridor.js';
import {contactFormationOrder} from '../src/events/meteor/ImpactFormation.js';
import {prepareGroupedClearPlan} from '../src/core/GroupedClear.js';
import {assertState} from '../src/core/Rules.js';
import {Journal} from '../src/core/Persistence.js';
import {cleanupDecision} from '../src/core/Transaction.js';
import {initialState,keyOf} from '../src/core/Types.js';
import {IDS} from '../src/config/Constants.js';
const run=g=>{let n;do{n=g.next();}while(!n.done);return n.value;};
for(const medium of ['water','lava'])test(`Fragmento recolocado en ladera mojada (${medium}): plan válido, persistencia y retirada sin doble destino`,()=>{
 const liquid={type:'minecraft:'+medium,states:{liquid_depth:0}},air={type:'minecraft:air',states:{}},stone={type:'minecraft:stone',states:{}};
 const source=p=>p.y<Math.floor(p.x*1.5)?stone:p.y<0?liquid:air;
 const samples=new Map([...craterSurveyCells()].map(p=>[keyOf(p),source(p)]));
 const corridor=contactCorridor({impactV3:true,fallHeight:120,sceneWarmupTicks:40,visualOffsetY:6,obliqueEntry:true});
 const prepared=run(prepareFracturedSceneSteps(1,samples,medium));
 for(const p of prepared.extra)samples.set(keyOf(p),source(p));
 for(const {x,z,ys} of corridorSurveyColumns(corridor,samples,prepared.terrain.centerOffsetY))for(const y of ys)samples.set(keyOf({x,y,z}),source({x,y,z}));
 const scene=run(finishFracturedSceneSteps(prepared,samples,corridor));
 const ordered=contactFormationOrder(scene.cells.map(c=>({...c,before:source({...c.p,y:c.p.y+scene.centerOffsetY})})),corridor);
 const state=initialState(),center={x:0,y:64+scene.centerOffsetY,z:0};state.schema=7;
 const event=state.event={id:'liquid-fragment',type:'meteor',slot:1,center,dimension:'minecraft:overworld',phase:'ready',createdAt:1,deadline:120001,short:true,clue:{x:0,z:0},
  cells:ordered.cells.map(c=>({...c,p:{x:c.p.x,y:c.p.y+center.y,z:c.p.z}})),contactPlan:ordered.contactPlan,cursor:0,pendingEnd:0,cleanupCursor:0,hadImpact:false,hadWrites:false,
  adaptiveTerrain:true,adaptiveCrater:true,formationV2:true,impactV3:true,contactDestruction:true,fluidHandoff:true,groupedClear:true,obliqueEntry:true,aquaticPlants:true,
  terrainPolicy:'body_on_surface',terrainEnvironment:medium,fallHeight:120,sceneElapsed:0,visualOffsetY:6,clearCursor:0,clearPendingEnd:0};
 event.clearPlan=prepareGroupedClearPlan(event,corridor.impactTick);
 assert.doesNotThrow(()=>assertState(state),'Antes de la corrección falla cleanup-target al guardar');
 const store={values:new Map(),getDynamicProperty(k){return this.values.get(k);},setDynamicProperty(k,v){this.values.set(k,v);}};
 const journal=new Journal(store,assertState);journal.write(state);assert.deepEqual(journal.read(),state);
 assert.equal(event.cells.filter(c=>c.after.type===IDS.core).length,24);
 const witness=event.cells.find(c=>c.p.x===-2&&c.p.z===-5&&c.p.y===center.y);
 assert.ok(witness);assert.deepEqual(witness.before,liquid);assert.equal(witness.restoreOnCleanup,true);assert.equal(witness.cleanupTarget,undefined);
 for(const rollback of [false,true])assert.equal(cleanupDecision(witness,witness.after,1,rollback,medium,true,true,true,true),'restore');
 assert.ok(event.cells.some(c=>c.cleanupTarget),'Se conserva medio sobre lecho excavado');
 for(const c of event.cells)assert.ok(!(c.restoreOnCleanup&&c.cleanupTarget),'Una sola política de retirada por celda');
});
