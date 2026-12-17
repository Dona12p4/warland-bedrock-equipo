import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const imp = f => import(pathToFileURL(path.resolve(f)).href);
const { reducirBox } = await imp('tools/giro/atlas.mjs');
const { generarGiro } = await imp('tools/giro/giro.mjs');
const { decodificarPng } = await imp('tools/simulador/packs/png_rgba.mjs');

const LADOS = ['north', 'south', 'east', 'west', 'up', 'down'];
const cubo = { from: [0, 0, 0], to: [16, 16, 16], faces: Object.fromEntries(LADOS.map((l, i) => [l, { uv: [i, 0, i + 1, 1], texture: 0 }])) };
const textura = { ancho: 8, alto: 8, rgba: Uint8Array.from({ length: 256 }, (_, i) => (i % 4 === 3 ? 255 : (i * 37) % 256)) };
const peq = { elements: [cubo], textura, vistas: 8, columnas: 4, fotograma: 16, supermuestreo: 2 };
const sha = b => crypto.createHash('sha256').update(b).digest('hex');

test('reducirBox premultiplicado', () => {
  const r = reducirBox(Uint8Array.from([200, 0, 0, 255, 0, 0, 0, 0, 200, 0, 0, 255, 0, 0, 0, 0]), 2, 2, 2);
  assert.ok([199, 200].includes(r[0]) && r[1] === 0 && r[2] === 0);
  assert.equal(r[3], 128);
});

test('atlas 8x4 por defecto', () => {
  const g = generarGiro({ elements: [cubo], textura });
  assert.equal(g.atlas.ancho, 1536); assert.equal(g.atlas.alto, 768);
  const p = decodificarPng(g.atlasPng);
  assert.equal(p.ancho, 1536);
  assert.deepEqual(g.informe.resolucion_render, 384);
});

test('cuadro i en su celda', () => {
  const g = generarGiro(peq);
  const c = reducirBox(g.vistas[5], 32, 32, 2);
  const x0 = (5 % 4) * 16, y0 = Math.floor(5 / 4) * 16;
  for (let y = 0; y < 16; y++) {
    const fila = g.atlas.rgba.subarray(((y0 + y) * 64 + x0) * 4, ((y0 + y) * 64 + x0 + 16) * 4);
    assert.deepEqual([...fila], [...c.subarray(y * 64, (y + 1) * 64)]);
  }
});

test('determinismo', () => {
  const a = generarGiro({ ...peq, fija: true }), b = generarGiro({ ...peq, fija: true });
  assert.equal(sha(a.atlasPng), sha(b.atlasPng));
  assert.equal(sha(a.fijaPng), sha(b.fijaPng));
});

test('fija es el cuadro 0', () => {
  const g = generarGiro({ ...peq, fija: true });
  const f = decodificarPng(g.fijaPng);
  assert.deepEqual([...f.rgba], [...reducirBox(g.vistas[0], 32, 32, 2)]);
  assert.equal(generarGiro(peq).fijaPng, null);
});

test('vistas no divisible por columnas', () => {
  assert.throws(() => generarGiro({ ...peq, vistas: 30, columnas: 8 }), /30.*8/);
});

test('tope de resolucion', () => {
  assert.throws(() => generarGiro({ ...peq, fotograma: 600 }), /1200.*1024/);
  assert.throws(() => generarGiro({ ...peq, vistas: 64, columnas: 4, fotograma: 300, supermuestreo: 1 }), /4800.*4096/);
});

test('modelo vacio da atlas transparente', () => {
  const g = generarGiro({ ...peq, elements: [] });
  assert.ok(g.atlas.rgba.every((v, i) => i % 4 !== 3 || v === 0));
  assert.equal(g.informe.vacio, true);
});

test('textura con longitud incorrecta', () => {
  assert.throws(() => generarGiro({ ...peq, textura: { ancho: 8, alto: 8, rgba: new Uint8Array(10) } }), /10.*256/);
});

test('informe', () => {
  const { informe: i } = generarGiro(peq);
  assert.deepEqual(Object.keys(i).sort(), ['bytes_atlas', 'escala_estable', 'escala_hogar', 'factor_escala', 'limitaciones', 'ms_por_vista', 'ms_total', 'resolucion_render', 'vacio', 'vistas']);
  assert.ok(i.limitaciones.includes('aproximado; no valida el cliente'));
  assert.equal(i.factor_escala, i.escala_estable / i.escala_hogar);
});

test('parametros enteros >= 1 y reducirBox divisible', () => {
  for (const [k, v] of [['vistas', 0], ['columnas', 1.5], ['fotograma', -2], ['supermuestreo', 0]]) {
    assert.throws(() => generarGiro({ ...peq, [k]: v }), new RegExp(`${k}.*${v}`));
  }
  assert.throws(() => reducirBox(new Uint8Array(15 * 15 * 4), 15, 15, 2), /15x15.*2/);
});

test('render y atlas sobre el limite: gana el de render', () => {
  assert.throws(() => generarGiro({ ...peq, vistas: 64, columnas: 4, fotograma: 600 }), /1200.*1024/);
});

test('vacio: factor_escala null y aviso', () => {
  const { informe } = generarGiro({ ...peq, elements: [] });
  assert.equal(informe.factor_escala, null);
  assert.ok(informe.limitaciones.some(l => /sin caras con textura/.test(l)));
});
