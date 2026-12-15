import test from 'node:test';
import assert from 'node:assert/strict';
import {wireCoordinator} from '../src/core/wire.js';
import {EVENTS} from '../sdk/protocol.js';

// Host falso: captura salidas, permite disparar eventos, leave y barridos.
function fakeHost() {
  const h = {
    t: 1000, sent: [], online: new Set(['pl1', 'pl2']), handlers: {}, intervals: [],
    sendEvent(id, message) { h.sent.push({id, message}); },
    onEvent(fn) { h.handlers.event = fn; },
    onPlayerLeave(fn) { h.handlers.leave = fn; },
    everyTicks(ticks, fn) { h.intervals.push({ticks, fn}); },
    isOnline(id) { return h.online.has(id); },
    now() { return h.t; },
  };
  h.emit = (id, msg, trusted = true) => h.handlers.event(id, typeof msg === 'string' ? msg : JSON.stringify(msg), trusted);
  h.sweep = () => h.intervals[0].fn();
  return h;
}
let seq = 0;
const rid = () => `q${++seq}`;
const reg = (addonId, interfaces) => ({protocolVersion: 1, requestId: rid(), addonId, interfaces, contractVersion: 1});
const opn = (addonId, interfaceId, playerId = 'pl1', initiator = 'player') =>
  ({protocolVersion: 1, requestId: rid(), addonId, interfaceId, pageId: 'p0', playerId, initiator});
const acks = (h) => h.sent.filter((s) => s.id === EVENTS.ack).map((s) => JSON.parse(s.message));
function ready(opts) {
  const h = fakeHost();
  const w = wireCoordinator(h, opts);
  h.emit(EVENTS.register, reg('exp', ['journal']));
  h.emit(EVENTS.register, reg('venue', ['agenda']));
  h.sent.length = 0;
  return {h, w};
}

test('un open valido emite warland_ui:ack con el JSON esperado', () => {
  const {h} = ready({bootId: 'b1'});
  h.emit(EVENTS.open, {...opn('exp', 'journal'), requestId: 'o1'});
  assert.equal(h.sent.length, 1);
  assert.equal(h.sent[0].id, 'warland_ui:ack');
  assert.deepEqual(JSON.parse(h.sent[0].message),
    {protocolVersion: 1, requestId: 'o1', addonId: 'exp', status: 'ok', playerId: 'pl1', sessionId: 'b1-1', generation: 1});
});

test('un evento no confiable (/scriptevent de jugador) se ignora', () => {
  const {h, w} = ready();
  h.emit(EVENTS.open, opn('exp', 'journal'), false);
  assert.equal(h.sent.length, 0);
  assert.deepEqual(w.coordinator.snapshot().sessions, []);
});

test('solo se atienden register/open/navigate/result/close; ack, revoke y otros ids se ignoran', () => {
  const {h, w} = ready();
  h.emit(EVENTS.ack, {x: 1});
  h.emit(EVENTS.revoke, {x: 1});
  h.emit('warland_ui:diag', 'x');
  h.emit('otro:open', opn('exp', 'journal'));
  assert.equal(h.sent.length, 0);
  assert.equal(w.errors(), 0);
  assert.deepEqual(w.coordinator.snapshot().sessions, []);
});

test('JSON invalido o mensaje enorme no lanza y no emite nada', () => {
  const {h, w} = ready();
  assert.doesNotThrow(() => h.emit(EVENTS.open, '{no json'));
  assert.doesNotThrow(() => h.emit(EVENTS.open, 'x'.repeat(5000)));
  assert.doesNotThrow(() => h.emit(EVENTS.navigate, 'null'));
  assert.equal(h.sent.length, 0);
});

test('playerLeave libera la sesion: un open posterior de system se concede', () => {
  const {h} = ready();
  h.emit(EVENTS.open, opn('exp', 'journal'));
  h.sent.length = 0;
  h.emit(EVENTS.open, opn('venue', 'agenda', 'pl1', 'system'));
  assert.equal(acks(h)[0].reason, 'busy');
  h.handlers.leave('pl1');
  h.sent.length = 0;
  h.emit(EVENTS.open, opn('venue', 'agenda', 'pl1', 'system'));
  assert.equal(acks(h)[0].status, 'ok');
});

test('el barrido usa sweepTicks (20 por defecto) y libera tras 60 s con reloj falso', () => {
  const {h, w} = ready();
  assert.equal(h.intervals.length, 1);
  assert.equal(h.intervals[0].ticks, 20);
  h.emit(EVENTS.open, opn('exp', 'journal'));
  h.t += 59999; h.sweep();
  assert.equal(w.coordinator.snapshot().sessions.length, 1);
  h.t += 1; h.sweep();
  assert.equal(w.coordinator.snapshot().sessions.length, 0);
});

test('sweepTicks y leaseMs configurables', () => {
  const {h, w} = ready({sweepTicks: 5, leaseMs: 100});
  assert.equal(h.intervals[0].ticks, 5);
  h.emit(EVENTS.open, opn('exp', 'journal'));
  h.t += 100; h.sweep();
  assert.equal(w.coordinator.snapshot().sessions.length, 0);
});

test('un revoke se envia al propietario anterior (addonId) y el ack al nuevo', () => {
  const {h} = ready();
  h.emit(EVENTS.open, opn('exp', 'journal'));
  h.sent.length = 0;
  h.emit(EVENTS.open, opn('venue', 'agenda'));
  const ids = h.sent.map((s) => s.id);
  assert.deepEqual(ids.sort(), [EVENTS.ack, EVENTS.revoke].sort());
  const rev = JSON.parse(h.sent.find((s) => s.id === EVENTS.revoke).message);
  assert.equal(rev.addonId, 'exp');
  assert.equal(rev.playerId, 'pl1');
});

test('isOnline se inyecta como knownPlayer: jugador desconocido recibe bad_message', () => {
  const {h} = ready();
  h.emit(EVENTS.open, opn('exp', 'journal', 'ghost'));
  assert.equal(acks(h)[0].status, 'rejected');
  assert.equal(acks(h)[0].reason, 'bad_message');
});

test('un coordinador falso que lanza incrementa errors sin propagar', () => {
  const h = fakeHost();
  const boom = {handle() { throw new Error('boom'); }, playerLeft() { throw new Error('boom'); },
    expire() { throw new Error('boom'); }, snapshot() { return {sessions: [], registered: []}; }};
  const w = wireCoordinator(h, {coordinatorFactory: () => boom});
  assert.doesNotThrow(() => h.emit(EVENTS.open, opn('exp', 'journal')));
  assert.doesNotThrow(() => h.handlers.leave('pl1'));
  assert.doesNotThrow(() => h.sweep());
  assert.equal(w.errors(), 3);
  assert.equal(w.coordinator, boom);
});

test('errores internos del nucleo (onError) tambien cuentan en errors()', () => {
  const h = fakeHost();
  const w = wireCoordinator(h);
  h.isOnline = () => { throw new Error('host roto'); };
  h.emit(EVENTS.register, reg('exp', ['journal']));
  h.emit(EVENTS.open, opn('exp', 'journal'));
  assert.equal(w.errors(), 1);
  assert.equal(h.sent.filter((s) => s.id === EVENTS.ack).length, 1); // solo el ack del register
});

test('un sendEvent que lanza se cuenta y no rompe los demas efectos', () => {
  const {h, w} = ready();
  h.emit(EVENTS.open, opn('exp', 'journal'));
  let calls = 0;
  h.sendEvent = (id, message) => { calls++; if (calls === 1) throw new Error('send'); h.sent.push({id, message}); };
  h.emit(EVENTS.open, opn('venue', 'agenda')); // ack + revoke
  assert.equal(w.errors(), 1);
  assert.equal(h.sent.filter((s) => s.id === EVENTS.revoke || s.id === EVENTS.ack).length >= 1, true);
});

test('bootId por defecto es corto y valido; bootId invalido lanza', () => {
  const h = fakeHost();
  assert.doesNotThrow(() => wireCoordinator(h));
  assert.throws(() => wireCoordinator(fakeHost(), {bootId: 'x y'}), /bootId/);
});
