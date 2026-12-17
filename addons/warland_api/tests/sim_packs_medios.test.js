// Reproductor P1, Task 1: lectores de JSON Bedrock, PNG RGBA y Ogg.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import zlib from 'node:zlib';
import {pathToFileURL} from 'node:url';

const imp = (p) => import(pathToFileURL(path.resolve(p)).href);
const {parsearJsonBedrock} = await imp('tools/simulador/packs/json_bedrock.js');
const {decodificarPng, resumenAlfa, PngNoAnalizable} = await imp('tools/simulador/packs/png_rgba.mjs');
const {duracionOgg, OggNoAnalizable} = await imp('tools/simulador/packs/ogg.js');
const {pngSolido} = await imp('tools/simulador/muestras/png.mjs');
const {oggVorbis, oggOpus, pngConAlfa} = await imp('tests/helpers/packs_prueba.mjs');

// PNG a mano: cabecera, trozos extra, IDAT deflate de `crudo` (con bytes de filtro ya incluidos).
function trozo(tipo, datos) {
  const cab = Buffer.alloc(8);
  cab.writeUInt32BE(datos.length, 0);
  cab.write(tipo, 4, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(zlib.crc32(Buffer.concat([cab.subarray(4), datos])) >>> 0, 0);
  return Buffer.concat([cab, datos, crc]);
}
function pngManual({ancho, alto, profundidad, tipo, entrelazado = 0, extra = [], crudo}) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(ancho, 0);
  ihdr.writeUInt32BE(alto, 4);
  ihdr[8] = profundidad;
  ihdr[9] = tipo;
  ihdr[12] = entrelazado;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    trozo('IHDR', ihdr),
    ...extra.map(([t, d]) => trozo(t, Buffer.from(d))),
    trozo('IDAT', zlib.deflateSync(Buffer.from(crudo))),
    trozo('IEND', Buffer.alloc(0)),
  ]);
}
const px = (img, x, y) => Array.from(img.rgba.subarray((y * img.ancho + x) * 4, (y * img.ancho + x) * 4 + 4));

test('parsearJsonBedrock acepta BOM, comentarios y comas finales sin tocar cadenas', () => {
  const v = parsearJsonBedrock('﻿{"a": 1, // c\n "b": [1,2,], /* x */ "s": "//no"}', 'x.json');
  assert.deepEqual(v, {a: 1, b: [1, 2], s: '//no'});
  assert.throws(() => parsearJsonBedrock('{"a": }', 'x.json'), /x\.json/);
});

test('parsearJsonBedrock procesa un JSON de varios MB con comentarios y comas finales', () => {
  const n = 60000;
  const filas = [];
  for (let i = 0; i < n; i++) filas.push(`  /* fila ${i} */ {"id": "a//${i}", "v": [1, 2, 3,], "t": "x\\"y",}, // fin`);
  const texto = `{"lista": [\n${filas.join('\n')}\n], "ultimo": true,}`;
  assert.ok(texto.length > 3 * 1024 * 1024, `tamaño ${texto.length}`);
  const v = parsearJsonBedrock(texto, 'grande.json');
  assert.equal(v.lista.length, n);
  assert.deepEqual(v.lista[n - 1], {id: `a//${n - 1}`, v: [1, 2, 3], t: 'x"y'});
  assert.equal(v.ultimo, true);
});

test('decodificarPng lee lo que genera pngSolido', () => {
  const img = decodificarPng(pngSolido(4, 4, [1, 2, 3, 255], {grosor: 1, rgba: [9, 9, 9, 255]}));
  assert.equal(img.ancho, 4);
  assert.equal(img.alto, 4);
  assert.deepEqual(px(img, 0, 0), [9, 9, 9, 255]);
  assert.deepEqual(px(img, 1, 1), [1, 2, 3, 255]);
});

test('ida y vuelta con alfa y resumenAlfa (con y sin regiones)', () => {
  const img = decodificarPng(pngConAlfa(3, 2, (x, y) => [x, y, 0, x === 0 ? 0 : x === 1 ? 128 : 255]));
  assert.equal(img.ancho, 3);
  assert.equal(img.alto, 2);
  assert.deepEqual(resumenAlfa(img), {opacos: 2, transparentes: 2, semitransparentes: 2});
  assert.deepEqual(resumenAlfa(img, [{x: 1, y: 0, w: 2, h: 1}, {x: 2, y: 0, w: 1, h: 2}]), {opacos: 2, transparentes: 0, semitransparentes: 1});
});

test('paleta de 4 bits con tRNS', () => {
  // 3x1, índices 0,1,2 -> bytes 0x01 0x20
  const png = pngManual({
    ancho: 3, alto: 1, profundidad: 4, tipo: 3,
    extra: [['PLTE', [10, 20, 30, 40, 50, 60, 70, 80, 90]], ['tRNS', [0, 128]]],
    crudo: [0, 0x01, 0x20],
  });
  const img = decodificarPng(png);
  assert.deepEqual(px(img, 0, 0), [10, 20, 30, 0]);
  assert.deepEqual(px(img, 1, 0), [40, 50, 60, 128]);
  assert.deepEqual(px(img, 2, 0), [70, 80, 90, 255]);
});

test('gris con alfa de 16 bits toma el byte alto', () => {
  const png = pngManual({ancho: 2, alto: 1, profundidad: 16, tipo: 4, crudo: [0, 0x80, 0x01, 0xff, 0xff, 0x10, 0x00, 0x20, 0x00]});
  const img = decodificarPng(png);
  assert.deepEqual(px(img, 0, 0), [128, 128, 128, 255]);
  assert.deepEqual(px(img, 1, 0), [16, 16, 16, 32]);
});

test('filtros Sub y Paeth reconstruyen las filas', () => {
  // RGB 8 bits, 2x2. Fila 0 filtro Sub; fila 1 filtro Paeth.
  const png = pngManual({ancho: 2, alto: 2, profundidad: 8, tipo: 2, crudo: [1, 10, 20, 30, 1, 2, 3, 4, 1, 2, 3, 0, 0, 0]});
  const img = decodificarPng(png);
  assert.deepEqual(px(img, 1, 0), [11, 22, 33, 255]);
  // Paeth: píxel (0,1) = 1,2,3 + paeth(0, arriba=10,20,30, 0) = arriba
  assert.deepEqual(px(img, 0, 1), [11, 22, 33, 255]);
});

test('PNG no analizables lanzan PngNoAnalizable', () => {
  const entrelazado = pngManual({ancho: 1, alto: 1, profundidad: 8, tipo: 6, entrelazado: 1, crudo: [0, 1, 2, 3, 4]});
  assert.throws(() => decodificarPng(entrelazado), (e) => e instanceof PngNoAnalizable && /entrelazado/.test(e.message));
  const ancho = pngManual({ancho: 5000, alto: 1, profundidad: 8, tipo: 6, crudo: [0]});
  assert.throws(() => decodificarPng(ancho), (e) => e instanceof PngNoAnalizable && /4096/.test(e.message));
  const grande = pngManual({ancho: 4097, alto: 1, profundidad: 8, tipo: 6, crudo: [0]});
  assert.throws(() => decodificarPng(grande), PngNoAnalizable);
  const corto = pngManual({ancho: 4, alto: 4, profundidad: 8, tipo: 6, crudo: [0, 1, 2]});
  assert.throws(() => decodificarPng(corto), PngNoAnalizable);
  assert.throws(() => decodificarPng(new Uint8Array([1, 2, 3])), PngNoAnalizable);
  const cortado = pngSolido(4, 4, [1, 2, 3, 255]).subarray(0, 40);
  assert.throws(() => decodificarPng(cortado), PngNoAnalizable);
  const sinIdat = pngSolido(4, 4, [1, 2, 3, 255]);
  assert.throws(() => decodificarPng(sinIdat.subarray(0, 33)), PngNoAnalizable);
});

test('duracionOgg de Vorbis y Opus', () => {
  assert.deepEqual(duracionOgg(oggVorbis({tasa: 48000, muestras: 192000})), {segundos: 4, tasa: 48000, codec: 'vorbis'});
  const o = duracionOgg(oggOpus({preskip: 312, muestras: 48000 + 312}));
  assert.equal(o.segundos, 1);
  assert.equal(o.codec, 'opus');
  assert.equal(o.tasa, 48000);
});

test('duracionOgg rechaza datos truncados o ajenos', () => {
  assert.throws(() => duracionOgg(oggVorbis({tasa: 48000, muestras: 192000}).subarray(0, 40)), OggNoAnalizable);
  assert.throws(() => duracionOgg(new Uint8Array([1, 2, 3])), OggNoAnalizable);
});
