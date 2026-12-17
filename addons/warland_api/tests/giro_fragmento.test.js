import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const imp = f => import(pathToFileURL(path.resolve(f)).href);
const { crearFragmento, compararFragmento } = await imp('tools/giro/fragmento.mjs');
const { generarGiro } = await imp('tools/giro/giro.mjs');

const LADOS = ['north', 'south', 'east', 'west', 'up', 'down'];
const cubo = { from: [0, 0, 0], to: [16, 16, 16], faces: Object.fromEntries(LADOS.map((l, i) => [l, { uv: [i, 0, i + 1, 1], texture: 0 }])) };
const textura = { ancho: 8, alto: 8, rgba: Uint8Array.from({ length: 256 }, (_, i) => (i % 4 === 3 ? 255 : (i * 37) % 256)) };
const base = { vistas: 8, columnas: 4, fotograma: 16 };
const cf = (extra = {}) => crearFragmento({ espacio: 'ns', prefijo: 'p', ...base, ...extra });
const gen = () => generarGiro({ elements: [cubo], textura, ...base, supermuestreo: 2, espacio: 'ns', prefijo: 'p' });
const cmp = (f, g) => compararFragmento(f, g.atlas, g.vistas, { fotograma: 16, supermuestreo: 2 });
const clon = f => JSON.parse(JSON.stringify(f));

test('cadena cerrada', () => {
  const { animaciones: a } = cf();
  assert.deepEqual(Object.keys(a), [0, 1, 2, 3, 4, 5, 6, 7].map(i => `p_${i}`));
  assert.equal(a.p_7.next, '@ns.p_0'); assert.equal(a.p_2.next, '@ns.p_3');
});

test('uv alineado y duracion', () => {
  const { animaciones: a } = cf();
  assert.deepEqual(a.p_5.from, [16, 16]); assert.deepEqual(a.p_5.to, [16, 16]);
  assert.equal(a.p_0.duration, 0.16);
  assert.equal(cf({ duracion: 0.2 }).animaciones.p_0.duration, 0.2);
});

test('control', () => {
  const { control } = cf();
  assert.deepEqual(control, { uv: '@ns.p_0', uv_size: [16, 16], keep_ratio: false, disable_anim_fast_forward: true });
  assert.deepEqual(Object.keys(control), ['uv', 'uv_size', 'keep_ratio', 'disable_anim_fast_forward']);
});

test('JSON estable', () => assert.equal(JSON.stringify(cf()), JSON.stringify(cf())));

test('prefijo y espacio invalidos', () => {
  for (const v of ['', 'a/b', 'a\\b', '..', 'a..b']) {
    assert.throws(() => cf({ prefijo: v }), /prefijo/);
    assert.throws(() => cf({ espacio: v }), /espacio/);
  }
});

test('generarGiro: fragmento y comparacion solo con espacio y prefijo', () => {
  const g = gen();
  assert.equal(g.comparacion.ok, true);
  assert.deepEqual(g.comparacion.discrepancias, []);
  assert.deepEqual(g.comparacion.diferencia.max, [0, 0, 0, 0]);
  const s = generarGiro({ elements: [cubo], textura, ...base });
  assert.equal(s.fragmento, undefined); assert.equal(s.comparacion, undefined);
  assert.throws(() => generarGiro({ elements: [cubo], textura, ...base, espacio: 'ns' }), /espacio.*prefijo/);
  assert.equal(generarGiro({ elements: [cubo], textura, ...base, espacio: 'ns', prefijo: 'p', duracion: 0.2 }).fragmento.animaciones.p_0.duration, 0.2);
});

test('detecta cadena rota', () => {
  const g = gen(), f = clon(g.fragmento);
  f.animaciones.p_1.next = '@ns.p_9';
  const r = cmp(f, g);
  assert.equal(r.ok, false); assert.equal(r.discrepancias.length, 1); assert.match(r.discrepancias[0], /p_9/);
});

test('detecta uv fuera o desalineado', () => {
  for (const from of [[1000, 0], [3, 0]]) {
    const g = gen(), f = clon(g.fragmento);
    f.animaciones.p_1.from = from;
    const r = cmp(f, g);
    assert.equal(r.ok, false); assert.equal(r.discrepancias.length, 1);
  }
});

test('detecta cuadro distinto', () => {
  const g = gen();
  const o = (0 * 64 + 3 * 16 + 5) * 4 + 1; // cuadro 3: columna 3, fila 0
  g.atlas.rgba[o] ^= 0x40;
  const r = cmp(g.fragmento, g);
  assert.equal(r.ok, false); assert.match(r.discrepancias[0], /3/);
  assert.ok(r.diferencia.max.some(v => v > 0));
});

test('la celda sale de from', () => {
  const g = gen(), f = clon(g.fragmento);
  [f.animaciones.p_1.from, f.animaciones.p_2.from] = [f.animaciones.p_2.from, f.animaciones.p_1.from];
  f.animaciones.p_1.to = f.animaciones.p_1.from; f.animaciones.p_2.to = f.animaciones.p_2.from;
  const r = cmp(f, g);
  assert.equal(r.ok, false); assert.ok(r.discrepancias.length >= 1);
});

test('anim_type o duration invalidos', () => {
  for (const [k, v] of [['anim_type', 'flip_book'], ['duration', 0]]) {
    const g = gen(), f = clon(g.fragmento);
    f.animaciones.p_4[k] = v;
    const r = cmp(f, g);
    assert.equal(r.ok, false); assert.match(r.discrepancias[0], /p_4/);
  }
});

test('punto en espacio o prefijo rechazado', () => {
  assert.throws(() => cf({ prefijo: 'a.b' }), /prefijo/);
  assert.throws(() => cf({ espacio: 'a.b' }), /espacio/);
});

test('control.uv invalido: una sola discrepancia', () => {
  for (const uv of ['', '@ns.p_1', '@a/b.p_0', '@a.b.p_0']) {
    const g = gen(), f = clon(g.fragmento);
    f.control.uv = uv;
    const r = cmp(f, g);
    assert.equal(r.ok, false); assert.equal(r.discrepancias.length, 1); assert.match(r.discrepancias[0], /control\.uv/);
  }
});

test('control con campos incorrectos', () => {
  for (const [k, v] of [['uv_size', [32, 32]], ['keep_ratio', true], ['disable_anim_fast_forward', false]]) {
    const g = gen(), f = clon(g.fragmento);
    f.control[k] = v;
    const r = cmp(f, g);
    assert.equal(r.ok, false); assert.match(r.discrepancias[0], new RegExp(k));
  }
});

test('animacion sobrante', () => {
  const g = gen(), f = clon(g.fragmento);
  f.animaciones.p_8 = f.animaciones.p_0;
  const r = cmp(f, g);
  assert.equal(r.ok, false); assert.match(r.discrepancias[0], /p_8/);
});

test('from/to no enteros', () => {
  for (const from of [[null, 0], ['0', 0], [0], [0.5, 0]]) {
    const g = gen(), f = clon(g.fragmento);
    f.animaciones.p_0.from = from;
    const r = cmp(f, g);
    assert.equal(r.ok, false); assert.equal(r.discrepancias.length, 1);
  }
});
