import test from 'node:test';
import assert from 'node:assert/strict';
import {cleanupDecision} from '../src/core/Transaction.js';
import {initialState} from '../src/core/Types.js';
import {assertState} from '../src/core/Rules.js';
import {Journal} from '../src/core/Persistence.js';
import {IDS} from '../src/config/Constants.js';
const air={type:'minecraft:air',states:{}},stone={type:'minecraft:stone',states:{}},
 rock={type:IDS.rock,states:{[IDS.slot]:1}},water={type:'minecraft:water',states:{liquid_depth:0}};
const point={x:0,y:64,z:0};
function event(cells){return {id:'crater',type:'meteor',slot:1,center:point,dimension:'minecraft:overworld',phase:'rollback',
 createdAt:1,short:true,clue:{x:0,z:0},cells,cursor:0,pendingEnd:cells.length,cleanupCursor:0,hadImpact:false,hadWrites:true,
 deadline:120001,adaptiveTerrain:true,adaptiveCrater:true,terrainPolicy:'body_on_surface',visualOffsetY:6};}
test('Cráter mojado: rollback repone suelo bajo líquido escrito por el evento, incluidos estados flowing',()=>{
 for(const kind of ['water','lava']){
  const after={type:'minecraft:'+kind,states:{liquid_depth:0}};
  const cell={p:point,before:stone,after,kind:'excavate',touched:true,restoreOnCleanup:false};
  for(const current of [after,{type:'minecraft:flowing_'+kind,states:{liquid_depth:4}}]){
   assert.equal(cleanupDecision(cell,current,1,true,kind,true,true),'restore');
   assert.equal(cleanupDecision(cell,current,1,false,kind,true,true),'skip','La limpieza confirmada deja el cráter');
   assert.equal(cleanupDecision(cell,current,1,true,kind,true,false),'skip','No reinterpretar diarios anteriores');
  }
 }
});
test('Rollback: agua ajena en celdas de roca o aire no se atribuye a la excavación; cambio sólido sigue en conflicto',()=>{
 for(const after of [rock,air]){
  const cell={p:point,before:stone,after,kind:after===rock?'meteor':'excavate'};
  assert.equal(cleanupDecision(cell,water,1,true,'dry',true,true),'skip');
 }
 const cell={p:point,before:stone,after:water,kind:'excavate'};
 assert.equal(cleanupDecision(cell,{type:'minecraft:lava',states:{}},1,true,'water',true,true),'skip');
 assert.equal(cleanupDecision(cell,{type:'minecraft:chest',states:{}},1,true,'water',true,true),'conflict');
 assert.equal(cleanupDecision(cell,stone,1,true,'water',true,true),'skip');
});
test('Destino líquido de retirada persiste junto al suelo original; solo el rollback recupera ese suelo',()=>{
 const cell={p:point,before:stone,after:rock,kind:'meteor',touched:true,restoreOnCleanup:false,cleanupTarget:water};
 const store={data:new Map(),getDynamicProperty(k){return this.data.get(k);},setDynamicProperty(k,v){this.data.set(k,v);}};
 const state=initialState();state.event=event([cell]);const journal=new Journal(store,assertState);journal.write(state);
 const restored=journal.read().event.cells[0];assert.deepEqual(restored.before,stone);assert.deepEqual(restored.cleanupTarget,water);
 assert.equal(cleanupDecision(restored,rock,1,false,'water',true,true),'remove');
 assert.equal(cleanupDecision(restored,rock,1,true,'water',true,true),'restore');
 assert.equal(cleanupDecision(restored,air,1,false,'water',true,true),'skip','Un núcleo minado no se reconstruye');
});
test('Estado: bandera opcional conserva compatibilidad; no admite destino de limpieza con recompensa o contenedor',()=>{
 const state=initialState();assert.equal(state.settings.adaptiveCrater,true);delete state.settings.adaptiveCrater;assertState(state);
 state.event=event([]);delete state.event.adaptiveCrater;assertState(state);
 for(const value of [1,'true',null]){
  const bad=structuredClone(state);bad.settings.adaptiveCrater=value;assert.throws(()=>assertState(bad),/adaptive-crater-settings/);
  const badEvent=structuredClone(state);badEvent.event.adaptiveCrater=value;assert.throws(()=>assertState(badEvent),/adaptive-crater-event/);
 }
 for(const target of [rock,{type:'minecraft:chest',states:{}},air]){
  const bad=initialState();bad.event=event([{p:point,before:stone,after:rock,kind:'meteor',cleanupTarget:target}]);
  assert.throws(()=>assertState(bad),/cleanup-target/);
 }
});
