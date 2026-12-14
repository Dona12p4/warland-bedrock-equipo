import test from 'node:test';
import assert from 'node:assert/strict';
import {GORILLA as G,gorillaHit} from '../src/core/Gorilla.js';
import {chargePath,chargeWarning,leapWarning,sweepWarning,warningStage} from '../src/core/GorillaWarnings.js';

const origin={x:0,y:64,z:0},north={dx:0,dz:1};
const dist=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);

test('Rastros de la carga siguen el soporte y los límites de la zona que golpea',()=>{
 const support=(x,z)=>z<2?{x,y:z<1?64:65,z}:undefined;
 const path=chargePath(origin,north,4,support);
 assert.equal(path.blocked,true);
 assert.deepEqual(path.destination,{x:0,y:65,z:1.75});
 const marks=chargeWarning(origin,north,4,support);
 assert.equal(marks.length,9);
 for(const side of [-1,1]){
  const rail=marks.filter(({at})=>Math.abs(at.x-side*G.attacks.carga.radius)<.001);
  assert.equal(rail.length,3);
  assert.ok(rail.every(({at,from})=>dist(at,from)<=G.attacks.carga.radius+.001&&from.z<2));
  assert.equal(rail.at(-1).at.y,65.16);
 }
});

test('Salto cierra la señal hasta el contacto y manotazo mantiene el arco frontal real',()=>{
 const radii=[0,1,2].map(stage=>dist(origin,leapWarning(origin,G.attacks.salto.radius,stage)[0].at));
 assert.ok(radii[0]>radii[1]&&radii[1]>radii[2]);
 assert.equal(radii[2],G.attacks.salto.radius);
 const arc=sweepWarning(origin,north);
 for(const {at} of arc){
  assert.ok(Math.abs(dist(at,origin)-G.attacks.manotazo.radius)<.00001);
  assert.ok(at.z>=-.2000001);
  const inner={...at,x:at.x*.999,z:at.z*.999};
  assert.ok(gorillaHit('manotazo',inner,origin,north.dx,north.dz));
 }
 assert.ok(!gorillaHit('manotazo',{...origin,z:-1},origin,north.dx,north.dz));
 for(const [kind,count] of [['carga',2],['manotazo',2],['salto',3]]){
  const {impact}=G.attacks[kind];
  const stages=new Set(Array.from({length:impact},(_,age)=>warningStage(kind,age,impact)));
  assert.equal(stages.size,count);assert.equal(warningStage(kind,impact,impact),undefined);
 }
});
