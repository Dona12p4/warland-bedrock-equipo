import test from 'node:test';
import assert from 'node:assert/strict';
import {creativeFlightIntent,creativeBurstDecision,creativeAutoOpen,brakeImpulse} from '../src/core/ZephyrGlide.js';
import {ZEPHYR as Z} from '../src/config/Zephyr.js';

const base={creative:true,flying:false,jumpHeld:false,tick:1000,lastFlyingTick:-100,lastJumpTick:-100};
test('creativo: volar, Saltar mantenido y las gracias plegan o pausan la capa',()=>{
  assert.equal(creativeFlightIntent({...base,flying:true}),'flying');
  assert.equal(creativeFlightIntent({...base,jumpHeld:true}),'held');
  assert.equal(creativeFlightIntent({...base,lastFlyingTick:1000-Z.creativeFlightGraceTicks+1}),'flightGrace');
  assert.equal(creativeFlightIntent({...base,lastFlyingTick:1000-Z.creativeFlightGraceTicks}),null);
  assert.equal(creativeFlightIntent({...base,lastJumpTick:1000-Z.creativeJumpGraceTicks+1}),'jumpGrace');
  assert.equal(creativeFlightIntent({...base,lastJumpTick:1000-Z.creativeJumpGraceTicks}),null);
});
test('supervivencia: sin intención de vuelo creativo aunque vuele o salte',()=>{
  assert.equal(creativeFlightIntent({...base,creative:false,flying:true,jumpHeld:true,lastFlyingTick:999,lastJumpTick:999}),null);
});
test('creativo nunca frena; supervivencia sí',()=>{
  const s={support:'slow',vy:-1,tick:100,lastBrake:-100};
  assert.equal(brakeImpulse({...s,creative:true}),0);
  assert.ok(brakeImpulse({...s,creative:false})>0);
  assert.ok(brakeImpulse(s)>0);
});
test('ráfaga creativa: espera, se cancela por vuelo o segundo toque, dispara si sigue sin volar',()=>{
  const b={armedAt:100,tick:100,flying:false,sawFlying:false,secondTap:false,open:true};
  assert.equal(creativeBurstDecision(b),'wait');
  assert.equal(creativeBurstDecision({...b,tick:100+Z.creativeBurstDelayTicks}),'fire');
  assert.equal(creativeBurstDecision({...b,tick:103,flying:true}),'cancel');
  assert.equal(creativeBurstDecision({...b,tick:103,sawFlying:true}),'cancel');
  assert.equal(creativeBurstDecision({...b,tick:103,secondTap:true}),'cancel');
  assert.equal(creativeBurstDecision({...b,tick:120,open:false}),'cancel');
  assert.ok(Z.creativeBurstDelayTicks>=Z.creativeJumpGraceTicks);
});
test('apertura automática creativa: solo tras caer sin intención',()=>{
  assert.equal(creativeAutoOpen(Z.creativeFallTicks,null),true);
  assert.equal(creativeAutoOpen(Z.creativeFallTicks-1,null),false);
  for(const i of ['flying','held','flightGrace','jumpGrace'])assert.equal(creativeAutoOpen(99,i),false);
});
