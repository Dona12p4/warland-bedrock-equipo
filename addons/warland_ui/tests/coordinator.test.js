import test from 'node:test';
import assert from 'node:assert/strict';
import {createCoordinator} from '../src/core/coordinator.js';
import {EVENTS} from '../sdk/protocol.js';

// Reloj falso y utilidades de mensajes.
function setup(extra = {}) {
  const clock = {t: 1000};
  const c = createCoordinator({now: () => clock.t, bootId: 'b1', ...extra});
  return {c, clock};
}
let seq = 0;
const rid = () => `q${++seq}`;
const send = (c, event, msg) => c.handle(event, JSON.stringify(msg));
const register = (c, addonId, interfaces, requestId = rid()) =>
  send(c, EVENTS.register, {protocolVersion: 1, requestId, addonId, interfaces, contractVersion: 1});
const open = (c, addonId, interfaceId, opts = {}) => send(c, EVENTS.open, {
  protocolVersion: 1, requestId: opts.requestId ?? rid(), addonId, interfaceId,
  pageId: opts.pageId ?? 'p0', playerId: opts.playerId ?? 'pl1', initiator: opts.initiator ?? 'player',
});
const ref = (grant) => ({
  protocolVersion: 1, requestId: rid(), addonId: grant.addonId, interfaceId: grant.interfaceId,
  playerId: grant.playerId, sessionId: grant.sessionId, generation: grant.generation,
});
const navigate = (c, g, action, pageId = 'px') => send(c, EVENTS.navigate, {...ref(g), action, pageId});
const result = (c, g) => send(c, EVENTS.result, {...ref(g), pageId: 'p0', outcome: 'selected', selection: 0});
const close = (c, g) => send(c, EVENTS.close, {...ref(g), reason: 'closed'});
const session = (c, playerId = 'pl1') => c.snapshot().sessions.find((s) => s.playerId === playerId);
// Abre y devuelve la referencia de sesión concedida.
function grant(c, addonId, interfaceId, opts = {}) {
  const fx = open(c, addonId, interfaceId, opts);
  const ack = fx.find((e) => e.event === EVENTS.ack).payload;
  assert.equal(ack.status, 'ok', JSON.stringify(ack));
  return {addonId, interfaceId, playerId: ack.playerId, sessionId: ack.sessionId, generation: ack.generation};
}
function ready(extra) {
  const s = setup(extra);
  register(s.c, 'exp', ['journal', 'shop']);
  register(s.c, 'venue', ['agenda']);
  return s;
}

test('register valido responde ack ok y queda registrado', () => {
  const {c} = setup();
  const fx = register(c, 'exp', ['journal'], 'reg1');
  assert.deepEqual(fx, [{event: EVENTS.ack, payload: {protocolVersion: 1, requestId: 'reg1', addonId: 'exp', status: 'ok'}}]);
  assert.deepEqual(c.snapshot().registered, [{addonId: 'exp', interfaces: ['journal'], contractVersion: 1}]);
});

test('re-registro del mismo addonId reemplaza las interfaces', () => {
  const {c} = setup();
  register(c, 'exp', ['journal']);
  register(c, 'exp', ['shop']);
  assert.deepEqual(c.snapshot().registered, [{addonId: 'exp', interfaces: ['shop'], contractVersion: 1}]);
  assert.equal(open(c, 'exp', 'journal')[0].payload.reason, 'unknown_interface');
});

test('open sin sesion concede con sessionId, generation y pila [pageId]', () => {
  const {c} = ready();
  const fx = open(c, 'exp', 'journal', {requestId: 'o1', pageId: 'home'});
  assert.deepEqual(fx, [{event: EVENTS.ack, payload: {
    protocolVersion: 1, requestId: 'o1', addonId: 'exp', status: 'ok', playerId: 'pl1', sessionId: 'b1-1', generation: 1,
  }}]);
  assert.deepEqual(session(c), {
    playerId: 'pl1', owner: 'exp', interfaceId: 'journal', sessionId: 'b1-1', generation: 1, stack: ['home'], leaseUntil: 61000,
  });
});

test('open de addon no registrado o interfaz no declarada se rechaza', () => {
  const {c} = ready();
  assert.deepEqual(open(c, 'nadie', 'journal', {requestId: 'o2'})[0].payload,
    {protocolVersion: 1, requestId: 'o2', addonId: 'nadie', status: 'rejected', reason: 'unknown_addon', playerId: 'pl1'});
  assert.equal(open(c, 'exp', 'agenda')[0].payload.reason, 'unknown_interface');
  assert.equal(c.snapshot().sessions.length, 0);
});

test('navigate push y pop mantienen la pila', () => {
  const {c} = ready();
  const g = grant(c, 'exp', 'journal');
  assert.deepEqual(navigate(c, g, 'push', 'p1'), []);
  navigate(c, g, 'push', 'p2');
  assert.deepEqual(session(c).stack, ['p0', 'p1', 'p2']);
  navigate(c, g, 'pop');
  assert.deepEqual(session(c).stack, ['p0', 'p1']);
});

test('pop con pila de un elemento cierra la sesion', () => {
  const {c} = ready();
  const g = grant(c, 'exp', 'journal');
  navigate(c, g, 'pop');
  assert.equal(session(c), undefined);
});

test('close libera y un open posterior del sistema es concedido', () => {
  const {c} = ready();
  const g = grant(c, 'exp', 'journal');
  assert.deepEqual(close(c, g), []);
  assert.equal(session(c), undefined);
  const g2 = grant(c, 'venue', 'agenda', {initiator: 'system'});
  assert.equal(g2.generation, 2);
});

test('open de jugador con sesion de otro propietario reemplaza y revoca al anterior con su generacion vieja', () => {
  const {c} = ready();
  const g = grant(c, 'exp', 'journal');
  const fx = open(c, 'venue', 'agenda', {requestId: 'o9'});
  const ack = fx.find((e) => e.event === EVENTS.ack).payload;
  assert.equal(ack.status, 'ok');
  assert.equal(ack.generation, 2);
  const revokes = fx.filter((e) => e.event === EVENTS.revoke);
  assert.equal(revokes.length, 1);
  const r = revokes[0].payload;
  assert.equal(r.protocolVersion, 1);
  assert.equal(r.addonId, 'exp');
  assert.equal(r.interfaceId, 'journal');
  assert.equal(r.playerId, 'pl1');
  assert.equal(r.sessionId, g.sessionId);
  assert.equal(r.generation, g.generation);
  assert.equal(typeof r.requestId, 'string');
  assert.equal(session(c).owner, 'venue');
});

test('open del sistema con sesion de otro propietario se rechaza busy sin cambios', () => {
  const {c} = ready();
  grant(c, 'exp', 'journal');
  const before = c.snapshot();
  const fx = open(c, 'venue', 'agenda', {initiator: 'system', requestId: 'o3'});
  assert.deepEqual(fx, [{event: EVENTS.ack, payload: {
    protocolVersion: 1, requestId: 'o3', addonId: 'venue', status: 'rejected', reason: 'busy', playerId: 'pl1',
  }}]);
  assert.deepEqual(c.snapshot(), before);
});

test('open del mismo propietario concede una sesion nueva sin revoke', () => {
  const {c} = ready();
  grant(c, 'exp', 'journal');
  const fx = open(c, 'exp', 'shop', {initiator: 'system'});
  assert.equal(fx.length, 1);
  assert.equal(fx[0].payload.status, 'ok');
  assert.equal(fx[0].payload.generation, 2);
  assert.equal(session(c).interfaceId, 'shop');
});

test('requestId duplicado devuelve el mismo ack y no emite un segundo revoke', () => {
  const {c} = ready();
  grant(c, 'exp', 'journal');
  const first = open(c, 'venue', 'agenda', {requestId: 'dup'});
  assert.equal(first.length, 2);
  const again = open(c, 'venue', 'agenda', {requestId: 'dup'});
  assert.deepEqual(again, [first.find((e) => e.event === EVENTS.ack)]);
  assert.equal(session(c).generation, 2);
});

test('el duplicado es por addonId: el mismo requestId de otro addon se procesa', () => {
  const {c} = ready();
  open(c, 'exp', 'journal', {requestId: 'same', playerId: 'a'});
  const fx = open(c, 'venue', 'agenda', {requestId: 'same', playerId: 'b'});
  assert.equal(fx[0].payload.status, 'ok');
  assert.equal(fx[0].payload.playerId, 'b');
});

test('la cache de duplicados esta acotada a 256 entradas por addon', () => {
  const {c} = ready();
  open(c, 'exp', 'journal', {requestId: 'old', playerId: 'x0'});
  for (let i = 1; i <= 256; i++) open(c, 'exp', 'journal', {requestId: `n${i}`, playerId: `x${i}`});
  // 'old' ya salió de la caché: se procesa como petición nueva.
  const fx = open(c, 'exp', 'journal', {requestId: 'old', playerId: 'x0'});
  assert.equal(fx[0].payload.generation, 258);
});

test('navigate, result y close con generacion o sessionId viejos se ignoran', () => {
  const {c} = ready();
  const g1 = grant(c, 'exp', 'journal');
  const g2 = grant(c, 'exp', 'journal');
  navigate(c, g2, 'push', 'p1');
  const before = c.snapshot();
  assert.deepEqual(navigate(c, g1, 'push', 'zz'), []);
  assert.deepEqual(navigate(c, g1, 'pop'), []);
  assert.deepEqual(navigate(c, {...g2, sessionId: 'b1-9'}, 'pop'), []);
  assert.deepEqual(result(c, g1), []);
  assert.deepEqual(close(c, g1), []);
  assert.deepEqual(close(c, {...g2, addonId: 'venue'}), []);
  assert.deepEqual(c.snapshot(), before);
});

test('lease: expire no libera a los 59 999 ms y libera a los 60 000', () => {
  const {c, clock} = ready();
  grant(c, 'exp', 'journal');
  clock.t = 1000 + 59999;
  assert.deepEqual(c.expire(), []);
  assert.ok(session(c));
  clock.t = 1000 + 60000;
  assert.deepEqual(c.expire(), ['pl1']);
  assert.equal(session(c), undefined);
});

test('keepalive y cualquier informe valido renuevan el lease', () => {
  const {c, clock} = ready();
  const g = grant(c, 'exp', 'journal');
  clock.t = 50000;
  navigate(c, g, 'keepalive');
  assert.deepEqual(session(c).stack, ['p0']);
  assert.equal(session(c).leaseUntil, 110000);
  clock.t = 100000;
  assert.deepEqual(c.expire(), []);
  result(c, g);
  assert.equal(session(c).leaseUntil, 160000);
  clock.t = 160000;
  assert.deepEqual(c.expire(), ['pl1']);
});

test('leaseMs configurable', () => {
  const {c, clock} = ready({leaseMs: 5000});
  grant(c, 'exp', 'journal');
  clock.t = 6000;
  assert.deepEqual(c.expire(), ['pl1']);
});

test('un lease caducado no bloquea un open del sistema aunque no se haya llamado expire', () => {
  const {c, clock} = ready();
  grant(c, 'exp', 'journal');
  clock.t = 61000;
  const fx = open(c, 'venue', 'agenda', {initiator: 'system'});
  assert.deepEqual(fx.map((e) => [e.event, e.payload.status]), [[EVENTS.ack, 'ok']]);
});

test('playerLeft libera la sesion', () => {
  const {c} = ready();
  grant(c, 'exp', 'journal', {playerId: 'a'});
  grant(c, 'exp', 'journal', {playerId: 'b'});
  c.playerLeft('a');
  assert.deepEqual(c.snapshot().sessions.map((s) => s.playerId), ['b']);
});

test('bad_message ante JSON invalido o campos erroneos, con ack solo si hay addonId y requestId validos', () => {
  const {c} = ready();
  assert.deepEqual(c.handle(EVENTS.open, '{no json'), []);
  const fx = c.handle(EVENTS.open, JSON.stringify({protocolVersion: 1, requestId: 'b1', addonId: 'exp', interfaceId: 'journal', pageId: 'p0', playerId: 'pl1', initiator: 'nadie'}));
  assert.deepEqual(fx, [{event: EVENTS.ack, payload: {protocolVersion: 1, requestId: 'b1', addonId: 'exp', status: 'rejected', reason: 'bad_message'}}]);
  assert.deepEqual(c.handle(EVENTS.open, JSON.stringify({protocolVersion: 1, requestId: 'b2', addonId: 'EXP'})), []);
  assert.deepEqual(c.handle(EVENTS.open, JSON.stringify({protocolVersion: 1, addonId: 'exp'})), []);
  assert.deepEqual(c.handle(EVENTS.register, JSON.stringify({protocolVersion: 1, requestId: 'x'.repeat(65), addonId: 'exp'})), []);
  assert.equal(c.snapshot().sessions.length, 0);
});

test('requestId de mas de 64 caracteres en un mensaje bien formado se descarta sin efectos', () => {
  const {c} = ready();
  assert.deepEqual(open(c, 'exp', 'journal', {requestId: 'x'.repeat(65)}), []);
  assert.equal(c.snapshot().sessions.length, 0);
});

test('playerId desconocido segun knownPlayer produce bad_message', () => {
  const {c} = ready({knownPlayer: (id) => id === 'pl1'});
  assert.deepEqual(open(c, 'exp', 'journal', {playerId: 'fantasma', requestId: 'k1'})[0].payload,
    {protocolVersion: 1, requestId: 'k1', addonId: 'exp', status: 'rejected', reason: 'bad_message'});
  assert.equal(c.snapshot().sessions.length, 0);
  assert.equal(open(c, 'exp', 'journal')[0].payload.status, 'ok');
});

test('protocolVersion 2 se rechaza con unsupported_protocol', () => {
  const {c} = ready();
  const fx = c.handle(EVENTS.open, JSON.stringify({protocolVersion: 2, requestId: 'v2', addonId: 'exp', interfaceId: 'journal', pageId: 'p0', playerId: 'pl1', initiator: 'player'}));
  assert.deepEqual(fx, [{event: EVENTS.ack, payload: {protocolVersion: 1, requestId: 'v2', addonId: 'exp', status: 'rejected', reason: 'unsupported_protocol'}}]);
  assert.equal(c.snapshot().sessions.length, 0);
});

test('recarga: una instancia nueva con otro bootId ignora informes de la anterior', () => {
  const s1 = ready();
  const g = grant(s1.c, 'exp', 'journal');
  const s2 = setup({bootId: 'b2'});
  register(s2.c, 'exp', ['journal']);
  assert.equal(s2.c.snapshot().sessions.length, 0);
  assert.deepEqual(result(s2.c, g), []);
  assert.deepEqual(close(s2.c, g), []);
  const g2 = grant(s2.c, 'exp', 'journal');
  assert.equal(g2.sessionId, 'b2-1');
  assert.deepEqual(result(s2.c, g), []);
  assert.deepEqual(navigate(s2.c, g, 'pop'), []);
  assert.equal(session(s2.c).sessionId, 'b2-1');
});

test('eventos salientes o desconocidos se ignoran', () => {
  const {c} = ready();
  const ack = JSON.stringify({protocolVersion: 1, requestId: 'a', addonId: 'exp', status: 'ok'});
  assert.deepEqual(c.handle(EVENTS.ack, ack), []);
  assert.deepEqual(c.handle(EVENTS.revoke, ack), []);
  assert.deepEqual(c.handle('warland_ui:diag', ack), []);
});

test('handle jamas lanza ante entrada arbitraria', () => {
  const {c} = ready({knownPlayer: () => { throw new Error('boom'); }});
  const hostile = [
    '', 'null', '[]', '"texto"', '{', 'x'.repeat(3000),
    '{"__proto__":{"polluted":true},"protocolVersion":1,"requestId":"h","addonId":"exp"}',
    JSON.stringify({protocolVersion: 1, requestId: 'h2', addonId: 'exp', interfaceId: 'journal', pageId: 'p', playerId: 'pl1', initiator: 'player', interfaces: 5}),
  ];
  assert.equal(hostile.length, 8);
  const events = [...Object.values(EVENTS), 'otro', undefined, 42];
  for (const raw of [...hostile, undefined, 7, {}]) {
    for (const ev of events) {
      assert.doesNotThrow(() => c.handle(ev, raw), `${String(ev)} ${String(raw).slice(0, 40)}`);
    }
  }
  assert.equal({}.polluted, undefined);
  assert.equal(c.snapshot().sessions.length, 0);
});

test('onError recibe el error interno atrapado en handle y handle no lanza', () => {
  const errors = [];
  const c = createCoordinator({now: () => 1000, bootId: 'b1', onError: (e) => errors.push(e),
    knownPlayer: () => { throw new Error('boom'); }});
  register(c, 'exp', ['journal']);
  const fx = open(c, 'exp', 'journal');
  assert.deepEqual(fx, []);
  assert.equal(errors.length, 1);
  assert.equal(errors[0].message, 'boom');
});

test('onError que lanza no rompe handle', () => {
  const c = createCoordinator({now: () => 1000, bootId: 'b1', onError: () => { throw new Error('x'); },
    knownPlayer: () => { throw new Error('boom'); }});
  register(c, 'exp', ['journal']);
  assert.deepEqual(open(c, 'exp', 'journal'), []);
});

test('bootId invalido lanza al construir; uno corto y seguro se acepta', () => {
  for (const bad of ['', 'a'.repeat(17), 'a b', 'a|b', 'ñ', 'a"b', undefined, 5]) {
    assert.throws(() => createCoordinator({now: () => 0, bootId: bad}), /bootId/, String(bad));
  }
  for (const ok of ['b1', 'k3x9-a_B', 'a'.repeat(16)]) {
    assert.doesNotThrow(() => createCoordinator({now: () => 0, bootId: ok}), ok);
  }
});
