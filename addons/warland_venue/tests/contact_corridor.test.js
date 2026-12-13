import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {contactCorridor,corridorSurveyColumns} from '../src/events/meteor/ContactCorridor.js';
import {CONTACT_SOURCE_SHA256,CONTACT_PRISMS,CONTACT_POSES} from '../src/events/meteor/ContactGeometryData.js';
import {prepareImpactScene,finishImpactScene,finishContactScene} from '../src/events/meteor/ImpactScenePlan.js';
import {contactFormationOrder} from '../src/events/meteor/ImpactFormation.js';
import {roundedBodyPlan} from '../src/events/meteor/RoundedBodyPlan.js';
import {craterSurveyCells} from '../src/events/meteor/CraterSurvey.js';
import {MODEL_CELLS} from '../src/events/meteor/ShapeData.js';
import {surfaceStates} from '../src/events/meteor/SurfaceMaterial.js';
import {keyOf} from '../src/core/Types.js';
import {IDS,LIMITS} from '../src/config/Constants.js';

const air={type:'minecraft:air',states:{}},stone={type:'minecraft:stone',states:{}};
const variant={impactV3:true,fallHeight:120,sceneWarmupTicks:40,visualOffsetY:6};
const plus=(p,d)=>({x:p.x+d.x,y:p.y+d.y,z:p.z+d.z});
const sides=[{x:0,y:0,z:0},{x:1,y:0,z:0},{x:-1,y:0,z:0},{x:0,y:1,z:0},{x:0,y:-1,z:0},{x:0,y:0,z:1},{x:0,y:0,z:-1}];
const columnsInto=(samples,columns,value=()=>air)=>{
 for(const {x,z,ys} of columns)for(const y of ys)samples.set(keyOf({x,y,z}),value({x,y,z}));
 return samples;
};
const fixture=(height=()=>0,medium=air)=>new Map([...craterSurveyCells()].map(p=>[keyOf(p),p.y<height(p.x,p.z)?stone:medium]));
function composed(height=()=>0){
 const at=p=>p.y<height(p.x,p.z)?stone:air,samples=fixture(height);
 const prepared=prepareImpactScene(1,samples,undefined,true);
 for(const p of prepared.extra)samples.set(keyOf(p),at(p));
 const terrain=finishImpactScene(prepared.terrain,samples),corridor=contactCorridor(variant);
 columnsInto(samples,corridorSurveyColumns(corridor,samples,terrain.centerOffsetY),at);
 return {samples,corridor,result:finishContactScene(terrain,samples,corridor)};
}

test('Contacto: datos derivan de los exportados RP actuales, con prismas unitarios y posición corporal',()=>{
 const geo=readFileSync('resource_packs/models/entity/meteorito_astral.geo.json','utf8');
 const anim=readFileSync('resource_packs/animations/meteorito_astral.animation.json','utf8');
 assert.equal(CONTACT_SOURCE_SHA256,createHash('sha256').update(geo).update(anim).digest('hex'));
 assert.ok(CONTACT_PRISMS.length>335);
 assert.ok(CONTACT_PRISMS.every(p=>[0,1,2].every(i=>p[i+3]>p[i]&&p[i+3]-p[i]<=1.00000001)));
 assert.deepEqual(CONTACT_POSES[0].slice(3,6),[25,110,14]);
 assert.equal(CONTACT_POSES[36][1],-.2475,'Debe incluir la compresión posicional local, sin duplicar raíz');
});
test('Contacto: cubre caída alta y salientes finales sin convertir toda la trayectoria en una caja',()=>{
 const c=contactCorridor(variant),keys=new Set(c.cells.map(c=>keyOf(c.p)));
 assert.ok(keys.has('18,124,-7'),'Falta el volumen inicial de caída');
 assert.ok(keys.has('4,4,0'),'Falta el borde real más ancho que los centros ShapeData');
 assert.ok(!keys.has('-6,124,5'),'No debe vaciar una esquina ajena a la silueta trasladada');
 assert.ok(c.cells.every(c=>c.p.y>=0&&Number.isInteger(c.tick)&&c.tick>=0&&c.tick<=100));
 assert.ok(c.cells.some(c=>c.p.y>20&&c.tick<100));
 assert.ok(c.cells.some(c=>c.tick===0),'La entidad inicial también debe tener volumen libre');
 assert.equal(keys.size,c.cells.length);
 assert.strictEqual(contactCorridor(variant),c,'Solo se conserva una variante en caché');
});
test('Contacto: cada destino tiene halo; faltantes usan el anchor original y jamás infieren aire',()=>{
 const c=contactCorridor(variant),all=new Set(c.columns.flatMap(c=>c.ys.map(y=>keyOf({x:c.x,y,z:c.z}))));
 for(const {p} of c.cells)for(const d of sides)assert.ok(all.has(keyOf(plus(p,d))));
 const sample=new Map([['18,122,-7',stone]]),out=corridorSurveyColumns(c,sample,-2);
 assert.ok(!out.find(c=>c.x===18&&c.z===-7)?.ys.includes(122));
 assert.ok(out.every(c=>c.ys.every((y,i)=>!i||c.ys[i-1]>y)));
 assert.ok(out.some(c=>c.ys.some(y=>y<-2)),'El halo inferior requiere lectura aunque no se destruya');
 assert.equal(sample.size,1);
});
test('Contacto: altura384 sigue acotada y entradas fuera del contrato se rechazan',()=>{
 const c=contactCorridor({...variant,fallHeight:384});
 assert.ok(c.cells.length<65000);assert.ok(c.columns.length<500);
 assert.equal(c.bounds.max.y,393);assert.equal(c.bounds.min.y,0);
 for(const change of [{fallHeight:385},{fallHeight:NaN},{sceneWarmupTicks:41},{visualOffsetY:600}])
  assert.throws(()=>contactCorridor({...variant,...change}),e=>e.code==='corridor_bounds');
});
test('Cuerpo nuevo: conserva335 y24 en plano, ladera y pared; el terreno interior se sustituye',()=>{
 for(const height of [()=>0,x=>x,x=>x>=2?8:0]){
  const samples=fixture(height),before=structuredClone(samples),result=roundedBodyPlan(1,samples,undefined,craterSurveyCells(),true);
  assert.equal(result.cells.length,335);assert.equal(result.cells.filter(c=>c.after.type===IDS.core).length,24);
  assert.deepEqual(new Set(result.cells.map(c=>keyOf(c.p))),new Set(MODEL_CELLS.map(p=>keyOf({...p,y:p.y+6}))));
  for(const cell of result.cells)for(const [key,state] of Object.entries(surfaceStates(cell.p)))assert.equal(cell.after.states[key],state);
  assert.deepEqual(samples,before);
 }
 const samples=fixture(x=>x>=2?8:0),old=roundedBodyPlan(1,samples,undefined,craterSurveyCells());
 assert.ok(old.cells.length<335,'El respaldo conserva el recorte de0.1.10');
});
test('Cuerpo nuevo: los datos preservados no se recortan silenciosamente ni se pierden',()=>{
 const samples=fixture();samples.set('0,4,0',{type:'minecraft:oak_sign',states:{},preserve:true});
 const before=structuredClone(samples);
 assert.throws(()=>roundedBodyPlan(1,samples,undefined,craterSurveyCells(),true),e=>e.code==='preserved');
 assert.deepEqual(samples,before);
});
test('Composición nueva:335/24, destino único, base protegida y suelo exterior sin segunda excavación',()=>{
 for(const height of [()=>0,x=>Math.floor(x/2),x=>x>=2?8:0]){
  const {samples,corridor,result}=composed(height),body=result.cells.filter(c=>c.kind==='meteor');
  assert.equal(body.length,335);assert.equal(body.filter(c=>c.after.type===IDS.core).length,24);
  assert.equal(new Set(result.cells.map(c=>keyOf(c.p))).size,result.cells.length);
  const corridorKeys=new Set(corridor.cells.map(c=>keyOf(c.p)));
  for(const cell of result.cells){
   assert.ok(samples.has(keyOf({...cell.p,y:cell.p.y+result.centerOffsetY})));
   if(cell.kind!=='excavate'||corridorKeys.has(keyOf(cell.p)))continue;
   const originalY=cell.p.y+result.centerOffsetY;
   if(originalY<height(cell.p.x,cell.p.z))assert.ok(originalY>=height(cell.p.x,cell.p.z)-3);
  }
  assert.ok(result.cells.length<=LIMITS.maxCells);
 }
});
test('Corredor: elimina un obstáculo muy alto, conserva líquido y exige todas las muestras',()=>{
 const c=contactCorridor(variant),samples=columnsInto(new Map(),c.columns),p={x:18,y:124,z:-7};
 samples.set(keyOf(p),{type:'minecraft:oak_log',states:{pillar_axis:'y'}});
 const before=structuredClone(samples),empty={cells:[],centerOffsetY:0,environment:'dry'};
 const result=finishContactScene(empty,samples,c);
 assert.equal(result.cells.length,1);assert.deepEqual(result.cells[0],{p,kind:'excavate',after:air,restoreOnCleanup:false});
 assert.deepEqual(samples,before);
 samples.set(keyOf(p),{type:'minecraft:water',states:{liquid_depth:0}});
 assert.equal(finishContactScene(empty,samples,c).cells.length,0);
 samples.delete(keyOf(p));
 assert.throws(()=>finishContactScene(empty,samples,c),e=>e.code==='incomplete');
});
test('Corredor: no vacía cofres directos ni su soporte, ni datos no reconstruibles',()=>{
 const c=contactCorridor(variant),p={x:18,y:124,z:-7},empty={cells:[],centerOffsetY:0,environment:'dry'};
 for(const [d,value,code] of [[{x:0,y:0,z:0},{type:'minecraft:chest',states:{}},'container'],
  [{x:0,y:1,z:0},{type:'minecraft:barrel',states:{}},'container'],
  [{x:1,y:0,z:0},{type:'minecraft:oak_sign',states:{},preserve:true},'preserved']]){
  const samples=columnsInto(new Map(),c.columns);samples.set(keyOf(p),stone);samples.set(keyOf(plus(p,d)),value);
  const before=structuredClone(samples);
  assert.throws(()=>finishContactScene(empty,samples,c),e=>e.code===code);assert.deepEqual(samples,before);
 }
});
test('Corredor acuático: rellena sólidos sumergidos, pero una separación de aire corta el líquido',()=>{
 const c=contactCorridor(variant),samples=columnsInto(new Map(),c.columns),p={x:18,y:124,z:-7};
 const water={type:'minecraft:water',states:{liquid_depth:0}},empty={cells:[],centerOffsetY:0,environment:'water'};
 samples.set(keyOf(p),stone);samples.set('18,123,-7',stone);samples.set('18,125,-7',water);
 const wet=finishContactScene(empty,samples,c);
 assert.equal(wet.cells.length,2);assert.ok(wet.cells.every(c=>c.after.type==='minecraft:water'));
 samples.set('18,125,-7',air);samples.set('18,126,-7',water);
 const dry=finishContactScene(empty,samples,c);
 assert.equal(dry.cells.length,2);assert.ok(dry.cells.every(c=>c.after.type==='minecraft:air'));
});
test('Corredor: límite2500 se cuenta sobre cambios reales, sin guardar miles de celdas de aire',()=>{
 const c=contactCorridor(variant),samples=columnsInto(new Map(),c.columns);
 for(const {p} of c.cells.slice(0,2501))samples.set(keyOf(p),stone);
 assert.throws(()=>finishContactScene({cells:[],centerOffsetY:0,environment:'dry'},samples,c),e=>e.code==='limit');
});
test('Orden contacto: tránsito y335 de cuerpo antes de borde; gates completos y columnas de arriba abajo',()=>{
 const {result,corridor}=composed(x=>x>=2?8:0),ordered=contactFormationOrder(result.cells,corridor);
 const {bodyEnd,gates}=ordered.contactPlan;
 assert.ok(bodyEnd>0&&bodyEnd<=ordered.cells.length);
 assert.equal(ordered.cells.slice(0,bodyEnd).filter(c=>c.kind==='meteor').length,335);
 assert.ok(ordered.cells.slice(bodyEnd).every(c=>c.kind!=='meteor'));
 assert.equal(gates.at(-1).end,bodyEnd);
 for(let i=0;i<gates.length;i++)assert.ok(gates[i].end>(gates[i-1]?.end??0)&&gates[i].tick>(gates[i-1]?.tick??-1));
 const index=new Map(ordered.cells.map((c,i)=>[keyOf(c.p),i]));
 for(const lower of ordered.cells)for(const upper of ordered.cells)
  if(lower.p.x===upper.p.x&&lower.p.z===upper.p.z&&lower.p.y<upper.p.y)assert.ok(index.get(keyOf(upper.p))<index.get(keyOf(lower.p)));
 assert.deepEqual(new Set(ordered.cells),new Set(result.cells));
});
test('Orden contacto: dependencia superior exterior se adelanta al gate inferior sin agregar destinos',()=>{
 const low={p:{x:0,y:1,z:0},kind:'meteor'},high={p:{x:0,y:8,z:0},kind:'decoration'},outside={p:{x:10,y:9,z:10},kind:'decoration'};
 const c={cells:[{p:low.p,tick:80}],impactTick:100};
 const result=contactFormationOrder([outside,low,high],c);
 assert.deepEqual(result.cells,[high,low,outside]);assert.deepEqual(result.contactPlan,{bodyEnd:2,gates:[{tick:80,end:2}]});
});
