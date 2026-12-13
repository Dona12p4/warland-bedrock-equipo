import test from 'node:test';
import assert from 'node:assert/strict';
import {adaptiveCraterPlan,CRATER_MAX_DEPTH} from '../src/events/meteor/AdaptiveCraterPlan.js';
import {craterSurveyCells,CRATER_RADIUS} from '../src/events/meteor/CraterSurvey.js';
import {keyOf} from '../src/core/Types.js';
import {IDS} from '../src/config/Constants.js';
import {liquidKind} from '../src/core/Fluids.js';
const air={type:'minecraft:air',states:{}},stone={type:'minecraft:stone',states:{}};
function fixture(height=()=>0,ground=stone,above=()=>air){
 const samples=new Map();for(const p of craterSurveyCells())samples.set(keyOf(p),p.y<height(p.x,p.z)?ground:above(p));return samples;
}
const absolute=(cell,result)=>({...cell.p,y:cell.p.y+result.centerOffsetY});
function finalWorld(samples,result){const world=new Map(samples);for(const cell of result.cells)world.set(keyOf(absolute(cell,result)),cell.after);return world;}
function check(result,samples){
 assert.ok(result.centerOffsetY>=-3&&result.centerOffsetY<=0);assert.ok(result.cells.length<2500);
 assert.equal(result.cells.filter(c=>c.after.type===IDS.core).length,24);
 assert.equal(new Set(result.cells.map(c=>keyOf(c.p))).size,result.cells.length);
 assert.ok(result.cells.every(c=>Math.abs(c.p.y)<=12&&c.kind!=='decoration'));
 for(const cell of result.cells)assert.ok(samples.has(keyOf(absolute(cell,result))),`Falta before real ${keyOf(cell.p)}`);
}
test('Cráter plano: hueco visible, centro baja tres y cada celda tiene un único destino final',()=>{
 const samples=fixture(),before=structuredClone(samples),result=adaptiveCraterPlan(1,samples);check(result,samples);
 assert.equal(result.centerOffsetY,-3);assert.ok(result.cells.length<1000);
 const world=finalWorld(samples,result);assert.equal(world.get('6,-1,0').type,'minecraft:air');
 assert.equal(world.get('6,-2,0').type,'minecraft:stone');
 const center=result.cells.find(c=>keyOf(absolute(c,result))==='0,-1,0');assert.ok(center);
 assert.equal(center.kind,'meteor');assert.equal(samples.get('0,-1,0').type,'minecraft:stone');
 assert.deepEqual(samples,before,'Las muestras virtuales no son el before del diario');
});
test('Ladera: excava como máximo tres bajo cada superficie real y mantiene 24 núcleos',()=>{
 const height=x=>Math.floor(x/4),samples=fixture(height),result=adaptiveCraterPlan(1,samples);check(result,samples);
 for(const cell of result.cells){const p=absolute(cell,result),before=samples.get(keyOf(p));
  if(before.type==='minecraft:stone')assert.ok(p.y>=height(p.x,p.z)-CRATER_MAX_DEPTH);
 }
 assert.ok(result.cells.some(c=>c.kind==='excavate'));
});
test('Acantilado: recorta el borde bajo sin puentes ni columnas artificiales',()=>{
 const samples=fixture(x=>x>0?-12:0),result=adaptiveCraterPlan(1,samples);check(result,samples);
 assert.ok(result.cells.every(c=>absolute(c,result).y>=-3));
 assert.equal(finalWorld(samples,result).get('3,-11,0').type,'minecraft:air');
 assert.ok(result.cells.some(c=>c.kind==='excavate'));
});
test('Árbol y obstáculos sobre la huella se recortan dentro de la altura comprobada',()=>{
 const samples=fixture();for(let y=0;y<=7;y++)samples.set(`0,${y},0`,{type:'minecraft:oak_log',states:{pillar_axis:'y'}});
 for(let x=-2;x<=2;x++)for(let z=-2;z<=2;z++)for(let y=4;y<=8;y++)
  samples.set(`${x},${y},${z}`,{type:'minecraft:oak_leaves',states:{persistent_bit:false,update_bit:false}});
 samples.set('6,5,0',{type:'minecraft:brick_block',states:{}});
 const result=adaptiveCraterPlan(1,samples);check(result,samples);const world=finalWorld(samples,result);
 assert.equal(world.get('0,7,0').type,'minecraft:air');assert.equal(world.get('6,5,0').type,'minecraft:air');
 assert.ok(result.cells.every(c=>absolute(c,result).y<=9));
});
test('Agua y lava: suelo excavado se llena de líquido y cuerpo guarda destino líquido de retirada',()=>{
 for(const kind of ['water','lava']){
  const fluid={type:`minecraft:${kind}`,states:{liquid_depth:0}},samples=fixture(()=>0,stone,()=>fluid);
  const result=adaptiveCraterPlan(1,samples,kind);check(result,samples);
  assert.ok(result.cells.filter(c=>c.kind==='excavate').every(c=>liquidKind(c.after.type)===kind));
  assert.equal(result.cells.some(c=>c.after.type==='minecraft:air'),false);
  const buried=result.cells.filter(c=>c.kind==='meteor'&&samples.get(keyOf(absolute(c,result))).type==='minecraft:stone');
  assert.ok(buried.length);assert.ok(buried.every(c=>liquidKind(c.cleanupTarget?.type)===kind&&c.restoreOnCleanup===false));
  const wet=result.cells.filter(c=>c.kind==='meteor'&&liquidKind(samples.get(keyOf(absolute(c,result))).type));
  assert.ok(wet.every(c=>c.restoreOnCleanup===true));
 }
});
test('Orilla: ningún líquido original se convierte en aire',()=>{
 const fluid={type:'minecraft:water',states:{liquid_depth:0}},samples=fixture(()=>0,stone,p=>p.x<0?fluid:air);
 const result=adaptiveCraterPlan(1,samples);check(result,samples);
 for(const cell of result.cells)if(liquidKind(samples.get(keyOf(absolute(cell,result))).type))assert.notEqual(cell.after.type,'minecraft:air');
});
test('Contenedores: cráter y obstáculos se comprueban contra muestras originales, no contra aire virtual',()=>{
 for(const p of [{x:6,y:0,z:0},{x:6,y:-1,z:0},{x:0,y:-2,z:0}]){
  const samples=fixture();samples.set(keyOf(p),{type:'minecraft:chest',states:{},protected:true});
  assert.throws(()=>adaptiveCraterPlan(1,samples),e=>e.code==='container');
  assert.equal(samples.get(keyOf(p)).type,'minecraft:chest');
 }
 const samples=fixture();samples.set('7,10,0',{type:'minecraft:barrel',states:{},protected:true});
 assert.doesNotThrow(()=>adaptiveCraterPlan(1,samples));
});
test('Datos y bedrock conservados: recorta la excavación y mantiene su halo sin rellenar suelo',()=>{
 const samples=fixture(),kept=[{x:6,y:0,z:0},{x:5,y:-1,z:2}];
 samples.set(keyOf(kept[0]),{type:'minecraft:oak_sign',states:{},preserve:true,support:false});
 samples.set(keyOf(kept[1]),{type:'minecraft:bedrock',states:{}}); // Incluso si falta el metadato del adaptador.
 const result=adaptiveCraterPlan(1,samples);check(result,samples);
 for(const cell of result.cells){const p=absolute(cell,result);
  assert.ok(kept.every(q=>Math.abs(q.x-p.x)+Math.abs(q.y-p.y)+Math.abs(q.z-p.z)>1));
 }
});
test('Arena: ningún bloque de arena que queda fuera del diario pierde su apoyo',()=>{
 const sand={type:'minecraft:sand',states:{sand_type:'normal'}},samples=fixture(()=>0,sand),result=adaptiveCraterPlan(1,samples);
 check(result,samples);const world=finalWorld(samples,result),changed=new Set(result.cells.map(c=>keyOf(absolute(c,result))));
 for(const p of craterSurveyCells()){
  if(p.y<=-13||changed.has(keyOf(p))||world.get(keyOf(p)).type!=='minecraft:sand')continue;
  const below=world.get(keyOf({...p,y:p.y-1}));assert.ok(below&&below.type!=='minecraft:air'&&!liquidKind(below.type));
 }
});
function exposedPitsCanExit(samples,result){
 const world=finalWorld(samples,result),columns=new Map();
 for(const p of craterSurveyCells())columns.set(`${p.x},${p.z}`,{x:p.x,z:p.z});
 const walk=new Map(),edge=[],seen=new Set(),empty=p=>world.get(keyOf(p))?.type==='minecraft:air';
 for(const [key,c] of columns)for(let y=12;y>-13;y--){
  const floor=world.get(keyOf({...c,y:y-1}));
  if(!floor||floor.type==='minecraft:air'||liquidKind(floor.type)||!empty({...c,y})||!empty({...c,y:y+1}))continue;
  walk.set(key,y);if(Math.hypot(c.x+.5,c.z+.5)>=CRATER_RADIUS){edge.push(key);seen.add(key);}break;
 }
 for(let cursor=0;cursor<edge.length;cursor++){
  const key=edge[cursor],c=columns.get(key),y=walk.get(key);
  for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
   const next=`${c.x+dx},${c.z+dz}`,height=walk.get(next);
   if(height!==undefined&&!seen.has(next)&&Math.abs(height-y)<=1){seen.add(next);edge.push(next);}
  }
 }
 for(const cell of result.cells){
  if(cell.kind!=='excavate'||cell.after.type!=='minecraft:air')continue;
  const p=absolute(cell,result),floor=world.get(keyOf({...p,y:p.y-1}));
  if(floor&&floor.type!=='minecraft:air'&&!liquidKind(floor.type)&&empty(p)&&empty({...p,y:p.y+1}))
   assert.ok(seen.has(`${p.x},${p.z}`),`Hueco nuevo sin tránsito al borde: ${keyOf(p)}`);
 }
}
test('Salidas: los huecos nuevos expuestos llegan al borde a saltos de un bloque, sin rampas añadidas',()=>{
 for(const height of [()=>0,x=>Math.floor(x/2),(x,z)=>Math.hypot(x+.5,z+.5)>4.5&&Math.hypot(x+.5,z+.5)<6.5?2:0]){
  const samples=fixture(height),result=adaptiveCraterPlan(1,samples);check(result,samples);
  exposedPitsCanExit(samples,result);assert.equal(result.cells.some(c=>c.kind==='decoration'),false);
 }
});
