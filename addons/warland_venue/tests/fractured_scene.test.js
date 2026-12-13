import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import beforeR8 from './fixtures/crater_before_r8.js';
import beforeSettlement from './fixtures/settlement_before_0_1_19.js';
import {prepareFracturedSceneSteps,finishFracturedSceneSteps} from '../src/events/meteor/FracturedScenePlan.js';
import {FRACTURED_CELLS} from '../src/events/meteor/FracturedBodyData.js';
import {SURFACE_CELLS} from '../src/events/meteor/SurfaceData.js';
import {surfaceStates} from '../src/events/meteor/SurfaceMaterial.js';
import {adaptiveCraterPlan,adaptiveCraterPlanSteps} from '../src/events/meteor/AdaptiveCraterPlan.js';
import {prepareImpactScene,finishImpactScene,finishContactScene,observedLiquidTargetsSteps} from '../src/events/meteor/ImpactScenePlan.js';
import {craterSurveyCells} from '../src/events/meteor/CraterSurvey.js';
import {contactCorridor,corridorSurveyColumns} from '../src/events/meteor/ContactCorridor.js';
import {contactFormationOrder} from '../src/events/meteor/ImpactFormation.js';
import {isTerrainSupport,isProtectedTerrainBlock} from '../src/events/meteor/TerrainPlan.js';
import {cleanupDecision} from '../src/core/Transaction.js';
import {prepareGroupedClearPlan} from '../src/core/GroupedClear.js';
import {liquidKind} from '../src/core/Fluids.js';
import {keyOf} from '../src/core/Types.js';
import {IDS,LIMITS} from '../src/config/Constants.js';
const sha=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const corridor=contactCorridor({impactV3:true,fallHeight:120,sceneWarmupTicks:40,visualOffsetY:6});
const sides=[{x:1,y:0,z:0},{x:-1,y:0,z:0},{x:0,y:1,z:0},{x:0,y:-1,z:0},{x:0,y:0,z:1},{x:0,y:0,z:-1}];
const air={type:'minecraft:air',states:{}},stone={type:'minecraft:stone',states:{}};
const plus=(p,d)=>({x:p.x+d.x,y:p.y+d.y,z:p.z+d.z});
function run(job){
 let yields=0,maxNextMs=0,totalMs=0;
 for(;;){const start=performance.now(),next=job.next(),ms=performance.now()-start;maxNextMs=Math.max(maxNextMs,ms);totalMs+=ms;
  if(next.done)return {value:next.value,yields,maxNextMs,totalMs};yields++;
  assert.ok(yields<50_000,'El generador debe acabar con trabajo acotado');
 }
}
function fixture(name){
 const hint=['water','lava'].includes(name)?name:undefined;
 const height=(x,z)=>name==='slope'?Math.floor((x+2)*.24+z*.1):name==='valley'?Math.floor(Math.abs(x)/3):name==='cliff'?(x>0?-12:0):name==='sand'?Math.floor(x/4):0;
 const source=p=>p.y<height(p.x,p.z)?name==='sand'?{type:'minecraft:sand',states:{sand_type:'normal'}}:stone:
  name==='forest'&&p.x===0&&p.z===0&&p.y<=7?{type:'minecraft:oak_log',states:{pillar_axis:'y'}}:
  name==='forest'&&Math.abs(p.x)<=3&&Math.abs(p.z)<=3&&p.y>=5&&p.y<=10?{type:'minecraft:oak_leaves',states:{persistent_bit:false,update_bit:false}}:
  hint&&p.y<6?{type:'minecraft:'+hint,states:{liquid_depth:0}}:air;
 return {hint,height,source,samples:new Map([...craterSurveyCells()].map(p=>[keyOf(p),structuredClone(source(p))]))};
}
function addSamples(prepared,samples,source){
 for(const p of prepared.extra)samples.set(keyOf(p),structuredClone(source(p)));
 for(const {x,z,ys} of corridorSurveyColumns(corridor,samples,prepared.terrain.centerOffsetY))
  for(const y of ys)samples.set(keyOf({x,y,z}),structuredClone(source({x,y,z})));
}
function parts(cells){
 const map=new Map(cells.map(c=>[keyOf(c.p),c])),remaining=new Set(map.keys()),groups=[];
 for(const [key,first] of map){
  if(!remaining.delete(key))continue;const group=[first];
  for(let i=0;i<group.length;i++)for(const d of sides){const k=keyOf(plus(group[i].p,d));if(remaining.delete(k))group.push(map.get(k));}
  groups.push(group);
 }
 return groups.sort((a,b)=>b.length-a.length);
}

for(const row of beforeR8.rows)test(`R8 caracterización0.1.17: ${row.name}, wrappers sin cambio de celdas/orden`,()=>{
 const {hint,samples,source}=fixture(row.name),original=structuredClone(samples);
 assert.equal(sha(adaptiveCraterPlan(3,samples,hint,true,true)),row.crater);
 const incremental=run(adaptiveCraterPlanSteps(3,samples,hint,true,true));
 assert.equal(sha(incremental.value),row.crater);assert.ok(incremental.yields>100);
 const prepared=prepareImpactScene(3,samples,hint,true,true);assert.equal(sha(prepared),row.prepared);
 assert.deepEqual(samples,original);
 addSamples(prepared,samples,source);
 const finished=finishContactScene(finishImpactScene(prepared.terrain,samples,true),samples,corridor,true);
 assert.equal(sha(finished),row.finished);assert.equal(finished.cells.length,row.cells);
});

const metrics=[];
for(const [name,expectedOwn,expectedParts] of [['flat',282,4],['slope',296,4],['valley',282,4],['water',282,4],['lava',282,4],['sand',307,4],['cliff',256,2],['forest',282,4]])
 test(`R8 ${name}: fractura,24núcleos, apoyo final y fragmentos sin pilares`,()=>{
  const {hint,height,samples,source}=fixture(name),original=structuredClone(samples);
  const preparation=run(prepareFracturedSceneSteps(3,samples,hint)),prepared=preparation.value;
  assert.deepEqual(samples,original);addSamples(prepared,samples,source);
  const before=structuredClone(samples),draft=structuredClone(prepared);
  const finish=run(finishFracturedSceneSteps(prepared,samples,corridor)),scene=finish.value;
  if(name!=='cliff')assert.equal(sha(scene),beforeSettlement.find(row=>row.name===name).sha256,'Un cuerpo ya asentado conserva el plan0.1.18 completo');
  assert.deepEqual(samples,before);assert.deepEqual(prepared,draft);
  assert.equal(scene.study,undefined,'No entregar metadatos de estudio al diario');
  const absolute=p=>({...p,y:p.y+scene.centerOffsetY}),world=new Map(samples);
  for(const cell of scene.cells)world.set(keyOf(absolute(cell.p)),cell.after);
  const own=scene.cells.filter(c=>c.kind==='meteor'),groups=parts(own);
  assert.equal(own.length,expectedOwn);assert.equal(groups.length,expectedParts);
  assert.equal(new Set(scene.cells.map(c=>keyOf(c.p))).size,scene.cells.length);
  assert.ok(scene.cells.length<=LIMITS.maxCells);
  assert.equal(own.filter(c=>c.after.type===IDS.core).length,24);
  const materials=c=>JSON.stringify(Object.fromEntries(Object.entries(c.after.states).filter(([key])=>key.startsWith('warland_meteor:surface_')).sort()));
  assert.deepEqual(own.filter(c=>c.after.type===IDS.core).map(materials).sort(),FRACTURED_CELLS.filter(c=>c.core).map(c=>materials({after:{states:surfaceStates(c.sourcePosition)}})).sort());
  if(name!=='cliff')assert.deepEqual(own.filter(c=>c.after.type===IDS.core).map(c=>keyOf(c.p)).sort(),FRACTURED_CELLS.filter(c=>c.core).map(c=>keyOf(c.p)).sort());
  for(const cell of own){
   const s=cell.after.states,index=s['warland_meteor:surface_a']+16*s['warland_meteor:surface_b']+112*s['warland_meteor:surface_c'];
   assert.ok(index>=1&&index<=335);assert.deepEqual(surfaceStates(SURFACE_CELLS[index-1]),{'warland_meteor:surface_a':s['warland_meteor:surface_a'],'warland_meteor:surface_b':s['warland_meteor:surface_b'],'warland_meteor:surface_c':s['warland_meteor:surface_c']});
   const originalCell=FRACTURED_CELLS.find(c=>c.part==='masa'&&keyOf(c.p)===keyOf(cell.p));
   if(originalCell&&name!=='cliff')for(const [key,value] of Object.entries(surfaceStates(originalCell.sourcePosition)))assert.equal(s[key],value);
   assert.equal(s[IDS.readable],true);assert.equal(s[IDS.slot],3);
  }
  for(let i=0;i<groups.length;i++){
   const group=groups[i],keys=new Set(group.map(c=>keyOf(c.p)));
   const bases=group.filter(c=>!keys.has(keyOf({...c.p,y:c.p.y-1})));
   const supported=bases.filter(c=>{const below={...absolute(c.p),y:absolute(c.p).y-1},value=world.get(keyOf(below));return value&&!isProtectedTerrainBlock(value)&&isTerrainSupport(value,'body_on_surface')&&![IDS.core,IDS.rock].includes(value.type);});
   assert.ok(supported.length>0,'Todo componente requiere apoyo después del corredor');
   if(i){
    assert.equal(supported.length,bases.length,'Todas las columnas del fragmento tienen apoyo');
    assert.ok(group.every(c=>c.after.type===IDS.rock));
    assert.ok(Math.max(...group.map(c=>c.p.y))-Math.min(...group.map(c=>c.p.y))<=2);
    for(const c of group)for(const x of [0,1])for(const z of [0,1])assert.ok(Math.hypot(c.p.x+x,c.p.z+z)<=7);
   }
  }
  const contacts=new Set(corridor.cells.map(c=>keyOf(c.p)));
  for(const cell of scene.cells)if(cell.kind==='excavate'&&!contacts.has(keyOf(cell.p))){
   const p=absolute(cell.p);if(samples.get(keyOf(p)).type===stone.type)assert.ok(height(p.x,p.z)-p.y<=3);
  }
  for(const cell of own){
   const before=samples.get(keyOf(absolute(cell.p))),journal={...cell,before,touched:true};
   assert.equal(cleanupDecision(journal,cell.after,3,true,scene.environment,true,true,true,true),'restore');
   const decision=cleanupDecision(journal,cell.after,3,false,scene.environment,true,true,true,true);
   const target=decision==='restore'?before:cell.cleanupTarget??air;
   assert.ok(![IDS.rock,IDS.core].includes(target.type));if(liquidKind(before.type))assert.equal(target.type,before.type);
   if(cell.cleanupTarget)assert.equal(target.type,cell.cleanupTarget.type);
   if(hint)assert.equal(target.type,'minecraft:'+hint,'Toda la masa sumergida conserva medio, incluso bajo cuts periféricos');
  }
  const ordered=contactFormationOrder(scene.cells,corridor);
  assert.ok(ordered.cells.slice(ordered.contactPlan.bodyEnd).every(c=>c.kind!=='meteor'));
  assert.ok(preparation.yields>100&&finish.yields>500,'Copia y barrido ceden durante su trabajo');
  metrics.push({name,samples:samples.size,preparation:{yields:preparation.yields,totalMs:preparation.totalMs,maxNextMs:preparation.maxNextMs},finish:{yields:finish.yields,totalMs:finish.totalMs,maxNextMs:finish.maxNextMs}});
 });

test('R8 lecho periférico: las26celdas antes sin medio conservan agua/lava en despeje y limpieza',()=>{
 for(const medium of ['water','lava']){
  const f=fixture(medium),prepared=run(prepareFracturedSceneSteps(3,f.samples,medium)).value;
  addSamples(prepared,f.samples,f.source);
  const scene=run(finishFracturedSceneSteps(prepared,f.samples,corridor)).value;
  const absolute=p=>({...p,y:p.y+scene.centerOffsetY});
  const missed=prepared.terrain.cells.filter(c=>c.kind==='meteor'&&!c.cleanupTarget&&!c.restoreOnCleanup);
  assert.equal(missed.length,26);
  const cells=scene.cells.map(c=>({...c,before:f.samples.get(keyOf(absolute(c.p)))}));
  const ordered=contactFormationOrder(cells,corridor),event={cells:ordered.cells,contactPlan:ordered.contactPlan};
  prepareGroupedClearPlan(event,corridor.impactTick);
  for(const prior of missed){
   const cell=event.cells.find(c=>keyOf(c.p)===keyOf(prior.p));
   assert.equal(cell.before.type,'minecraft:stone');assert.equal(cell.restoreOnCleanup,false);
   assert.equal(cell.cleanupTarget.type,'minecraft:'+medium);
   assert.equal(cell.intermediate.type,'minecraft:'+medium);
   assert.equal(cleanupDecision(cell,cell.after,3,false,medium,true,true,true,true),'remove');
   assert.equal(cleanupDecision(cell,cell.after,3,true,medium,true,true,true,true),'restore');
  }
  const witness=event.cells.find(c=>keyOf(c.p)==='-5,0,-2');assert.ok(witness);assert.equal(absolute(witness.p).y,-3);
 }
});

test('R8 cascada separada por aire no inunda el lecho fuera de cuts aunque el hint sea acuático',()=>{
 for(const medium of ['water','lava']){
  const f=fixture('flat'),baseSource=f.source;
  f.source=p=>p.x===-5&&p.z===-2&&p.y>=4&&p.y<=6?{type:'minecraft:'+medium,states:{liquid_depth:0}}:baseSource(p);
  for(const p of craterSurveyCells())f.samples.set(keyOf(p),f.source(p));
  const prepared=run(prepareFracturedSceneSteps(3,f.samples,medium)).value;addSamples(prepared,f.samples,f.source);
  const scene=run(finishFracturedSceneSteps(prepared,f.samples,corridor)).value;
  const witness=scene.cells.find(c=>keyOf(c.p)==='-5,0,-2');assert.ok(witness);
  assert.equal(witness.cleanupTarget,undefined);assert.equal(witness.restoreOnCleanup,false);
 }
 const sparse=new Map([['0,4,0',{type:'minecraft:water',states:{liquid_depth:0}}],['0,3,0',stone],['0,1,0',stone]]);
 const targets=run(observedLiquidTargetsSteps(sparse)).value;
 assert.equal(targets.get('0,3,0').type,'minecraft:water');assert.equal(targets.has('0,1,0'),false,'Una muestra ausente también corta continuidad');
});

test('R8 pausas/cancelación del cálculo no alteran muestras ni repiten plan; corte fresco equivalente',()=>{
 const {samples,hint}=fixture('slope'),before=structuredClone(samples),job=prepareFracturedSceneSteps(3,samples,hint);
 for(let i=0;i<80;i++)assert.equal(job.next().done,false);
 assert.deepEqual(samples,before);job.return();assert.deepEqual(samples,before);
 assert.deepEqual(run(prepareFracturedSceneSteps(3,samples,hint)).value,run(prepareFracturedSceneSteps(3,samples,hint)).value);
});
test('R8 contenedor, datos y muestra ausente mantienen rechazo específico sin escrituras',()=>{
 for(const block of [{type:'minecraft:chest',states:{},protected:true},{type:'minecraft:oak_sign',states:{},preserve:true,terrainSafety:'block_data'}]){
  const {samples}=fixture('flat');samples.set('0,-1,0',block);const before=structuredClone(samples);
  assert.throws(()=>run(prepareFracturedSceneSteps(3,samples)),e=>e.code===(block.protected?'container':'block_data'));assert.deepEqual(samples,before);
 }
 const f=fixture('flat');f.samples.delete('0,0,0');assert.throws(()=>run(prepareFracturedSceneSteps(3,f.samples)),e=>e.code==='incomplete');
 const complete=fixture('flat'),prepared=run(prepareFracturedSceneSteps(3,complete.samples)).value;
 addSamples(prepared,complete.samples,complete.source);const p=corridor.cells[0].p;
 complete.samples.delete(keyOf({...p,y:p.y+prepared.terrain.centerOffsetY}));
 assert.throws(()=>run(finishFracturedSceneSteps(prepared,complete.samples,corridor)),e=>e.code==='incomplete');
});
test('R8 granularidad: cada next acota lecturas RAM; métricas no son tiempoBDS ni garantía de3ms',()=>{
 const originalGet=Map.prototype.get;let gets=0,maxGets=0;
 Map.prototype.get=function(...args){gets++;return originalGet.apply(this,args);};
 try{
  const f=fixture('valley');
  function measured(job){let next;do{gets=0;next=job.next();maxGets=Math.max(maxGets,gets);}while(!next.done);return next.value;}
  const prepared=measured(prepareFracturedSceneSteps(3,f.samples));addSamples(prepared,f.samples,f.source);
  measured(finishFracturedSceneSteps(prepared,f.samples,corridor));
 }finally{Map.prototype.get=originalGet;}
 assert.ok(maxGets<=1024,`Una unidad hizo${maxGets}consultas RAM; no debe recorrer la encuesta completa`);
 console.log('[R8 métricas Node; no BDS]',JSON.stringify({maxMapGetsPerNext:maxGets,metrics}));
});

test('Plantas marinas: plan completo con hierba simple/doble y kelp conserva24núcleos y agua',()=>{
 for(const [type,states] of [['minecraft:seagrass',{sea_grass_type:'default'}],['minecraft:seagrass',{sea_grass_type:'double_bot'}],['minecraft:kelp',{kelp_age:14}]]){
  const plant={type,states,waterlogged:true,preserve:true,terrainSafety:'ordinary'};
  const f=fixture('water'),base=f.source;
  const source=p=>p.y===0||p.y===1&&p.x===0?plant:base(p);
  const samples=new Map([...craterSurveyCells()].map(p=>[keyOf(p),source(p)]));
  const prepared=run(prepareFracturedSceneSteps(1,samples,'water')).value;
  addSamples(prepared,samples,source);
  const result=run(finishFracturedSceneSteps(prepared,samples,corridor)).value;
  assert.equal(result.cells.filter(c=>c.after.type===IDS.core).length,24);
  const planted=result.cells.filter(c=>source({...c.p,y:c.p.y+result.centerOffsetY})===plant);assert.ok(planted.length>0);
  for(const c of planted)assert.equal(c.kind==='meteor'?c.cleanupTarget?.type:c.after.type,'minecraft:water');
 }
});
