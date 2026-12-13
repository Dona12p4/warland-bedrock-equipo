import test from 'node:test';
import assert from 'node:assert/strict';
import {canopyImpulse} from '../src/equipment/PrimordialTotem.js';
import {remainingCooldown,reserveCooldown} from '../src/equipment/Cooldowns.js';
import {TOTEM} from '../src/config/PrimordialTotem.js';

test('Paso del Dosel conserva el empuje recibido y solo compensa en dirección del input',()=>{
  assert.equal(canopyImpulse({x:0,y:0},0,{x:0,z:0}),undefined);
  assert.equal(canopyImpulse({x:0,y:1},0,{x:0,z:.4}),undefined);
  const south=canopyImpulse({x:0,y:1},0,{x:0,z:.02});
  assert.deepEqual(south,{x:0,y:0,z:.16});
  const west=canopyImpulse({x:0,y:1},90,{x:0,z:0});
  assert.ok(west.x<0&&Math.abs(west.z)<1e-10);
  const diagonal=canopyImpulse({x:1,y:1},0,{x:0,z:0});
  assert.ok(Math.hypot(diagonal.x,diagonal.z)<=.160000001);
});
test('Rugido persiste la reserva y conserva solo los segundos restantes al reconectar',()=>{
  const values=new Map();
  const store={getDynamicProperty:k=>values.get(k),setDynamicProperty:(k,v)=>values.set(k,v)};
  reserveCooldown(store,TOTEM.key,10000,TOTEM.cooldownMs);
  assert.equal(remainingCooldown(values.get(TOTEM.key),17000),11000);
  assert.throws(()=>reserveCooldown(store,TOTEM.key,17000,TOTEM.cooldownMs));
  assert.equal(remainingCooldown(values.get(TOTEM.key),28000),0);
});
