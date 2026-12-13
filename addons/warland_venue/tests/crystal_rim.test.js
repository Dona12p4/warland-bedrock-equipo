import test from 'node:test';
import assert from 'node:assert/strict';
import {crystalRimPlan,CRYSTAL_RIM_MAX_CELLS} from '../src/events/meteor/CrystalRimPlan.js';
import {adaptiveCraterPlan} from '../src/events/meteor/AdaptiveCraterPlan.js';
import {craterSurveyCells} from '../src/events/meteor/CraterSurvey.js';
import {cleanupDecision} from '../src/core/Transaction.js';
import {keyOf} from '../src/core/Types.js';
import {IDS,LIMITS} from '../src/config/Constants.js';
import {liquidKind} from '../src/core/Fluids.js';

const air={type:'minecraft:air',states:{}},stone={type:'minecraft:stone',states:{}};
const sides=[{x:1,y:0,z:0},{x:-1,y:0,z:0},{x:0,y:1,z:0},{x:0,y:-1,z:0},{x:0,y:0,z:1},{x:0,y:0,z:-1}];
const add=(p,d)=>({x:p.x+d.x,y:p.y+d.y,z:p.z+d.z});
const absolute=(p,result)=>({...p,y:p.y+result.centerOffsetY});
const fixture=(height=()=>0,medium='air')=>new Map([...craterSurveyCells()].map(p=>
 [keyOf(p),p.y<height(p.x,p.z)?stone:medium==='air'?air:{type:`minecraft:${medium}`,states:{liquid_depth:0}}]));
const crater=samples=>adaptiveCraterPlan(1,samples,undefined,true);
const decoration=result=>result.cells.filter(c=>c.kind==='decoration');

test('Anillo B: máximo24 pisos ya expuestos, a1–2columnas del cuerpo; conserva geometría y recompensa',()=>{
 for(const height of [()=>0,x=>Math.floor(x/2),x=>x>0?-12:0]){
  const samples=fixture(height),plan=crater(samples),original=structuredClone(plan),saved=structuredClone(samples);
  const result=crystalRimPlan(plan,samples),rim=decoration(result),before=new Map(plan.cells.map(c=>[keyOf(c.p),c]));
  const final=p=>before.get(keyOf(p))?.after??samples.get(keyOf(absolute(p,plan)));
  assert.equal(rim.length,24);assert.ok(rim.length<=CRYSTAL_RIM_MAX_CELLS);
  assert.equal(new Set(result.cells.map(c=>keyOf(c.p))).size,result.cells.length);
  assert.equal(result.cells.filter(c=>c.after.type===IDS.core).length,24);
  assert.ok(plan.cells.every(c=>result.cells.includes(c)),'No reemplaza el plan ni fabrica una segunda escritura en una celda');
  for(const c of rim){
   assert.equal(before.has(keyOf(c.p)),false);assert.equal(samples.get(keyOf(absolute(c.p,plan))).type,stone.type);
   assert.equal(c.restoreOnCleanup,false);assert.deepEqual(c.after.states,{pillar_axis:'y'});
   assert.ok(['minecraft:deepslate','minecraft:basalt'].includes(c.after.type));
   assert.ok([1,2].every(y=>final(add(c.p,{x:0,y,z:0})).type===air.type));
   const distance=Math.min(...plan.cells.filter(c=>c.kind==='meteor').map(b=>Math.max(Math.abs(c.p.x-b.p.x),Math.abs(c.p.z-b.p.z))));
   assert.ok(distance>=1&&distance<=2);assert.ok(Math.hypot(c.p.x+.5,c.p.z+.5)<7);
  }
  assert.deepEqual(samples,saved);assert.deepEqual(plan,original);assert.deepEqual(crystalRimPlan(plan,samples),result);
 }
});

test('Anillo B: no toca datos, contenedores ni su soporte; halo incompleto y sustrato valioso se omiten',()=>{
 const samples=fixture(),plan=crater(samples),target=decoration(crystalRimPlan(plan,samples))[0];
 const p=absolute(target.p,plan),targetKey=keyOf(target.p);
 for(const d of [{x:0,y:0,z:0},...sides])for(const value of [
  {type:'minecraft:chest',states:{},protected:true},
  {type:'custom:data_block',states:{},preserve:true},
  {type:'minecraft:bedrock',states:{}},undefined]){
  const modified=new Map(samples),q=keyOf(add(p,d));if(value)modified.set(q,value);else modified.delete(q);
  assert.equal(decoration(crystalRimPlan(plan,modified)).some(c=>keyOf(c.p)===targetKey),false);
 }
 for(const value of [{type:'minecraft:diamond_ore',states:{}},{...stone,support:false},air,
  {type:'minecraft:lava',states:{liquid_depth:0}}]){
  const modified=new Map(samples);modified.set(keyOf(p),value);
  assert.equal(decoration(crystalRimPlan(plan,modified)).some(c=>keyOf(c.p)===targetKey),false);
 }
});

test('Anillo B: no drena agua/lava, no rellena una pared y respeta el límite global del diario',()=>{
 for(const medium of ['water','lava']){
  const samples=fixture(()=>0,medium),plan=crater(samples);
  assert.deepEqual(crystalRimPlan(plan,samples),plan);
 }
 const samples=fixture(),plan=crater(samples),target=decoration(crystalRimPlan(plan,samples))[0];
 const blocked={...plan,cells:plan.cells.filter(c=>keyOf(c.p)!==keyOf(add(target.p,{x:0,y:1,z:0})))};
 assert.equal(decoration(crystalRimPlan(blocked,samples)).some(c=>keyOf(c.p)===keyOf(target.p)),false);
 const extra=Array.from({length:LIMITS.maxCells-plan.cells.length-1},(_,i)=>
  ({p:{x:100+i,y:0,z:100},kind:'excavate',after:air}));
 const limited=crystalRimPlan({...plan,cells:[...plan.cells,...extra]},samples);
 assert.equal(limited.cells.length,LIMITS.maxCells);assert.equal(decoration(limited).length,1);
});

test('Anillo B: límite inferior y muestras reales impiden decorar fuera del volumen autorizado',()=>{
 const samples=fixture(()=>-11),plan={centerOffsetY:0,environment:'dry',cells:[
  {p:{x:0,y:-12,z:0},kind:'excavate',after:air},
  {p:{x:1,y:0,z:0},kind:'meteor',after:{type:IDS.rock,states:{[IDS.slot]:1}}}]};
 samples.set('0,-11,0',air);
 assert.equal(decoration(crystalRimPlan(plan,samples)).length,0,'El suelo Y−13 no es una celda autorizada aunque tenga muestra');
});

test('Anillo B: después de confirmar permanece; cancelación previa restaura el original y no pisa ajenos',()=>{
 const samples=fixture(),plan=crater(samples),target=decoration(crystalRimPlan(plan,samples))[0];
 const cell={...target,before:samples.get(keyOf(absolute(target.p,plan))),touched:true};
 assert.equal(cleanupDecision(cell,cell.after,1,false,'dry',true,true,true),'skip');
 assert.equal(cleanupDecision(cell,air,1,false,'dry',true,true,true),'skip','Piedra minada no vuelve');
 assert.equal(cleanupDecision(cell,cell.after,1,true,'dry',true,true,true),'restore');
 assert.equal(cleanupDecision(cell,cell.before,1,true,'dry',true,true,true),'skip');
 assert.equal(cleanupDecision(cell,{type:'minecraft:chest',states:{}},1,true,'dry',true,true,true),'conflict');
 assert.equal(cleanupDecision(cell,cell.after,1,false,'dry',true,true,false),'conflict','La bandera nueva no cambia eventos anteriores');
});

test('Vetas B: tres núcleos bajos con cara lateral libre; otros21 interiores sin aumentar recompensa',()=>{
 for(const [height,medium] of [[()=>0,'air'],[x=>Math.floor(x/2),'air'],[()=>0,'water'],[()=>0,'lava']]){
  const samples=fixture(height,medium),plan=crater(samples),body=plan.cells.filter(c=>c.kind==='meteor');
  const bodyKeys=new Set(body.map(c=>keyOf(c.p))),final=new Map(plan.cells.map(c=>[keyOf(c.p),c.after]));
  const value=p=>final.get(keyOf(p))??samples.get(keyOf(absolute(p,plan)));
  const cores=body.filter(c=>c.after.type===IDS.core);
  const exposed=cores.filter(c=>sides.some(d=>{
   if(d.y!==0||bodyKeys.has(keyOf(add(c.p,d))))return false;
   const block=value(add(c.p,d));return block.type===air.type||liquidKind(block.type)!==undefined;
  }));
  assert.equal(cores.length,24);assert.equal(exposed.length,3);assert.ok(exposed.every(c=>c.p.y<=2));
  assert.equal(new Set(exposed.map(c=>`${c.p.x},${c.p.z}`)).size,3);
  assert.equal(cores.filter(c=>sides.every(d=>bodyKeys.has(keyOf(add(c.p,d))))).length,21);
 }
});
