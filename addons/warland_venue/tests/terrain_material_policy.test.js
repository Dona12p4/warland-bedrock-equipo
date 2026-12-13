import test from 'node:test';
import assert from 'node:assert/strict';
import {classifyTerrainSafety,preserveTerrainData,terrainPreservationReason} from '../src/config/TerrainSafety.js';
import {terrainSamplesForPolicy} from '../src/events/meteor/TerrainPlan.js';
import {roundedBodyPlan} from '../src/events/meteor/RoundedBodyPlan.js';
import {prepareImpactScene,finishImpactScene,finishContactScene} from '../src/events/meteor/ImpactScenePlan.js';
import {contactCorridor,corridorSurveyColumns} from '../src/events/meteor/ContactCorridor.js';
import {craterSurveyCells} from '../src/events/meteor/CraterSurvey.js';
import {keyOf} from '../src/core/Types.js';
import {IDS} from '../src/config/Constants.js';

const snapshot=(type,states={},components=[],waterlogged=false)=>{
 const preserve=preserveTerrainData(type,states,components,waterlogged),terrainSafety=classifyTerrainSafety(type,states,components,waterlogged);
 return {type,states,...(preserve?{preserve:true}:{}),...(components.includes('minecraft:inventory')?{protected:true}:{}),
  ...(preserve||terrainSafety!=='ordinary'?{terrainSafety}:{})};
};
const air=snapshot('minecraft:air'),stone=snapshot('minecraft:stone');
const materials=[
 ['minecraft:oak_log',{pillar_axis:'y'}],['minecraft:log',{old_log_type:'oak',pillar_axis:'y'}],
 ['minecraft:sand',{}],['minecraft:red_sand',{}],['minecraft:gravel',{}],
 ['minecraft:oak_leaves',{persistent_bit:false,update_bit:true}],
 ['minecraft:vine',{vine_direction_bits:8}],['minecraft:tallgrass',{tall_grass_type:'tall'}],
 ['minecraft:tall_grass',{upper_block_bit:false}],['minecraft:double_plant',{upper_block_bit:true,double_plant_type:'grass'}],
 ['minecraft:grass_block',{}],['minecraft:oak_planks',{}],['minecraft:oak_stairs',{upside_down_bit:false,weirdo_direction:0}],
];
const fixture=(overrides=new Map())=>{
 const at=p=>overrides.get(keyOf(p))??(p.y<0?stone:air);
 return {at,samples:new Map([...craterSurveyCells()].map(p=>[keyOf(p),at(p)]))};
};
const corridor=()=>contactCorridor({impactV3:true,fallHeight:120,sceneWarmupTicks:40,visualOffsetY:6});

test('Política de materiales: madera, arena, grava, hojas y plantas vanilla no son datos de bloque',()=>{
 for(const [type,states] of materials){
  assert.equal(classifyTerrainSafety(type,states),'ordinary',type);
  const value=snapshot(type,states);
  assert.equal(terrainPreservationReason(value,true),undefined,type);
  assert.equal(!!terrainPreservationReason(value),preserveTerrainData(type,states),'El legado conserva su decisión');
 }
 for(const type of ['minecraft:oak_log','minecraft:sand','minecraft:oak_leaves'])
  assert.equal(preserveTerrainData(type,{}),false,'No eran rechazos directos: el halo atribuía mal el causante');
});
test('Política nueva: componente ajeno no se confunde con material vanilla y el certificado no se inventa',()=>{
 const custom=snapshot('minecraft:oak_log',{},['other:stored_data']);
 assert.equal(terrainPreservationReason(custom,true),'foreign_data');
 assert.equal(terrainPreservationReason(snapshot('example:machine'),true),'foreign_data');
 assert.equal(terrainPreservationReason({type:'minecraft:vine',states:{vine_direction_bits:8},preserve:true},true),'block_data',
  'Snapshot viejo sin clasificación de componentes debe permanecer conservador');
 const {samples}=fixture(new Map([['1,2,0',snapshot('minecraft:vine',{vine_direction_bits:8})]])),before=structuredClone(samples);
 const normalized=terrainSamplesForPolicy(samples,true);
 assert.equal(normalized.get('1,2,0').preserve,undefined);assert.equal(samples.get('1,2,0').preserve,true);
 assert.deepEqual(samples,before);assert.strictEqual(terrainSamplesForPolicy(samples),samples);
 const plain=fixture().samples;assert.strictEqual(terrainSamplesForPolicy(plain,true),plain,'No clonar miles de muestras de aire sin cambios');
});
test('Halo: identifica enredadera real y su coordenada aunque la celda afectada sea aire, arena o césped',()=>{
 const cause={x:4,y:4,z:0},affected={x:3,y:4,z:0};
 for(const type of ['minecraft:air','minecraft:sand','minecraft:grass_block']){
  const {samples}=fixture(new Map([[keyOf(cause),snapshot('minecraft:vine',{vine_direction_bits:8})],[keyOf(affected),snapshot(type)]]));
  assert.throws(()=>roundedBodyPlan(1,samples,undefined,craterSurveyCells(),true),error=>{
   assert.equal(error.blockType,'minecraft:vine');assert.deepEqual(error.p,cause);assert.ok(error.message.includes('minecraft:vine'));return true;
  });
  const result=roundedBodyPlan(1,terrainSamplesForPolicy(samples,true),undefined,craterSurveyCells(),true);
  assert.equal(result.cells.length,335);assert.equal(result.cells.filter(c=>c.after.type===IDS.core).length,24);
 }
});
test('Materiales reales dentro del cuerpo: preparación/relevo/corredor mantienen335 y24 sin alterar before',()=>{
 const c=corridor(),point={x:1,y:2,z:0};
 for(const [type,states] of materials){
  const {at,samples}=fixture(new Map([[keyOf(point),snapshot(type,states)]]));
  const prepared=prepareImpactScene(1,samples,undefined,true,true);
  for(const p of prepared.extra)samples.set(keyOf(p),at(p));
  const terrain=finishImpactScene(prepared.terrain,samples,true);
  for(const col of corridorSurveyColumns(c,samples,terrain.centerOffsetY))for(const y of col.ys){
   const p={x:col.x,y,z:col.z};samples.set(keyOf(p),at(p));
  }
  const before=structuredClone(samples),result=finishContactScene(terrain,samples,c,true);
  assert.equal(result.cells.filter(c=>c.kind==='meteor').length,335,type);
  assert.equal(result.cells.filter(c=>c.after.type===IDS.core).length,24,type);
  assert.deepEqual(samples,before);assert.equal(samples.get(keyOf(point)).type,type);
 }
});
test('Corredor alto: enredadera y tallgrass se despejan sin exigir el halo anterior',()=>{
 const c=corridor(),point={x:18,y:124,z:-7};
 for(const [type,states] of [['minecraft:vine',{vine_direction_bits:8}],['minecraft:tall_grass',{upper_block_bit:false}]]){
  const samples=new Map(c.columns.flatMap(col=>col.ys.map(y=>[keyOf({x:col.x,y,z:col.z}),air])));
  samples.set(keyOf(point),snapshot(type,states));
  const empty={cells:[],centerOffsetY:0,environment:'dry'},before=structuredClone(samples);
  assert.throws(()=>finishContactScene(empty,samples,c),/conservados/);
  const result=finishContactScene(empty,samples,c,true);
  assert.deepEqual(result.cells,[{p:point,kind:'excavate',after:{type:'minecraft:air',states:{}},restoreOnCleanup:false}]);
  assert.deepEqual(samples,before);
 }
});
test('La excepción de material nunca permite contenedores ni inventarios detectados por componente',()=>{
 for(const value of [snapshot('minecraft:chest'),snapshot('minecraft:barrel'),snapshot('minecraft:shulker_box'),
  snapshot('minecraft:oak_log',{},['minecraft:inventory'])]){
  const {samples}=fixture(new Map([['1,2,0',value]])),before=structuredClone(samples);
  assert.throws(()=>prepareImpactScene(1,samples,undefined,true,true),error=>error.code==='container',value.type);
  assert.deepEqual(samples,before);
 }
});
test('Excepciones técnicas: mensaje distingue bedrock, cartel y agua interna y nombra el causante',()=>{
 const point={x:4,y:4,z:0};
 for(const [value,code,text] of [[snapshot('minecraft:bedrock'),'technical','técnico'],
  [snapshot('minecraft:oak_sign',{},['minecraft:sign']),'block_data','permutación'],
  [snapshot('minecraft:oak_stairs',{},[],true),'waterlogged','agua interna']]){
  const {samples}=fixture(new Map([[keyOf(point),value]]));
  assert.throws(()=>roundedBodyPlan(1,terrainSamplesForPolicy(samples,true),undefined,craterSurveyCells(),true),error=>{
   assert.equal(error.code,code);assert.equal(error.blockType,value.type);assert.deepEqual(error.p,point);assert.ok(error.message.includes(text));return true;
  });
 }
});
test('Wrappers: omitir la variante y false mantienen el mismo plan y el mismo rechazo anteriores',()=>{
 const {samples}=fixture(),normal=prepareImpactScene(1,samples,undefined,true),explicit=prepareImpactScene(1,samples,undefined,true,false);
 assert.deepEqual(explicit,normal);
 const plant=fixture(new Map([['1,2,0',snapshot('minecraft:double_plant',{upper_block_bit:false})]])).samples;
 for(const toggle of [undefined,false])assert.throws(()=>prepareImpactScene(1,plant,undefined,true,toggle),/datos conservados/);
});
