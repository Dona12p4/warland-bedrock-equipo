import test from 'node:test';
import assert from 'node:assert/strict';
import {brineSpan,coastHit,coastalActivationRange,coastalCanStart,coastalChargeContact,coastalReach} from '../src/core/CoastalCrab.js';
import {centipedeBite,geodeStomp,inOwlBlast,inWhipSweep,legacyColossusContact} from '../src/core/ColossusReach.js';
import {gorillaActivationRange,gorillaCanStart,gorillaContact} from '../src/core/Gorilla.js';

const origin={x:0,y:64,z:0},heading={dx:0,dz:1};
const at=(x,z,dy=0)=>({x,y:64+dy,z});

test('Gorila: el ataque disponible alcanza al jugador a media distancia y respeta el desnivel',()=>{
  assert.equal(gorillaActivationRange('manotazo'),3.65);
  assert.equal(gorillaActivationRange('carga'),6.6);
  assert.equal(gorillaActivationRange('salto'),4.5);
  assert.ok(!gorillaCanStart('manotazo',at(0,5.8),origin));
  assert.ok(gorillaCanStart('carga',at(0,5.8),origin));
  assert.ok(!gorillaCanStart('carga',at(0,6.61),origin));
  assert.ok(!gorillaCanStart('carga',at(0,5.8,2.51),origin));
  assert.ok(gorillaContact('carga',at(1.8,2),at(0,1.8),at(0,2.3),heading));
  assert.equal(gorillaContact('carga',at(1.8,2),at(0,2.3),at(0,2.3),heading),undefined);
  assert.ok(gorillaContact('salto',at(0,4.5),origin,at(0,1),heading));
});

test('Crustáceo: disponibilidad según ataque, contacto lateral y la cola visible de la salmuera',()=>{
  const range=coastalActivationRange('charge');
  assert.ok(range>8.5&&range<9.2);
  assert.ok(!coastalCanStart('sweep',origin,at(0,6)));
  assert.ok(coastalCanStart('brine',origin,at(0,8.5)));
  assert.ok(!coastalCanStart('brine',origin,at(0,8.51)));
  assert.ok(coastalChargeContact(at(-1.65,0),at(-2.1,0),heading,at(-4,0,2)));
  assert.equal(coastalChargeContact(at(-1.65,0),at(-2.1,0),heading,at(-4,2.1)),undefined);
  assert.equal(coastalChargeContact(origin,at(-2,0),heading,at(-6,0)),undefined);
  const full=brineSpan(44,coastalReach.brineLength);
  assert.ok(coastHit('brine',origin,heading,at(.5,8.45),full.head,full.tail));
  assert.ok(!coastHit('brine',origin,heading,at(.85,8.45),full.head,full.tail));
  const receding=brineSpan(54,coastalReach.brineLength);
  assert.ok(!coastHit('brine',origin,heading,at(0,3),receding.head,receding.tail));
  const clipped=brineSpan(44,3);
  assert.ok(!coastHit('brine',origin,heading,at(0,4.15),clipped.head,clipped.tail));
});

test('Búho: vórtice aéreo conserva radio y altura independientes, y el picado queda cerca del suelo',()=>{
  assert.ok(inOwlBlast(at(0,9,-7),origin,false));
  for(const p of [at(0,9.01),at(0,9,-8.01),at(0,9,3.01)])assert.ok(!inOwlBlast(p,origin,false));
  assert.ok(inOwlBlast(at(0,4.5,2),origin,true));
  assert.ok(!inOwlBlast(at(0,4.51,1),origin,true));
  assert.ok(!inOwlBlast(at(0,4,-2.01),origin,true));
});

test('Geoda y ciempiés: el alcance nace de pies y mandíbula, con alturas de apoyo',()=>{
  const claws=[at(0,centipedeBite.head,1),at(0,centipedeBite.tips,1)];
  assert.ok(legacyColossusContact(at(0,8.69,1),...claws,true));
  assert.ok(!legacyColossusContact(at(0,8.71,1),...claws,true));
  assert.ok(!legacyColossusContact(at(0,8.71,3.36),...claws,true,true));
  assert.ok(legacyColossusContact(at(0,8.71,1),...claws,true,true));
  const foot=at(0,geodeStomp.front,1);
  assert.ok(legacyColossusContact(at(0,6.06,2),origin,foot,false));
  assert.ok(!legacyColossusContact(at(0,6.07,2),origin,foot,false));
  assert.ok(legacyColossusContact(at(0,-5,0),origin,foot,false));
  assert.ok(!legacyColossusContact(at(0,-5.01,0),origin,foot,false));
  for(let i=0;i<360;i++){
    const p=at(5.499*Math.cos(i*Math.PI/180),5.499*Math.sin(i*Math.PI/180));
    assert.ok([24,26,28,30,32,34,36].some(t=>inWhipSweep(p,origin,heading,t-2,t)));
  }
});
