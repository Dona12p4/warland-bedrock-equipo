import test from 'node:test';
import assert from 'node:assert/strict';
import {makeMark, makeTitle, parseMark, encodeMessage, decodeMessage, EVENTS, MAX_MESSAGE_LENGTH} from '../sdk/protocol.js';

const open = {protocolVersion: 1, requestId: 'r1', addonId: 'exp', interfaceId: 'journal', pageId: 'home', playerId: 'p1', initiator: 'player'};

test('makeMark y makeTitle producen la marca exacta', () => {
  assert.equal(makeMark('exp', 'journal'), '[WLUI1|exp|journal]');
  assert.equal(makeTitle('exp', 'journal', 'Hola'), '[WLUI1|exp|journal]Hola');
});

test('makeMark rechaza ids hostiles en cualquiera de los dos argumentos', () => {
  for (const bad of ['Exp', 'a|b', 'a]', '', 'x'.repeat(33)]) {
    assert.throws(() => makeMark(bad, 'ok'), undefined, bad);
    assert.throws(() => makeMark('ok', bad), undefined, bad);
  }
  assert.doesNotThrow(() => makeMark('x'.repeat(32), 'a_1'));
});

test('parseMark devuelve la primera marca valida o undefined', () => {
  assert.deepEqual(parseMark('[WLUI1|exp|journal] x [WLUI1|otro|y]'), {addonId: 'exp', interfaceId: 'journal'});
  assert.deepEqual(parseMark('[WLUI1|A|b][WLUI1|ok|b]'), {addonId: 'ok', interfaceId: 'b'});
  for (const t of ['Cuaderno de pesca · x', '[WLUI2|a|b]', '[WLUI1|A|b]', '[WLUI1|a|b', '']) {
    assert.equal(parseMark(t), undefined, t);
  }
});

test('decodeMessage acepta un open valido', () => {
  const d = decodeMessage('open', JSON.stringify(open));
  assert.equal(d.ok, true);
  assert.deepEqual(d.msg, open);
});

test('decodeMessage: protocolVersion futura -> unsupported_protocol con ids', () => {
  const d = decodeMessage('open', JSON.stringify({...open, protocolVersion: 2}));
  assert.deepEqual(d, {ok: false, reason: 'unsupported_protocol', addonId: 'exp', requestId: 'r1'});
});

test('decodeMessage: mensajes malformados -> bad_message sin lanzar', () => {
  const missing = {...open}; delete missing.pageId;
  const cases = ['{roto', '', 'null', '[]', '5',
    JSON.stringify({...open, playerId: 7}),
    JSON.stringify({...open, initiator: 'x'}),
    JSON.stringify(missing),
    JSON.stringify({...open, addonId: 'Mal'})];
  for (const raw of cases) {
    const d = decodeMessage('open', raw);
    assert.equal(d.ok, false, raw);
    assert.equal(d.reason, 'bad_message', raw);
  }
});

test('decodeMessage: fallo conserva addonId/requestId solo si son cadenas', () => {
  const d = decodeMessage('open', JSON.stringify({...open, playerId: 7}));
  assert.equal(d.addonId, 'exp');
  assert.equal(d.requestId, 'r1');
  const e = decodeMessage('open', JSON.stringify({...open, requestId: 3, addonId: null, playerId: 7}));
  assert.equal(e.requestId, undefined);
  assert.equal(e.addonId, undefined);
});

test('decodeMessage no devuelve eco de ids hostiles', () => {
  const long = decodeMessage('open', JSON.stringify({...open, playerId: 7, requestId: 'r'.repeat(65)}));
  assert.equal(long.reason, 'bad_message');
  assert.equal(long.requestId, undefined);
  assert.equal(decodeMessage('open', JSON.stringify({...open, playerId: 7, requestId: 'r'.repeat(64)})).requestId, 'r'.repeat(64));
  for (const addonId of ['Mal', 'a|b', 'x'.repeat(33), '']) {
    const d = decodeMessage('open', JSON.stringify({...open, playerId: 7, addonId}));
    assert.equal(d.addonId, undefined, addonId);
  }
});

test('decodeMessage rechaza mas de 2048 caracteres', () => {
  const raw = JSON.stringify({...open, pageId: 'p'.repeat(MAX_MESSAGE_LENGTH)});
  assert.ok(raw.length > MAX_MESSAGE_LENGTH);
  const d = decodeMessage('open', raw);
  assert.equal(d.ok, false);
  assert.equal(d.reason, 'bad_message');
});

test('encodeMessage lanza si supera 2048 caracteres y acepta el limite', () => {
  assert.throws(() => encodeMessage({a: 'x'.repeat(2049)}));
  const exact = {a: 'x'.repeat(MAX_MESSAGE_LENGTH - 8)};
  assert.equal(encodeMessage(exact).length, MAX_MESSAGE_LENGTH);
});

test('decodeMessage valida cada tipo de mensaje', () => {
  const ref = {protocolVersion: 1, requestId: 'r', addonId: 'a', interfaceId: 'i', playerId: 'p', sessionId: 's', generation: 1};
  const good = {
    register: {protocolVersion: 1, requestId: 'r', addonId: 'a', interfaces: ['i'], contractVersion: 1},
    open,
    navigate: {...ref, pageId: 'x', action: 'keepalive'},
    result: {...ref, pageId: 'x', outcome: 'selected', selection: 2},
    close: {...ref, reason: 'finished'},
    revoke: ref,
    ack: {protocolVersion: 1, requestId: 'r', addonId: 'a', status: 'rejected', reason: 'busy'},
  };
  for (const [kind, msg] of Object.entries(good)) {
    assert.equal(decodeMessage(kind, JSON.stringify(msg)).ok, true, kind);
    assert.equal(EVENTS[kind], `warland_ui:${kind}`);
  }
  const bad = {
    register: {...good.register, interfaces: [1]},
    navigate: {...good.navigate, action: 'jump'},
    result: {...good.result, outcome: 'nope'},
    close: {...good.close, reason: 'nope'},
    revoke: {...ref, generation: '1'},
    ack: {...good.ack, status: 'maybe'},
  };
  for (const [kind, msg] of Object.entries(bad)) {
    assert.equal(decodeMessage(kind, JSON.stringify(msg)).reason, 'bad_message', kind);
  }
});
