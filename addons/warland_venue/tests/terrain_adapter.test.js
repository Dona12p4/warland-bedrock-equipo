import test from 'node:test';
import assert from 'node:assert/strict';
import {probeSurface,SurfaceProbeError} from '../src/bedrock/SurfaceProbe.js';
import {cleanupDecision,reconcileWrite} from '../src/core/Transaction.js';
import {sameLiquid} from '../src/core/Fluids.js';
import {IDS} from '../src/config/Constants.js';
const air={type:'minecraft:air',states:{}},stone={type:'minecraft:stone',states:{}};
const water={type:'minecraft:water',states:{liquid_depth:0}},flowingWater={type:'minecraft:flowing_water',states:{liquid_depth:5}};
const lava={type:'minecraft:lava',states:{liquid_depth:0}},flowingLava={type:'minecraft:flowing_lava',states:{liquid_depth:4}};
const core={type:IDS.core,states:{[IDS.slot]:1,[IDS.open]:false}};
const event=()=>({id:'terrain_probe',dimension:'minecraft:overworld',center:{x:5,y:150,z:7}});
function portFor({topY=100,at=y=>y<60?stone:water,min=-64,max=320,throwOnceAt,failTopOnce=false}={}){
 let firstRead=true,firstTop=true;
 const result={reads:[],topCalls:0,writes:0,tickCalls:0,ticks:[],budget:{remaining:32},
  nextTick(){this.ticks.push(this.tickCalls);this.tickCalls=0;this.budget.remaining=32;},
  take(){assert.ok(this.budget.remaining>0,'El adaptador excedió32consultas en un tick');this.budget.remaining--;this.tickCalls++;},
  dimension(){return {heightRange:{min,max}};},
  topmost(dimension,p){
   this.take();this.topCalls++;
   if(failTopOnce&&firstTop){firstTop=false;throw Error('Chunk no cargado: topmost');}
   return topY===undefined?undefined:{p:{x:p.x,y:topY,z:p.z},value:at(topY)};
  },
  read(dimension,p){
   this.take();this.reads.push({...p});
   if(p.y===throwOnceAt&&firstRead){firstRead=false;throw Error('Chunk no cargado: read');}
   return at(p.y);
  },
  write(){this.writes++;throw Error('La sonda de superficie jamás debe escribir');}
 };
 return result;
}
test('SurfaceProbe: agua profunda continúa en otro tick sin repetir topmost ni exceder32consultas',()=>{
 const e=event(),original=structuredClone(e),port=portFor();
 assert.equal(probeSurface(e,port),undefined);assert.equal(port.tickCalls,32);assert.equal(port.budget.remaining,0);
 port.nextTick();const found=probeSurface(e,port);
 assert.deepEqual(found,{center:{x:5,y:60,z:7},environment:'water',fluidSurfaceY:101});
 assert.equal(port.tickCalls,10);assert.equal(port.topCalls,1);assert.equal(port.writes,0);
 assert.equal(new Set(port.reads.map(p=>p.y)).size,41);assert.deepEqual(e,original);
});
test('SurfaceProbe: vegetación sobre lava no desplaza la superficie del líquido ni el lecho',()=>{
 const port=portFor({topY:101,at:y=>y===101?{type:'minecraft:short_grass',states:{}}:y>=80?lava:stone});
 const found=probeSurface(event(),port);
 assert.deepEqual(found,{center:{x:5,y:80,z:7},environment:'lava',fluidSurfaceY:101});
 assert.equal(port.writes,0);assert.ok(port.tickCalls<=32);
});
test('SurfaceProbe: rechaza mezcla de líquidos, contenedor y lecho sin margen inferior antes de escribir',()=>{
 const cases=[
  {options:{at:y=>y===99?lava:water},message:/mezcla agua y lava/},
  {options:{at:y=>y===99?{type:'minecraft:chest',states:{}}:water},message:/minecraft:chest.*5,99,7/},
  {options:{topY:15,min:0,at:()=>water},message:/espacio bajo el lecho/},
 ];
 for(const {options,message} of cases){
  const port=portFor(options);
  assert.throws(()=>probeSurface(event(),port),e=>e instanceof SurfaceProbeError&&message.test(e.message));
  assert.equal(port.writes,0);assert.ok(port.tickCalls<=32);
 }
 const missing=portFor();missing.topmost=function(){this.take();this.topCalls++;return undefined;};
 assert.throws(()=>probeSurface(event(),missing),e=>e instanceof SurfaceProbeError&&/No se encontró superficie/.test(e.message));
 assert.equal(missing.writes,0);
});
test('SurfaceProbe: un fallo transitorio de lectura reintenta exactamente la celda pendiente',()=>{
 const e=event(),port=portFor({throwOnceAt:85});
 assert.throws(()=>probeSurface(e,port),/Chunk no cargado: read/);
 assert.equal(port.reads.at(-1).y,85);
 port.nextTick();const found=probeSurface(e,port);
 assert.equal(found.center.y,60);assert.equal(found.fluidSurfaceY,101);assert.equal(port.topCalls,1);
 assert.equal(port.reads.filter(p=>p.y===85).length,2);
 assert.equal(port.reads.filter(p=>p.y===86).length,1);assert.equal(port.reads.filter(p=>p.y===84).length,1);
 assert.equal(port.writes,0);assert.ok(port.tickCalls<=32);
});
test('SurfaceProbe: un contenedor en la celda que falló no puede saltarse al reanudar',()=>{
 const e=event(),port=portFor({throwOnceAt:85,at:y=>y===85?{type:'minecraft:barrel',states:{}}:water});
 assert.throws(()=>probeSurface(e,port),/Chunk no cargado: read/);port.nextTick();
 assert.throws(()=>probeSurface(e,port),e=>e instanceof SurfaceProbeError&&/minecraft:barrel.*5,85,7/.test(e.message));
 assert.equal(port.reads.at(-1).y,85);assert.equal(port.reads.some(p=>p.y<85),false);assert.equal(port.writes,0);
});
test('SurfaceProbe: topmost transitorio no guarda un anclaje parcial',()=>{
 const e=event(),port=portFor({topY:60,at:()=>stone,failTopOnce:true});
 assert.throws(()=>probeSurface(e,port),/Chunk no cargado: topmost/);port.nextTick();
 assert.deepEqual(probeSurface(e,port),{center:{x:5,y:61,z:7},environment:'dry',fluidSurfaceY:undefined});
 assert.equal(port.topCalls,2);assert.equal(port.reads.length,0);assert.equal(port.writes,0);
});
test('Transacción acuática: estados del mismo líquido se concilian; lava y bloques ajenos no',()=>{
 const cell={p:{x:0,y:0,z:0},before:water,after:core,kind:'meteor',restoreOnCleanup:true};
 assert.equal(sameLiquid(water,flowingWater),true);assert.equal(sameLiquid(stone,air),false);
 assert.equal(reconcileWrite(cell,flowingWater),'write');assert.equal(reconcileWrite(cell,core),'already');
 for(const current of [lava,flowingLava,stone,air,{type:'minecraft:chest',states:{}}])assert.equal(reconcileWrite(cell,current),'conflict');
 assert.equal(reconcileWrite({...cell,before:lava},flowingLava),'write');
});
test('Limpieza acuática: hueco de núcleo minado e inundado se conserva solo en su entorno',()=>{
 const cell={p:{x:0,y:0,z:0},before:stone,after:core,kind:'meteor',restoreOnCleanup:true};
 assert.equal(cleanupDecision(cell,flowingWater,1,false,'water'),'skip');
 assert.equal(cleanupDecision(cell,flowingLava,1,false,'lava'),'skip');
 for(const [current,environment] of [[water,'lava'],[lava,'water'],[water,'dry'],[water,undefined],
  [stone,undefined],[{type:'minecraft:chest',states:{}},undefined]])
  assert.equal(cleanupDecision(cell,current,1,false,environment),'conflict');
 assert.equal(cleanupDecision({...cell,restoreOnCleanup:false},water,1,false,'water'),'conflict');
});
test('Rollback acuático estricto: suelo sustituido por líquido no se restaura sobre un cambio ajeno',()=>{
 const cell={p:{x:0,y:0,z:0},before:stone,after:core,kind:'meteor',restoreOnCleanup:true};
 assert.equal(cleanupDecision(cell,core,1,true,'water'),'restore');
 assert.equal(cleanupDecision(cell,stone,1,true,'water'),'skip');
 for(const current of [water,flowingWater,lava,air])assert.equal(cleanupDecision(cell,current,1,true,'water'),'conflict');
 assert.equal(cleanupDecision({...cell,before:water},flowingWater,1,true,'water'),'skip');
 assert.equal(cleanupDecision({...cell,before:water},lava,1,true,'water'),'conflict');
});
test('Retirada acuática: restaura el estado previo del cuerpo propio, conserva propiedad ajena',()=>{
 const cell={p:{x:0,y:0,z:0},before:water,after:core,kind:'meteor',restoreOnCleanup:true};
 assert.equal(cleanupDecision(cell,core,1,false,'water'),'restore');
 assert.equal(cleanupDecision({...cell,before:stone},core,1,false,'water'),'restore');
 assert.equal(cleanupDecision({...cell,restoreOnCleanup:false},core,1,false,'dry'),'remove');
 assert.equal(cleanupDecision(cell,{type:IDS.core,states:{[IDS.slot]:0,[IDS.open]:false}},1,false,'water'),'conflict');
 assert.equal(cleanupDecision(cell,flowingWater,1,false,'water'),'skip');
});

test('SurfaceProbe: una columna cubierta de kelp sigue siendo agua, nunca suelo seco',()=>{
 const plant={type:'minecraft:kelp',states:{kelp_age:14},waterlogged:true,preserve:true,terrainSafety:'ordinary'};
 const e={...event(),aquaticPlants:true,terrainPolicy:'body_on_surface'},port=portFor({topY:65,at:y=>y>=60?plant:stone});
 assert.deepEqual(probeSurface(e,port),{center:{x:5,y:60,z:7},environment:'water',fluidSurfaceY:66});
});
