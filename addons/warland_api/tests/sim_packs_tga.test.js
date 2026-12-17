// Reproductor P2, Task 1: lector de TGA, decodificarImagen y máscara de alfa.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const imp = (p) => import(pathToFileURL(path.resolve(p)).href);
const {crearPack, pngConAlfa, tgaConAlfa} = await imp('tests/helpers/packs_prueba.mjs');
const {decodificarTga, medirTga, TgaNoAnalizable} = await imp('tools/simulador/packs/tga.js');
const {decodificarImagen} = await imp('tools/simulador/packs/imagen.mjs');
const {PngNoAnalizable, mascaraRegiones, resumenAlfa} = await imp('tools/simulador/packs/png_rgba.mjs');
const {abrirPackCarpeta} = await imp('tools/simulador/packs/fuentes.mjs');
const {indexarPack, crearConjunto} = await imp('tools/simulador/packs/indice.mjs');
const {crearInforme} = await imp('tools/simulador/revisor/informe.js');
const {revisarTexturas} = await imp('tools/simulador/revisor/texturas.mjs');

// 2x2: arriba (0,0)=rojo (1,0)=verde; abajo (0,1)=azul (1,1)=blanco semitransparente.
const pix = (x, y) => [[255, 0, 0, 255], [0, 255, 0, 200]][y === 0 ? x : 2] ?? (x === 0 ? [0, 0, 255, 255] : [255, 255, 255, 100]);
const esperado = [255, 0, 0, 255, 0, 255, 0, 200, 0, 0, 255, 255, 255, 255, 255, 100];

test('decodificarTga: 32 bits sin compresión, RLE y origen arriba dan el mismo RGBA', () => {
  for (const op of [{}, {rle: true}, {origenArriba: true}, {rle: true, origenArriba: true}]) {
    const r = decodificarTga(tgaConAlfa(2, 2, pix, op));
    assert.equal(r.ancho, 2);
    assert.equal(r.alto, 2);
    assert.deepEqual(Array.from(r.rgba), esperado, JSON.stringify(op));
  }
});

test('decodificarTga: RLE con píxeles repetidos', () => {
  const r = decodificarTga(tgaConAlfa(8, 4, () => [9, 8, 7, 6], {rle: true}));
  assert.ok(Array.from(r.rgba).every((v, i) => v === [9, 8, 7, 6][i % 4]));
});

test('decodificarTga: 24 bits da alfa 255', () => {
  const cab = Buffer.alloc(18);
  cab[2] = 2;
  cab.writeUInt16LE(1, 12);
  cab.writeUInt16LE(1, 14);
  cab[16] = 24;
  const r = decodificarTga(new Uint8Array(Buffer.concat([cab, Buffer.from([30, 20, 10])])));
  assert.deepEqual(Array.from(r.rgba), [10, 20, 30, 255]);
});

test('decodificarTga: paleta, 16 bits, truncado y tamaño excesivo no son analizables', () => {
  const base = (tipo, bits, w = 2, h = 2) => {
    const c = Buffer.alloc(18 + 64);
    c[2] = tipo;
    c.writeUInt16LE(w, 12);
    c.writeUInt16LE(h, 14);
    c[16] = bits;
    return new Uint8Array(c);
  };
  assert.throws(() => decodificarTga(base(1, 8)), (e) => e instanceof TgaNoAnalizable && /paleta/.test(e.message));
  assert.throws(() => decodificarTga(base(2, 16)), (e) => e instanceof TgaNoAnalizable && /16 bits/.test(e.message));
  assert.throws(() => decodificarTga(base(2, 32, 100, 100)), TgaNoAnalizable); // datos cortos
  assert.throws(() => decodificarTga(base(10, 32, 100, 100)), TgaNoAnalizable); // RLE truncado
  assert.throws(() => decodificarTga(base(2, 32, 60000, 60000)), TgaNoAnalizable);
  assert.throws(() => decodificarTga(new Uint8Array(5)), TgaNoAnalizable);
  assert.throws(() => decodificarTga(tgaConAlfa(2, 2, pix).subarray(0, 25)), TgaNoAnalizable);
});

test('medirTga mide sin decodificar y rechaza basura', () => {
  assert.deepEqual(medirTga(tgaConAlfa(3, 5, pix)), {ancho: 3, alto: 5});
  assert.equal(medirTga(new TextEncoder().encode('no es una imagen tga, solo texto')), undefined);
  assert.equal(medirTga(new Uint8Array(3)), undefined);
});

test('decodificarImagen elige por extensión y por firma PNG', () => {
  const png = pngConAlfa(2, 2, pix);
  const tga = tgaConAlfa(2, 2, pix);
  assert.deepEqual(decodificarImagen(png, 'a.png').rgba, decodificarImagen(tga, 'a.tga').rgba);
  assert.deepEqual(Array.from(decodificarImagen(png, 'a.tga').rgba), esperado);
  assert.throws(() => decodificarImagen(png.subarray(0, 4).length ? new Uint8Array(30) : png, 'a.jpg'), PngNoAnalizable);
});

test('mascaraRegiones: unión sin doble cuenta y recortes sin excepción', () => {
  const m = mascaraRegiones(4, 4, [{x: 0, y: 0, w: 2, h: 2}, {x: 1, y: 1, w: 2, h: 2}]);
  assert.equal(m.reduce((a, v) => a + v, 0), 7);
  const f = mascaraRegiones(4, 4, [{x: 10, y: 10, w: 3, h: 3}, {x: -5, y: -5, w: 2, h: 2}, {x: 0, y: 0, w: -3, h: 2}, {x: 3, y: 3, w: 10, h: 10}]);
  assert.equal(f.reduce((a, v) => a + v, 0), 1);
});

test('resumenAlfa con máscara coincide con la versión ingenua y es rápida', () => {
  let s = 12345;
  const rnd = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const ancho = 64;
  const alto = 48;
  const rgba = new Uint8Array(ancho * alto * 4);
  for (let i = 0; i < ancho * alto; i++) rgba[i * 4 + 3] = [0, 255, 128][Math.floor(rnd() * 3)];
  const img = {ancho, alto, rgba};
  const regiones = Array.from({length: 50}, () => ({x: Math.floor(rnd() * 60), y: Math.floor(rnd() * 44), w: 1 + Math.floor(rnd() * 20), h: 1 + Math.floor(rnd() * 20)}));
  const ingenuo = {opacos: 0, transparentes: 0, semitransparentes: 0};
  for (let y = 0; y < alto; y++) {
    for (let x = 0; x < ancho; x++) {
      if (!regiones.some((g) => x >= g.x && x < g.x + g.w && y >= g.y && y < g.y + g.h)) continue;
      const a = rgba[(y * ancho + x) * 4 + 3];
      if (a === 255) ingenuo.opacos++;
      else if (a === 0) ingenuo.transparentes++;
      else ingenuo.semitransparentes++;
    }
  }
  assert.deepEqual(resumenAlfa(img, regiones), ingenuo);

  const grande = {ancho: 2048, alto: 2048, rgba: new Uint8Array(2048 * 2048 * 4).fill(255)};
  const muchas = Array.from({length: 200}, (_, i) => ({x: (i * 7) % 1900, y: (i * 11) % 1900, w: 100, h: 100}));
  const t0 = Date.now();
  resumenAlfa(grande, muchas);
  assert.ok(Date.now() - t0 < 1000, `tardó ${Date.now() - t0} ms`);
});

// --- Revisor ---
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'sim-tga-'));
const geo = {format_version: '1.12.0', 'minecraft:geometry': [{description: {identifier: 'geometry.prueba.cubo', texture_width: 16, texture_height: 16}, bones: [{name: 'b', cubes: [{origin: [0, 0, 0], size: [2, 2, 2], uv: [0, 0]}]}]}]};
function packTextura(nombreArchivo, bytes) {
  return crearPack(tmp(), {
    'manifest.json': {format_version: 2, header: {name: 'Pack tga', uuid: 'eeeeeeee-0000-4000-8000-0000000000b1', version: [1, 0, 0]}, modules: [{type: 'resources', uuid: 'eeeeeeee-0000-4000-8000-0000000000b2', version: [1, 0, 0]}]},
    'entity/e.entity.json': {'minecraft:client_entity': {description: {identifier: 'prueba:e', geometry: {default: 'geometry.prueba.cubo'}, textures: {default: 'textures/entity/prueba/e'}, materials: {default: 'entity'}, render_controllers: ['controller.render.prueba.e']}}},
    'render_controllers/e.rc.json': {render_controllers: {'controller.render.prueba.e': {geometry: 'Geometry.default', materials: [{'*': 'Material.default'}], textures: ['Texture.default']}}},
    'models/entity/cubo.geo.json': geo,
    [nombreArchivo]: bytes,
  });
}
function revisar(dir) {
  const indice = indexarPack(abrirPackCarpeta(dir));
  const informe = crearInforme();
  revisarTexturas(crearConjunto([indice]), [indice], informe);
  return informe.resultado([{nombre: indice.fuente.nombre, ruta: dir, revisado: true}]);
}
const semi = (x, y) => (x === 2 && y === 2 ? [1, 2, 3, 100] : [1, 2, 3, 255]);

test('revisor: un TGA con alfa da el mismo hallazgo que el PNG y no sale textura_no_png', () => {
  const png = revisar(packTextura('textures/entity/prueba/e.png', pngConAlfa(16, 16, semi)));
  const tga = revisar(packTextura('textures/entity/prueba/e.tga', tgaConAlfa(16, 16, semi, {rle: true})));
  assert.deepEqual(png.hallazgos.map((h) => h.tipo), ['material_opaco_con_alfa']);
  assert.deepEqual(tga.hallazgos.map((h) => h.tipo), ['material_opaco_con_alfa']);
  assert.deepEqual(tga.hallazgos[0].datos, png.hallazgos[0].datos);
  assert.ok(!JSON.stringify(tga).includes('textura_no_png'));
  assert.ok(!tga.avisos.some((a) => a.includes('e.tga')), tga.avisos.join('|'));
});

test('revisor: un TGA de paleta sigue siendo aviso con pack y archivo', () => {
  const c = Buffer.alloc(18 + 300);
  c[2] = 1;
  c[1] = 1;
  c.writeUInt16LE(16, 12);
  c.writeUInt16LE(16, 14);
  c[16] = 8;
  const r = revisar(packTextura('textures/entity/prueba/e.tga', new Uint8Array(c)));
  assert.ok(r.avisos.some((a) => a.includes('Pack tga') && a.includes('textures/entity/prueba/e.tga') && /paleta/.test(a)), r.avisos.join('|'));
  assert.deepEqual(r.hallazgos, []);
});
