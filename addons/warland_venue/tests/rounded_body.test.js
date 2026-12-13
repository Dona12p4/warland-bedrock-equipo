import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {roundedBodyPlan} from '../src/events/meteor/RoundedBodyPlan.js';
import {adaptiveCraterPlan} from '../src/events/meteor/AdaptiveCraterPlan.js';
import {craterSurveyCells} from '../src/events/meteor/CraterSurvey.js';
import {MODEL_CELLS} from '../src/events/meteor/ShapeData.js';
import {inspectTerrainBlock} from '../src/events/meteor/TerrainPlan.js';
import {IDS} from '../src/config/Constants.js';
import {keyOf} from '../src/core/Types.js';
import {liquidKind} from '../src/core/Fluids.js';

const air={type:'minecraft:air',states:{}},stone={type:'minecraft:stone',states:{}};
const sides=[{x:1,y:0,z:0},{x:-1,y:0,z:0},{x:0,y:1,z:0},{x:0,y:-1,z:0},{x:0,y:0,z:1},{x:0,y:0,z:-1}];
const add=(p,d)=>({x:p.x+d.x,y:p.y+d.y,z:p.z+d.z});
const model=new Set(MODEL_CELLS.map(p=>keyOf({...p,y:p.y+6})));
const absolute=(cell,result)=>({...cell.p,y:cell.p.y+result.centerOffsetY});
function fixture(height=()=>0,medium='air'){
 const above=medium==='air'?air:{type:`minecraft:${medium}`,states:{liquid_depth:0}};
 return new Map([...craterSurveyCells()].map(p=>[keyOf(p),p.y<height(p.x,p.z)?stone:above]));
}
const plan=(samples,hint)=>roundedBodyPlan(1,samples,hint,craterSurveyCells());
function checkBody(result,samples){
 const cells=result.cells.filter(c=>c.kind==='meteor'),keys=new Set(cells.map(c=>keyOf(c.p)));
 assert.equal(keys.size,cells.length);assert.ok(cells.length>=24&&cells.length<=335);
 assert.equal(cells.filter(c=>c.after.type===IDS.core).length,24);
 assert.ok(cells.every(c=>model.has(keyOf(c.p))),'El relieve desplazó un voxel fuera del R3 rígido');
 const remaining=new Set(keys),queue=[cells[0].p];remaining.delete(keyOf(queue[0]));
 for(let cursor=0;cursor<queue.length;cursor++)for(const side of sides){
  const next=add(queue[cursor],side);if(remaining.delete(keyOf(next)))queue.push(next);
 }
 assert.equal(remaining.size,0,'Hay fragmentos separados');
 if(samples){
  assert.ok(cells.every(c=>inspectTerrainBlock(samples.get(keyOf(absolute(c,result))),'body_on_surface')!=='ground'));
  assert.ok(cells.some(c=>inspectTerrainBlock(samples.get(keyOf(add(absolute(c,result),{x:0,y:-1,z:0}))),'body_on_surface')==='ground'),'Masa sin contacto con suelo');
 }
 return cells;
}
test('R3 rígido sobre plano: conserva exactamente sus 335 voxels y su perfil redondeado aprobado',()=>{
 const samples=fixture(),before=structuredClone(samples),result=plan(samples),cells=checkBody(result,samples);
 assert.deepEqual(new Set(cells.map(c=>keyOf(c.p))),model);assert.equal(result.centerOffsetY,0);
 const layers=Array.from({length:9},(_,y)=>cells.filter(c=>c.p.y===y).length);
 assert.deepEqual(layers,[10,33,45,50,56,48,48,34,11]);
 const keys=new Set(cells.map(c=>keyOf(c.p)));
 const cores=cells.filter(c=>c.after.type===IDS.core);
 assert.equal(cores.filter(c=>sides.every(d=>keys.has(keyOf(add(c.p,d))))).length,21);
 assert.equal(cores.filter(c=>sides.some(d=>d.y===0&&!keys.has(keyOf(add(c.p,d))))).length,3);
 assert.deepEqual(samples,before);assert.deepEqual(plan(samples),result);
});
test('Laderas: el cuerpo nunca se alarga ni desplaza columnas; solo recorta el suelo que lo intersecta',()=>{
 for(const height of [x=>Math.floor(x/2),x=>x,x=>-x,(_x,z)=>z]){
  const samples=fixture(height),result=plan(samples),cells=checkBody(result,samples);
  assert.ok(Math.max(...cells.map(c=>c.p.y))-Math.min(...cells.map(c=>c.p.y))+1<=9);
  assert.ok(result.cells.every(c=>c.kind==='meteor'));
 }
});
test('Acantilado: admite voladizo conectado, sin satélites ni apoyos artificiales hasta el fondo',()=>{
 const samples=fixture(x=>x>0?-40:0),result=plan(samples),cells=checkBody(result,samples);
 assert.equal(cells.length,335);assert.ok(cells.some(c=>c.p.x>0));
 assert.ok(cells.every(c=>c.p.y>=0));
});
test('Datos y bedrock: recorta su halo y redistribuye solo 24 núcleos en una masa apoyada',()=>{
 for(const [type,metadata] of [['minecraft:oak_sign',{preserve:true}],['minecraft:bedrock',{}]]){
  const samples=fixture(),p={x:1,y:4,z:1};samples.set(keyOf(p),{type,states:{},...metadata});
  const result=plan(samples),cells=checkBody(result,samples);assert.ok(cells.length<335);
  assert.ok(cells.every(c=>Math.abs(c.p.x-p.x)+Math.abs(c.p.y-p.y)+Math.abs(c.p.z-p.z)>1));
 }
});
test('Contenedor en cuerpo o soporte: rechazo explícito sin mutar sus datos; fuera de huella no bloquea',()=>{
 for(const p of [{x:0,y:4,z:0},{x:4,y:4,z:0}]){
  const samples=fixture(),chest={type:'minecraft:chest',states:{},protected:true};samples.set(keyOf(p),chest);
  assert.throws(()=>plan(samples),e=>e.code==='container');assert.equal(samples.get(keyOf(p)),chest);
 }
 const samples=fixture();samples.set('7,4,0',{type:'minecraft:barrel',states:{},protected:true});
 assert.doesNotThrow(()=>plan(samples));
});
test('Sin apoyo o sin muestras: no inventa superficie, volumen ni núcleos para mantener la esfera',()=>{
 assert.throws(()=>plan(fixture(()=>-40)),e=>e.code==='no_ground');
 const missing=fixture();missing.delete('0,4,0');assert.throws(()=>plan(missing),e=>e.code==='incomplete');
 const unsupported=fixture();for(const p of craterSurveyCells())if(p.y===0)
  unsupported.set(keyOf(p),{type:'minecraft:oak_sign',states:{},preserve:true});
 assert.throws(()=>plan(unsupported),e=>e.code==='core_space');
});
test('Cráter nuevo seco: unión sin aire temporal bajo el cuerpo y forma rígida a centro coherente',()=>{
 for(const height of [()=>0,x=>Math.floor(x/2),x=>x,x=>x>0?-12:0]){
  const samples=fixture(height),before=structuredClone(samples),result=adaptiveCraterPlan(1,samples,undefined,true);
  checkBody(result);assert.ok(result.centerOffsetY>=-3&&result.centerOffsetY<=0);
  assert.equal(new Set(result.cells.map(c=>keyOf(c.p))).size,result.cells.length);
  assert.ok(result.cells.length<2500);assert.ok(result.cells.every(c=>Math.abs(c.p.y)<=12&&c.kind!=='decoration'));
  assert.deepEqual(samples,before);assert.ok(result.cells.some(c=>c.kind==='excavate'));
 }
});
test('Agua/lava: cuerpo rígido conserva restitución original y destino líquido del lecho excavado',()=>{
 for(const medium of ['water','lava']){
  const samples=fixture(()=>0,medium),body=plan(samples,medium);checkBody(body,samples);
  assert.equal(body.environment,medium);assert.ok(body.cells.every(c=>c.restoreOnCleanup));
  const result=adaptiveCraterPlan(1,samples,medium,true);checkBody(result);
  assert.equal(result.cells.some(c=>c.after.type===air.type),false);
  const ground=result.cells.filter(c=>c.kind==='meteor'&&samples.get(keyOf(absolute(c,result))).type===stone.type);
  assert.ok(ground.length);assert.ok(ground.every(c=>liquidKind(c.cleanupTarget?.type)===medium&&c.restoreOnCleanup===false));
  assert.ok(result.cells.filter(c=>liquidKind(samples.get(keyOf(absolute(c,result))).type)).every(c=>c.restoreOnCleanup===true));
 }
});
test('Caracterización 0.1.8: omitir el nuevo parámetro o usar false conserva los cuatro planes exactos previos',()=>{
 const fixtures=[
  [()=>0,'air','0b424dd40dae9badd76e3e8e7291bfefd66d007fc4e7a25cb7a9807b81a58e49'],
  [x=>Math.floor(x/2),'air','aba44d302d9bfbd201da68caa7a4216560819b620d04229e6ac522ee20070e67'],
  [()=>0,'water','690edf9ab9f40c265c40f08bb5a8987044907a97261183a6ef1f60149c5f72ad'],
  [()=>0,'lava','2500a5a8bc793d3e981264f0deb0b968583f4891c571efbec2455dc70d87afe2'],
 ];
 for(const [height,medium,hash] of fixtures){
  const samples=fixture(height,medium),hint=medium==='air'?undefined:medium;
  const result=adaptiveCraterPlan(1,samples,hint);
  assert.equal(createHash('sha256').update(JSON.stringify(result)).digest('hex'),hash);
  assert.deepEqual(adaptiveCraterPlan(1,samples,hint,false),result);
 }
});
