import test from 'node:test';
import assert from 'node:assert/strict';
import {CRATER_RADIUS,craterSurveyCells} from '../src/events/meteor/CraterSurvey.js';
import {surfaceBodyPlan} from '../src/events/meteor/SurfaceBodyPlan.js';
import {adaptiveCraterPlan} from '../src/events/meteor/AdaptiveCraterPlan.js';
import {terrainSurveyCells} from '../src/events/meteor/TerrainPlan.js';
import {MODEL_CELLS} from '../src/events/meteor/ShapeData.js';
import {keyOf} from '../src/core/Types.js';

const air={type:'minecraft:air',states:{}},stone={type:'minecraft:stone',states:{}};
const chest={type:'minecraft:chest',states:{},protected:true};
const sides=[{x:1,y:0,z:0},{x:-1,y:0,z:0},{x:0,y:1,z:0},{x:0,y:-1,z:0},{x:0,y:0,z:1},{x:0,y:0,z:-1}];
function samples(height=()=>0,above=()=>air){
 return new Map([...terrainSurveyCells('body_on_surface')].map(p=>[keyOf(p),p.y<height(p.x,p.z)?stone:above(p)]));
}
function compact(full){return new Map([...craterSurveyCells()].map(p=>[keyOf(p),full.get(keyOf(p))]));}
function outcome(fn){try{return {plan:fn()};}catch(error){return {code:error.code,message:error.message};}}

test('Sondeo de cráter: 5292 lecturas reales frente a10800, sin aumentar32 operaciones por tick',()=>{
 const before=[...terrainSurveyCells('body_on_surface')],after=[...craterSurveyCells()];
 assert.equal(before.length,10800);assert.equal(after.length,5292);assert.ok(after.length<before.length/2);
 assert.equal(Math.ceil(before.length/32),338);assert.equal(Math.ceil(after.length/32),166);
 assert.equal(new Set(after.map(keyOf)).size,after.length);
 assert.equal(new Set(after.map(p=>`${p.x},${p.z}`)).size,196);
 assert.deepEqual(after,[...craterSurveyCells()],'El orden no cambia entre candidatos');
 const original=new Set(before.map(keyOf));assert.ok(after.every(p=>original.has(keyOf(p))));
 assert.equal(after.some(p=>p.x===9&&p.z===9),false,'Solo elimina columnas externas a la huella y el halo');
});

test('Sondeo: todas las celdas potenciales conservan seis vecinos y columnas completas Y−13..13',()=>{
 const read=new Set([...craterSurveyCells()].map(keyOf));
 const columns=new Map(MODEL_CELLS.map(p=>[`${p.x},${p.z}`,{x:p.x,z:p.z}]));
 for(let x=-7;x<=6;x++)for(let z=-7;z<=6;z++)
  if(Math.hypot(x+.5,z+.5)<CRATER_RADIUS)columns.set(`${x},${z}`,{x,z});
 for(const {x,z} of columns.values())for(let y=-12;y<=12;y++){
  const p={x,y,z};assert.ok(read.has(keyOf(p)));
  for(const d of sides)assert.ok(read.has(keyOf({x:x+d.x,y:y+d.y,z:z+d.z})),`Halo ausente junto a ${keyOf(p)}`);
 }
 for(const p of craterSurveyCells())for(const y of [-13,13])assert.ok(read.has(keyOf({...p,y})));
});

test('Cuerpo 0.1.7: forma idéntica con región explícita; el contrato rectangular por defecto sigue estricto',()=>{
 const fixtures=[samples(),samples(x=>Math.floor(x/2)),samples(x=>x<0?-40:0),
  samples(()=>0,p=>p.x===0&&p.z===0&&p.y<8?{type:'minecraft:oak_log',states:{pillar_axis:'y'}}:air)];
 for(const full of fixtures){
  const before=structuredClone(full),small=compact(full);
  assert.deepEqual(surfaceBodyPlan(1,small,undefined,craterSurveyCells()),surfaceBodyPlan(1,full));
  assert.deepEqual(full,before);
  assert.throws(()=>surfaceBodyPlan(1,small),error=>error.code==='incomplete','La ruta antigua no infiere muestras ausentes');
 }
});

test('Cuerpo: cofre en masa o borde conserva rechazo; datos protegidos recortan exactamente las mismas celdas',()=>{
 for(const point of [{x:0,y:2,z:0},{x:4,y:0,z:1}]){
  const full=samples();full.set(keyOf(point),chest);
  const a=outcome(()=>surfaceBodyPlan(1,full)),b=outcome(()=>surfaceBodyPlan(1,compact(full),undefined,craterSurveyCells()));
  assert.equal(a.code,'container');assert.deepEqual(b,a);
 }
 const full=samples();full.set('1,3,1',{type:'minecraft:oak_sign',states:{},preserve:true});
 assert.deepEqual(surfaceBodyPlan(1,compact(full),undefined,craterSurveyCells()),surfaceBodyPlan(1,full));
});

test('Borde del cráter: el cofre cardinal exterior se lee realmente; retirar una muestra nunca se rellena con aire',()=>{
 const full=samples(),outside={x:7,y:0,z:0};full.set(keyOf(outside),chest);
 const small=compact(full);assert.equal(small.get(keyOf(outside)),chest);
 const required={x:0,y:0,z:0};small.delete(keyOf(required));
 assert.throws(()=>surfaceBodyPlan(1,small,undefined,craterSurveyCells()),error=>error.code==='incomplete');
});

test('Cráter completo: el muestreo reducido conserva exactamente plan, orden y destinos en seco, ladera y líquidos',()=>{
 const water={type:'minecraft:water',states:{liquid_depth:0}},lava={type:'minecraft:lava',states:{liquid_depth:0}};
 const fixtures=[{full:samples()},{full:samples(x=>Math.floor(x/3))},
  {full:samples(()=>0,()=>water),hint:'water'},{full:samples(()=>0,()=>lava),hint:'lava'},
  {full:samples(()=>0,p=>p.x===0&&p.z===0&&p.y<6?{type:'minecraft:brick_block',states:{}}:air)}];
 for(const {full,hint} of fixtures){
  const before=structuredClone(full),small=compact(full),expected=adaptiveCraterPlan(1,full,hint);
  assert.ok(expected.cells.some(c=>c.kind==='excavate'),'El caso realmente ejercita excavación');
  assert.deepEqual(adaptiveCraterPlan(1,small,hint),expected);
  assert.deepEqual(full,before,'El plan no sustituye las muestras originales por terreno virtual');
 }
});

test('Cráter y cofres: el halo reducido conserva rechazo tanto dentro como junto a la excavación exterior',()=>{
 const baseline=adaptiveCraterPlan(1,samples());
 const outer=baseline.cells.filter(c=>c.kind==='excavate').sort((a,b)=>b.p.x-a.p.x||a.p.y-b.p.y)[0];
 assert.ok(outer);
 const halo={x:outer.p.x+1,y:outer.p.y+baseline.centerOffsetY,z:outer.p.z};
 for(const point of [{x:0,y:0,z:0},halo]){
  const full=samples();full.set(keyOf(point),chest);
  const small=compact(full);assert.equal(small.get(keyOf(point)),chest,'El halo incluye la lectura real del cofre');
  const expected=outcome(()=>adaptiveCraterPlan(1,full));
  assert.equal(expected.code,'container',keyOf(point));
  assert.deepEqual(outcome(()=>adaptiveCraterPlan(1,small)),expected);
 }
 const full=samples();full.set('9,0,9',chest);
 assert.deepEqual(adaptiveCraterPlan(1,compact(full)),adaptiveCraterPlan(1,full),'Un cofre lejos de todas las escrituras no cambia el plan');
});
