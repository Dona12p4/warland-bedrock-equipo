import test from 'node:test';
import assert from 'node:assert/strict';
import {Journal} from '../src/core/Persistence.js';
import {formationProgress,applyFormationProgress} from '../src/core/FormationProgress.js';
import {initialState} from '../src/core/Types.js';
import {assertState} from '../src/core/Rules.js';
const air={type:'minecraft:air',states:{}},stone={type:'minecraft:stone',states:{}};
class Store{
 data=new Map();calls=0;bytes=0;failAt=Infinity;after=false;
 getDynamicProperty(k){return this.data.get(k);}
 setDynamicProperty(k,v){this.calls++;if(this.calls===this.failAt&&!this.after)throw Error('disk');this.data.set(k,v);this.bytes+=v.length;if(this.calls===this.failAt&&this.after)throw Error('uncertain');}
}
function state(){
 const s=initialState();s.event={id:'meteor_progress',type:'meteor',slot:1,center:{x:0,y:64,z:0},dimension:'minecraft:overworld',phase:'falling',createdAt:1,deadline:120001,
  short:true,clue:{x:0,z:0},hadImpact:false,hadWrites:false,cursor:0,pendingEnd:0,cleanupCursor:0,adaptiveTerrain:true,adaptiveCrater:true,impactV3:true,formationV2:true,
  cells:Array.from({length:300},(_,i)=>({p:{x:i%10-5,y:64+Math.floor(i/100),z:Math.floor(i/10)%10-5},before:stone,after:air,kind:'excavate'}))};return s;
}
const journal=s=>new Journal(s,assertState,'warland_venue:journal',applyFormationProgress);
test('Incremental: intención previa a escritura y prefijo confirmado sobreviven recarga con el mismo before',()=>{
 const s=state(),store=new Store(),j=journal(store);j.write(s);const e=s.event;
 e.pendingEnd=1;e.hadWrites=true;j.patch(formationProgress(e,new Map()));
 let got=journal(store).read().event;assert.equal(got.cursor,0);assert.equal(got.pendingEnd,1);assert.equal(got.cells[0].touched,undefined);
 e.cursor=1;e.pendingEnd=2;j.patch(formationProgress(e,new Map()));
 got=journal(store).read().event;assert.equal(got.cells[0].touched,true);assert.equal(got.cells[1].touched,undefined);assert.equal(got.pendingEnd,2);assert.deepEqual(got.cells[0].before,stone);
});
test('Incremental: cada corte de banco o puntero conserva solo el progreso confirmado anterior o nuevo',()=>{
 for(const after of [false,true])for(const failure of [1,2,3]){
  const s=state(),store=new Store(),j=journal(store);j.write(s);s.event.cursor=1;s.event.pendingEnd=1;s.event.hadWrites=true;j.patch(formationProgress(s.event,new Map()));
  store.calls=0;store.failAt=failure;store.after=after;s.event.cursor=2;s.event.pendingEnd=3;
  try{j.patch(formationProgress(s.event,new Map()));}catch{}
  const got=journal(store).read().event;assert.ok(got.cursor===1||got.cursor===2);
  assert.equal(got.pendingEnd,got.cursor===1?1:3);assert.deepEqual(got.cells[2].before,stone);
 }
});
test('Incremental: un guardado completo cortado no combina la nueva base con el delta anterior',()=>{
 for(let failure=1;failure<=15;failure++){
  const s=state(),store=new Store(),j=journal(store);j.write(s);s.event.cursor=1;s.event.pendingEnd=1;s.event.hadWrites=true;j.patch(formationProgress(s.event,new Map()));
  s.event.cells[0].touched=true;s.event.phase='building';store.calls=0;store.failAt=failure;
  try{j.write(s);}catch{}
  const got=journal(store).read().event;assert.ok(['falling','building'].includes(got.phase));assert.equal(got.cursor,1);assert.equal(got.cells[0].touched,true);
 }
});
test('Incremental: corrupción o pérdida de delta impide recuperar con una base atrasada',()=>{
 for(const action of ['corrupt','missing']){
  const s=state(),store=new Store(),j=journal(store);j.write(s);s.event.pendingEnd=1;j.patch(formationProgress(s.event,new Map()));
  const meta=JSON.parse(store.data.get('warland_venue:journal')),key=`warland_venue:journal:patch:${meta.patch.bank}:0`;
  if(action==='corrupt')store.data.set(key,'broken');else store.data.delete(key);
  assert.throws(()=>journal(store).read(),/incremental/);
 }
});
test('Incremental: rebase acumulativo conserva huecos ajenos y hojas desaparecidas, nunca adopta un cofre',()=>{
 const s=state(),store=new Store(),j=journal(store);s.event.cells[1].before={type:'minecraft:oak_leaves',states:{persistent_bit:false,update_bit:false}};j.write(s);
 const e=s.event,rebases=new Map([[0,air],[1,air]]);e.cursor=1;e.pendingEnd=2;j.patch(formationProgress(e,rebases));
 const got=journal(store).read().event;assert.deepEqual(got.cells[0].before,air);assert.deepEqual(got.cells[1].before,air);
 for(const before of [{type:'minecraft:chest',states:{}}, {...air,protected:true},{...air,preserve:true}]){
  const bad=formationProgress(e,new Map([[0,before]]));assert.throws(()=>applyFormationProgress(state(),bad),/formation-progress/);
 }
});
test('Incremental: identidad, fase y cursores incoherentes fallan antes de adoptar el registro',()=>{
 const s=state(),e=s.event;e.cursor=1;e.pendingEnd=2;const good=formationProgress(e,new Map());
 for(const change of [{eventId:'otro'},{phase:'sealed'},{cursor:-1},{pendingEnd:5},{pendingEnd:0},{cursor:301},{rebases:[[2,air]]}])assert.throws(()=>applyFormationProgress(state(),{...good,...change}),/formation-progress/);
 const legacy=state();delete legacy.event.formationV2;assert.throws(()=>applyFormationProgress(legacy,good),/formation-progress/);
});
test('Incremental: cambiar de fase consolida los rebases; una fase anterior no puede volver a aplicarlos',()=>{
 const s=state(),store=new Store(),j=journal(store);j.write(s);s.event.cursor=1;s.event.pendingEnd=1;
 j.patch(formationProgress(s.event,new Map([[0,air]])));
 const loaded=j.read();loaded.event.phase='building';j.write(loaded);
 assert.equal(JSON.parse(store.data.get('warland_venue:journal')).patch,undefined);
 assert.deepEqual(j.read().event.cells[0].before,air);
 const old=formationProgress(s.event,new Map([[0,air]]));assert.throws(()=>applyFormationProgress(loaded,old),/formation-progress-event/);
});
test('Incremental: avanzar una celda guarda menos del 2% de bytes del plan de 300 destinos',()=>{
 const s=state(),store=new Store(),j=journal(store);j.write(s);const fullBytes=store.bytes;
 store.bytes=0;store.calls=0;s.event.pendingEnd=1;s.event.hadWrites=true;j.patch(formationProgress(s.event,new Map()));
 assert.equal(store.calls,2);assert.ok(store.bytes<fullBytes*.02,`${store.bytes}/${fullBytes}`);assert.equal(j.read().event.pendingEnd,1);
});
test('Formación: bandera opcional acepta estados anteriores y rechaza dependencias incompatibles',()=>{
 const s=state();delete s.settings.formationV2;delete s.event.formationV2;assertState(s);
 s.event.formationV2=true;s.event.adaptiveCrater=false;assert.throws(()=>assertState(s),/formation-variant/);
});
test('Esquema 2 acota el diario nuevo: acepta formación actual y rechaza estados sin su variante',()=>{
 const s=state();s.schema=2;assertState(s);
 // El validador publicado 0.1.8 exige schema===1; no debe aceptar una base sin aplicar su delta.
 assert.notEqual(s.schema,1);delete s.event.formationV2;assert.throws(()=>assertState(s),/schema/);
 delete s.event;assert.throws(()=>assertState(s),/schema/);
});
