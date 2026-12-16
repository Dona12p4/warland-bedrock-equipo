// 0.2.0: banco de pruebas del coordinador (lógica pura de src/core/bench.ts) y su integración con el coordinador.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseBenchCommand, foreignSession, grantedText, revokedText, rejectedText, scheduledText, stateLines, demoBody,
  BENCH_COMMAND_ID, BENCH_MAX_SECONDS, DEMO_INTERFACE_ID,
} from '../src/core/bench.js';
import { createCoordinator } from '../src/core/coordinator.js';
import { EVENTS, PROTOCOL_VERSION } from '../sdk/protocol.js';

test('id del comando e interfaz demo', () => {
  assert.equal(BENCH_COMMAND_ID, 'warland_ui:test');
  assert.equal(DEMO_INTERFACE_ID, 'demo');
});

test('parseBenchCommand: abrir y estado', () => {
  assert.deepEqual(parseBenchCommand('abrir player 0'), { kind: 'abrir', initiator: 'player', seconds: 0, playerName: undefined });
  assert.deepEqual(parseBenchCommand('  abrir   system 5  '), { kind: 'abrir', initiator: 'system', seconds: 5, playerName: undefined });
  assert.deepEqual(parseBenchCommand('abrir player 5 Steve'), { kind: 'abrir', initiator: 'player', seconds: 5, playerName: 'Steve' });
  assert.deepEqual(parseBenchCommand('abrir player 5 "Dark Knight 2"'), { kind: 'abrir', initiator: 'player', seconds: 5, playerName: 'Dark Knight 2' });
  assert.deepEqual(parseBenchCommand('ABRIR PLAYER 3'), { kind: 'abrir', initiator: 'player', seconds: 3, playerName: undefined });
  assert.deepEqual(parseBenchCommand('estado'), { kind: 'estado' });
  assert.deepEqual(parseBenchCommand(`abrir system ${BENCH_MAX_SECONDS}`).kind, 'abrir');
});

test('parseBenchCommand: errores con el uso', () => {
  for (const bad of ['', 'abrir', 'abrir jugador 5', 'abrir player', 'abrir player -1', 'abrir player 1.5', `abrir player ${BENCH_MAX_SECONDS + 1}`,
    'abrir player 9999', 'estado x', 'otra', undefined, 3]) {
    const r = parseBenchCommand(bad);
    assert.equal(r.kind, 'error', String(bad));
    assert.match(r.text, /uso: \/scriptevent warland_ui:test/);
  }
});

const session = (extra = {}) => ({ playerId: 'p1', owner: 'exp', interfaceId: 'journal', sessionId: 'b1-3', generation: 3, stack: ['portada'], leaseUntil: 61000, ...extra });

test('foreignSession: solo cuenta una sesión viva de otro propietario', () => {
  assert.equal(foreignSession(undefined, 0), undefined);
  assert.equal(foreignSession(session(), 1000)?.owner, 'exp');
  assert.equal(foreignSession(session({ leaseUntil: 1000 }), 1000), undefined, 'caducada');
  assert.equal(foreignSession(session({ owner: 'warland_ui', interfaceId: 'demo' }), 0), undefined, 'la propia demo no se revoca');
});

test('textos: concedida, degradada, revoke, busy, user_busy y otros errores', () => {
  assert.match(grantedText('Ana', session({ owner: 'warland_ui', interfaceId: 'demo', generation: 7 })), /Ana: concedida \(sesión b1-3, generación 7\)/);
  assert.match(grantedText('Ana', undefined), /modo degradado/);
  assert.match(revokedText('Ana', 'exp', 'journal', 3), /Ana: revoke a exp\/journal \(generación 3\)/);
  assert.match(rejectedText('Ana', 'busy', session()), /Ana: busy, exp\/journal sigue abierto; la demo no se abre/);
  assert.match(rejectedText('Ana', 'busy', undefined), /busy, otro menú tiene la sesión/);
  assert.match(rejectedText('Ana', 'user_busy', undefined), /error user_busy/);
  assert.match(rejectedText('Ana', 'unknown_interface', undefined), /error unknown_interface/);
  assert.match(scheduledText('system', 5, 'Ana'), /abrir demo como system para Ana en 5 s/);
  assert.match(demoBody('player', 'Ana'), /initiator player/);
  assert.ok(!grantedText('§cAna', undefined).includes('§'), 'sin códigos de formato del nombre');
});

test('stateLines: actionbar corta y una línea por sesión viva', () => {
  const snap = {
    sessions: [session(), session({ playerId: 'p2', owner: 'warland_ui', interfaceId: 'demo', generation: 4, leaseUntil: 31000 }), session({ playerId: 'p3', leaseUntil: 500 })],
    registered: [{ addonId: 'warland_ui', interfaces: ['demo'] }, { addonId: 'exp', interfaces: ['journal'] }],
  };
  const names = { p1: 'Ana', p2: 'Beto' };
  const lines = stateLines(snap, 1000, (id) => names[id] ?? id, 'p1');
  assert.match(lines[0], /sesiones 2 · tú: exp\/journal gen 3 \(60 s\)/);
  assert.match(lines[1], /registrados: warland_ui\[demo\] exp\[journal\]/);
  assert.ok(lines.some((l) => /Ana: exp\/journal gen 3, pila 1, lease 60 s/.test(l)));
  assert.ok(lines.some((l) => /Beto: warland_ui\/demo gen 4/.test(l)));
  assert.ok(!lines.some((l) => l.includes('p3')), 'la caducada no aparece');
  const empty = stateLines({ sessions: [], registered: [] }, 0, (id) => id, 'p1');
  assert.match(empty[0], /sesiones 0 · tú: libre/);
  assert.ok(empty.some((l) => /sin sesiones activas/.test(l)));
});

// Escenarios del checklist con el coordinador real: lo que verá el banco.
function coordinatorWith(now = { t: 0 }) {
  const c = createCoordinator({ now: () => now.t, bootId: 'b1' });
  let n = 0;
  const send = (event, msg) => c.handle(event, JSON.stringify({ protocolVersion: PROTOCOL_VERSION, requestId: `r${++n}`, ...msg }));
  send(EVENTS.register, { addonId: 'exp', interfaces: ['journal'], contractVersion: 1 });
  send(EVENTS.register, { addonId: 'warland_ui', interfaces: ['demo'], contractVersion: 1 });
  return { c, send, now };
}
const openMsg = (addonId, interfaceId, playerId, initiator) => ({ addonId, interfaceId, pageId: 'p', playerId, initiator });

test('checklist: system con el cuaderno abierto → busy y el cuaderno conserva la sesión', () => {
  const { c, send } = coordinatorWith();
  send(EVENTS.open, openMsg('exp', 'journal', 'p1', 'player'));
  const before = c.snapshot().sessions[0];
  assert.ok(foreignSession(before, 0));
  const [ack] = send(EVENTS.open, openMsg('warland_ui', 'demo', 'p1', 'system'));
  assert.equal(ack.payload.status, 'rejected');
  assert.match(rejectedText('Ana', ack.payload.reason, c.snapshot().sessions[0]), /busy, exp\/journal sigue abierto/);
  assert.equal(c.snapshot().sessions[0].owner, 'exp');
});

test('checklist: player con el cuaderno abierto → concedida + revoke a exp; dos jugadores no se afectan', () => {
  const { c, send } = coordinatorWith();
  send(EVENTS.open, openMsg('exp', 'journal', 'p1', 'player'));
  send(EVENTS.open, openMsg('exp', 'journal', 'p2', 'player'));
  const effects = send(EVENTS.open, openMsg('warland_ui', 'demo', 'p1', 'player'));
  assert.deepEqual(effects.map((e) => e.event), [EVENTS.ack, EVENTS.revoke]);
  assert.equal(effects[0].payload.status, 'ok');
  assert.equal(effects[1].payload.addonId, 'exp');
  assert.equal(effects[1].payload.playerId, 'p1');
  const sessions = Object.fromEntries(c.snapshot().sessions.map((s) => [s.playerId, s.owner]));
  assert.deepEqual(sessions, { p1: 'warland_ui', p2: 'exp' });
});

test('checklist: sin sesión previa → concedida sin revoke', () => {
  const { send } = coordinatorWith();
  for (const initiator of ['player', 'system']) {
    const effects = send(EVENTS.open, openMsg('warland_ui', 'demo', `x-${initiator}`, initiator));
    assert.deepEqual(effects.map((e) => e.event), [EVENTS.ack]);
    assert.equal(effects[0].payload.status, 'ok');
  }
});

test('0.2.1: RevokeExpectations limpia la entrada al consumirse y al vencer', async () => {
  const {RevokeExpectations} = await import('../src/core/bench.js');
  const r = new RevokeExpectations();
  const d = r.expect('p1', 1000, 5000);
  assert.equal(r.size, 1);
  assert.equal(r.consume('p1', 2000), true);
  assert.equal(r.size, 0);
  const d2 = r.expect('p2', 1000, 5000);
  r.expire('p2', d2);
  assert.equal(r.size, 0, 'vencida sin revoke: entrada borrada');
  assert.equal(r.consume('p2', 2000), false);
  // una expectativa posterior no la pisa un vencimiento anterior
  r.expect('p3', 1000, 5000);
  const d3 = r.expect('p3', 3000, 5000);
  r.expire('p3', 6000);
  assert.equal(r.size, 1);
  r.expire('p3', d3);
  assert.equal(r.size, 0);
  // revoke fuera de ventana: false, pero la entrada también se borra
  r.expect('p4', 1000, 100);
  assert.equal(r.consume('p4', 5000), false);
  assert.equal(r.size, 0);
  void d;
});
