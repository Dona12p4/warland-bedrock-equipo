import test from 'node:test';
import assert from 'node:assert/strict';
import {ColossusAttackMemory} from '../src/core/ColossusAttackMemory.js';

test('La memoria conserva dos acciones por encuentro y deja la repetición disponible como último recurso',()=>{
  const memory=new ColossusAttackMemory(),cycle=['sweep','charge','brine'];
  memory.remember('sweep');memory.remember('brine');
  const order=memory.order(cycle,2,'brine');
  assert.deepEqual(order.map(c=>c.kind),['charge','sweep','brine']);
  assert.ok(order.at(-1).counter);
  assert.equal(memory.rank('brine'),2);
  memory.remember('charge');
  assert.equal(memory.rank('sweep'),0);
  assert.equal(new ColossusAttackMemory().rank('charge'),0);
});

test('Dos fallos recientes bajan prioridad, sin eliminar la única respuesta ni alterar el clásico',()=>{
  const m=new ColossusAttackMemory(), cycle=['salto','carga','manotazo'];
  const result=(a,ok)=>{m.remember(a);m.outcome(a,ok);};
  result('salto',false);m.outcome('salto',false);
  assert.equal(m.unreliable('salto'),false);
  result('carga',true);result('salto',false);result('manotazo',true);
  assert.ok(m.unreliable('salto'));
  assert.equal(m.order(cycle,0,'salto').at(-1).kind,'salto');
  assert.equal(m.order(['salto'],0)[0].kind,'salto');
  assert.equal(m.order(cycle,0,undefined,'salto')[0].kind,'salto');
  assert.equal(m.order(cycle,0,'salto',undefined,false)[0].kind,'salto');
  result('salto',true);
  assert.equal(m.unreliable('salto'),false);
});

test('La penalización caduca al realizar cuatro maniobras alternativas',()=>{
  const m=new ColossusAttackMemory();
  for(let i=0;i<2;i++){m.remember('picado');m.outcome('picado',false);}
  for(let i=0;i<4;i++)m.remember('vortice');
  assert.equal(m.rank('picado'),0);
});
