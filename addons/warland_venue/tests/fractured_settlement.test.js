import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareFracturedSceneSteps,finishFracturedSceneSteps} from '../src/events/meteor/FracturedScenePlan.js';
import {settleMainMassSteps,settlementMeasureSteps} from '../src/events/meteor/FracturedSettlement.js';
import {FRACTURED_CELLS} from '../src/events/meteor/FracturedBodyData.js';
import {surfaceStates} from '../src/events/meteor/SurfaceMaterial.js';
import {craterSurveyCells} from '../src/events/meteor/CraterSurvey.js';
import {contactCorridor,corridorSurveyColumns} from '../src/events/meteor/ContactCorridor.js';
import {isTerrainSupport,isProtectedTerrainBlock} from '../src/events/meteor/TerrainPlan.js';
import {keyOf} from '../src/core/Types.js';
import {IDS} from '../src/config/Constants.js';
const air={type:'minecraft:air',states:{}},stone={type:'minecraft:stone',states:{}};
const dirs=[{x:1,y:0,z:0},{x:-1,y:0,z:0},{x:0,y:0,z:1},{x:0,y:0,z:-1},{x:0,y:1,z:0},{x:0,y:-1,z:0}];
const plus=(p,d)=>({x:p.x+d.x,y:p.y+d.y,z:p.z+d.z});
const corridor=contactCorridor({impactV3:true,fallHeight:120,sceneWarmupTicks:40,visualOffsetY:6});
const sourceMain=FRACTURED_CELLS.filter(c=>c.part==='masa');
function drain(job){let next,steps=0,maxNextMs=0;do{const start=performance.now();next=job.next();maxNextMs=Math.max(maxNextMs,performance.now()-start);assert.ok(++steps<50000);}while(!next.done);return {value:next.value,steps,maxNextMs};}
function fixture(reverse=false,medium){
 const height=(x,z)=>(reverse?x+z>=0:x+z<=0)?0:-24;
 const source=p=>p.y<height(p.x,p.z)?stone:medium&&p.y<6?{type:'minecraft:'+medium,states:{liquid_depth:0}}:air;
 const samples=new Map([...craterSurveyCells()].map(p=>[keyOf(p),source(p)]));
 return {samples,source,height,medium};
}
function prepare(f){return drain(prepareFracturedSceneSteps(3,f.samples,f.medium)).value;}
function finish(f,prepared){
 for(const p of prepared.extra)f.samples.set(keyOf(p),f.source(p));
 for(const {x,z,ys} of corridorSurveyColumns(corridor,f.samples,prepared.terrain.centerOffsetY))for(const y of ys)f.samples.set(keyOf({x,y,z}),f.source({x,y,z}));
 return drain(finishFracturedSceneSteps(prepared,f.samples,corridor));
}
const coreMaterials=own=>own.filter(c=>c.after.type===IDS.core).map(c=>JSON.stringify(Object.fromEntries(Object.entries(c.after.states).filter(([k])=>k.startsWith('warland_meteor:surface_')).sort()))).sort();
const expectedMaterials=FRACTURED_CELLS.filter(c=>c.core).map(c=>JSON.stringify(Object.fromEntries(Object.entries(surfaceStates(c.sourcePosition)).sort()))).sort();

for(const [name,reverse,medium] of [['pared',false],['pared espejo',true],['pared inundada',false,'water'],['pared lava',true,'lava']])
 test(`Asentamiento ${name}: apoyo cardinal, núcleos visibles, datos y relieve`,()=>{
  const f=fixture(reverse,medium),before=structuredClone(f.samples),prepared=prepare(f),preparedCopy=structuredClone(prepared);
  assert.deepEqual(f.samples,before);const {value:scene,steps}=finish(f,prepared);
  assert.deepEqual(prepared,preparedCopy);assert.equal(scene.centerOffsetY,prepared.terrain.centerOffsetY,'No mover el origen de corredor/cámara después de sondear');
  const own=scene.cells.filter(c=>c.kind==='meteor'),map=new Map(scene.cells.map(c=>[keyOf(c.p),c.after]));
  const value=p=>map.get(keyOf(p))??f.source({...p,y:p.y+scene.centerOffsetY});
  assert.deepEqual(coreMaterials(own),expectedMaterials);
  const main=prepared.terrain.study.placements.filter(c=>c.part==='masa');
  const keys=new Set(main.map(c=>keyOf(c.p))),bases=new Map();
  for(const c of main){const k=`${c.p.x},${c.p.z}`;if(!bases.has(k)||bases.get(k).p.y>c.p.y)bases.set(k,c);}
  const supported=[...bases.values()].filter(c=>{const b=value({...c.p,y:c.p.y-1});return !isProtectedTerrainBlock(b)&&isTerrainSupport(b,'body_on_surface')&&![IDS.core,IDS.rock].includes(b.type);});
  assert.ok(supported.length*3>=bases.size*2,`${supported.length}/${bases.size} bases`);
  for(const c of bases.values())assert.ok(supported.some(s=>Math.abs(s.p.x-c.p.x)+Math.abs(s.p.z-c.p.z)<=1));
  const first=main[0],seen=new Set([keyOf(first.p)]),queue=[first.p];
  for(let i=0;i<queue.length;i++)for(const d of dirs){const p=plus(queue[i],d),k=keyOf(p);if(keys.has(k)&&!seen.has(k)){seen.add(k);queue.push(p);}}
  assert.equal(seen.size,main.length,'Toda la masa con mineral está conectada');
  for(const c of main)for(const x of [0,1])for(const z of [0,1])assert.ok(Math.hypot(c.p.x+x,c.p.z+z)<=7);
  const exposed=own.filter(c=>c.after.type===IDS.core&&dirs.some(d=>['minecraft:air','minecraft:water','minecraft:lava'].includes(value(plus(c.p,d)).type)));
  assert.ok(exposed.length>=3,'Tres núcleos conservan cara expuesta, sin acreditar alcance de un Player');
  for(const c of exposed.slice(0,3))assert.ok(dirs.filter(d=>value(plus(c.p,d)).type===IDS.rock).length>=2,'Veta acompañada de corteza');
  const contacts=new Set(corridor.cells.map(c=>keyOf(c.p)));
  for(const cell of scene.cells)if(cell.kind==='excavate'&&!contacts.has(keyOf(cell.p))){
   const p={...cell.p,y:cell.p.y+scene.centerOffsetY};if(f.source(p).type===stone.type)assert.ok(f.height(p.x,p.z)-p.y<=3);
  }
  if(medium)for(const cell of own){
   const p={...cell.p,y:cell.p.y+scene.centerOffsetY};
   if(p.y<6)assert.equal(cell.cleanupTarget?.type??(cell.restoreOnCleanup?f.source(p).type:'minecraft:air'),'minecraft:'+medium,`Destino líquido en ${keyOf(p)}`);
  }
  assert.ok(steps<12000,'El cálculo no debe multiplicar búsquedas de salida sin límite');
  console.log('[Asentamiento puro; no BDS]',JSON.stringify({name,main:main.length,bases:bases.size,supported:supported.length,exposed:exposed.length,finishSteps:steps}));
 });

test('Asentamiento: contenedor situado en halo de una celda nueva no se elimina',()=>{
 const f=fixture(),prepared=prepare(f),previousHalo=new Set(sourceMain.flatMap(c=>[{x:0,y:0,z:0},...dirs].map(d=>keyOf(plus(c.p,d)))));
 const shifted=prepared.terrain.study.placements.filter(c=>c.part==='masa');
 const target=shifted.flatMap(c=>dirs.map(d=>plus(c.p,d))).find(p=>!previousHalo.has(keyOf(p))&&f.source({...p,y:p.y+prepared.terrain.centerOffsetY}).type==='minecraft:air');
 assert.ok(target,'El testigo debe quedar fuera del halo de la masa anterior');
 const absolute={...target,y:target.y+prepared.terrain.centerOffsetY};
 f.samples.set(keyOf(absolute),{type:'minecraft:chest',states:{},protected:true});
 const snapshot=structuredClone(f.samples);
 assert.throws(()=>prepare(f),e=>e.code==='container');assert.deepEqual(f.samples,snapshot);
});

test('Asentamiento: apoya en descendido acotado sin añadir columnas ni cambiar materiales',()=>{
 const value=p=>p.y< -2?stone:air;
 const result=drain(settleMainMassSteps(sourceMain,value)).value,measure=drain(settlementMeasureSteps(result,value)).value;
 assert.ok(measure.acceptable);assert.equal(measure.supported,measure.bases);
 assert.equal(result.filter(c=>c.core).length,24);assert.ok(Math.min(...result.map(c=>c.p.y))>=-3);
 const original=new Set(sourceMain.map(c=>keyOf(c.sourcePosition))),observed=result.filter(c=>c.core).map(c=>keyOf(c.sourcePosition)).sort();
 assert.ok(observed.every(k=>original.has(k)));assert.deepEqual(observed,sourceMain.filter(c=>c.core).map(c=>keyOf(c.sourcePosition)).sort());
});

test('Asentamiento: un poste aislado no fabrica suelo para encajar24 núcleos',()=>{
 const value=p=>p.x===0&&p.z===0&&p.y<0?stone:air;
 assert.throws(()=>drain(settleMainMassSteps(sourceMain,value)),e=>e.code==='core_space');
});

test('Asentamiento: evaluación suspendible, consultas RAM acotadas y muestras inmutables',()=>{
 const originalGet=Map.prototype.get;let gets=0,maxGets=0,iterations=0;
 Map.prototype.get=function(...args){gets++;return originalGet.apply(this,args);};
 try{
  const f=fixture(),snapshot=structuredClone(f.samples),job=prepareFracturedSceneSteps(3,f.samples);
  let n;do{gets=0;n=job.next();maxGets=Math.max(maxGets,gets);iterations++;}while(!n.done);
  assert.deepEqual(f.samples,snapshot);
  const paused=prepareFracturedSceneSteps(3,f.samples);for(let i=0;i<1800;i++)assert.equal(paused.next().done,false);paused.return();assert.deepEqual(f.samples,snapshot);
 }finally{Map.prototype.get=originalGet;}
 assert.ok(maxGets<=1024,`Unidad demasiado grande: ${maxGets} accesos RAM`);assert.ok(iterations<8000);
 console.log('[Asentamiento granularidad; no BDS]',JSON.stringify({maxMapGetsPerNext:maxGets,iterations}));
});
