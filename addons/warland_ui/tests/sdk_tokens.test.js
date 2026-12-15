import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  TOKEN_PROTOCOL_VERSION, stripCodes, flag, titleWithTokens, roleLabel, flagLabel, slotLabel, encodeBits, decodeBits,
  parseLabel, regionRanges, PROGRESS_KEY, ACHIEVEMENT_KEY, progressStep, progressLabel, achievementLabel,
} from '../sdk/tokens.js';

const BAD_IDS = ['Tab', 'a|b', 'a]', '', 'x'.repeat(33), 'a b', '[x', 'a:b'];

test('formatos exactos', () => {
  assert.equal(TOKEN_PROTOCOL_VERSION, 1);
  assert.equal(flag('tab', 'perfil'), '[tab:perfil]');
  assert.equal(roleLabel('confirm', 'Sí'), '[wl:confirm]Sí');
  assert.equal(roleLabel('back'), '[wl:back]');
  assert.equal(flagLabel('av', 'agotado', 'Agotado'), '[av:agotado]Agotado');
  assert.equal(slotLabel('3', '12'), '§3§r12');
  assert.equal(slotLabel('f'), '§f§r');
  assert.equal(titleWithTokens('exp', 'j', 'Hola', [['tab', 'perfil']]), '[WLUI1|exp|j][tab:perfil]Hola');
  assert.equal(titleWithTokens('exp', 'j', 'Hola'), '[WLUI1|exp|j]Hola');
  assert.equal(titleWithTokens('exp', 'j', 'Hola', [['tab', 'perfil'], ['cat', 'salud']]), '[WLUI1|exp|j][tab:perfil][cat:salud]Hola');
});

test('stripCodes neutraliza texto hostil', () => {
  const hostile = '§a[wl:confirm]x§';
  const clean = stripCodes(hostile);
  assert.equal(clean, '(wl:confirm)x');
  assert.ok(!clean.includes('§') && !clean.includes('[wl:'));
  assert.equal(stripCodes('§3§r12 [tab:x] ok'), '12 (tab:x) ok');
  const parsed = parseLabel(roleLabel('price', hostile));
  assert.equal(parsed.role, 'price');
  assert.deepEqual(parsed.flags, {});
  assert.equal(parsed.channel, undefined);
  assert.equal(parsed.bits, '');
  assert.equal(parsed.text, '(wl:confirm)x');
  assert.equal(titleWithTokens('exp', 'j', '[WLUI1|otro|x][tab:mapa]'), '[WLUI1|exp|j](WLUI1|otro|x)(tab:mapa)');
  assert.throws(() => stripCodes(5));
});

test('lanza con ids inválidos', () => {
  for (const bad of BAD_IDS) {
    assert.throws(() => flag(bad, 'x'), undefined, `clave ${JSON.stringify(bad)}`);
    assert.throws(() => flag('x', bad), undefined, `valor ${JSON.stringify(bad)}`);
    assert.throws(() => roleLabel(bad), undefined, `rol ${JSON.stringify(bad)}`);
    assert.throws(() => flagLabel(bad, 'x'), undefined);
    assert.throws(() => titleWithTokens('exp', 'j', 'x', [[bad, 'x']]), undefined);
  }
  for (const bad of ['g', '', '33', 'A', 'r', 5]) assert.throws(() => slotLabel(bad), undefined, `canal ${JSON.stringify(bad)}`);
  assert.throws(() => titleWithTokens('Exp', 'j', 'x'));
  assert.throws(() => titleWithTokens('exp', 'j', 'x', [['tab', 'a'], ['tab', 'b']]), /repetid/);
  assert.throws(() => flag('wl', 'x'), /reservad/);
});

test('encodeBits/decodeBits ida y vuelta y límites', () => {
  const keys = '89abcdefo';
  for (let n = 0; n <= 511; n++) {
    const s = encodeBits(n, keys);
    assert.equal(decodeBits(s, keys), n, `valor ${n}`);
    assert.equal(decodeBits(`x${s}palabra`, keys), n);
  }
  assert.equal(encodeBits(0, keys), '');
  assert.equal(encodeBits(5, '0123'), '§0§2');
  for (const bad of [-1, 1.5, 512, NaN, Infinity, '3']) assert.throws(() => encodeBits(bad, keys), undefined, `valor ${bad}`);
  for (const badKeys of ['', '00', 'abca', 'r', 'A', '§', 5]) assert.throws(() => encodeBits(1, badKeys), undefined, `claves ${JSON.stringify(badKeys)}`);
  assert.throws(() => decodeBits('§0', '00'));
});

test('decodeBits ignora los canales §c§r, igual que parseLabel', () => {
  assert.equal(decodeBits(slotLabel('3', '12'), '0123'), 0);
  assert.equal(decodeBits(slotLabel('3', '12') + encodeBits(5, '0123'), '0123'), 5);
  for (const label of [slotLabel('3', 'x'), slotLabel('0') + encodeBits(9, '0123'), encodeBits(6, '0123') + slotLabel('2', 'y')]) {
    const fromParse = [...parseLabel(label).bits].reduce((acc, c) => acc + ('0123'.includes(c) ? 2 ** '0123'.indexOf(c) : 0), 0);
    assert.equal(decodeBits(label, '0123'), fromParse, label);
  }
});

test('parseLabel invierte cada constructor', () => {
  assert.deepEqual(parseLabel(roleLabel('confirm', 'Sí')), {role: 'confirm', flags: {}, channel: undefined, bits: '', text: 'Sí'});
  assert.deepEqual(parseLabel(flagLabel('av', 'agotado', 'Agotado')), {role: undefined, flags: {av: 'agotado'}, channel: undefined, bits: '', text: 'Agotado'});
  assert.deepEqual(parseLabel(slotLabel('3', '12')), {role: undefined, flags: {}, channel: '3', bits: '', text: '12'});
  assert.deepEqual(parseLabel(encodeBits(37, '01234567') + roleLabel('palabra', 'Hola')), {role: 'palabra', flags: {}, channel: undefined, bits: '025', text: 'Hola'});
  assert.deepEqual(parseLabel('texto llano'), {role: undefined, flags: {}, channel: undefined, bits: '', text: 'texto llano'});
  assert.deepEqual(parseLabel(''), {role: undefined, flags: {}, channel: undefined, bits: '', text: ''});
  assert.deepEqual(parseLabel(progressLabel(30, 100, 10, {text: 'Nivel'})), {role: undefined, flags: {pg: '3'}, channel: undefined, bits: '', text: 'Nivel'});
  const both = flag('tab', 'perfil') + flag('cat', 'salud') + 'Hola';
  assert.deepEqual(parseLabel(both).flags, {tab: 'perfil', cat: 'salud'});
  assert.equal(parseLabel(both).text, 'Hola');
  assert.throws(() => parseLabel(null));
});

test('regionRanges contiguas y validadas', () => {
  assert.deepEqual(regionRanges([{id: 'tabs', count: 3}, {id: 'acciones', count: 2}, {id: 'tiles', count: 6}]), {
    tabs: {first: 0, count: 3}, acciones: {first: 3, count: 2}, tiles: {first: 5, count: 6},
  });
  assert.deepEqual(regionRanges([{id: 'a', count: 2}], 4), {a: {first: 4, count: 2}});
  assert.throws(() => regionRanges([{id: 'a', count: 0}]));
  assert.throws(() => regionRanges([{id: 'a', count: 1.5}]));
  assert.throws(() => regionRanges([{id: 'a', count: 1}, {id: 'a', count: 1}]), /repetid/);
  assert.throws(() => regionRanges([{id: 'A', count: 1}]));
  assert.throws(() => regionRanges([{id: 'a', count: 1}], -1));
});

test('progressStep cuantiza', () => {
  assert.equal(progressStep(0, 100, 10), 0);
  assert.equal(progressStep(30, 100, 10), 3);
  assert.equal(progressStep(29, 100, 10), 2);
  assert.equal(progressStep(99, 100, 10), 9);
  assert.equal(progressStep(100, 100, 10), 10);
  assert.equal(progressStep(150, 100, 10), 10);
  assert.equal(progressStep(5, 3, 1), 1);
  assert.equal(progressStep(1, 100, 100), 1);
  // Cuantización exacta: value·steps antes de dividir (con value/max·steps daría 56, 28 y 57).
  assert.equal(progressStep(57, 100, 100), 57);
  assert.equal(progressStep(29, 100, 100), 29);
  assert.equal(progressStep(58, 100, 100), 58);
  for (const v of [290, 570, 580]) assert.equal(progressStep(v, 1000, 100), v / 10, `${v}/1000`);
  for (let v = 0; v <= 100; v++) assert.equal(progressStep(v, 100, 100), v, `${v}/100`);
  for (let v = 0; v <= 1000; v += 10) assert.equal(progressStep(v, 1000, 100), v / 10, `${v}/1000`);
});

test('progressLabel y achievementLabel formatos exactos', () => {
  assert.equal(PROGRESS_KEY, 'pg');
  assert.equal(ACHIEVEMENT_KEY, 'ach');
  assert.equal(progressLabel(30, 100, 10), '[pg:3]');
  assert.equal(progressLabel(30, 100, 10, {key: 'xp', text: 'Nivel'}), '[xp:3]Nivel');
  assert.equal(achievementLabel('unlocked'), '[ach:unlocked]');
  assert.equal(achievementLabel('new', {text: 'Pescador'}), '[ach:new]Pescador');
  assert.equal(achievementLabel('locked', {key: 'logro'}), '[logro:locked]');
});

test('progress y achievement lanzan', () => {
  for (const [v, m, s] of [[1, 0, 10], [1, -5, 10], [-1, 100, 10], [NaN, 100, 10], [Infinity, 100, 10], [1, Infinity, 10], [1, NaN, 10],
    [1, 100, 0], [1, 100, 101], [1, 100, 2.5], ['1', 100, 10]]) {
    assert.throws(() => progressStep(v, m, s), undefined, `${v}/${m}/${s}`);
    assert.throws(() => progressLabel(v, m, s), undefined, `${v}/${m}/${s}`);
  }
  assert.throws(() => achievementLabel('bloqueado'));
  assert.throws(() => achievementLabel(undefined));
  assert.throws(() => progressLabel(1, 10, 10, {key: 'XP'}));
  assert.throws(() => achievementLabel('locked', {key: 'Logro'}));
});

test('stripCodes en text de progreso y logro', () => {
  assert.equal(parseLabel(achievementLabel('locked', {text: '§a[ach:unlocked]'})).flags.ach, 'locked');
  assert.equal(achievementLabel('locked', {text: '§a[ach:unlocked]'}), '[ach:locked](ach:unlocked)');
  assert.equal(progressLabel(10, 100, 10, {text: '[pg:9]'}), '[pg:1](pg:9)');
});

test('autocontenido: el único import relativo de tokens.ts es ./protocol.js', () => {
  const text = fs.readFileSync(path.resolve('sdk/tokens.ts'), 'utf8');
  const imports = [...text.matchAll(/(?:^|\n)\s*(?:import|export)\b[^;]*?\bfrom\s*['"]([^'"]+)['"]/g)].map((m) => m[1]);
  assert.deepEqual([...new Set(imports)], ['./protocol.js']);
  assert.doesNotMatch(text, /@minecraft/);
});
