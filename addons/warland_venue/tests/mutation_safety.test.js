import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {intersectsVoxel,standsOnVoxel} from '../src/core/Collision.js';
import {cleanupDecision} from '../src/core/Transaction.js';
import {IDS} from '../src/config/Constants.js';
const data=s=>'data:text/javascript,'+encodeURIComponent(s);
const engine=data(`export class Player {constructor(box){this.box=box;this.dimension={id:'minecraft:overworld'};this.isValid=true;}getAABB(){return this.box;}getComponent(){return {currentValue:20};}}
export const system={currentTick:0};export const world={players:[],getAllPlayers(){return this.players;}};`);
const impact=data('export const protectedPlayers=[];export function protectRemovalFall(p){protectedPlayers.push(p);}export function pushPlayer(){throw Error("No empujar por cercanía");}');
registerHooks({resolve(s,c,n){if(s==='@minecraft/server')return{url:engine,shortCircuit:true};if(c.parentURL?.endsWith('/src/bedrock/Occupants.js')&&s==='./Impact.js')return{url:impact,shortCircuit:true};return n(s,c);}});
const {Player,world}=await import('@minecraft/server');const {protectedPlayers}=await import(impact);
const {clearConstruction,cleanupCellClear,cleanupSupportSafe,protectCleanupSupport}=await import('../src/bedrock/Occupants.js');
const point={x:0,y:64,z:0},box=(x=0.5,y=65.9,z=.5)=>({center:{x,y,z},extent:{x:.3,y:.9,z:.3}});
function port(entities){return {queries:0,budget:{remaining:32,take(){assert.ok(this.remaining>0);this.remaining--;}},dimension(){return{getEntities:()=>{this.queries++;return entities;}};}};}
test('Colisión: estar encima o cerca no equivale a ocupar la celda; soportes se identifican aparte',()=>{
 assert.equal(intersectsVoxel(box(),point),false);assert.equal(standsOnVoxel(box(),point),true);
 assert.equal(intersectsVoxel(box(.5,64.9),point),true);assert.equal(standsOnVoxel(box(.5,64.9),point),false);
 assert.equal(intersectsVoxel(box(3,64.5),point),false);assert.equal(standsOnVoxel(box(3),point),false);
});
test('Construcción superficial: ignora criatura cercana fuera de las tres celdas reales; bloquea cuerpo dentro',()=>{
 const e={center:point,dimension:'minecraft:overworld',terrainPolicy:'body_on_surface',cursor:0,cells:[{p:point}]};
 const nearby=new Player(box(3,64.9)),outside=port([nearby]);assert.equal(clearConstruction(e,outside,false),true);assert.equal(outside.queries,1);
 const inside=new Player(box(.5,64.9)),collision=port([inside]);assert.equal(clearConstruction(e,collision,false),false);assert.equal(collision.queries,1);
});
test('Limpieza: aire/agua no esperan ni consultan entidades; sólido solo espera solapamiento real',()=>{
 const e={dimension:'minecraft:overworld'},p=port([new Player(box(.5,64.9))]);
 for(const type of ['minecraft:air','minecraft:water','minecraft:flowing_lava'])assert.equal(cleanupCellClear(e,p,point,{type,states:{}}),true);
 assert.equal(p.queries,0);assert.equal(cleanupCellClear(e,p,point,{type:'minecraft:stone',states:{}}),false);
 const near=port([new Player(box(3,64.9))]);assert.equal(cleanupCellClear(e,near,point,{type:'minecraft:stone',states:{}}),true);
});
test('Evacuación acuática: cuatro objetos conservan presupuesto para confirmar y continúan al siguiente tick',()=>{
 const objects=Array.from({length:4},()=>({typeId:'minecraft:item',location:{x:.5,y:64.5,z:.5},moves:0,
  getComponent(){return undefined;},getAABB(){return {center:this.location,extent:{x:.2,y:.2,z:.2}};},
  tryTeleport(p){this.location={...p};this.moves++;return true;}}));
 const p=port(objects);p.read=()=>{p.budget.take();return{type:'minecraft:water',states:{}};};
 const e={center:point,dimension:'minecraft:overworld',terrainPolicy:'body_on_surface',adaptiveTerrain:true,
  terrainEnvironment:'water',fluidSurfaceY:70,cursor:0,cells:[{p:point}]};
 assert.equal(clearConstruction(e,p,false),false);assert.equal(p.budget.remaining,0);
 assert.equal(objects.reduce((n,o)=>n+o.moves,0),3);
 p.budget.remaining=32;assert.equal(clearConstruction(e,p,false),true);
 assert.equal(objects.reduce((n,o)=>n+o.moves,0),4);assert.ok(p.budget.remaining>=0);
});
test('Retirada de apoyo: protección de caída solo para quien estaba encima, sin TP ni inventarios',()=>{
 protectedPlayers.length=0;const on=new Player(box()),near=new Player(box(3)),other=new Player(box());other.dimension.id='minecraft:nether';
 world.players=[on,near,other];protectCleanupSupport({dimension:'minecraft:overworld'},point);assert.deepEqual(protectedPlayers,[on]);
});
test('Apoyo ocupado: retirada permitida sobre suelo/agua; no deja caer a lava ni reinterpreta la roca que desaparecerá como suelo',()=>{
 const e={dimension:'minecraft:overworld',terrainPolicy:'body_on_surface',cells:[]};
 for(const [type,expected] of [['minecraft:stone',true],['minecraft:brick_block',true],['minecraft:water',true],['minecraft:lava',false]]){
  const p=port([new Player(box())]);p.read=()=>{p.budget.take();return{type,states:{}};};
  const dim=p.dimension();dim.heightRange={min:-64,max:320};p.dimension=()=>dim;
  assert.equal(cleanupSupportSafe(e,p,point,{type:'minecraft:air',states:{}}),expected,type);assert.ok(p.budget.remaining>=8);
 }
 const p=port([new Player(box())]),dim=p.dimension();dim.heightRange={min:-64,max:320};p.dimension=()=>dim;
 const lower={x:0,y:63,z:0},event={...e,cells:[{p:lower,before:{type:'minecraft:lava',states:{}},restoreOnCleanup:true}]};
 p.read=()=>{p.budget.take();return{type:IDS.rock,states:{[IDS.slot]:1}};};
 assert.equal(cleanupSupportSafe(event,p,point,{type:'minecraft:air',states:{}}),false);
});
test('Destrucción permanente: un apoyo anterior que desaparecerá no oculta lava debajo; rollback sí conserva ese apoyo',()=>{
 const lower={x:0,y:63,z:0};
 const e={dimension:'minecraft:overworld',terrainPolicy:'body_on_surface',phase:'cleaning',
  cells:[{p:lower,before:{type:'minecraft:stone',states:{}},restoreOnCleanup:false}]};
 const p=port([new Player(box())]),dim=p.dimension();dim.heightRange={min:-64,max:320};p.dimension=()=>dim;
 p.read=(_,q)=>{p.budget.take();return q.y===63?{type:IDS.rock,states:{[IDS.slot]:1}}:{type:'minecraft:lava',states:{}};};
 assert.equal(cleanupSupportSafe(e,p,point,{type:'minecraft:air',states:{}}),false);
 e.phase='rollback';p.budget.remaining=32;
 assert.equal(cleanupSupportSafe(e,p,point,{type:'minecraft:air',states:{}}),true);
});
test('Cuerpo superficial: el agua que entra tras minar no se elimina ni restaura mineral; legacy conserva conflicto',()=>{
 const cell={before:{type:'minecraft:air',states:{}},after:{type:IDS.rock,states:{[IDS.slot]:1}},kind:'meteor',restoreOnCleanup:true};
 const water={type:'minecraft:water',states:{}};
 assert.equal(cleanupDecision(cell,water,1,false,'dry',true),'skip');assert.equal(cleanupDecision(cell,water,1,true,'dry',true),'skip');
 assert.equal(cleanupDecision(cell,water,1,false,'dry'),'conflict');
 assert.equal(cleanupDecision(cell,cell.after,1,false,'dry',true),'restore');
});
