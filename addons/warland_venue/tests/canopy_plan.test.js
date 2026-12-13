import test from 'node:test';
import assert from 'node:assert/strict';
import {canopyPlan,canopySurveyCells,CANOPY_BOUNDS} from '../src/events/meteor/CanopyPlan.js';
import {craterSurveyCells} from '../src/events/meteor/CraterSurvey.js';
import {keyOf} from '../src/core/Types.js';

const air={type:'minecraft:air',states:{}},stone={type:'minecraft:stone',states:{}};
const log={type:'minecraft:oak_log',states:{pillar_axis:'y'}};
const leaf={type:'minecraft:oak_leaves',states:{persistent_bit:false,update_bit:false}};
const absolute=(cell,offset)=>({...cell.p,y:cell.p.y+offset});
const cut=(x,y,z,offset=-3)=>({p:{x,y:y-offset,z},kind:'excavate',after:air,restoreOnCleanup:false});
function fixture(world,plan,offset=-3){
 const read=p=>world.get(keyOf(p))??(p.y<0?stone:air);
 const samples=new Map([...craterSurveyCells()].map(p=>[keyOf(p),read(p)]));
 const initial=new Map(samples),survey=canopySurveyCells(plan,samples,offset);
 for(const p of survey)samples.set(keyOf(p),read(p));
 return{samples,initial,survey};
}
function tallTree(){
 const world=new Map();for(let y=0;y<=15;y++)world.set(`0,${y},0`,log);
 for(let x=-2;x<=2;x++)for(let z=-2;z<=2;z++)if(x*x+z*z<=4)
  for(let y=15;y<=18;y++)if(x!==0||z!==0||y>15)world.set(`${x},${y},${z}`,leaf);
 return world;
}
test('Copa cortada: sondeo extra incluye halo, plan único y before usa el offset solo una vez',()=>{
 const world=tallTree(),plan=Array.from({length:10},(_,y)=>cut(0,y,0)),{samples,initial,survey}=fixture(world,plan);
 assert.ok(survey.length>0);assert.equal(new Set(survey.map(keyOf)).size,survey.length);
 assert.ok(survey.every(p=>!initial.has(keyOf(p))));assert.deepEqual(canopySurveyCells(plan,samples,-3),[]);
 const before=structuredClone(samples),extra=canopyPlan(plan,samples,-3),existing=new Set(plan.map(c=>keyOf(absolute(c,-3))));
 assert.ok(extra.some(c=>keyOf(absolute(c,-3))==='0,14,0'));assert.ok(extra.some(c=>keyOf(absolute(c,-3))==='1,17,0'));
 assert.equal(extra.some(c=>keyOf(absolute(c,-3))==='1,18,0'),false,'No ampliar recursivamente más de +8');
 assert.equal(new Set(extra.map(c=>keyOf(c.p))).size,extra.length);
 for(const cell of extra){
  const p=absolute(cell,-3);assert.equal(existing.has(keyOf(p)),false);assert.ok([log.type,leaf.type].includes(samples.get(keyOf(p)).type));
  assert.equal(cell.kind,'excavate');assert.equal(cell.after.type,air.type);assert.equal(cell.restoreOnCleanup,false);
  assert.ok(Math.abs(cell.p.x)<=10&&Math.abs(cell.p.z)<=10&&cell.p.y<=20);
 }
 assert.deepEqual(samples,before);
});
test('Conexión acotada: conserva hojas desconectadas, otra especie y ramas fuera de radio2',()=>{
 const world=new Map([['0,9,0',log],['0,10,0',log],['0,11,0',leaf],['1,11,0',leaf],
  ['2,9,0',leaf],['0,12,0',{...leaf,type:'minecraft:birch_leaves'}],['3,11,0',leaf]]);
 const plan=[cut(0,9,0)],{samples}=fixture(world,plan),extra=canopyPlan(plan,samples,-3);
 const keys=new Set(extra.map(c=>keyOf(absolute(c,-3))));assert.ok(keys.has('0,10,0')&&keys.has('1,11,0'));
 for(const key of ['2,9,0','0,12,0','3,11,0'])assert.equal(keys.has(key),false,key);
});
test('Hojas persistentes, troncos pelados y bloques custom no disparan ni extienden la limpieza',()=>{
 for(const block of [{...leaf,states:{...leaf.states,persistent_bit:true}},
  {...log,type:'minecraft:stripped_oak_log'},{...leaf,type:'otro:oak_leaves'},
  {...leaf,preserve:true},{...log,protected:true}]){
  const world=new Map([['0,9,0',block],['0,10,0',leaf]]),plan=[cut(0,9,0)],{samples,survey}=fixture(world,plan);
  assert.deepEqual(survey,[]);assert.deepEqual(canopyPlan(plan,samples,-3),[]);
 }
 const world=new Map([['0,9,0',log],['0,10,0',log],['0,11,0',{...leaf,states:{...leaf.states,persistent_bit:true}}]]);
 const plan=[cut(0,9,0)],{samples}=fixture(world,plan);assert.deepEqual(canopyPlan(plan,samples,-3),[],'Troncos adicionales exigen hojas no persistentes conectadas');
});
test('Contenedores y datos: conserva el bloque y sus seis vecinos sin cancelar el resto del evento',()=>{
 for(const block of [{type:'minecraft:chest',states:{},protected:true},
  {type:'minecraft:oak_sign',states:{},preserve:true},{type:'minecraft:bedrock',states:{}}]){
  const world=tallTree(),p={x:1,y:15,z:0};world.set(keyOf(p),block);
  const plan=Array.from({length:10},(_,y)=>cut(0,y,0)),{samples}=fixture(world,plan),extra=canopyPlan(plan,samples,-3);
  for(const cell of extra){const q=absolute(cell,-3);assert.ok(Math.abs(p.x-q.x)+Math.abs(p.y-q.y)+Math.abs(p.z-q.z)>1);}
  assert.equal(samples.get(keyOf(p)),block);
 }
});
test('Construcciones reconocibles y grava apoyada impiden retirar el tronco adicional vecino',()=>{
 for(const [position,block] of [
  [{x:1,y:10,z:0},{type:'minecraft:oak_planks',states:{}}],
  [{x:0,y:11,z:0},{type:'minecraft:gravel',states:{}}],
 ]){
  const world=new Map([['0,9,0',log],['0,10,0',log],['0,10,1',leaf],[keyOf(position),block]]);
  const plan=[cut(0,9,0)],{samples}=fixture(world,plan),extra=canopyPlan(plan,samples,-3);
  assert.equal(extra.some(c=>keyOf(absolute(c,-3))==='0,10,0'),false);
  assert.equal(extra.some(c=>keyOf(absolute(c,-3))===keyOf(position)),false);
 }
});
test('Límites: no escribe fuera de XZ10/Y20 y exige todas las muestras adicionales necesarias',()=>{
 const world=new Map([['9,12,0',log],['9,13,0',leaf],['10,13,0',leaf],['11,13,0',leaf]]),plan=[cut(9,12,0,0)];
 const initial=new Map([...craterSurveyCells()].map(p=>[keyOf(p),world.get(keyOf(p))??air]));initial.set('9,12,0',log);
 const survey=canopySurveyCells(plan,initial,0);assert.ok(survey.some(p=>Math.abs(p.x)===11));
 const incomplete=new Map(initial);assert.throws(()=>canopyPlan(plan,incomplete,0),e=>e.code==='incomplete');
 for(const p of survey)initial.set(keyOf(p),world.get(keyOf(p))??air);
 const extra=canopyPlan(plan,initial,0);assert.ok(extra.length);assert.ok(extra.every(c=>Math.abs(c.p.x)<=CANOPY_BOUNDS.maxXZ&&c.p.y<=CANOPY_BOUNDS.maxY));
 assert.equal(extra.some(c=>c.p.x===11),false);
});
test('Sin árbol cortado no hay trabajo adicional; aliases vanilla conservan especie y persistencia',()=>{
 const world=new Map([['0,9,0',{type:'minecraft:log',states:{old_log_type:'oak',pillar_axis:'y'}}],
  ['0,10,0',{type:'minecraft:leaves',states:{old_leaf_type:'oak',persistent_bit:false,update_bit:false}}]]);
 const noTree=[cut(4,0,4)],empty=fixture(world,noTree);assert.deepEqual(canopySurveyCells(noTree,empty.samples,-3),[]);assert.deepEqual(canopyPlan(noTree,empty.samples,-3),[]);
 const plan=[cut(0,9,0)],{samples}=fixture(world,plan),extra=canopyPlan(plan,samples,-3);
 assert.ok(extra.some(c=>keyOf(absolute(c,-3))==='0,10,0'));
 const unchanged=[{...plan[0],after:world.get('0,9,0')}];assert.deepEqual(canopyPlan(unchanged,samples,-3),[]);
});
