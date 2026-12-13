import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {preserveTerrainData} from '../src/config/TerrainSafety.js';
import {IDS} from '../src/config/Constants.js';

// WorldPort real; solo el límite del motor es un doble. No acredita inventarios nativos.
const engineURL='data:text/javascript,'+encodeURIComponent(`
export const state={dimension:undefined,resolves:0};
export const world={getDimension(id){if(id!=='minecraft:overworld')throw Error('dimensión inesperada');return state.dimension;}};
export const BlockPermutation={resolve(type,states){state.resolves++;return{type,states};}};
export class ListBlockVolume{constructor(positions){this.positions=positions;}}
`);
registerHooks({resolve(specifier,context,next){
 if(specifier==='@minecraft/server')return{url:engineURL,shortCircuit:true};
 return next(specifier,context);
}});
const {state}=await import('@minecraft/server');
const {WorldPort,Budget,blockValue}=await import('../src/bedrock/WorldPort.js');
const p={x:10,y:60,z:10},key=q=>`${q.x},${q.y},${q.z}`;
const neighbors=[{x:11,y:60,z:10},{x:9,y:60,z:10},{x:10,y:61,z:10},
 {x:10,y:59,z:10},{x:10,y:60,z:11},{x:10,y:60,z:9}];
const event={dimension:'minecraft:overworld',terrainPolicy:'containers'};
function block(type='minecraft:stone',{states={},components=[],waterlogged=false}={}){
 const calls={components:0,states:0,inventory:0,writes:0};
 const value={typeId:type,isWaterlogged:waterlogged,location:{...p},calls,
  permutation:{getAllStates(){calls.states++;return states;}},
  getComponents(){calls.components++;return components.map(typeId=>({typeId,
   get container(){calls.inventory++;throw Error('No leer contenido del inventario');}}));},
  getComponent(){calls.inventory++;throw Error('No solicitar ni copiar inventario');},
  setPermutation(){calls.writes++;throw Error('La guardia no debe escribir bloques');},
  get isSolid(){throw Error('isSolid no forma parte de la API estable utilizada');},
 };
 return value;
}
function fixture(){
 const cells=new Map(),reads=[],chunks=[];
 const dimension={loaded:true,
  isChunkLoaded(q){chunks.push({...q});return this.loaded;},
  getBlock(q){reads.push({...q});return cells.get(key(q))??block();},
 };
 state.dimension=dimension;state.resolves=0;
 return{port:new WorldPort(),cells,reads,chunks,dimension};
}
test('blockValue: componente inventory marca protección sin acceder, copiar ni escribir su contenido',()=>{
 const original=Object.freeze({facing_direction:2});
 const chest=block('example:storage',{states:original,components:['minecraft:inventory']});
 const result=blockValue(chest);
 assert.equal(result.protected,true);assert.equal(result.type,'example:storage');assert.equal(result.states,original);
 assert.equal(chest.calls.components,1);assert.equal(chest.calls.states,1);
 assert.equal(chest.calls.inventory,0);assert.equal(chest.calls.writes,0);
 assert.equal('container' in result,false);assert.equal('items' in result,false);
});
test('blockValue: metadatos falsos se omiten; piedra y roca propia no necesitan componentes de inventario',()=>{
 for(const type of ['minecraft:stone',IDS.rock,IDS.core]){
  const source=block(type),value=blockValue(source);
  assert.deepEqual(value,{type,states:{}});
  assert.equal('protected' in value,false);assert.equal('preserve' in value,false);assert.equal('support' in value,false);
  assert.equal(source.calls.inventory,0);assert.equal(source.calls.writes,0);
 }
});
test('TerrainSafety y blockValue: conserva carteles, anegados, dobles, pistones y datos custom',()=>{
 const cases=[
  block('minecraft:oak_sign',{components:['minecraft:sign']}),
  block('minecraft:stone',{waterlogged:true}),
  block('minecraft:double_plant',{states:{upper_block_bit:false}}),
  block('minecraft:piston',{components:['minecraft:piston']}),
  block('example:data_block'),
  block('minecraft:stone',{components:['example:custom_data']}),
 ];
 for(const source of cases){
  const value=blockValue(source);assert.equal(value.preserve,true,source.typeId);
  assert.equal(source.calls.inventory,0);assert.equal(source.calls.writes,0);
 }
 assert.equal(preserveTerrainData('minecraft:oak_leaves',{persistent_bit:false,update_bit:true}),false);
 assert.equal(preserveTerrainData('minecraft:oak_log',{pillar_axis:'y'}),false);
 for(const type of [IDS.rock,IDS.core])assert.equal(preserveTerrainData(type,{},['example:custom_data'],true),false);
});
test('WorldPort.read: captura protección y cobra una lectura; chunk ausente no escribe ni consulta bloques',()=>{
 const f=fixture(),chest=block('minecraft:chest',{components:['minecraft:inventory']});f.cells.set(key(p),chest);
 const value=f.port.read(event.dimension,p);assert.equal(value.protected,true);assert.equal(f.port.budget.remaining,31);
 assert.deepEqual(f.reads,[p]);assert.equal(chest.calls.inventory,0);assert.equal(chest.calls.writes,0);
 f.dimension.loaded=false;
 assert.throws(()=>f.port.read(event.dimension,p),/Chunk no cargado/);
 assert.equal(f.reads.length,1);assert.equal(f.port.budget.remaining,30);assert.equal(state.resolves,0);
});
test('guardWrite: destino protegido o conservado impide cualquier consulta vecina y toda escritura',()=>{
 for(const current of [
  {type:'example:storage',states:{},protected:true},
  {type:'minecraft:chest',states:{}},
  {type:'minecraft:oak_sign',states:{},preserve:true},
 ]){
  const f=fixture();assert.throws(()=>f.port.guardWrite(event,p,current),/Escritura protegida/);
  assert.equal(f.reads.length,0);assert.equal(f.port.budget.remaining,32);assert.equal(state.resolves,0);
 }
});
test('guardWrite: protege las seis caras del destino, incluido inventario custom detectado al leer',()=>{
 for(const q of neighbors){
  const f=fixture(),stored=block('example:storage',{components:['minecraft:inventory']});f.cells.set(key(q),stored);
  assert.throws(()=>f.port.guardWrite(event,p,{type:'minecraft:stone',states:{}}),/Escritura protegida/);
  assert.ok(f.reads.length>=1&&f.reads.length<=6);assert.equal(key(f.reads.at(-1)),key(q));
  assert.equal(f.port.budget.remaining,32-f.reads.length);assert.equal(stored.calls.inventory,0);
  assert.equal(stored.calls.writes,0);assert.equal(state.resolves,0);
 }
 const f=fixture(),sign=block('minecraft:oak_sign',{components:['minecraft:sign']});f.cells.set(key(neighbors[5]),sign);
 assert.throws(()=>f.port.guardWrite(event,p,{type:'minecraft:stone',states:{}}),/minecraft:oak_sign/);
 assert.equal(f.reads.length,6);assert.equal(sign.calls.writes,0);assert.equal(state.resolves,0);
});
test('guardWrite: cuerpo propio permite formación y retirada; consulta exactamente seis vecinos únicos',()=>{
 const f=fixture();for(let i=0;i<neighbors.length;i++)f.cells.set(key(neighbors[i]),block(i%2?IDS.core:IDS.rock));
 for(const type of [IDS.rock,IDS.core]){
  f.port.budget.reset();f.reads.length=0;
  assert.doesNotThrow(()=>f.port.guardWrite(event,p,blockValue(block(type))));
  assert.equal(f.reads.length,6);assert.deepEqual(new Set(f.reads.map(key)),new Set(neighbors.map(key)));
  assert.equal(f.port.budget.remaining,26);assert.equal(state.resolves,0);
 }
});
test('guardWrite y Budget: nunca exceden 32 lecturas ni escriben cuando se agota el presupuesto',()=>{
 const f=fixture(),current={type:'minecraft:stone',states:{}};
 for(let i=0;i<5;i++)f.port.guardWrite(event,p,current);
 assert.equal(f.reads.length,30);assert.equal(f.port.budget.remaining,2);
 assert.throws(()=>f.port.guardWrite(event,p,current),/Presupuesto agotado/);
 assert.equal(f.reads.length,32);assert.equal(f.port.budget.remaining,0);assert.equal(state.resolves,0);
 f.port.budget.reset();f.reads.length=0;f.port.budget.take(26);
 f.port.guardWrite(event,p,current);assert.equal(f.reads.length,6);assert.equal(f.port.budget.remaining,0);
 const budget=new Budget();budget.take(32);assert.throws(()=>budget.take(),/Presupuesto agotado/);
 assert.equal(budget.remaining,0);budget.reset();assert.equal(budget.remaining,32);
});
test('guardWrite: política anterior conserva su ruta y no inicia consultas nuevas',()=>{
 const f=fixture();f.port.guardWrite({dimension:event.dimension},p,{type:'minecraft:chest',states:{},protected:true});
 assert.equal(f.reads.length,0);assert.equal(f.port.budget.remaining,32);assert.equal(state.resolves,0);
});
test('Retirada confirmada: enredadera nativa vecina permite retirar apoyo propio, sin escribir la planta',()=>{
 const f=fixture(),vine=block('minecraft:vine',{states:{vine_direction_bits:8}});
 f.cells.set(key(neighbors[0]),vine);
 const e={...event,phase:'cleaning',hadImpact:true,slot:1},rock={type:IDS.rock,states:{[IDS.slot]:1}};
 assert.equal(blockValue(vine).detachableVine,true);
 assert.doesNotThrow(()=>f.port.guardWrite(e,p,rock));assert.equal(f.reads.length,6);assert.equal(vine.calls.writes,0);
 for(const patch of [{phase:'rollback'},{phase:'building'},{hadImpact:false},{slot:2}]){
  f.port.budget.reset();assert.throws(()=>f.port.guardWrite({...e,...patch},p,rock),/minecraft:vine/);
 }
 f.port.budget.reset();assert.throws(()=>f.port.guardWrite(e,p,blockValue(vine)),/minecraft:vine/);
});
test('Enredadera: inventario, datos ajenos, agua o estados no conocidos nunca reciben excepción',()=>{
 const e={...event,phase:'cleaning',hadImpact:true,slot:1},rock={type:IDS.rock,states:{[IDS.slot]:1}};
 for(const options of [{components:['minecraft:inventory']},{components:['other:data']},{components:['minecraft:sign']},
  {waterlogged:true},{states:{vine_direction_bits:8,extra_state:true}},{states:{vine_direction_bits:16}}]){
  const f=fixture(),vine=block('minecraft:vine',{states:{vine_direction_bits:8},...options});
  assert.equal(blockValue(vine).detachableVine,undefined);f.cells.set(key(neighbors[0]),vine);
  assert.throws(()=>f.port.guardWrite(e,p,rock),/minecraft:vine/);assert.equal(vine.calls.inventory,0);assert.equal(vine.calls.writes,0);
 }
 for(const type of ['minecraft:chest','minecraft:oak_sign']){
  const f=fixture(),other=block(type,{components:[type==='minecraft:chest'?'minecraft:inventory':'minecraft:sign']});f.cells.set(key(neighbors[0]),other);
  assert.throws(()=>f.port.guardWrite(e,p,rock),new RegExp(type));assert.equal(other.calls.writes,0);
 }
});
test('fillClear real: lista discontinua exacta, filtro de permutaciones y recibo por coordenada',()=>{
 const f=fixture(),entries=[{index:0,p,before:{type:'minecraft:stone',states:{}}},
  {index:9,p:{...p,x:p.x+5},before:{type:'minecraft:oak_log',states:{pillar_axis:'x'}}}],air={type:'minecraft:air',states:{}};
 let calls=0;f.dimension.fillBlocks=(volume,target,options)=>{
  calls++;assert.deepEqual(volume.positions,entries.map(entry=>entry.p));assert.deepEqual(target,air);
  assert.equal(options.ignoreChunkBoundErrors,false);assert.deepEqual(options.blockFilter.includePermutations,entries.map(entry=>entry.before));
  return{*getBlockLocationIterator(){yield entries[1].p;}};
 };
 assert.deepEqual(f.port.fillClear(event,entries,air),[entries[1].p]);assert.equal(calls,1);assert.equal(f.port.budget.remaining,31);
 assert.equal(f.reads.length,0,'El adaptador no inventa una región envolvente ni repite sondeo fuera del preflight');
});
test('fillClear real: rechaza destino sólido, duplicados, grupos grandes y recibos ajenos; conserva error parcial',()=>{
 const f=fixture(),entry={index:0,p,before:{type:'minecraft:stone',states:{}}},air={type:'minecraft:air',states:{}};let calls=0;
 f.dimension.fillBlocks=()=>{calls++;throw Error('parcial nativo');};
 for(const [entries,target] of [[[entry],entry.before],[[entry,entry],air],[Array.from({length:65},(_,i)=>({...entry,p:{...p,x:p.x+i}})),air]])assert.throws(()=>f.port.fillClear(event,entries,target));
 assert.equal(calls,0);assert.throws(()=>f.port.fillClear(event,[entry],air),/parcial nativo/);assert.equal(calls,1);
 f.dimension.fillBlocks=()=>({*getBlockLocationIterator(){yield{x:999,y:60,z:999};}});
 assert.throws(()=>f.port.fillClear(event,[entry],air),/receipt/);
});

test('Hierba marina y kelp: captura agua secundaria sin abrir permisos a inventarios ni otras piezas anegadas',()=>{
 for(const type of ['minecraft:seagrass','minecraft:kelp']){
  const value=blockValue(block(type,{states:type.endsWith('seagrass')?{sea_grass_type:'double_bot'}:{kelp_age:14},waterlogged:true}));
  assert.equal(value.waterlogged,true);assert.equal(value.terrainSafety,'ordinary');assert.equal(value.preserve,true);
  const unsafe=blockValue(block(type,{components:['minecraft:inventory'],waterlogged:true}));assert.equal(unsafe.protected,true);
  assert.equal(blockValue(block(type,{components:['other:data'],waterlogged:true})).terrainSafety,'foreign_data');
 }
 assert.equal(blockValue(block('minecraft:oak_stairs',{waterlogged:true})).terrainSafety,'waterlogged');
});
