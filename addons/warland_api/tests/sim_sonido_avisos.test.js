// Sonido 5c, Task 1: un solo texto de aviso de sonido en línea de tiempo, exportación y paquete (SIMC-N6).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const imp = (p) => import(pathToFileURL(path.resolve(p)).href);
const {simular, avisoSonido} = await imp('tools/simulador/animacion/linea_tiempo.js');
const {avisoSonido: avisoIso} = await imp('tools/simulador/animacion/aviso_sonido.js');
const {eventosSonidoDe} = await imp('tools/simulador/animacion/mezcla_audio.mjs');
const {abrirFuentes} = await imp('tools/simulador/animacion/fuentes_criaturas.mjs');
const {construirPaquete, conSonidos} = await imp('tools/simulador/animacion/paquete.mjs');
const {paqueteMinimo} = await imp('tests/helpers/paquetes_animacion.mjs');
const {packCriatura} = await imp('tests/helpers/packs_prueba.mjs');

const RP = 'tests/fixtures/sim/regresion/sonidos/rp';
const creados = [];
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'sonido-av-')); creados.push(d); return d; };
test.after(() => { for (const d of creados) fs.rmSync(d, {recursive: true, force: true}); });
const abrir = (packs) => abrirFuentes({registro: false, cliente: null, packs});
const T1 = "sonido 'c': sin definición en sound_definitions";

test('(a) línea de tiempo: motivos del paquete, una vez por id; duración desconocida es supuesto', () => {
  const p = paqueteMinimo({sonidos: {
    a: {archivos: ['sounds/a'], duraciones_s: [1.5]}, b: {archivos: ['sounds/b'], duraciones_s: [null]},
    d: {archivos: ['sounds/d.ogg'], duraciones_s: [null], motivo: 'sin archivo'}, e: {archivos: ['sounds/e.fsb'], duraciones_s: [null], motivo: 'formato no reproducible'},
  }});
  const eventos = [...'abcdecd'].map((id, i) => ({tick: i + 1, tipo: 'sonido', id}));
  const T = simular({paquete: p, hastaTick: 20, eventos});
  assert.deepEqual(T.avisos, [T1, "sonido 'd': sin archivo", "sonido 'e': formato no reproducible"]);
  assert.deepEqual(T.supuestosAplicados, ["sonido 'b': duración desconocida"]);
  const ev = T.clientes[0].eventos.filter((e) => e.tipo === 'sonido');
  assert.deepEqual(ev.map((e) => e.archivo !== undefined), [true, true, false, false, false, false, false]);
});

test('(b) exportación: sin archivo en el evento, una vez por id; con archivo ilegible', () => {
  const f = abrir([RP]);
  const avisos = [];
  const omitidos = [];
  const cliente = {eventos: ['regr.grave', 'regr.grave', 'regr.suave', 'regr.agudo'].map((id, i) => ({t_s: i, tipo: 'sonido', id}))};
  eventosSonidoDe(cliente, {fuentes: f, avisos, omitidos});
  assert.deepEqual(avisos, ["sonido 'regr.grave': sin definición en sound_definitions", "sonido 'regr.suave': sin archivo", "sonido 'regr.agudo': formato no reproducible"]);
  const av2 = [];
  const om2 = [];
  eventosSonidoDe({eventos: [{t_s: 0, tipo: 'sonido', id: 'regr.suave', archivo: 'sounds/regr/ausente.ogg'}]}, {fuentes: f, avisos: av2, omitidos: om2});
  assert.deepEqual(av2, ["sonido 'regr.suave': sin archivo"]);
  assert.deepEqual(om2.map((o) => o.omitido), ['archivo ilegible']);
});

test('(c) paquete: avisos sin prefijo y motivo', () => {
  const f = abrir([packCriatura(tmp(), {id: 'oso', addon: 'prueba', sinOgg: true})]);
  const p = construirPaquete(f, 'prueba:oso');
  assert.deepEqual(p.avisos, ["sonido 'prueba.oso.golpe': sin archivo"]);
  assert.deepEqual(p.sonidos['prueba.oso.golpe'], {archivos: ['sounds/prueba/oso/golpe.ogg'], duraciones_s: [null], motivo: 'sin archivo'});
  const q = conSonidos(f, p, ['no.existe']);
  assert.ok(q.avisos.includes("sonido 'no.existe': sin definición en sound_definitions"));
  assert.equal(Object.hasOwn(q.sonidos, 'no.existe'), false);
});

test('(d) un id que sí se resuelve y llega sin archivo no avisa', () => {
  const avisos = [];
  const omitidos = [];
  eventosSonidoDe({eventos: [{t_s: 0, tipo: 'sonido', id: 'regr.pulsar'}]}, {fuentes: abrir([RP]), avisos, omitidos});
  assert.deepEqual(avisos, []);
  assert.deepEqual(omitidos.map((o) => o.omitido), ['sin archivo']);
});

test('(e) textos sin rutas y motivo desconocido', () => {
  for (const m of ['sin definición', 'sin archivo', 'formato no reproducible']) {
    const t = avisoSonido('x', m);
    assert.equal(t, avisoIso('x', m));
    assert.ok(!/[/\\]|\.ogg|pack/.test(t), t);
  }
  assert.equal(avisoSonido('x', 'raro'), "sonido 'x': sin archivo");
});
