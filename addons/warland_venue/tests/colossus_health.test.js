import test from 'node:test';
import assert from 'node:assert/strict';
import {ColossusHealth,colossusDamageLimit} from '../src/core/ColossusHealth.js';
import {damageStage} from '../src/core/Colossi.js';

test('Los golpes finales reales llegan a retirada aunque la vida proyectada sea negativa',()=>{
  const health=new ColossusHealth();
  for(const [before,base,adjusted] of [[10,9,9],[5,9,9],[10,6,12],[1.01,9,9],[1,9,9],[10,8,4.4]]){
    const e={};
    health.capture(e,before-base,base);
    const damage=colossusDamageLimit(health.before(e),adjusted);
    assert.ok(Math.abs(before-damage-Math.max(1,before-adjusted))<1e-5);
    if(before<=adjusted+1)assert.equal(damageStage(before-damage,500),10);
    assert.equal(health.before(e),undefined);
  }
});
test('Los modificadores del equipo y dos impactos anidados conservan la vida independiente',()=>{
  const health=new ColossusHealth(),a={},b={};
  health.capture(a,2,8);health.capture(b,15,5);
  assert.equal(colossusDamageLimit(health.before(b),10),10);
  assert.equal(colossusDamageLimit(health.before(a),16),9);
  for(const hp of [0,1,undefined,NaN])assert.equal(colossusDamageLimit(hp,5),0);
});
test('Solo se absorbe el error de precisión en el umbral de retirada',()=>{
  assert.equal(damageStage(1.00000024,500),10);
  assert.equal(damageStage(1.001,500),9);
});

test('El reloj cierra el daño durante el aterrizaje 2.0, sin cambiar la prueba clásica',async()=>{
  const {acceptsColossusHit}=await import('../src/core/ColossusHealth.js');
  const trip={phase:'walk',duel:true,due:60000};
  assert.equal(acceptsColossusHit(trip,59999),true);
  assert.equal(acceptsColossusHit(trip,60000),false);
  assert.equal(acceptsColossusHit(trip,61000),false);
  assert.equal(acceptsColossusHit({...trip,duel:false},61000),true);
  assert.equal(acceptsColossusHit({...trip,closing:true},59999),false);
});
