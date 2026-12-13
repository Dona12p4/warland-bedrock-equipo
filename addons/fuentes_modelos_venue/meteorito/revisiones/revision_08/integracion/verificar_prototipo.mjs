import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import study from '../estudio.json' with {type:'json'};
import {fracturedBodyPlan,prepareFracturedScene,finishFracturedScene} from './FracturedBodyPrototype.mjs';
import {adaptiveCraterPlan as bridge} from './FracturedCraterBridge.mjs';
import {adaptiveCraterPlan as current,CRATER_MAX_DEPTH} from '../../../../../addon/behavior_packs/scripts/events/meteor/AdaptiveCraterPlan.js';
import {CRATER_RADIUS,craterSurveyCells} from '../../../../../addon/behavior_packs/scripts/events/meteor/CraterSurvey.js';
import {contactCorridor,corridorSurveyColumns} from '../../../../../addon/behavior_packs/scripts/events/meteor/ContactCorridor.js';
import {surfaceStates} from '../../../../../addon/behavior_packs/scripts/events/meteor/SurfaceMaterial.js';
import {isTerrainSupport,isProtectedTerrainBlock} from '../../../../../addon/behavior_packs/scripts/events/meteor/TerrainPlan.js';
import {cleanupDecision} from '../../../../../addon/behavior_packs/scripts/core/Transaction.js';
import {intersectsSite} from '../../../../../addon/behavior_packs/scripts/core/Rules.js';
import {liquidKind} from '../../../../../addon/behavior_packs/scripts/core/Fluids.js';
import {keyOf} from '../../../../../addon/behavior_packs/scripts/core/Types.js';
import {IDS,LIMITS} from '../../../../../addon/behavior_packs/scripts/config/Constants.js';
const air={type:'minecraft:air',states:{}},stone={type:'minecraft:stone',states:{}};
const sides=[{x:1,y:0,z:0},{x:-1,y:0,z:0},{x:0,y:1,z:0},{x:0,y:-1,z:0},{x:0,y:0,z:1},{x:0,y:0,z:-1}];
const plus=(p,d)=>({x:p.x+d.x,y:p.y+d.y,z:p.z+d.z});
const corridor=contactCorridor({impactV3:true,fallHeight:120,sceneWarmupTicks:40,visualOffsetY:6});
const contactKeys=new Set(corridor.cells.map(c=>keyOf(c.p)));
const out=import.meta.dirname,sha=data=>createHash('sha256').update(data).digest('hex');
const records=[],scenes=[];
let checks=0;
const check=(name,fn)=>{fn();checks++;records.push({name,status:'pasa_automatico'});};
const cases=[
 {name:'plano',height:()=>0},
 {name:'ladera',height:(x,z)=>Math.floor((x+2)*.24+z*.1)},
 {name:'valle',height:x=>Math.floor(Math.abs(x)/3)},
 {name:'agua',height:()=>0,medium:'water'},
 {name:'lava',height:()=>0,medium:'lava'},
 {name:'arena',height:x=>Math.floor(x/4),ground:{type:'minecraft:sand',states:{sand_type:'normal'}}},
 {name:'acantilado_12',height:x=>x>0?-12:0,minimumFragments:1},
];
function fixture(config){
 const source=p=>p.y<config.height(p.x,p.z)?config.ground??stone:
  config.medium&&p.y<6?{type:'minecraft:'+config.medium,states:{liquid_depth:0}}:air;
 const samples=new Map([...craterSurveyCells()].map(p=>[keyOf(p),structuredClone(source(p))]));
 return {source,samples};
}
function survey(config){
 const {source,samples}=fixture(config),prepared=prepareFracturedScene(3,samples,config.medium);
 for(const p of prepared.extra)samples.set(keyOf(p),structuredClone(source(p)));
 for(const {x,z,ys} of corridorSurveyColumns(corridor,samples,prepared.terrain.centerOffsetY))
  for(const y of ys)samples.set(keyOf({x,y,z}),structuredClone(source({x,y,z})));
 return {samples,prepared};
}
const components=positions=>{
 const pending=new Set(positions.map(keyOf)),map=new Map(positions.map(p=>[keyOf(p),p]));let count=0;
 for(const key of map.keys()){
  if(!pending.delete(key))continue;count++;const queue=[map.get(key)];
  for(let i=0;i<queue.length;i++)for(const d of sides){const next=keyOf(plus(queue[i],d));if(pending.delete(next))queue.push(map.get(next));}
 }
 return count;
};
const groupBases=entries=>entries.filter(c=>!entries.some(n=>n.p.x===c.p.x&&n.p.z===c.p.z&&n.p.y<c.p.y));

check('Fuente fija281; 24núcleos y material index1..335 conservado',()=>{
 assert.equal(study.cellsMap.length,281);assert.equal(study.cellsMap.filter(c=>c.core).length,24);
 assert.equal(study.slopeMap.length,289);
 for(const c of study.cellsMap){
  const states=surfaceStates(c.sourcePosition);
  assert.equal(states['warland_meteor:surface_a']+16*states['warland_meteor:surface_b']+112*states['warland_meteor:surface_c'],c.surfaceIndex);
  assert.deepEqual({...states,[IDS.readable]:true},c.surfaceStates);
 }
 const body=fracturedBodyPlan(3,fixture(cases[0]).samples);
 assert.equal(body.cells.length,281);assert.equal(body.study.fragments.filter(f=>f.status==='candidate').length,3);
});
check('Puente sin factoría reproduce exactamente planner anterior',()=>{
 for(const config of cases.slice(0,5)){
  const {samples}=fixture(config),before=structuredClone(samples);
  assert.deepEqual(bridge(3,samples,config.medium,true,true),current(3,samples,config.medium,true,true));
  assert.deepEqual(samples,before);
 }
});

for(const config of cases){
 const {samples,prepared}=survey(config),before=structuredClone(samples),draft=structuredClone(prepared);
 const started=performance.now(),result=finishFracturedScene(prepared,samples,corridor),elapsedMs=performance.now()-started;
 const terrain=result.terrain,own=terrain.cells.filter(c=>c.kind==='meteor');
 const absolute=p=>({...p,y:p.y+terrain.centerOffsetY});
 const final=new Map(samples);for(const c of terrain.cells)final.set(keyOf(absolute(c.p)),c.after);
 const accepted=result.study.fragments.filter(f=>f.status==='kept'||f.status==='relocated_after_corridor');
 check(config.name+': plan único; muestras intactas;24núcleos; material estable',()=>{
  assert.deepEqual(samples,before);assert.deepEqual(prepared,draft);
  assert.deepEqual(result,finishFracturedScene(prepared,samples,corridor),'Resultado determinista');
  assert.equal(new Set(terrain.cells.map(c=>keyOf(c.p))).size,terrain.cells.length);
  assert.ok(terrain.cells.length<=LIMITS.maxCells);
  assert.equal(own.filter(c=>c.after.type===IDS.core).length,24);
  assert.equal(own.length,result.study.placements.length);
  for(const c of own){
   const origin=result.study.placements.find(p=>keyOf(p.p)===keyOf(c.p));assert.ok(origin);
   assert.deepEqual(c.after.states,{[IDS.slot]:3,...(origin.core?{[IDS.open]:false}:{}),...surfaceStates(origin.sourcePosition),[IDS.readable]:true});
   assert.ok(samples.has(keyOf(absolute(c.p))));
  }
  assert.deepEqual(own.filter(c=>c.after.type===IDS.core).map(c=>keyOf(c.p)).sort(),study.cellsMap.filter(c=>c.core).map(c=>keyOf(c.p)).sort());
  assert.equal(components(result.study.placements.filter(c=>c.part==='masa').map(c=>c.p)),1);
  const extensions=result.study.placements.filter(c=>c.supportExtension);
  for(const c of extensions)assert.ok(result.study.placements.some(n=>n.part===c.part&&!n.supportExtension&&n.p.x===c.p.x&&n.p.z===c.p.z&&n.p.y===c.p.y+1));
 });
 check(config.name+': fragmentos apoyados despuésdelcorredor y radio7',()=>{
  assert.ok(accepted.length>=(config.minimumFragments??3));
  for(const report of accepted){
   const part=result.study.placements.filter(c=>c.part===report.part);
   assert.equal(components(part.map(c=>c.p)),1);
   assert.ok(part.every(c=>!c.core));
   for(const c of part){
    for(const dx of [0,1])for(const dz of [0,1])assert.ok(Math.hypot(c.p.x+dx,c.p.z+dz)<=CRATER_RADIUS);
    const original=readOriginal(c.p);
    assert.ok(!isProtectedTerrainBlock(original));
   }
   for(const c of groupBases(part)){
    const below={...absolute(c.p),y:absolute(c.p).y-1},support=final.get(keyOf(below));
    assert.ok(support&&!isProtectedTerrainBlock(support)&&isTerrainSupport(support,'body_on_surface'),keyOf(below));
    assert.ok(![IDS.core,IDS.rock].includes(support.type),'No apilar fragmentos sobre la masa');
   }
  }
  function readOriginal(p){return samples.get(keyOf(absolute(p)));}
 });
 check(config.name+': profundidad exterior<=3, masa crítica y limpieza existente',()=>{
  for(const cell of terrain.cells){
   const p=absolute(cell.p),original=samples.get(keyOf(p));
   if(cell.kind==='excavate'&&original.type===(config.ground?.type??stone.type)&&!contactKeys.has(keyOf(cell.p)))
    assert.ok(config.height(p.x,p.z)-p.y<=CRATER_MAX_DEPTH);
  }
  assert.ok(terrain.cells.slice(result.contactPlan.bodyEnd).every(c=>c.kind!=='meteor'));
  for(const cell of own){
   const original=samples.get(keyOf(absolute(cell.p))),journal={...cell,before:original,touched:true};
   assert.equal(cleanupDecision(journal,cell.after,3,true,terrain.environment,true,true,true,true),'restore');
   const decision=cleanupDecision(journal,cell.after,3,false,terrain.environment,true,true,true,true);
   const target=decision==='restore'?original:cell.cleanupTarget??air;
   assert.ok(![IDS.rock,IDS.core].includes(target.type),'Limpiar nunca repone mineral');
   if(liquidKind(original.type))assert.equal(target.type,original.type);
   if(cell.cleanupTarget)assert.equal(target.type,cell.cleanupTarget.type);
  }
  if(config.medium)assert.ok(own.some(c=>c.cleanupTarget?.type==='minecraft:'+config.medium));
 });
 const coresWithOpenFace=own.filter(c=>c.after.type===IDS.core&&sides.some(d=>{
  const near=final.get(keyOf(plus(absolute(c.p),d)));
  return near&&(near.type==='minecraft:air'||liquidKind(near.type));
 })).length;
 scenes.push({name:config.name,status:'estudio_no_integrado',centerOffsetY:terrain.centerOffsetY,
  ownCells:own.length,cores:24,fragments:result.study.fragments,extensionCells:result.study.placements.filter(c=>c.supportExtension).length,
  finalCells:terrain.cells.length,sampleCells:samples.size,finishPrototypeMs:elapsedMs,coresWithOpenFace,
  warning:accepted.length<2?'Límite pendiente: conserva menos de2fragmentos; no es cumplimiento universal':undefined,
  placements:result.study.placements,cells:terrain.cells});
}
check('Plano:282vs281 es extensión técnica explícita, no modificación del arte',()=>{
 const flat=scenes[0];assert.equal(flat.ownCells,282);assert.equal(flat.extensionCells,1);
 assert.equal(study.cellsMap.length,281);assert.equal(study.slopeMap.length,289);
});
check('Valle: rescata tercera pieza con desplazamientoXZ, sin pillar ni nuevo mineral',()=>{
 const valley=scenes.find(s=>s.name==='valle');
 assert.equal(valley.fragments.filter(f=>f.status==='kept'||f.status==='relocated_after_corridor').length,3);
 assert.ok(valley.fragments.some(f=>f.status==='relocated_after_corridor'&&(f.dx||f.dz)));
});
check('Contenedor y datos protegidos causan rechazo concreto; muestras intactas',()=>{
 for(const block of [{type:'minecraft:chest',states:{},protected:true},{type:'minecraft:oak_sign',states:{},preserve:true,terrainSafety:'block_data'}]){
  const {samples}=fixture(cases[0]);samples.set('0,-1,0',block);const before=structuredClone(samples);
  assert.throws(()=>prepareFracturedScene(3,samples),e=>e.code===(block.protected?'container':'block_data'));
  assert.deepEqual(samples,before);
 }
});
check('Sondeo incompleto nunca se interpreta como aire',()=>{
 const {samples}=fixture(cases[0]);samples.delete('0,0,0');
 assert.throws(()=>prepareFracturedScene(3,samples),e=>e.code==='incomplete');
 const complete=survey(cases[0]),p=corridor.cells[0].p;
 complete.samples.delete(keyOf({...p,y:p.y+complete.prepared.terrain.centerOffsetY}));
 assert.throws(()=>finishFracturedScene(complete.prepared,complete.samples,corridor),e=>e.code==='incomplete');
});
check('Exclusiones: reutilizar guardia existente sin reducir margen',()=>{
 const center={x:0,y:64,z:0},dimension='minecraft:overworld';
 assert.equal(intersectsSite(center,dimension,[{dimension,min:{x:48,y:64,z:0},max:{x:52,y:70,z:2}}],132),true);
 assert.equal(intersectsSite(center,dimension,[{dimension,min:{x:100,y:64,z:0},max:{x:102,y:70,z:2}}],132),false);
});
const dependencyFiles=new Map();
function trace(file){
 if(dependencyFiles.has(file))return;
 const text=fs.readFileSync(file,'utf8');dependencyFiles.set(file,sha(text));
 for(const match of text.matchAll(/(?:from\s+|import\s*)['"]([^'"]+)['"]/g)){
  const specifier=match[1];assert.ok(!specifier.startsWith('@minecraft/'),'El prototipo debe ser puro');
  if(specifier.startsWith('.')&&/\.(?:mjs|js)$/.test(specifier))trace(path.resolve(path.dirname(file),specifier));
 }
}
check('Grafo de imports puro; fuente de puente fijada por hash',()=>{
 trace(path.join(out,'FracturedBodyPrototype.mjs'));
 const provenance=JSON.parse(fs.readFileSync(path.join(out,'puente_procedencia.json')));
 assert.equal(sha(fs.readFileSync(path.resolve(out,provenance.base))),provenance.baseSha256);
 assert.equal(sha(fs.readFileSync(path.join(out,'FracturedCraterBridge.mjs'))),provenance.bridgeSha256);
});
const result={status:'Comprobaciones automáticas de estudio; no integrado ni validado en Bedrock',checks,records,
 scope:'Sin escrituras en addon, paquetes ni servidor; fixtures sintéticos, no capturas del motor',
 scenarios:scenes.map(({placements,cells,...summary})=>summary),
 sourceStudySha256:sha(fs.readFileSync(path.resolve(out,'../estudio.json'))),
 dependencies:Object.fromEntries([...dependencyFiles].map(([file,hash])=>[path.relative(out,file),hash]))};
fs.writeFileSync(path.join(out,'verificaciones.json'),JSON.stringify(result,null,2)+'\n');
fs.writeFileSync(path.join(out,'escenarios.json'),JSON.stringify({status:result.status,scenarios:scenes},null,2)+'\n');
console.log(JSON.stringify({checks,scenarios:result.scenarios.map(({name,ownCells,cores,fragments,warning})=>({name,ownCells,cores,fragments:fragments.filter(f=>f.status==='kept'||f.status==='relocated_after_corridor').length,warning}))},null,2));
