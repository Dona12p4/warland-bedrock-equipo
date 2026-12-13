import test from 'node:test';
import assert from 'node:assert/strict';
import {initialState} from '../src/core/Types.js';
import {prepareClearPlan} from '../src/core/FluidHandoff.js';
import {prepareGroupedClearPlan,clearGroupWindow,clearReceipt} from '../src/core/GroupedClear.js';
import {formationProgress,applyFormationProgress} from '../src/core/FormationProgress.js';
import {assertState} from '../src/core/Rules.js';
import {Journal} from '../src/core/Persistence.js';
const stone={type:'minecraft:stone',states:{}},air={type:'minecraft:air',states:{}},water={type:'minecraft:water',states:{liquid_depth:0}};
function state(){
 const s=initialState();s.schema=5;s.event={id:'group',type:'meteor',slot:1,center:{x:0,y:64,z:0},dimension:'minecraft:overworld',phase:'falling',
  short:true,clue:{x:0,z:0},createdAt:0,deadline:120000,hadImpact:false,hadWrites:false,cursor:0,pendingEnd:0,cleanupCursor:0,
  impactV3:true,adaptiveCrater:true,formationV2:true,terrainPolicy:'body_on_surface',contactDestruction:true,fluidHandoff:true,groupedClear:true,sceneElapsed:79,
  clearCursor:0,clearPendingEnd:0,contactPlan:{bodyEnd:8,gates:[{tick:80,end:8}]},
  cells:Array.from({length:96},(_,i)=>({p:{x:i%12-6,y:64,z:Math.floor(i/12)-4},kind:'excavate',before:stone,after:air}))};
 s.event.clearPlan=prepareGroupedClearPlan(s.event,100);return s;
}
function store(){return{data:new Map(),calls:0,failAt:Infinity,after:false,getDynamicProperty(k){return this.data.get(k);},setDynamicProperty(k,v){this.calls++;if(this.calls===this.failAt&&!this.after)throw Error('disk');this.data.set(k,v);if(this.calls===this.failAt&&this.after)throw Error('uncertain');}};}
const journal=db=>new Journal(db,assertState,'test',applyFormationProgress);
test('Agrupado: el cráter exterior entra al impacto sin reordenar el cuerpo ni convertir decoración',()=>{
 const s=state(),e=s.event;assertState(s);
 assert.deepEqual(e.clearPlan.gates,[{tick:80,end:8},{tick:100,end:96}]);
 assert.equal(prepareClearPlan(structuredClone(e)).indices.length,8,'El creador anterior no incluye el exterior');
 const original=e.cells.map(c=>JSON.stringify(c.p));e.cells[8].kind='decoration';e.cells[8].after=stone;e.cells[9].before=air;
 const plan=prepareGroupedClearPlan(e,100);assert.equal(plan.indices.includes(8),false);assert.equal(plan.indices.includes(9),false);
 assert.deepEqual(e.cells.map(c=>JSON.stringify(c.p)),original);
});
test('Agrupado: ventanas de 64 posiciones y destino homogéneo; una intención viva nunca se amplía',()=>{
 const e=state().event;
 assert.deepEqual(clearGroupWindow(e,8),{start:0,end:8,target:air});assert.equal(clearGroupWindow(e,96).end,64);
 e.cells[4].intermediate=water;assert.equal(clearGroupWindow(e,96).end,4);
 e.clearPendingEnd=5;assert.throws(()=>clearGroupWindow(e,96),/mixed-intent/);
 e.cells[4].intermediate=air;e.clearPendingEnd=3;assert.equal(clearGroupWindow(e,96).end,3);
});
test('Diario5: intención de grupo y prefijo confirmado conservan todos los originales',()=>{
 const s=state(),db=store(),j=journal(db);j.write(s);const e=s.event;
 e.clearPendingEnd=64;e.hadWrites=true;j.patch(formationProgress(e,new Map()));
 let recovered=j.read().event;assert.equal(recovered.clearPendingEnd,64);assert.equal(recovered.clearCursor,0);
 e.clearCursor=10;j.patch(formationProgress(e,new Map()));recovered=j.read().event;
 assert.equal(recovered.clearPendingEnd,64);assert.equal(recovered.clearCursor,10);
 assert.ok(recovered.cells.slice(0,10).every(c=>c.cleared));assert.equal(recovered.cells[10].cleared,undefined);
 assert.ok(recovered.cells.every(c=>c.before.type==='minecraft:stone'));assert.equal(recovered.cursor,0);
});
test('Diario5: cortes de guardado conservan intención completa anterior o nueva, nunca media lista',()=>{
 for(const after of [false,true])for(const failure of [1,2,3]){
  const s=state(),db=store(),j=journal(db);j.write(s);s.event.clearPendingEnd=64;s.event.hadWrites=true;
  db.calls=0;db.failAt=failure;db.after=after;try{j.patch(formationProgress(s.event,new Map()));}catch{}
  const e=j.read().event;assert.ok([0,64].includes(e.clearPendingEnd));assert.equal(e.clearCursor,0);assert.ok(e.cells.every(c=>c.before.type==='minecraft:stone'));
 }
});
test('Diario5: limita grupos y conserva intención sólida individual y lectores anteriores',()=>{
 const s=state();s.event.clearPendingEnd=64;assertState(s);
 for(const change of [s=>s.schema=4,s=>delete s.event.groupedClear,s=>s.event.clearPendingEnd=65,s=>s.event.fluidHandoff=false]){
  const next=structuredClone(s);change(next);assert.throws(()=>assertState(next));
 }
 s.event.pendingEnd=2;assert.throws(()=>formationProgress(s.event,new Map()),/cursor/);assert.throws(()=>assertState(s),/cursor/);
 const base=state(),p=formationProgress(base.event,new Map());
 assert.throws(()=>applyFormationProgress(base,{...p,clearPendingEnd:65}),/clear/);
 assert.throws(()=>applyFormationProgress(state(),{...p,kind:'formation_v3'}),/event/);
 const pending=state();pending.event.clearPendingEnd=64;
 assert.throws(()=>applyFormationProgress(pending,{...p,clearPendingEnd:3}),/clear-intent/);
});
test('Recibo: posiciones discontinuas no equivalen a prefijo y nunca acepta posiciones externas/duplicadas',()=>{
 const entries=state().event.cells.slice(0,4).map((c,index)=>({index,p:c.p,before:c.before}));
 assert.equal(clearReceipt(entries,[entries[3].p,entries[1].p]).size,2);
 assert.throws(()=>clearReceipt(entries,[entries[0].p,entries[0].p]),/receipt/);
 assert.throws(()=>clearReceipt(entries,[{x:100,y:100,z:100}]),/receipt/);
});
