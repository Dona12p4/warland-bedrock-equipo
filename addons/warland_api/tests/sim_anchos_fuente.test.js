// Simulador F2: anchos de letra del juego (TTF sintético escrito a mano, no es material de Mojang) y líneas del dibujo.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import fs from 'node:fs';

const imp = (f) => import(pathToFileURL(path.resolve(f)).href);
const {leerAnchosTtf} = await imp('tools/simulador/render/ttf.js');
const {instruccionesDibujo, lineasConSegmentos, avisosFuentes} = await imp('tools/simulador/web/dibujo_modelo.js');
const {medirTexto} = await imp('tools/simulador/render/fuente.js');

function ttfSintetico() {
  const head = Buffer.alloc(54); head.writeUInt16BE(1000, 18);
  const hhea = Buffer.alloc(36); hhea.writeUInt16BE(3, 34);
  const hmtx = Buffer.alloc(12);
  [500, 600, 300].forEach((a, i) => hmtx.writeUInt16BE(a, 4 * i));
  const cmap = Buffer.alloc(4 + 8 + 32);
  cmap.writeUInt16BE(1, 2); cmap.writeUInt16BE(3, 4); cmap.writeUInt16BE(1, 6); cmap.writeUInt32BE(12, 8);
  const f = 12;
  cmap.writeUInt16BE(4, f); cmap.writeUInt16BE(32, f + 2); cmap.writeUInt16BE(4, f + 6);
  cmap.writeUInt16BE(0x42, f + 14); cmap.writeUInt16BE(0xffff, f + 16);   // endCode
  cmap.writeUInt16BE(0x41, f + 20); cmap.writeUInt16BE(0xffff, f + 22);   // startCode
  cmap.writeUInt16BE((1 - 0x41) & 0xffff, f + 24); cmap.writeUInt16BE(1, f + 26); // idDelta
  const tablas = [['cmap', cmap], ['head', head], ['hhea', hhea], ['hmtx', hmtx]];
  const dir = Buffer.alloc(12 + 16 * tablas.length);
  dir.writeUInt16BE(tablas.length, 4);
  let off = dir.length;
  tablas.forEach(([tag, b], i) => { dir.write(tag, 12 + 16 * i, 'latin1'); dir.writeUInt32BE(off, 12 + 16 * i + 8); dir.writeUInt32BE(b.length, 12 + 16 * i + 12); off += b.length; });
  return new Uint8Array(Buffer.concat([dir, ...tablas.map((t) => t[1])]));
}

test('leerAnchosTtf: avances por código con cmap formato 4; ausentes dan undefined', () => {
  const f = leerAnchosTtf(ttfSintetico());
  assert.equal(f.unidadesEm, 1000);
  assert.equal(f.avance(0x41), 600);
  assert.equal(f.avance(0x42), 300);
  assert.equal(f.avance(0x5a), undefined);
  assert.throws(() => leerAnchosTtf(new Uint8Array(4)), /TTF/);
});

const caja = (tipo, props, extra = {}) => ({id: 'c1', nombre: 'n', tipo, x: 0, y: 0, w: 30, h: 10, capa: 0, recorta: false, visible: true, nodo: {props}, hijos: [], datos: {}, ...extra});
// Tabla de anchos escrita a mano: "i" mide 2 y el resto 6; Monocraft (dibujo) mide 6,6667 por carácter.
const METRICAS = {familia: 'Monocraft', altoLinea: 10, sustituta: false, avance: {defecto: 6, porCaracter: {i: 2}}, avanceDom: 6.6667};
const op = (m = METRICAS) => ({escala: 3, urlTextura: () => undefined, metricas: m});
const esc = (c) => ({raiz: caja('panel', {}, {hijos: [c], w: 200, h: 200}), botones: [], avisos: [], sonidos: {}});

test('label: líneas ya partidas, white-space pre, recorte en la caja y estiramiento al ancho del juego', () => {
  const texto = 'ii ab';
  const lineas = medirTexto(texto, 1, METRICAS, 14).lineas;   // 'ii' (4) | 'ab' (12)
  assert.deepEqual(lineas, ['ii', 'ab']);
  const c = caja('label', {text: texto}, {lineas});
  const [i] = instruccionesDibujo(esc(c), op());
  assert.equal(i.estilo['white-space'], 'pre');
  assert.equal(i.estilo.overflow, 'hidden');
  assert.equal(i.lineas.length, 2);
  assert.ok(Math.abs(i.lineas[0].escalaX - 4 / (2 * 6.6667)) < 1e-3);
  assert.ok(Math.abs(i.lineas[1].escalaX - 12 / (2 * 6.6667)) < 1e-3);
});

test('lineasConSegmentos reparte los colores entre las líneas y descarta el espacio del corte', () => {
  const segs = [{texto: 'ab '}, {texto: 'cd', color: '#FF5555'}];
  const r = lineasConSegmentos(segs, ['ab', 'cd']);
  assert.deepEqual(r, [[{texto: 'ab'}], [{texto: 'cd', color: '#FF5555'}]]);
});

test('sin anchos del juego (avanceDom ausente) la escala horizontal es 1', () => {
  const m = {familia: 'Monocraft', altoLinea: 10, avance: {defecto: 6.6667}};
  const c = caja('label', {text: 'abc'}, {lineas: ['abc']});
  const [i] = instruccionesDibujo(esc(c), op(m));
  assert.equal(i.lineas[0].escalaX, 1);
});

test('font_type: MinecraftTen usa su tabla; smooth/rune avisan una vez y usan la por defecto', () => {
  const ten = {familia: 'Monocraft', altoLinea: 10, avance: {defecto: 4, porCaracter: {}}};
  const m = {...METRICAS, fuentes: {minecraftten: ten}};
  const c = caja('label', {text: 'ab', font_type: 'MinecraftTen'}, {lineas: ['ab']});
  const [i] = instruccionesDibujo(esc(c), op(m));
  assert.ok(Math.abs(i.lineas[0].escalaX - 8 / (2 * 6.6667)) < 1e-3);   // 2 x 4 del juego sobre 2 x 6,6667 de Monocraft
  const s1 = caja('label', {text: 'a', font_type: 'smooth'}, {id: 'a'});
  const s2 = caja('label', {text: 'b', font_type: 'smooth'}, {id: 'b'});
  const s3 = caja('label', {text: 'c', font_type: 'rune'}, {id: 'c'});
  const s4 = caja('label', {text: 'd', font_type: 'default'}, {id: 'd'});
  const e = {raiz: caja('panel', {}, {hijos: [s1, s2, s3, s4], w: 200, h: 200}), botones: [], avisos: [], sonidos: {}};
  assert.deepEqual(avisosFuentes(e), ['tipo de letra no medido: smooth', 'tipo de letra no medido: rune']);
});

const {localizarCliente, leerAnchosFuenteVanilla} = await imp('tools/simulador/render/cliente_vanilla.mjs');
const cliente = localizarCliente();
const mojangles = cliente.disponible && fs.existsSync(`${cliente.dirVersion}/data/fonts/Mojangles.ttf`);
test('Mojangles real del cliente local: n, i y espacio miden 6, 2 y 5 unidades', {skip: mojangles ? false : 'AVISO: sin cliente Mojangles.ttf; se omite'}, () => {
  const a = leerAnchosFuenteVanilla(cliente);
  const pc = a.avance.porCaracter;
  assert.deepEqual([pc.n, pc.i, pc[' ']], [6, 2, 5]);
  assert.equal(a.avance.defecto, 6);
});
