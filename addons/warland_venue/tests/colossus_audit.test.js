import test from 'node:test';
import assert from 'node:assert/strict';
import {ColossusAudit} from '../src/core/ColossusAudit.js';
import {contactDamage,monitorEncounter} from '../src/bedrock/ColossusAudit.js';

test('El resumen distingue tiempo, umbral final y cancelación, sin contar cada cuadro',()=>{
  const a=new ColossusAudit(30);
  a.sample(30,500,500,false);a.sample(32,250,500,false);a.sample(36,4,500,false);
  a.incoming(4,3);a.acceptedHit(1);
  a.sample(40,1,500,false);a.sample(68,1,500,true);
  for(const name of ['salto','salto',undefined,'salto','carga'])a.action(name);
  const r=a.report(true);
  assert.equal(r.fin,'hp');assert.equal(r.finTick,10);assert.equal(r.mitadTick,2);
  assert.equal(r.acciones.salto,2);assert.equal(r.acciones.carga,1);
  assert.equal(r.intentosCon5HP,1);assert.equal(r.ultimoGolpe.after,1);
  const b=new ColossusAudit(0);b.sample(1200,50,500,true);
  assert.equal(b.report(true).fin,'reloj');assert.equal(b.report(false).fin,'interrupción');
});
test('El diagnóstico no duplica daño ni observa otros encuentros tras una excepción',()=>{
  const a=new ColossusAudit(0);
  let hp=10,calls=0,reads=0;
  const p={getComponent(){reads++;return {currentValue:hp}},applyDamage(n){calls++;hp-=n;return n>0}};
  assert.throws(()=>monitorEncounter(a,()=>{contactDamage(p,2,{});contactDamage(p,0,{});throw Error('cierre');}));
  contactDamage(p,1,{});
  assert.equal(calls,3);assert.equal(reads,4);assert.equal(a.report(true).hpRojosPerdidos,2);
  assert.equal(a.report(true).aceptados,1);assert.equal(a.report(true).contactos,2);
});

test('Un intento sin confirmar no reemplaza el último golpe ni altera contactos por animación',()=>{
  const a=new ColossusAudit(0);
  a.incoming(30,6);a.acceptedHit(24);a.incoming(24,2);
  a.action('carga');a.contact(true,3);a.action('salto');a.contact(false,0);
  const r=a.report(true);
  assert.equal(r.ultimoGolpe.after,24);assert.equal(r.ultimoIntento.requested,2);
  assert.deepEqual({...r.contactosAceptadosPorAnimacion},{carga:1});
});

test('El reloj cancela todo daño pendiente en el tick de cierre, aun con ámbitos anidados',()=>{
  const calls=[], victim={applyDamage(n){calls.push(n);return true;}};
  let active=true;
  monitorEncounter(undefined,()=>{
    assert.ok(contactDamage(victim,1));
    active=false;
    assert.equal(contactDamage(victim,2),false);
    assert.throws(()=>monitorEncounter(undefined,()=>{contactDamage(victim,3);throw Error('salir');}));
    assert.equal(contactDamage(victim,4),false);
  },undefined,()=>active);
  assert.ok(contactDamage(victim,5));
  assert.deepEqual(calls,[1,3,5]);
});
