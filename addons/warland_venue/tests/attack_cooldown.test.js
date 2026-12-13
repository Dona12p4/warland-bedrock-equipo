import test from 'node:test';
import assert from 'node:assert/strict';
import {AttackCooldown} from '../src/equipment/AttackCooldown.js';

test('Aire: swing reserva14ticks aunque no haya objetivo; reintentos no renuevan',()=>{
 const c=new AttackCooldown();assert.equal(c.trySwing('a',100,14),true);
 for(let tick=101;tick<114;tick++){
  assert.equal(c.trySwing('a',tick,14),false);assert.equal(c.tryAttack('a',tick,14),false);
 }
 assert.equal(c.trySwing('a',114,14),true);assert.equal(c.tryAttack('a',114,14),true);
});
test('Orden swing/daño: un principal y un inicio nativo; sin duplicar plazo',()=>{
 for(const swingFirst of [false,true]){
  const c=new AttackCooldown();
  if(swingFirst)assert.equal(c.trySwing('a',100,14),true);
  assert.equal(c.tryAttack('a',100,14),true);
  assert.equal(c.claimNativeStart('a',100),true);
  assert.equal(c.trySwing('a',100,14),false);assert.equal(c.claimNativeStart('a',100),false);
  assert.equal(c.tryAttack('a',100,14),false);
  assert.equal(c.trySwing('a',113,14),false);
  assert.equal(c.tryAttack('a',114,14),true);
 }
});
test('Aire: swing repetido en mismo tick no concede otro principal, y podar mantiene reserva viva',()=>{
 const c=new AttackCooldown();assert.equal(c.trySwing('a',100,14),true);assert.equal(c.trySwing('a',100,14),false);
 assert.equal(c.tryAttack('a',100,14),true);assert.equal(c.tryAttack('a',100,14),false);
 c.prune(113);assert.equal(c.tryAttack('a',113,14),false);c.prune(114);assert.equal(c.trySwing('a',114,14),true);
 assert.equal(c.claimNativeStart('a',128),false);assert.equal(c.claimNativeStart('absent',100),false);
});
test('Aire: datos inválidos no reservan; duración e independencia siguen siendo del componente/jugador',()=>{
 const c=new AttackCooldown();for(const d of [0,-1,NaN,1.5,Infinity])assert.equal(c.trySwing('a',100,d),false);
 assert.equal(c.trySwing('a',NaN,14),false);assert.equal(c.trySwing('a',100,23),true);
 assert.equal(c.trySwing('b',100,14),true);assert.equal(c.trySwing('b',114,14),true);
 assert.equal(c.trySwing('a',122,23),false);assert.equal(c.trySwing('a',123,23),true);
});

test('Cadencia: rechaza mismo tick y 13 siguientes, permite exactamente el tick14',()=>{
 const c=new AttackCooldown();assert.equal(c.tryAttack('a',100,14),true);
 for(let t=100;t<114;t++)assert.equal(c.tryAttack('a',t,14),false);
 assert.equal(c.tryAttack('a',114,14),true,'spam no extiende el plazo');
});
test('Cadencia: independiente por jugador y duración del componente, no valor fijo interno',()=>{
 const c=new AttackCooldown();assert.equal(c.tryAttack('a',0,23),true);assert.equal(c.tryAttack('b',0,14),true);
 assert.equal(c.tryAttack('a',14,23),false);assert.equal(c.tryAttack('b',14,14),true);
 assert.equal(c.tryAttack('a',23,23),true);
});
test('Cadencia: podar no abre un plazo vigente; datos inválidos no reservan ni permiten',()=>{
 const c=new AttackCooldown();assert.equal(c.tryAttack('a',100,14),true);c.prune(113);
 assert.equal(c.tryAttack('a',113,14),false);c.prune(114);assert.equal(c.tryAttack('a',114,14),true);
 for(const n of [0,-1,NaN,Infinity,1.5])assert.equal(c.tryAttack('b',0,n),false);
 assert.equal(c.tryAttack('b',NaN,14),false);assert.equal(c.tryAttack('b',0,14),true);
});

test('Contacto dirigido retrasado: dos ticks, misma ranura, un principal e intervalo desde el daño',()=>{
 for(const duration of [7,14]){
  const gate=new AttackCooldown();gate.trySwing('a',100,duration,2);
  assert.equal(gate.tryAttack('a',101,duration,1),false);
  assert.equal(gate.tryAttack('a',102,duration,2),true);
  assert.equal(gate.tryAttack('a',103,duration,2),false);
  assert.equal(gate.tryAttack('a',101+duration,duration,2),false);
  assert.equal(gate.tryAttack('a',102+duration,duration,2),true);
  gate.trySwing('b',100,duration,2);assert.equal(gate.tryAttack('b',103,duration,2),false);
 }
});
