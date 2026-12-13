import test from 'node:test';
import assert from 'node:assert/strict';
import {terrainSurveyCells,terrainPlan,inspectTerrainBlock,isTerrainSupport,isProtectedTerrainBlock,TERRAIN_SCAN,TerrainPlanError} from '../src/events/meteor/TerrainPlan.js';
import {meteorPlan} from '../src/events/meteor/Shape.js';
import {keyOf} from '../src/core/Types.js';
import {IDS} from '../src/config/Constants.js';
const air={type:'minecraft:air',states:{}},stone={type:'minecraft:stone',states:{}},sand={type:'minecraft:sand',states:{sand_type:'normal'}};
function terrain(height=()=>0,ground=stone,fluid){
 const samples=new Map();
 for(const p of terrainSurveyCells())samples.set(keyOf(p),p.y<height(p.x,p.z)?ground:fluid??air);
 return samples;
}
const bodySignature=cells=>cells.filter(c=>c.kind==='meteor').map(c=>`${keyOf(c.p)}:${c.after.type}`).sort();
function finalBlock(result,samples,p){return result.cells.find(c=>keyOf(c.p)===keyOf(p))?.after??samples.get(keyOf({...p,y:p.y+result.centerOffsetY}));}
function verifyRamps(result,samples){
 for(const sign of [-1,1])for(const z of [-1,0]){
  let reachable=new Set([-5]);
  for(let n=1;n<=8;n++){
   const x=sign===1?n:-n-1,next=new Set();
   for(let y=-6;y<=6;y++){
    const floor=finalBlock(result,samples,{x,y:y-1,z});
    if(!floor||(!isTerrainSupport(floor.type)&&floor.type!==IDS.rock&&floor.type!==IDS.core))continue;
    if([y,y+1].some(y=>finalBlock(result,samples,{x,y,z})?.type!=='minecraft:air'))continue;
    if([...reachable].some(old=>Math.abs(old-y)<=1))next.add(y);
   }
   assert.ok(next.size,`No hay paso ${sign},${z},${n}`);reachable=next;
  }
 }
}
test('Terreno: muestreo acotado y único; flores y nieve sí, contenedores y plantas dobles no',()=>{
 const points=[...terrainSurveyCells()];assert.equal(points.length,8100);assert.equal(new Set(points.map(keyOf)).size,8100);
 assert.ok(points.every(p=>p.x>=-9&&p.x<=8&&p.z>=-9&&p.z<=8&&p.y>=-12&&p.y<=12));
 for(const type of ['poppy','red_flower','snow_layer','short_grass'])assert.equal(inspectTerrainBlock(`minecraft:${type}`),'plant');
 for(const type of ['chest','barrel','bedrock','oak_log','double_plant','tall_grass'])assert.equal(inspectTerrainBlock(`minecraft:${type}`),'unsafe');
 assert.equal(isTerrainSupport('minecraft:sand'),true);assert.equal(isTerrainSupport('minecraft:snow_layer'),false);
});
test('Terreno plano: cuerpo R3 intacto, 24 núcleos, dos salidas y orden seguro de arena',()=>{
 const samples=terrain(),result=terrainPlan(1,samples);
 assert.equal(result.centerOffsetY,0);assert.equal(result.environment,'dry');
 assert.deepEqual(bodySignature(result.cells),bodySignature(meteorPlan(1)));
 assert.equal(result.cells.filter(c=>c.after.type===IDS.core).length,24);
 assert.ok(result.cells.length<2500);assert.equal(new Set(result.cells.map(c=>keyOf(c.p))).size,result.cells.length);
 assert.ok(result.cells.every((c,i,a)=>!i||a[i-1].p.y>=c.p.y));verifyRamps(result,samples);
});
test('Terreno: centro se ajusta al suelo real y cada celda conserva una muestra anterior',()=>{
 const samples=terrain(()=>3),result=terrainPlan(1,samples);
 assert.equal(result.centerOffsetY,3);
 assert.deepEqual(bodySignature(result.cells),bodySignature(meteorPlan(1)));
 for(const cell of result.cells)assert.ok(samples.has(keyOf({...cell.p,y:cell.p.y+result.centerOffsetY})));
 verifyRamps(result,samples);
});
test('Ladera con flores: cráter cambia con el relieve y el cuerpo no se deforma',()=>{
 const samples=terrain((x)=>Math.floor(x/4));
 samples.set('5,1,2',{type:'minecraft:poppy',states:{}});
 const result=terrainPlan(1,samples),flat=terrainPlan(1,terrain());
 assert.deepEqual(bodySignature(result.cells),bodySignature(meteorPlan(1)));
 assert.notDeepEqual(result.cells.filter(c=>c.kind!=='meteor'),flat.cells.filter(c=>c.kind!=='meteor'));
 assert.equal(result.cells.find(c=>keyOf(c.p)==='5,1,2')?.after.type,'minecraft:air');
 verifyRamps(result,samples);
});
test('Depresión: apoyos registrados de roca inerte, sin núcleos extras ni columnas sin límite',()=>{
 const samples=terrain((x,z)=>Math.abs(x)>4&&Math.abs(z)<2?-2:0),result=terrainPlan(1,samples);
 const supports=result.cells.filter(c=>c.kind==='decoration'&&c.after.type===IDS.rock&&samples.get(keyOf(c.p))?.type==='minecraft:air');
 assert.ok(supports.length);assert.equal(result.cells.filter(c=>c.after.type===IDS.core).length,24);
 assert.ok(result.cells.every(c=>Math.abs(c.p.y)<=TERRAIN_SCAN.maxRelativeY));verifyRamps(result,samples);
});
test('Cuevas: hueco fuera de la huella no rechaza; apoyo central vacío se registra hasta suelo',()=>{
 const samples=terrain();samples.set('8,-7,8',air);samples.set('0,-7,0',air);
 const result=terrainPlan(1,samples);
 assert.equal(result.cells.find(c=>keyOf(c.p)==='0,-7,0')?.kind,'decoration');
 assert.equal(result.cells.some(c=>keyOf(c.p)==='8,-7,8'),false);
});
test('Seguridad: contenedor y muestra ausente devuelven razón y posición concretas',()=>{
 for(const [value,code] of [[{type:'minecraft:chest',states:{}},'unsafe_block'],[undefined,'incomplete']]){
  const samples=terrain();if(value)samples.set('2,0,2',value);else samples.delete('2,0,2');
  assert.throws(()=>terrainPlan(1,samples),e=>e instanceof TerrainPlanError&&e.code===code&&keyOf(e.p)==='2,0,2');
 }
});
test('Arena: conserva soporte final y ninguna celda superior espera después de excavar debajo',()=>{
 const samples=terrain((x)=>Math.floor(x/4),sand),result=terrainPlan(1,samples);
 assert.ok(result.cells.every((c,i,a)=>!i||a[i-1].p.y>=c.p.y));verifyRamps(result,samples);
 // Reproduce cada escritura y comprueba la arena original restante; el orden importa.
 const live=new Map(samples);
 for(const cell of result.cells){
  live.set(keyOf(cell.p),cell.after);
  for(const p of [{...cell.p,y:cell.p.y+1}]){
   if(live.get(keyOf(p))?.type!=='minecraft:sand')continue;
   const below=live.get(keyOf({...p,y:p.y-1}));
   assert.ok(below&&below.type!=='minecraft:air',`Arena suspendida tras ${keyOf(cell.p)}`);
  }
 }
});
test('Relieve extremo: una salida imposible no se convierte en un precipicio',()=>{
 const samples=terrain((x)=>x===8?7:0);
 assert.throws(()=>terrainPlan(1,samples),e=>e instanceof TerrainPlanError&&e.code==='no_exit');
});
test('Agua y lava: solo cuerpo rígido y núcleos, sin escribir aire ni crear islas',()=>{
 for(const environment of ['water','lava']){
  const samples=terrain(()=>0,stone,{type:`minecraft:${environment}`,states:{liquid_depth:0}});
  const result=terrainPlan(1,samples,environment);
  assert.equal(result.environment,environment);assert.deepEqual(bodySignature(result.cells),bodySignature(meteorPlan(1)));
  assert.ok(result.cells.every(c=>c.kind==='meteor'&&c.after.type!=='minecraft:air'));
  assert.equal(result.cells.filter(c=>c.after.type===IDS.core).length,24);
 }
});
test('Océano: pista de entorno conserva rama acuática aunque el muestreo no vea la superficie',()=>{
 const samples=terrain(()=>0,stone,{type:'minecraft:flowing_water',states:{liquid_depth:3}});
 const result=terrainPlan(1,samples,'water');assert.equal(result.environment,'water');
 for(const cell of result.cells)assert.ok(samples.has(keyOf(cell.p)));
});
test('Fluidos: mezcla, lecho ausente y base sin apoyo se rechazan sin plan parcial',()=>{
 const mixed=terrain(()=>0,stone,{type:'minecraft:water',states:{}});mixed.set('8,0,8',{type:'minecraft:lava',states:{}});
 assert.throws(()=>terrainPlan(1,mixed,'water'),e=>e.code==='mixed_fluids');
 const noGround=terrain(()=>-20,stone,{type:'minecraft:water',states:{}});
 assert.throws(()=>terrainPlan(1,noGround,'water'),e=>e.code==='no_ground');
 const hollow=terrain(()=>0,stone,{type:'minecraft:water',states:{}});
 for(let x=-4;x<=4;x++)for(let z=-4;z<=4;z++)hollow.set(`${x},-7,${z}`,air);
 assert.throws(()=>terrainPlan(1,hollow,'water'),e=>e.code==='unsupported_body');
});
function genericTerrain(height=()=>0,ground=stone){
 const samples=new Map();for(const p of terrainSurveyCells('containers'))samples.set(keyOf(p),p.y<height(p.x,p.z)?ground:air);
 return samples;
}
test('Política de contenedores: halo acotado, materiales genéricos y árboles sin inferir origen',()=>{
 const points=[...terrainSurveyCells('containers')];assert.equal(points.length,10800);
 assert.equal(new Set(points.map(keyOf)).size,10800);
 for(const type of ['minecraft:glass','minecraft:cobblestone','minecraft:bedrock','example:building'])
  assert.equal(inspectTerrainBlock({type,states:{}},'containers'),'ground');
 for(const type of ['minecraft:oak_leaves','minecraft:leaves2','minecraft:oak_log','minecraft:log','minecraft:double_plant'])
  assert.equal(inspectTerrainBlock({type,states:{}},'containers'),'plant');
 assert.equal(isTerrainSupport({type:'example:thin_block',states:{},support:false},'containers'),false);
 assert.equal(isProtectedTerrainBlock({type:'example:inventory',states:{},protected:true}),true);
 for(const type of ['minecraft:chest','minecraft:barrel','minecraft:hopper','minecraft:furnace','minecraft:red_shulker_box',
  'minecraft:lectern','minecraft:jukebox','minecraft:beehive','minecraft:bee_nest','minecraft:campfire','minecraft:soul_campfire'])
  assert.equal(isProtectedTerrainBlock(type),true);
 assert.equal(isProtectedTerrainBlock('minecraft:stone'),false);
});
test('Política de contenedores: vidrio y hojas admitidos; R3 y 24 núcleos conservados',()=>{
 const samples=genericTerrain(()=>0,{type:'minecraft:glass',states:{}});
 for(let y=0;y<=8;y++)samples.set(`0,${y},0`,{type:'minecraft:oak_log',states:{pillar_axis:'y'}});
 for(let x=-2;x<=2;x++)for(let z=-2;z<=2;z++)samples.set(`${x},9,${z}`,{type:'minecraft:oak_leaves',states:{persistent_bit:false,update_bit:false}});
 const result=terrainPlan(1,samples,undefined,'containers');
 assert.equal(result.centerOffsetY,0);assert.deepEqual(bodySignature(result.cells),bodySignature(meteorPlan(1)));
 assert.equal(result.cells.filter(c=>c.after.type===IDS.core).length,24);
 assert.equal(result.cells.find(c=>keyOf(c.p)==='0,0,0')?.kind,'meteor');
 assert.throws(()=>terrainPlan(1,samples),e=>e.code==='unsafe_block');
});
test('Contenedor fuera de la huella no impide la caída ni se modifica',()=>{
 const samples=genericTerrain();samples.set('8,3,8',{type:'minecraft:chest',states:{},protected:true});
 samples.set('-9,5,-9',{type:'example:unknown',states:{},preserve:true});
 const result=terrainPlan(1,samples,undefined,'containers');
 assert.equal(result.cells.some(c=>keyOf(c.p)==='8,3,8'),false);
 assert.equal(result.cells.some(c=>keyOf(c.p)==='-9,5,-9'),false);
 assert.equal(result.cells.filter(c=>c.after.type===IDS.core).length,24);
});
test('Contenedor en cuerpo, vecino o halo impide el plan antes de alterar el inventario',()=>{
 for(const [p,value,plant] of [
  ['0,0,0',{type:'minecraft:chest',states:{}},undefined],
  ['0,-7,0',{type:'example:storage',states:{},protected:true},undefined],
  ['9,0,0',{type:'minecraft:barrel',states:{}},'8,0,0'],
 ]){
  const samples=genericTerrain();samples.set(p,value);if(plant)samples.set(plant,{type:'minecraft:poppy',states:{}});
  assert.throws(()=>terrainPlan(1,samples,undefined,'containers'),e=>e instanceof TerrainPlanError&&e.code==='container'&&keyOf(e.p)===p);
  assert.equal(samples.get(p),value);
 }
});
test('Pendiente extrema usa cuerpo sin foso, con 24 núcleos y sin escritura de aire',()=>{
 const samples=genericTerrain(x=>x===8?7:0),result=terrainPlan(1,samples,undefined,'containers');
 assert.equal(result.fallback,'body_only');assert.equal(result.cells.every(c=>c.after.type!=='minecraft:air'),true);
 assert.deepEqual(bodySignature(result.cells),bodySignature(meteorPlan(1)));
});
test('Orilla y líquidos fuera de la huella no fuerzan drenaje ni rechazan la ubicación',()=>{
 const samples=genericTerrain();samples.set('8,0,8',{type:'minecraft:water',states:{liquid_depth:0}});
 samples.set('-9,0,-9',{type:'minecraft:lava',states:{liquid_depth:0}});
 const result=terrainPlan(1,samples,undefined,'containers');
 assert.equal(result.fallback,'body_only');assert.ok(result.cells.every(c=>c.after.type!=='minecraft:air'));
 assert.equal(result.cells.some(c=>keyOf(c.p)==='8,0,8'||keyOf(c.p)==='-9,0,-9'),false);
});
test('Datos conservados: se respeta la celda y seis vecinos, reubicando 24 núcleos sin añadir voxels',()=>{
 const samples=genericTerrain(),kept={type:'example:data_block',states:{},preserve:true};samples.set('0,-2,0',kept);
 const result=terrainPlan(1,samples,undefined,'containers');
 for(const key of ['0,-2,0','1,-2,0','-1,-2,0','0,-1,0','0,-3,0','0,-2,1','0,-2,-1'])
  assert.equal(result.cells.some(c=>keyOf(c.p)===key),false,key);
 assert.equal(result.cells.filter(c=>c.after.type===IDS.core).length,24);
 const original=new Set(meteorPlan(1).filter(c=>c.kind==='meteor').map(c=>keyOf(c.p)));
 assert.ok(result.cells.filter(c=>c.kind==='meteor').every(c=>original.has(keyOf(c.p))));
 assert.equal(samples.get('0,-2,0'),kept);
});
test('Datos en una rampa: fallback conserva el terreno en lugar de dejar un paso mutilado',()=>{
 const samples=genericTerrain();samples.set('5,-1,0',{type:'example:sign_support',states:{},preserve:true});
 const result=terrainPlan(1,samples,undefined,'containers');
 assert.equal(result.fallback,'body_only');assert.ok(result.cells.every(c=>c.after.type!=='minecraft:air'));
 assert.equal(result.cells.some(c=>keyOf(c.p)==='5,-1,0'),false);
});
test('Preservación extrema informa falta de espacio, sin inventar mineral ni exceder el modelo',()=>{
 const samples=genericTerrain();for(const cell of meteorPlan(1).filter(c=>c.kind==='meteor'))
  samples.set(keyOf(cell.p),{type:cell.p.y<0?'example:kept_data':'minecraft:oak_leaves',states:{},preserve:true});
 assert.throws(()=>terrainPlan(1,samples,undefined,'containers'),e=>e.code==='core_space');
});
