import test from 'node:test';
import assert from 'node:assert/strict';
import {surfaceBodyPlan} from '../src/events/meteor/SurfaceBodyPlan.js';
import {terrainSurveyCells,inspectTerrainBlock,isTerrainSupport,TerrainPlanError} from '../src/events/meteor/TerrainPlan.js';
import {MODEL_CELLS} from '../src/events/meteor/ShapeData.js';
import {IDS} from '../src/config/Constants.js';
import {keyOf} from '../src/core/Types.js';
import {cleanupDecision} from '../src/core/Transaction.js';
const stone={type:'minecraft:stone',states:{}},air={type:'minecraft:air',states:{}};
const profile=new Map();for(const p of MODEL_CELLS){const key=`${p.x},${p.z}`;profile.set(key,(profile.get(key)??0)+1);}
const sides=[{x:1,y:0,z:0},{x:-1,y:0,z:0},{x:0,y:1,z:0},{x:0,y:-1,z:0},{x:0,y:0,z:1},{x:0,y:0,z:-1}];
const add=(p,d)=>({x:p.x+d.x,y:p.y+d.y,z:p.z+d.z});
function terrain(height=()=>0,above=()=>air){
 const samples=new Map();for(const p of terrainSurveyCells('body_on_surface'))
  samples.set(keyOf(p),p.y<height(p.x,p.z)?stone:above(p));
 return samples;
}
function connected(cells){
 const remaining=new Set(cells.map(c=>keyOf(c.p))),queue=[cells[0].p];remaining.delete(keyOf(queue[0]));
 for(let cursor=0;cursor<queue.length;cursor++)for(const d of sides){const p=add(queue[cursor],d);if(remaining.delete(keyOf(p)))queue.push(p);}
 return remaining.size===0;
}
function invariant(result,samples){
 assert.ok(result.cells.every(c=>c.kind==='meteor'&&c.after.type!==air.type));
 assert.equal(result.cells.filter(c=>c.after.type===IDS.core).length,24);
 assert.equal(new Set(result.cells.map(c=>keyOf(c.p))).size,result.cells.length);
 assert.ok(result.cells.length<=MODEL_CELLS.length);assert.ok(connected(result.cells));
 const columns=new Map();
 for(const cell of result.cells){
  const p={...cell.p,y:cell.p.y+result.centerOffsetY},before=samples.get(keyOf(p));
  assert.ok(before);assert.notEqual(inspectTerrainBlock(before,'body_on_surface'),'ground',`Suelo alterado en ${keyOf(p)}`);
  const key=`${cell.p.x},${cell.p.z}`,ys=columns.get(key)??[];ys.push(cell.p.y);columns.set(key,ys);
 }
 for(const [key,ys] of columns)assert.ok(ys.length<=profile.get(key),`Columna estirada en ${key}`);
}
test('Cuerpo sobre plano: 335 voxels, 24 núcleos interiores y suelo completamente intacto',()=>{
 const samples=terrain(),result=surfaceBodyPlan(1,samples);invariant(result,samples);
 assert.equal(result.cells.length,335);assert.equal(result.centerOffsetY,0);
 assert.equal(Math.min(...result.cells.map(c=>c.p.y)),0);assert.equal(Math.max(...result.cells.map(c=>c.p.y)),8);
 assert.ok(result.cells.every(c=>samples.get(keyOf(c.p)).type===air.type));
 const own=new Set(result.cells.map(c=>keyOf(c.p)));
 for(const core of result.cells.filter(c=>c.after.type===IDS.core))
  assert.ok(sides.every(d=>own.has(keyOf(add(core.p,d)))),'Núcleo expuesto en plano pese a haber interior disponible');
});
test('Ladera: cambia la forma de la masa por columnas, sin excavar ni crear apoyos',()=>{
 const height=x=>Math.floor(x/2),samples=terrain(height),result=surfaceBodyPlan(1,samples);invariant(result,samples);
 const columns=new Map();for(const cell of result.cells){const key=`${cell.p.x},${cell.p.z}`;columns.set(key,Math.min(columns.get(key)??Infinity,cell.p.y));}
 for(const [key,y] of columns){const [x,z]=key.split(',').map(Number);assert.equal(y+result.centerOffsetY,height(x,z));}
 assert.notDeepEqual(result.cells.map(c=>c.p),surfaceBodyPlan(1,terrain()).cells.map(c=>c.p));
 assert.ok(result.cells.every(c=>c.kind!=='excavate'&&c.kind!=='decoration'));
});
test('Acantilado profundo: recorta el lado sin apoyo local y no fabrica una torre hasta el fondo',()=>{
 const samples=terrain(x=>x<0?-40:0),result=surfaceBodyPlan(1,samples);invariant(result,samples);
 assert.ok(result.cells.every(c=>c.p.x>=0&&c.p.y>=0));assert.ok(result.cells.length<335);
 assert.equal(result.cells.some(c=>c.kind==='decoration'),false);
});
test('Pared elevada al borde: la columna fuera del muestreo se omite sin rechazar toda la masa',()=>{
 const samples=terrain(x=>x>=2?40:0),result=surfaceBodyPlan(1,samples);invariant(result,samples);
 assert.ok(result.cells.every(c=>c.p.x<2));assert.ok(result.cells.length>=24);
});
test('Depresión abrupta: conserva una única masa conectada, sin fragmentos flotantes aparte',()=>{
 const samples=terrain(x=>x<0?-11:0),result=surfaceBodyPlan(1,samples);invariant(result,samples);
 assert.ok(result.cells.every(c=>c.p.x>=0));
});
test('Aguja estrecha: no traslada el meteorito al fondo vecino para inventar espacio de núcleo',()=>{
 const samples=terrain((x,z)=>x===0&&z===0?0:-11);
 assert.throws(()=>surfaceBodyPlan(1,samples),e=>e.code==='core_space');
});
test('Agua y lava: el cuerpo se posa encima del lecho y no reemplaza suelo ni drena',()=>{
 for(const kind of ['water','lava']){
  const fluid={type:`minecraft:${kind}`,states:{liquid_depth:0}},samples=terrain(()=>0,()=>fluid);
  const result=surfaceBodyPlan(1,samples,kind);invariant(result,samples);
  assert.equal(result.environment,kind);assert.equal(result.cells.length,335);
  assert.ok(result.cells.every(c=>samples.get(keyOf(c.p)).type===fluid.type));
 }
});
test('Orilla: aire y líquido comparten la misma masa sin abrir canales ni transformar terreno',()=>{
 const water={type:'minecraft:water',states:{liquid_depth:0}};
 const samples=terrain(()=>0,p=>p.x<0?water:air),result=surfaceBodyPlan(1,samples);invariant(result,samples);
 assert.equal(result.environment,'dry');assert.ok(result.cells.some(c=>samples.get(keyOf(c.p)).type===water.type));
 assert.ok(result.cells.some(c=>samples.get(keyOf(c.p)).type===air.type));
});
test('Árboles y hojas no elevan el ancla ni prohíben el impacto; solo cambian celdas del cuerpo',()=>{
 const samples=terrain();for(let y=0;y<8;y++)samples.set(`0,${y},0`,{type:'minecraft:oak_log',states:{pillar_axis:'y'}});
 for(let x=-2;x<=2;x++)for(let z=-2;z<=2;z++)samples.set(`${x},9,${z}`,{type:'minecraft:oak_leaves',states:{update_bit:false,persistent_bit:false}});
 const result=surfaceBodyPlan(1,samples);invariant(result,samples);assert.equal(result.centerOffsetY,0);
 assert.ok(result.cells.some(c=>keyOf(c.p)==='0,0,0'));assert.equal(result.cells.some(c=>keyOf(c.p)==='0,9,0'),false);
});
test('Contenedores: rechaza un cuerpo o vecino afectados, pero permite un cofre lejos de la masa',()=>{
 for(const p of [{x:0,y:2,z:0},{x:4,y:0,z:1}]){
  const samples=terrain();samples.set(keyOf(p),{type:'minecraft:chest',states:{},protected:true});
  assert.throws(()=>surfaceBodyPlan(1,samples),e=>e instanceof TerrainPlanError&&e.code==='container'&&keyOf(e.p)===keyOf(p));
 }
 const far=terrain();far.set('8,1,8',{type:'minecraft:barrel',states:{},protected:true});
 const result=surfaceBodyPlan(1,far);invariant(result,far);assert.equal(result.cells.some(c=>keyOf(c.p)==='8,1,8'),false);
});
test('Datos y halo conservados: recorta la masa y redistribuye exactamente 24 núcleos',()=>{
 const samples=terrain(),kept={type:'minecraft:oak_sign',states:{},preserve:true,support:false};samples.set('1,3,1',kept);
 const result=surfaceBodyPlan(1,samples);invariant(result,samples);
 for(const p of [{x:1,y:3,z:1},...sides.map(d=>add({x:1,y:3,z:1},d))])
  assert.equal(result.cells.some(c=>keyOf(c.p)===keyOf(p)),false);
 assert.equal(samples.get('1,3,1'),kept);
});
test('Límites honestos: sin superficie, halo incompleto o masa conservada insuficiente no inventa mineral',()=>{
 assert.throws(()=>surfaceBodyPlan(1,terrain(()=>-40)),e=>e.code==='no_ground');
 const missing=terrain();missing.delete('9,13,9');assert.throws(()=>surfaceBodyPlan(1,missing),e=>e.code==='incomplete');
 const kept=terrain();for(const p of terrainSurveyCells('body_on_surface'))if(p.y>=0)
  kept.set(keyOf(p),{type:'minecraft:oak_sign',states:{},support:false,preserve:true});
 assert.throws(()=>surfaceBodyPlan(1,kept),e=>e.code==='core_space');
});
test('Plan reproducible y muestras intactas: mismo relieve y política producen las mismas celdas',()=>{
 const samples=terrain(x=>Math.floor(x/2)),before=structuredClone(samples);
 const a=surfaceBodyPlan(1,samples),b=surfaceBodyPlan(1,samples);
 assert.deepEqual(a,b);assert.deepEqual(samples,before);
});
test('Obstáculos sustituidos se destruyen tras confirmar; rollback y suelo conservan su contrato',()=>{
 const samples=terrain(),obstacles=[
  [{x:1,y:1,z:1},'minecraft:brick_block'],
  [{x:-1,y:0,z:0},'minecraft:oak_planks'],
  [{x:0,y:1,z:1},'minecraft:glass'],
  [{x:0,y:0,z:0},'minecraft:oak_log'],
 ];
 for(const [p,type] of obstacles)samples.set(keyOf(p),{type,states:{}});
 const result=surfaceBodyPlan(1,samples);invariant(result,samples);assert.equal(result.centerOffsetY,0);
 for(const [p,type] of obstacles){
  const cell=result.cells.find(c=>keyOf(c.p)===keyOf(p));assert.ok(cell,type);assert.equal(cell.restoreOnCleanup,false);
  const record={...cell,before:samples.get(keyOf(p))};
  assert.equal(cleanupDecision(record,cell.after,1,false,'dry',true),'remove');
  assert.equal(cleanupDecision(record,cell.after,1,true,'dry',true),'restore');
  assert.equal(cleanupDecision(record,air,1,false,'dry',true),'skip');
 }
 for(const type of ['minecraft:brick_block','minecraft:oak_planks','minecraft:glass']){
  assert.equal(inspectTerrainBlock(type,'body_on_surface'),'plant');
  assert.equal(inspectTerrainBlock(type,'containers'),'ground');
  assert.equal(isTerrainSupport(type,'body_on_surface'),true,'Un obstáculo sigue siendo apoyo físico para evacuación');
 }
 for(const type of ['minecraft:stone','minecraft:dirt_with_roots','minecraft:sandstone','minecraft:blue_ice',
  'minecraft:pale_moss_block','minecraft:smooth_basalt','minecraft:orange_terracotta'])
  assert.equal(inspectTerrainBlock(type,'body_on_surface'),'ground');
 assert.ok(result.cells.every(c=>samples.get(keyOf(c.p)).type!=='minecraft:stone'));
});
test('Líquidos reemplazados conservan restauración por celda y nunca se convierten en cubeta',()=>{
 for(const kind of ['water','lava']){
  const fluid={type:`minecraft:${kind}`,states:{liquid_depth:0}},samples=terrain(()=>0,()=>fluid);
  const result=surfaceBodyPlan(1,samples,kind);
  assert.ok(result.cells.every(c=>c.restoreOnCleanup===true));
  const cell=result.cells[0],record={...cell,before:fluid};
  assert.equal(cleanupDecision(record,cell.after,1,false,kind,true),'restore');
  assert.equal(cleanupDecision(record,cell.after,1,true,kind,true),'restore');
 }
});
test('Celdas antiguas persistidas conservan restitución aunque los planes nuevos sean destructivos',()=>{
 const samples=terrain();samples.set('0,0,0',{type:'minecraft:oak_log',states:{pillar_axis:'y'}});
 const cell=surfaceBodyPlan(1,samples).cells.find(c=>keyOf(c.p)==='0,0,0');assert.ok(cell);
 const current={...cell,before:samples.get('0,0,0')},savedBeforeUpdate={...current,restoreOnCleanup:true};
 assert.equal(cleanupDecision(current,cell.after,1,false,'dry',true),'remove');
 assert.equal(cleanupDecision(savedBeforeUpdate,cell.after,1,false,'dry',true),'restore');
 assert.equal(savedBeforeUpdate.restoreOnCleanup,true);
});
