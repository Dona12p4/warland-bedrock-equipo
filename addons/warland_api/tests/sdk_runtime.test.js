import test from 'node:test';
import assert from 'node:assert/strict';
import {createWarlandUI, TIMEOUTS} from '../sdk/runtime.js';
import {EVENTS, makeTitle, parseMark} from '../sdk/protocol.js';
import {createCoordinator} from '../src/core/coordinator.js';

const flush = async () => { for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r)); };

// Puertos falsos: cola de ticks, eventos capturados y show() controlable a mano.
function fakePorts() {
  const p = {
    tick: 0, timers: [], sent: [], warns: [], shows: [], rid: 0, handler: null,
    sendEvent(id, message) { p.sent.push({id, msg: JSON.parse(message)}); },
    onEvent(handler) { p.handler = handler; },
    after(ticks, fn) { p.timers.push({at: p.tick + ticks, fn, live: true}); },
    every(ticks, fn) {
      const t = {at: p.tick + ticks, every: ticks, fn, live: true};
      p.timers.push(t);
      return () => { t.live = false; };
    },
    show(player, form) { return new Promise((resolve, reject) => p.shows.push({player, form, resolve, reject, tick: p.tick})); },
    playerId(player) { return player.id; },
    isValid(player) { return player.valid !== false; },
    newRequestId() { p.rid += 1; return `r${p.rid}`; },
    warn(message) { p.warns.push(message); },
  };
  p.advance = async (n) => {
    for (let i = 0; i < n; i++) {
      p.tick += 1;
      for (const t of [...p.timers]) {
        if (!t.live || t.at !== p.tick) continue;
        if (t.every) t.at += t.every; else t.live = false;
        t.fn();
      }
      await flush();
    }
  };
  p.emit = (id, obj, trusted = true) => p.handler(id, typeof obj === 'string' ? obj : JSON.stringify(obj), trusted);
  p.of = (id) => p.sent.filter((s) => s.id === id).map((s) => s.msg);
  p.last = (id) => p.of(id).at(-1);
  p.settle = async (result) => { p.shows.at(-1).resolve(result); await flush(); };
  return p;
}

const player = (id = 'pl1') => ({id});
const okAck = (p, extra = {}) => {
  const open = p.last(EVENTS.open);
  return {protocolVersion: 1, requestId: open.requestId, addonId: open.addonId, status: 'ok',
    playerId: open.playerId, sessionId: 's1', generation: 1, ...extra};
};

// UI con coordinador falso que confirma el registro.
async function ready() {
  const p = fakePorts();
  const ui = createWarlandUI('exp', p);
  const forms = {};
  for (const page of ['a', 'b']) {
    ui.page('journal', page, (pl, data) => { const f = {page, data}; forms[page] = f; return f; });
  }
  const selections = [];
  ui.onSelect('journal', 'a', (pl, sel, ctx) => selections.push({pl, sel, ctx}));
  ui.register(['journal']);
  await p.advance(1);
  const reg = p.last(EVENTS.register);
  p.emit(EVENTS.ack, {protocolVersion: 1, requestId: reg.requestId, addonId: 'exp', status: 'ok'});
  return {p, ui, forms, selections};
}

// Abre con concesión y devuelve la promesa del resultado.
async function openGranted(ctx, pl = player(), page = 'a', data = {n: 1}, ack = {}) {
  const outcome = ctx.ui.open(pl, 'journal', page, data);
  await flush();
  ctx.p.emit(EVENTS.ack, okAck(ctx.p, ack));
  await flush();
  return outcome;
}

test('ui.title devuelve makeTitle y show recibe exactamente el objeto que devuelve build', async () => {
  const ctx = await ready();
  assert.equal(ctx.ui.title('journal', 'Cuaderno'), makeTitle('exp', 'journal', 'Cuaderno'));
  const pl = player();
  void openGranted(ctx, pl, 'a', {n: 7});
  await flush();
  assert.equal(ctx.p.shows.length, 1);
  assert.equal(ctx.p.shows[0].form, ctx.forms.a);
  assert.deepEqual(ctx.p.shows[0].form.data, {n: 7});
  assert.equal(ctx.p.shows[0].player, pl);
  const open = ctx.p.last(EVENTS.open);
  assert.deepEqual(open, {protocolVersion: 1, requestId: open.requestId, addonId: 'exp', interfaceId: 'journal',
    pageId: 'a', playerId: 'pl1', initiator: 'player'});
});

test('selected informa result y llama onSelect una vez con el contexto de la página', async () => {
  const ctx = await ready();
  const outcome = openGranted(ctx);
  await flush();
  await ctx.p.settle({canceled: false, selection: 2});
  assert.deepEqual(await outcome, {ok: true, sessionId: 's1', degraded: false});
  assert.equal(ctx.selections.length, 1);
  assert.equal(ctx.selections[0].sel, 2);
  assert.deepEqual(ctx.selections[0].ctx, {interfaceId: 'journal', pageId: 'a', data: {n: 1}, sessionId: 's1'});
  const result = ctx.p.last(EVENTS.result);
  assert.deepEqual(result, {protocolVersion: 1, requestId: result.requestId, addonId: 'exp', interfaceId: 'journal',
    playerId: 'pl1', sessionId: 's1', generation: 1, pageId: 'a', outcome: 'selected', selection: 2});
});

test('UserClosed informa close(closed), descarta la pila y no vuelve a mostrar nada', async () => {
  const ctx = await ready();
  const outcome = openGranted(ctx);
  await flush();
  await ctx.p.settle({canceled: true, cancelationReason: 'UserClosed'});
  assert.equal((await outcome).ok, true);
  const close = ctx.p.last(EVENTS.close);
  assert.equal(close.reason, 'closed');
  assert.equal(close.sessionId, 's1');
  ctx.ui.back(player());
  await ctx.p.advance(30);
  assert.equal(ctx.p.shows.length, 1);
  assert.equal(ctx.p.of(EVENTS.close).length, 1);
  assert.equal(ctx.selections.length, 0);
});

test('UserBusy x2 y éxito al tercero: 3 llamadas a show separadas por 5 ticks', async () => {
  const ctx = await ready();
  const outcome = openGranted(ctx);
  await flush();
  await ctx.p.settle({canceled: true, cancelationReason: 'UserBusy'});
  await ctx.p.advance(TIMEOUTS.busyDelayTicks);
  await ctx.p.settle({canceled: true, cancelationReason: 'UserBusy'});
  await ctx.p.advance(TIMEOUTS.busyDelayTicks);
  await ctx.p.settle({canceled: false, selection: 0});
  assert.deepEqual(ctx.p.shows.map((s) => s.tick - ctx.p.shows[0].tick), [0, 5, 10]);
  assert.deepEqual(await outcome, {ok: true, sessionId: 's1', degraded: false});
  assert.equal(ctx.selections.length, 1);
  assert.equal(ctx.p.of(EVENTS.close).length, 0);
});

test('UserBusy x3: close(user_busy), {ok:false,user_busy} y un único warn', async () => {
  const ctx = await ready();
  const outcome = openGranted(ctx);
  await flush();
  for (let i = 0; i < 3; i++) {
    await ctx.p.settle({canceled: true, cancelationReason: 'UserBusy'});
    await ctx.p.advance(TIMEOUTS.busyDelayTicks);
  }
  assert.equal(TIMEOUTS.busyRetries, 3);
  assert.equal(ctx.p.shows.length, 3);
  assert.deepEqual(await outcome, {ok: false, reason: 'user_busy'});
  assert.equal(ctx.p.last(EVENTS.close).reason, 'user_busy');
  assert.equal(ctx.p.warns.length, 1);
  await ctx.p.advance(30);
  assert.equal(ctx.p.shows.length, 3);
});

test('push informa navigate push; back con pila [a,b] muestra a e informa navigate pop', async () => {
  const ctx = await ready();
  void openGranted(ctx);
  await flush();
  await ctx.p.settle({canceled: false, selection: 0});
  void ctx.ui.push(player(), 'b', {k: 2});
  await flush();
  assert.equal(ctx.p.shows.length, 2);
  assert.equal(ctx.p.shows[1].form, ctx.forms.b);
  const push = ctx.p.last(EVENTS.navigate);
  assert.equal(push.action, 'push');
  assert.equal(push.pageId, 'b');
  assert.equal(push.sessionId, 's1');
  await ctx.p.settle({canceled: false, selection: 1});
  ctx.ui.back(player());
  await flush();
  assert.equal(ctx.p.shows.length, 3);
  assert.equal(ctx.p.shows[2].form, ctx.forms.a);
  assert.deepEqual(ctx.forms.a.data, {n: 1});
  assert.equal(ctx.p.last(EVENTS.navigate).action, 'pop');
  assert.equal(ctx.p.of(EVENTS.close).length, 0);
});

test('back con pila [a] informa close(back) y no muestra nada', async () => {
  const ctx = await ready();
  void openGranted(ctx);
  await flush();
  await ctx.p.settle({canceled: false, selection: 0});
  ctx.ui.back(player());
  await flush();
  assert.equal(ctx.p.shows.length, 1);
  assert.equal(ctx.p.last(EVENTS.close).reason, 'back');
  assert.equal(ctx.p.of(EVENTS.navigate).length, 0);
});

test('close(player) informa close(finished) y deja de aceptar push', async () => {
  const ctx = await ready();
  void openGranted(ctx);
  await flush();
  await ctx.p.settle({canceled: false, selection: 0});
  ctx.ui.close(player());
  assert.equal(ctx.p.last(EVENTS.close).reason, 'finished');
  assert.deepEqual(await ctx.ui.push(player(), 'b'), {ok: false, reason: 'stale'});
  assert.equal(ctx.p.shows.length, 1);
});

test('rechazo busy: no hay show y open devuelve {ok:false,busy}', async () => {
  const ctx = await ready();
  const outcome = ctx.ui.open(player(), 'journal', 'a', undefined, {initiator: 'system'});
  await flush();
  const open = ctx.p.last(EVENTS.open);
  assert.equal(open.initiator, 'system');
  ctx.p.emit(EVENTS.ack, {protocolVersion: 1, requestId: open.requestId, addonId: 'exp', status: 'rejected', reason: 'busy', playerId: 'pl1'});
  assert.deepEqual(await outcome, {ok: false, reason: 'busy'});
  await ctx.p.advance(30);
  assert.equal(ctx.p.shows.length, 0);
  assert.equal(ctx.p.warns.length, 0);
});

test('sin coordinador: modo degradado, show llamado, un solo warn en 3 aperturas, sin informes', async () => {
  const p = fakePorts();
  const ui = createWarlandUI('exp', p);
  const selected = [];
  ui.page('journal', 'a', () => ({}));
  ui.onSelect('journal', 'a', (pl, sel, c) => selected.push(c));
  ui.register(['journal']);
  await p.advance(1);
  await p.advance(TIMEOUTS.registerTicks);
  assert.equal(p.warns.length, 1);
  const outcomes = [];
  for (let i = 0; i < 3; i++) {
    outcomes.push(ui.open(player(), 'journal', 'a'));
    await flush();
    await p.advance(300);
    p.shows.at(-1).resolve({canceled: false, selection: i});
    await flush();
  }
  assert.equal(p.shows.length, 3);
  assert.equal(p.warns.length, 1);
  assert.deepEqual(await outcomes[0], {ok: true, sessionId: undefined, degraded: true});
  assert.equal(selected.length, 3);
  assert.equal(selected[0].sessionId, undefined);
  ui.back(player());
  for (const id of [EVENTS.open, EVENTS.navigate, EVENTS.result, EVENTS.close]) assert.equal(p.of(id).length, 0, id);
});

test('un open enviado antes del ack de register no degrada si el coordinador responde', async () => {
  const p = fakePorts();
  const ui = createWarlandUI('exp', p);
  ui.page('journal', 'a', () => ({}));
  ui.register(['journal']);
  const outcome = ui.open(player(), 'journal', 'a');
  await flush();
  await p.advance(1);
  const reg = p.last(EVENTS.register);
  p.emit(EVENTS.ack, {protocolVersion: 1, requestId: reg.requestId, addonId: 'exp', status: 'ok'});
  p.emit(EVENTS.ack, okAck(p));
  await flush();
  assert.equal(p.shows.length, 1);
  await p.advance(50);
  p.shows[0].resolve({canceled: false, selection: 0});
  assert.deepEqual(await outcome, {ok: true, sessionId: 's1', degraded: false});
  assert.equal(p.warns.length, 0);
});

test('un open sin ack antes de que venza el plazo de register espera a ese plazo para degradar', async () => {
  const p = fakePorts();
  const ui = createWarlandUI('exp', p);
  ui.page('journal', 'a', () => ({}));
  ui.register(['journal']);
  await p.advance(1);
  void ui.open(player(), 'journal', 'a');
  await flush();
  await p.advance(TIMEOUTS.openTicks + 1);
  assert.equal(p.shows.length, 0);
  assert.equal(p.warns.length, 0);
  await p.advance(TIMEOUTS.registerTicks - TIMEOUTS.openTicks - 1);
  assert.equal(p.shows.length, 1);
  assert.equal(p.warns.length, 1);
});

test('open con registro confirmado y sin ack degrada tras openTicks; un ok tardío libera el lease', async () => {
  const ctx = await ready();
  const outcome = ctx.ui.open(player(), 'journal', 'a');
  await flush();
  const late = okAck(ctx.p);
  await ctx.p.advance(TIMEOUTS.openTicks - 1);
  assert.equal(ctx.p.shows.length, 0);
  await ctx.p.advance(1);
  assert.equal(ctx.p.shows.length, 1);
  assert.equal(ctx.p.warns.length, 1);
  ctx.p.emit(EVENTS.ack, late);
  await flush();
  const close = ctx.p.last(EVENTS.close);
  assert.equal(close.sessionId, 's1');
  assert.equal(close.reason, 'finished');
  assert.equal(ctx.p.shows.length, 1);
  ctx.p.shows[0].resolve({canceled: false, selection: 0});
  assert.deepEqual(await outcome, {ok: true, sessionId: undefined, degraded: true});
  assert.equal(ctx.p.of(EVENTS.result).length, 0);
});

test('resultado tardío tras revoke: no llama onSelect ni informa; onRevoked recibe jugador y mensaje', async () => {
  const ctx = await ready();
  const revoked = [];
  ctx.ui.onRevoked((pl, msg) => revoked.push({pl, msg}));
  const pl = player();
  void openGranted(ctx, pl);
  await flush();
  const before = ctx.p.sent.length;
  const revoke = {protocolVersion: 1, requestId: 'revoke-s1', addonId: 'exp', interfaceId: 'journal', playerId: 'pl1', sessionId: 's1', generation: 1};
  ctx.p.emit(EVENTS.revoke, revoke);
  assert.equal(revoked.length, 1);
  assert.equal(revoked[0].pl, pl);
  assert.deepEqual(revoked[0].msg, revoke);
  await ctx.p.settle({canceled: false, selection: 0});
  ctx.ui.back(pl);
  assert.deepEqual(await ctx.ui.push(pl, 'b'), {ok: false, reason: 'stale'});
  await ctx.p.advance(1000);
  assert.equal(ctx.selections.length, 0);
  assert.equal(ctx.p.sent.length, before);
  assert.equal(ctx.p.shows.length, 1);
});

test('revoke ajeno, no confiable o de otra sesión se ignora', async () => {
  const ctx = await ready();
  const revoked = [];
  ctx.ui.onRevoked((pl, msg) => revoked.push(msg));
  void openGranted(ctx);
  await flush();
  const revoke = {protocolVersion: 1, requestId: 'revoke-s1', addonId: 'exp', interfaceId: 'journal', playerId: 'pl1', sessionId: 's1', generation: 1};
  ctx.p.emit(EVENTS.revoke, revoke, false);
  ctx.p.emit(EVENTS.revoke, {...revoke, addonId: 'venue'});
  ctx.p.emit(EVENTS.revoke, {...revoke, sessionId: 's0', generation: 0});
  ctx.p.emit(EVENTS.revoke, '{malformado');
  assert.equal(revoked.length, 0);
  await ctx.p.settle({canceled: false, selection: 0});
  assert.equal(ctx.selections.length, 1);
});

test('una nueva generación descarta el resultado tardío del show anterior', async () => {
  const ctx = await ready();
  void openGranted(ctx);
  await flush();
  const first = ctx.p.shows[0];
  void openGranted(ctx, player(), 'a', {n: 2}, {sessionId: 's2', generation: 2});
  await flush();
  assert.equal(ctx.p.shows.length, 2);
  first.resolve({canceled: false, selection: 0});
  await flush();
  assert.equal(ctx.selections.length, 0);
  assert.equal(ctx.p.of(EVENTS.result).length, 0);
  await ctx.p.settle({canceled: false, selection: 1});
  assert.equal(ctx.selections.length, 1);
  assert.equal(ctx.p.last(EVENTS.result).generation, 2);
});

test('keepalive cada 400 ticks mientras show está pendiente y nunca tras resolverse', async () => {
  const ctx = await ready();
  void openGranted(ctx);
  await flush();
  assert.equal(TIMEOUTS.keepaliveTicks, 400);
  await ctx.p.advance(399);
  assert.equal(ctx.p.of(EVENTS.navigate).length, 0);
  await ctx.p.advance(1);
  const ka = ctx.p.of(EVENTS.navigate);
  assert.equal(ka.length, 1);
  assert.equal(ka[0].action, 'keepalive');
  assert.equal(ka[0].sessionId, 's1');
  assert.equal(ka[0].pageId, 'a');
  await ctx.p.advance(400);
  assert.equal(ctx.p.of(EVENTS.navigate).length, 2);
  await ctx.p.settle({canceled: false, selection: 0});
  await ctx.p.advance(1200);
  assert.equal(ctx.p.of(EVENTS.navigate).length, 2);
});

test('requestId distinto por petición', async () => {
  const ctx = await ready();
  void openGranted(ctx);
  await flush();
  await ctx.p.advance(400);
  await ctx.p.settle({canceled: false, selection: 0});
  void ctx.ui.push(player(), 'b');
  await flush();
  await ctx.p.settle({canceled: true, cancelationReason: 'UserClosed'});
  const ids = ctx.p.sent.map((s) => s.msg.requestId);
  assert.ok(ids.length >= 6);
  assert.equal(new Set(ids).size, ids.length);
});

test('un ack con requestId ajeno, de otro addon o no confiable se ignora', async () => {
  const ctx = await ready();
  void ctx.ui.open(player(), 'journal', 'a');
  await flush();
  const good = okAck(ctx.p);
  ctx.p.emit(EVENTS.ack, {...good, requestId: 'otro'});
  ctx.p.emit(EVENTS.ack, {...good, addonId: 'venue'});
  ctx.p.emit(EVENTS.ack, good, false);
  ctx.p.emit(EVENTS.ack, {...good, playerId: 'pl2'});
  await flush();
  assert.equal(ctx.p.shows.length, 0);
  ctx.p.emit(EVENTS.ack, good);
  await flush();
  assert.equal(ctx.p.shows.length, 1);
  assert.equal(ctx.p.warns.length, 0);
});

test('jugador no válido: no muestra ni envía open', async () => {
  const ctx = await ready();
  const before = ctx.p.sent.length;
  assert.deepEqual(await ctx.ui.open({id: 'pl1', valid: false}, 'journal', 'a'), {ok: false, reason: 'invalid_player'});
  await ctx.p.advance(30);
  assert.equal(ctx.p.shows.length, 0);
  assert.equal(ctx.p.sent.length, before);
});

test('jugador que deja de ser válido antes del show concedido: no muestra y libera la sesión', async () => {
  const ctx = await ready();
  const pl = player();
  const outcome = ctx.ui.open(pl, 'journal', 'a');
  await flush();
  pl.valid = false;
  ctx.p.emit(EVENTS.ack, okAck(ctx.p));
  assert.deepEqual(await outcome, {ok: false, reason: 'invalid_player'});
  assert.equal(ctx.p.shows.length, 0);
  assert.equal(ctx.p.last(EVENTS.close).reason, 'finished');
});

test('ids warland_ui desconocidos y mensajes malformados se ignoran sin lanzar', async () => {
  const ctx = await ready();
  assert.doesNotThrow(() => {
    ctx.p.emit('warland_ui:diag', 'x');
    ctx.p.emit(EVENTS.open, {x: 1});
    ctx.p.emit(EVENTS.ack, 'no-json');
    ctx.p.emit('otro:ack', {});
  });
});

test('integración con el coordinador real: concesión, revoke a otro propietario y cierre', async () => {
  const pa = fakePorts();
  const pb = fakePorts();
  const coord = createCoordinator({now: () => 1000, bootId: 'b1'});
  // Bus compartido: lo que envía cualquier SDK llega al coordinador; sus efectos llegan a ambas SDK.
  const bus = (ports) => {
    const send = ports.sendEvent;
    ports.sendEvent = (id, message) => {
      send(id, message);
      for (const e of coord.handle(id, message)) {
        for (const q of [pa, pb]) q.handler(e.event, JSON.stringify(e.payload), true);
      }
    };
  };
  bus(pa); bus(pb);
  const a = createWarlandUI('exp', pa);
  const b = createWarlandUI('venue', pb);
  a.page('journal', 'p0', () => ({}));
  b.page('agenda', 'p0', () => ({}));
  const revokedA = [];
  a.onRevoked((pl, msg) => revokedA.push({pl, msg}));
  a.register(['journal']);
  await pa.advance(1);
  b.register(['agenda']);
  await pb.advance(1);
  const pl = player();
  void a.open(pl, 'journal', 'p0');
  await flush();
  assert.equal(pa.shows.length, 1);
  assert.equal(coord.snapshot().sessions[0].owner, 'exp');
  void b.open(pl, 'agenda', 'p0');
  await flush();
  assert.equal(pb.shows.length, 1);
  assert.equal(revokedA.length, 1);
  assert.equal(revokedA[0].pl, pl);
  pa.shows[0].resolve({canceled: false, selection: 0});
  await flush();
  assert.equal(pa.of(EVENTS.result).length, 0);
  pb.shows[0].resolve({canceled: true, cancelationReason: 'UserClosed'});
  await flush();
  assert.deepEqual(coord.snapshot().sessions, []);
  assert.equal(pa.warns.length + pb.warns.length, 0);
});

test('register y open en el mismo tick: el open espera al register diferido y se concede', async () => {
  const p = fakePorts();
  const coord = createCoordinator({now: () => 1000, bootId: 'b1'});
  const send = p.sendEvent;
  p.sendEvent = (id, message) => {
    send(id, message);
    for (const e of coord.handle(id, message)) p.handler(e.event, JSON.stringify(e.payload), true);
  };
  const ui = createWarlandUI('exp', p);
  ui.page('journal', 'p0', () => ({}));
  ui.register(['journal']);
  const outcome = ui.open(player(), 'journal', 'p0');
  await flush();
  assert.equal(p.sent.length, 0); // nada sale antes del tick diferido
  await p.advance(1);
  assert.deepEqual(p.sent.map((s) => s.id), [EVENTS.register, EVENTS.open]); // register primero, en orden
  assert.equal(p.shows.length, 1);
  await p.settle({canceled: true, cancelationReason: 'UserClosed'});
  const result = await outcome;
  assert.equal(result.ok, true);
  assert.equal(result.degraded, false);
  assert.equal(p.warns.length, 0);
});

// --- Task 8: recuperación del modo degradado y limpieza por jugador ---
async function degradedCtx() {
  const p = fakePorts();
  const ui = createWarlandUI('exp', p);
  ui.page('journal', 'a', () => ({page: 'a'}));
  ui.register(['journal']);
  await p.advance(1);
  const firstRegister = p.last(EVENTS.register);
  await p.advance(TIMEOUTS.registerTicks);
  return {p, ui, firstRegister};
}

test('un ok tardío del register vencido devuelve la SDK al modo normal', async () => {
  const {p, ui, firstRegister} = await degradedCtx();
  p.emit(EVENTS.ack, {protocolVersion: 1, requestId: firstRegister.requestId, addonId: 'exp', status: 'ok'});
  const before = p.of(EVENTS.open).length;
  void ui.open(player(), 'journal', 'a');
  await flush();
  assert.equal(p.of(EVENTS.open).length, before + 1, 'tras el ok tardío, open consulta al coordinador');
});

test('en modo degradado el siguiente open reintenta register una vez y su ok recupera el modo normal', async () => {
  const {p, ui, firstRegister} = await degradedCtx();
  const registers = p.of(EVENTS.register).length;
  const first = ui.open(player('pl1'), 'journal', 'a');
  await flush();
  assert.equal(p.of(EVENTS.register).length, registers + 1, 'reintento de register');
  assert.equal(p.of(EVENTS.open).length, 0, 'este open sale degradado, sin esperar');
  assert.equal(p.shows.length, 1, 'el open degradado muestra el formulario');
  await p.settle({canceled: false, selection: 0});
  assert.deepEqual(await first, {ok: true, sessionId: undefined, degraded: true});
  void ui.open(player('pl2'), 'journal', 'a');
  await flush();
  assert.equal(p.of(EVENTS.register).length, registers + 1, 'no reintenta mientras el reintento sigue en vuelo');
  const retry = p.last(EVENTS.register);
  assert.notEqual(retry.requestId, firstRegister.requestId);
  p.emit(EVENTS.ack, {protocolVersion: 1, requestId: retry.requestId, addonId: 'exp', status: 'ok'});
  void ui.open(player('pl3'), 'journal', 'a');
  await flush();
  assert.equal(p.of(EVENTS.open).length, 1, 'tras el ok del reintento, open consulta al coordinador');
  assert.equal(p.last(EVENTS.open).playerId, 'pl3');
});

test('forgetPlayer descarta la sesión local: un show tardío no informa ni reabre', async () => {
  const ctx = await ready();
  const pl = player('pl1');
  void ctx.ui.open(pl, 'journal', 'a', {n: 1});
  await flush();
  ctx.p.emit(EVENTS.ack, okAck(ctx.p));
  await flush();
  ctx.ui.forgetPlayer('pl1');
  const results = ctx.p.of(EVENTS.result).length;
  await ctx.p.settle({canceled: false, selection: 0});
  assert.equal(ctx.p.of(EVENTS.result).length, results);
  assert.equal(ctx.selections.length, 0);
  ctx.ui.back(pl); // no hay sesión: no hace nada ni lanza
  ctx.ui.close(pl);
  assert.equal(ctx.p.of(EVENTS.close).length, 0);
});

test('forgetPlayer resuelve un open pendiente de ese jugador como invalid_player', async () => {
  const ctx = await ready();
  const outcome = ctx.ui.open(player('pl1'), 'journal', 'a');
  await flush();
  ctx.ui.forgetPlayer('pl1');
  assert.deepEqual(await outcome, {ok: false, reason: 'invalid_player'});
});

test('un puerto playerId que lanza no rompe push, back ni close', async () => {
  const ctx = await ready();
  ctx.p.playerId = () => { throw new Error('jugador inválido'); };
  const pl = player('pl1');
  assert.deepEqual(await ctx.ui.push(pl, 'b'), {ok: false, reason: 'stale'});
  assert.doesNotThrow(() => { ctx.ui.back(pl); ctx.ui.close(pl); ctx.ui.forgetPlayer(''); });
});

// --- Revisión final: register no envía en ejecución temprana ---
test('register() síncrono no envía nada hasta el primer tick y luego envía una sola vez', async () => {
  const p = fakePorts();
  const ui = createWarlandUI('exp', p);
  ui.register(['journal']);
  assert.equal(p.of(EVENTS.register).length, 0, 'nada en el mismo tick');
  await p.advance(1);
  assert.equal(p.of(EVENTS.register).length, 1);
  await p.advance(5);
  assert.equal(p.of(EVENTS.register).length, 1, 'una sola vez');
});

test('el plazo de register se mide desde el envío real, no desde la llamada', async () => {
  const p = fakePorts();
  const ui = createWarlandUI('exp', p);
  ui.page('journal', 'a', () => ({}));
  ui.register(['journal']);
  await p.advance(1 + TIMEOUTS.registerTicks - 1);
  assert.equal(p.warns.length, 0, 'aún dentro del plazo');
  await p.advance(1);
  assert.equal(p.warns.length, 1, 'vence registerTicks después del envío');
});

test('ui.title: el texto del consumidor no puede forjar otra marca [WLUI1|…]', () => {
  const p = fakePorts();
  const ui = createWarlandUI('exp', p);
  const title = ui.title('journal', 'Hola [WLUI1|venue|agenda] §cmundo [x:y]');
  assert.equal(parseMark(title)?.addonId, 'exp');
  assert.equal(title.match(/\[WLUI1\|/g)?.length, 1);
  assert.ok(!title.includes('§c'));
  assert.equal(title, makeTitle('exp', 'journal', 'Hola (WLUI1|venue|agenda) mundo (x:y)'));
});
