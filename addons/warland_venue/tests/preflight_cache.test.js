import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';

// Adaptador real; contadores de llamadas nativas simuladas, no medición de BDS.
const engine='data:text/javascript,'+encodeURIComponent(`
export const world={dimensions:new Map(),getDimension(id){return this.dimensions.get(id);}};
export const BlockPermutation={resolve(type,states){return{type,states};}};
export class ListBlockVolume{constructor(positions){this.positions=positions;}}
`);
registerHooks({resolve(specifier,context,next){return specifier==='@minecraft/server'?{url:engine,shortCircuit:true}:next(specifier,context);}});
const {world}=await import('@minecraft/server');
const {WorldPort}=await import('../src/bedrock/WorldPort.js');
const dimId='minecraft:overworld',stone={type:'minecraft:stone',states:{}},air={type:'minecraft:air',states:{}},key=p=>`${p.x},${p.y},${p.z}`;
const event={dimension:dimId,terrainPolicy:'body_on_surface',fluidHandoff:true};
function fixture(id=dimId){
 const cells=new Map(),counts={blocks:0,chunks:0,components:0,fill:0};
 const dimension={isChunkLoaded(){counts.chunks++;return true;},getBlock(p){
  counts.blocks++;const value=cells.get(key(p))??stone;
  return{typeId:value.type,location:p,isWaterlogged:false,permutation:{getAllStates:()=>value.states},
   getComponents(){counts.components++;return(value.protected?['minecraft:inventory']:[]).map(typeId=>({typeId}));},
   setPermutation(value){cells.set(key(p),value);}};
 },fillBlocks(volume,target){counts.fill++;for(const p of volume.positions)cells.set(key(p),target);return{*getBlockLocationIterator(){yield* volume.positions;}};}};
 world.dimensions.set(id,dimension);const port=new WorldPort();port.budget.reset(640);return{port,cells,counts,dimension};
}
const points=Array.from({length:8},(_,i)=>({x:i%2,y:64+Math.floor(i/4),z:Math.floor(i/2)%2}));
function prepare(port){for(const p of points){const value=port.read(dimId,p);port.guardWrite(event,p,value);port.read(dimId,p);}}

test('Caracterización sin caché: cada lectura repite el límite nativo y mantiene presupuesto lógico',()=>{
 const {port,counts}=fixture();prepare(port);
 assert.deepEqual(counts,{blocks:64,chunks:64,components:64,fill:0});assert.equal(port.budget.remaining,576);
});
test('Caracterización sin caché: dos lecturas separadas ven una protección recién aparecida',()=>{
 const {port,cells}=fixture(),p=points[0];assert.equal(port.read(dimId,p).type,'minecraft:stone');
 cells.set(key(p),{type:'minecraft:barrel',states:{facing_direction:2},protected:true});
 assert.equal(port.read(dimId,p).protected,true);assert.equal(port.budget.remaining,638);
});
test('Preflight: comparte lecturas de destinos y halos sin reducir el presupuesto lógico',()=>{
 const {port,counts}=fixture();port.withReadCache(()=>prepare(port));
 assert.deepEqual(counts,{blocks:32,chunks:32,components:32,fill:0});assert.equal(port.budget.remaining,576);
 port.read(dimId,points[0]);assert.equal(counts.blocks,33,'La lectura siguiente no hereda la caché');
});
test('Preflight de64 destinos contiguos:448 consultas lógicas conservadas,160 lecturas nativas únicas',()=>{
 const {port,counts}=fixture(),group=Array.from({length:64},(_,i)=>({x:i%4,y:64+Math.floor(i/16),z:Math.floor(i/4)%4}));
 port.withReadCache(()=>{for(const p of group){const current=port.read(dimId,p);port.guardWrite(event,p,current);}});
 assert.equal(counts.blocks,160);assert.equal(counts.chunks,160);assert.equal(counts.components,160);assert.equal(port.budget.remaining,192);
 for(const p of group)port.read(dimId,p);assert.equal(counts.blocks,224,'Las64 confirmaciones siguientes son frescas');assert.equal(port.budget.remaining,128);
});
test('Preflight: retorno temprano y excepción descartan muestras; el siguiente alcance observa bloques nuevos',()=>{
 for(const throws of [false,true]){
  const {port,cells,counts}=fixture(),p=points[0];
  const scope=()=>port.withReadCache(()=>{port.read(dimId,p);port.read(dimId,p);if(throws)throw Error('corte');return'listo';});
  if(throws)assert.throws(scope,/corte/);else assert.equal(scope(),'listo');
  assert.equal(counts.blocks,1);cells.set(key(p),{type:'minecraft:barrel',states:{},protected:true});
  port.withReadCache(()=>{assert.equal(port.read(dimId,p).protected,true);assert.equal(port.read(dimId,p).type,'minecraft:barrel');});
  assert.equal(counts.blocks,2);assert.equal(port.budget.remaining,636);
 }
});
test('Preflight: una protección vecina ya leída conserva su metadata y bloquea la guardia',()=>{
 const {port,cells,counts}=fixture(),p=points[0],near={...p,x:p.x+1};
 cells.set(key(near),{type:'example:storage',states:{},protected:true});
 assert.throws(()=>port.withReadCache(()=>{assert.equal(port.read(dimId,near).protected,true);port.guardWrite(event,p,stone);}),/Escritura protegida/);
 assert.equal(counts.blocks,1,'La segunda consulta conserva inventory=true sin pedir el contenido');assert.equal(port.budget.remaining,638);
 cells.set(key(near),stone);assert.equal(port.read(dimId,near).type,'minecraft:stone');assert.equal(counts.blocks,2);
});
test('Preflight: fill y lectura de confirmación quedan fuera; la confirmación ve aire real y no piedra cacheada',()=>{
 const {port,counts}=fixture(),p=points[0];let current;
 port.withReadCache(()=>{current=port.read(dimId,p);assert.equal(port.read(dimId,p),current);});
 assert.deepEqual(port.fillClear(event,[{index:0,p,before:current}],air),[p]);
 assert.equal(port.read(dimId,p).type,'minecraft:air');assert.equal(current.type,'minecraft:stone');
 assert.equal(counts.blocks,2);assert.equal(counts.fill,1);assert.equal(port.budget.remaining,636);
});
test('Preflight: no admite mutar bloques dentro del alcance ni conservarlo durante una promesa',()=>{
 for(const write of [port=>port.write(dimId,points[0],air),port=>port.fillClear(event,[{index:0,p:points[0],before:stone}],air)]){
  const {port,cells,counts}=fixture();
  assert.throws(()=>port.withReadCache(()=>{port.read(dimId,points[0]);write(port);}),/No escribir/);
  assert.equal(counts.fill,0);assert.equal(cells.size,0);port.write(dimId,points[0],air);assert.equal(port.read(dimId,points[0]).type,'minecraft:air');
 }
 const {port,counts}=fixture();
 assert.throws(()=>port.withReadCache(()=>{port.read(dimId,points[0]);return Promise.resolve();}),/síncrona/);
 port.read(dimId,points[0]);assert.equal(counts.blocks,2);
 assert.throws(()=>port.withReadCache(()=>port.withReadCache(()=>{})),/anidada/);
 assert.doesNotThrow(()=>port.withReadCache(()=>port.read(dimId,points[0])));
});
test('Preflight: diferencia dimensiones y cobra también aciertos hasta agotar el límite',()=>{
 const a=fixture(),b=fixture('minecraft:nether'),p=points[0];b.cells.set(key(p),{type:'minecraft:netherrack',states:{}});
 a.port.withReadCache(()=>{assert.equal(a.port.read(dimId,p).type,'minecraft:stone');assert.equal(a.port.read('minecraft:nether',p).type,'minecraft:netherrack');});
 assert.equal(a.counts.blocks,1);assert.equal(b.counts.blocks,1);
 a.port.budget.reset(2);assert.throws(()=>a.port.withReadCache(()=>{a.port.read(dimId,p);a.port.read(dimId,p);a.port.read(dimId,p);}),/Presupuesto agotado/);
 assert.equal(a.port.budget.remaining,0);assert.equal(a.counts.blocks,2);a.port.budget.reset();a.port.read(dimId,p);assert.equal(a.counts.blocks,3);
});
