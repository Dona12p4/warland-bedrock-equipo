import test from 'node:test';
import assert from 'node:assert/strict';
import {GORILLA,gorillaCharge,gorillaLeap,gorillaHit} from '../src/core/Gorilla.js';
import {validateColossi} from '../src/core/Colossi.js';
import {eligibleSpecies} from '../src/core/EventSchedule.js';
test('Gorila: carga y salto terminan en las posiciones de la preview',()=>{
 assert.equal(gorillaCharge(0),0);assert.equal(gorillaCharge(40),4);
 let previous=0;
 for(let tick=0;tick<=56;tick++){const current=gorillaCharge(tick);assert.ok(current>=previous);previous=current;}
 assert.deepEqual(gorillaLeap(0),{along:0,height:0});
 assert.deepEqual(gorillaLeap(34),{along:1,height:0});
 assert.equal(gorillaLeap(24.6).height,35/16);
});
test('Gorila: barrido frontal y salto circular no golpean fuera de alcance',()=>{
 const at={x:0,y:64,z:0};
 assert.ok(gorillaHit('manotazo',{x:2,y:64,z:0},at,1,0));
 assert.ok(!gorillaHit('manotazo',{x:-2,y:64,z:0},at,1,0));
 assert.ok(gorillaHit('salto',{x:-3,y:64,z:0},at,1,0));
 assert.ok(!gorillaHit('salto',{x:0,y:68,z:0},at,1,0));
 assert.ok(!gorillaHit('salto',{x:3.51,y:64,z:0},at,1,0));
});
test('Gorila: el registro admite exactamente un tótem reservado y recuperable',()=>{
 const trip={kind:'gorilla',token:'gorilla-test',entityId:'m',origin:{x:0,y:64,z:0},position:{x:0,y:64,z:0},dx:1,dz:0,distance:96,start:1,due:60001,quick:true,phase:'walk',endAt:0,paid:0,rewards:[1],rocks:[],cursor:0};
 validateColossi({schema:1,trip});
 validateColossi({schema:1,trip:{...trip,paid:1,owed:1}});
 assert.throws(()=>validateColossi({schema:1,trip:{...trip,rewards:[2]}}));
 assert.throws(()=>validateColossi({schema:1,trip:{...trip,paid:2}}));
 assert.equal(GORILLA.rewardStage,8);
});
test('Gorila: la programación natural corresponde a selva',()=>{
 assert.equal(eligibleSpecies('minecraft:jungle','biome'),'gorilla');
 assert.equal(eligibleSpecies('minecraft:desert','gorilla'),undefined);
});
