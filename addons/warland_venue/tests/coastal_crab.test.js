import test from 'node:test';
import assert from 'node:assert/strict';
import {chargeDistance,coastFeet,coastalSupport,coastHit,coastalOffset,emergenceAt,hookDistance} from '../src/core/CoastalCrab.js';
import {eligibleSpecies} from '../src/core/EventSchedule.js';

const p={x:10,y:62,z:20},heading={dx:0,dz:1};
test('Costa: desembarco, carga y tirón usan los tiempos y la distancia del modelo aprobado',()=>{
  const land={x:10,y:64,z:25};
  assert.deepEqual(emergenceAt(p,land,0),p);assert.deepEqual(emergenceAt(p,land,112),land);
  assert.deepEqual(emergenceAt(p,land,25),emergenceAt(p,land,36));
  assert.equal(chargeDistance(29),0);assert.equal(hookDistance(18),0);
  assert.ok(Math.abs(chargeDistance(87)-108.42/16)<1e-6);assert.equal(hookDistance(58),27/16);
  for(let t=1;t<88;t++)assert.ok(chargeDistance(t)>=chargeDistance(t-1));
});
test('Costa: el chorro es esquivable, el barrido cubre el frente y el cuerpo carga de lado',()=>{
  const at=(forward,side)=>coastalOffset(p,heading,forward,side);
  assert.deepEqual(at(0,2),{x:12,y:62,z:20});
  assert.ok(coastHit('brine',p,heading,at(5,.3)));assert.ok(!coastHit('brine',p,heading,at(5,1.4)));
  assert.ok(!coastHit('brine',p,heading,at(5,0),4));assert.ok(!coastHit('sweep',p,heading,at(-2,0)));
  assert.ok(coastHit('charge',p,heading,at(.5,1.75)));assert.ok(!coastHit('charge',p,heading,{...p,y:68}));
  assert.equal(new Set(coastFeet(p,heading).map(v=>v.x+','+v.z)).size,8);
});
test('Costa: el calendario respeta la selección anterior y sólo ofrece el crustáceo en la costa',()=>{
  for(const biome of ['beach','stone_beach','lukewarm_ocean'])assert.equal(eligibleSpecies('minecraft:'+biome,'biome'),'coastal_crab');
  assert.equal(eligibleSpecies('minecraft:beach','geode_colossus'),undefined);
  assert.equal(eligibleSpecies('minecraft:plains','coastal_crab'),undefined);
});

import {validateColossi} from '../src/core/Colossi.js';
test('Costa: el diario de la muda sólo admite una pinza para todo el recorrido',()=>{
  const trip={kind:'coastal_crab',token:'t',entityId:'mob',origin:p,position:p,coastLanding:p,...heading,
    distance:96,start:0,due:60000,quick:true,phase:'walk',endAt:0,paid:0,rewards:[1],rocks:[],cursor:0};
  validateColossi({schema:1,trip});
  validateColossi({schema:1,trip:{...trip,paid:1,owed:1}});
  for(const patch of [{paid:2},{owed:2},{rewards:[2]},{coastAnchor:{x:NaN,y:2,z:0}},{coastStone:{x:.2,y:64,z:1}},{coastLanding:{x:2,y:NaN,z:0}}])
    assert.throws(()=>validateColossi({schema:1,trip:{...trip,...patch}}));
});

test('Costa: el cuerpo se inclina entre terrazas y cada hilera de patas corresponde a su lado visible',()=>{
  const at={x:.5,y:64,z:.5};
  const beach=(x,z)=>({y:x>=1?65:64,water:false});
  const sample=coastalSupport(at,heading,beach);
  assert.ok(sample.y>64&&sample.y<65&&sample.roll>55&&sample.roll<=250);
  assert.equal(sample.pitch,0);
  const feet=coastFeet(at,heading);
  assert.ok(feet.slice(0,4).every(p=>p.x>at.x));
  const forward=coastalSupport(at,{dx:1,dz:0},beach);
  assert.ok(forward.pitch>80&&forward.pitch<=250);assert.equal(forward.roll,0);
  for(const pixel of sample.footPixels(sample.y))assert.ok(Number.isInteger(pixel)&&Math.abs(pixel)<=20);
  const water=(x,z)=>({y:64,water:true,bed:62});
  const swimming=coastalSupport(at,heading,water);
  assert.equal(swimming.swimming,true);assert.ok(Math.abs(swimming.y-63.35)<1e-6);
  assert.deepEqual(swimming.footPixels(swimming.y),Array(8).fill(0));
  const mixed=coastalSupport(at,heading,(x,z)=>x>1?beach(x,z):water(x,z));
  assert.ok(!mixed.swimming&&mixed.roll>0);
  assert.equal(coastalSupport(at,heading,(x,z)=>({y:x>=1?69:64,water:false})),undefined);
});
