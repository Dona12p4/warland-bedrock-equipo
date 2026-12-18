// Sonido 5c, Task 1: resolvedor único de sonidos de la interfaz (`resolverSonidoUi`) y helper de fuentes del escenario.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const imp = (p) => import(pathToFileURL(path.resolve(p)).href);
const {crearPack, packCriatura, oggVorbis} = await imp('tests/helpers/packs_prueba.mjs');
const {abrirFuentes, abrirFuentesDeEscenario} = await imp('tools/simulador/animacion/fuentes_criaturas.mjs');
const {resolverSonidoUi, construirPaquete, bytesSonido, ErrorCriatura} = await imp('tools/simulador/animacion/paquete.mjs');

const RP = 'tests/fixtures/sim/regresion/sonidos/rp';
const creados = [];
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'sonido-res-')); creados.push(d); return d; };
test.after(() => { for (const d of creados) fs.rmSync(d, {recursive: true, force: true}); });
const abrir = (packs) => abrirFuentes({registro: false, cliente: null, packs});
const fx = () => abrir([RP]);
const defs = (sounds, extra = {}) => ({'sounds/sound_definitions.json': {format_version: '1.14.0', sound_definitions: {'t.s': {sounds, ...extra}}}});

test('un .ogg junto a un .fsb es parcial con motivo formato no reproducible', () => {
  const d = crearPack(tmp(), {...defs(['sounds/r/uno', 'sounds/r/dos']), 'sounds/r/uno.ogg': oggVorbis({tasa: 44100, muestras: 4410}), 'sounds/r/dos.fsb': 'fsb'});
  const r = resolverSonidoUi(abrir([d]), 't.s');
  assert.deepEqual([r.ok, r.motivo], [true, 'formato no reproducible']);
});

test('regr.pulsar: JSON exacto', () => {
  assert.equal(JSON.stringify(resolverSonidoUi(fx(), 'regr.pulsar')), '{"id":"regr.pulsar","ok":true,"archivos":[{"nombre":"sounds/regr/pulsar.ogg","existe":true,"reproducible":true,"peso":1,"volumen":0.8,"tono":1.25}],"volumen":0.8,"tono":1.25}');
});

test('regr.variado: pesos y ajustes por variante', () => {
  const r = resolverSonidoUi(fx(), 'regr.variado');
  assert.equal(r.ok, true);
  assert.equal(r.motivo, undefined);
  assert.deepEqual(r.archivos, [
    {nombre: 'sounds/regr/pulsar.ogg', existe: true, reproducible: true, peso: 3, volumen: 1, tono: 1},
    {nombre: 'sounds/regr/variante.ogg', existe: true, reproducible: true, peso: 1, volumen: 0.5, tono: 1},
  ]);
  assert.deepEqual([r.volumen, r.tono], [1, 1]);
});

test('motivos: sin archivo, formato, parcial, invertido y sin definición', () => {
  const f = fx();
  const suave = resolverSonidoUi(f, 'regr.suave');
  assert.deepEqual([suave.ok, suave.motivo], [false, 'sin archivo']);
  assert.deepEqual(suave.archivos.map(({nombre, existe, reproducible, peso}) => ({nombre, existe, reproducible, peso})), [{nombre: 'sounds/regr/ausente.ogg', existe: false, reproducible: false, peso: 1}]);
  const agudo = resolverSonidoUi(f, 'regr.agudo');
  assert.deepEqual([agudo.ok, agudo.motivo], [false, 'formato no reproducible']);
  assert.deepEqual(agudo.archivos.map(({nombre, existe, reproducible}) => ({nombre, existe, reproducible})), [{nombre: 'sounds/regr/agudo.fsb', existe: true, reproducible: false}]);
  const parcial = resolverSonidoUi(f, 'regr.parcial');
  assert.deepEqual([parcial.ok, parcial.motivo], [true, 'sin archivo']);
  assert.deepEqual(parcial.archivos.map((a) => [a.existe, a.reproducible]), [[true, true], [false, false]]);
  const inv = resolverSonidoUi(f, 'regr.invertido');
  assert.deepEqual([inv.ok, inv.motivo], [true, 'sin archivo']);
  assert.deepEqual(inv.archivos.map((a) => [a.existe, a.reproducible]), [[false, false], [true, true]]);
  for (const id of ['regr.grave', '', '__proto__', 'constructor', 'a\0b']) {
    assert.deepEqual(resolverSonidoUi(f, id), {id, ok: false, motivo: 'sin definición', archivos: [], volumen: 1, tono: 1}, JSON.stringify(id));
  }
});

test('duraciones solo con conDuracion y sin leer bytes de audio sin ella', () => {
  const f = fx();
  const leidas = [];
  for (const i of f.indices) { const leer = i.fuente.leer; i.fuente.leer = (rel) => { if (/\.(ogg|wav|fsb)$/i.test(rel)) leidas.push(rel); return leer(rel); }; }
  for (const id of ['regr.variado', 'regr.agudo', 'regr.parcial', 'regr.pulsar']) assert.equal(resolverSonidoUi(f, id).duraciones_s, undefined);
  assert.equal(leidas.length, 0, leidas.join());
  assert.deepEqual(resolverSonidoUi(f, 'regr.variado', {conDuracion: true}).duraciones_s, [0.1, 0.1]);
  assert.deepEqual(resolverSonidoUi(f, 'regr.agudo', {conDuracion: true}).duraciones_s, [null]);
});

test('definiciones hostiles: fuera de sounds/ cuenta como ausente', () => {
  for (const nombre of ['textures/x', '../x', '/abs/x', 'sounds/../textures/x']) {
    const d = crearPack(tmp(), {...defs([nombre]), 'textures/x.ogg': oggVorbis({tasa: 44100, muestras: 4410}), 'abs/x.ogg': oggVorbis({tasa: 44100, muestras: 4410})});
    const r = resolverSonidoUi(abrir([d]), 't.s');
    assert.deepEqual([r.ok, r.motivo, r.archivos.map((a) => a.existe)], [false, 'sin archivo', [false]], nombre);
  }
});

test('abrirFuentesDeEscenario: RP del escenario y aviso del inexistente', () => {
  const consumidor = (addonId, rpPath) => ({addonId, contractVersion: 1, rpPath, interfaces: [{interfaceId: 'x', design: {kind: 'namespace', control: 'x.root'}}]});
  const f = abrirFuentesDeEscenario({escenario: {nombre: 'sonidos_prueba', rutas: {consumidores: [consumidor('regr_son', RP), consumidor('regr_nada', 'tests/fixtures/sim/no_hay_rp')]}}, router: {hermetico: true}, cliente: null});
  assert.equal(resolverSonidoUi(f, 'regr.pulsar').ok, true);
  assert.ok(f.avisos.some((a) => /: no existe/.test(a)), f.avisos.join('\n'));
});

test('pack temporal: .wav, preferencia de .ogg, pesos y rangos', () => {
  const ogg = oggVorbis({tasa: 44100, muestras: 4410});
  const d = crearPack(tmp(), {...defs(['sounds/r/onda', 'sounds/r/dos']), 'sounds/r/onda.wav': Buffer.from('RIFF....WAVE'), 'sounds/r/dos.ogg': ogg, 'sounds/r/dos.fsb': 'fsb'});
  const r = resolverSonidoUi(abrir([d]), 't.s');
  assert.deepEqual(r.archivos.map((a) => [a.nombre, a.reproducible]), [['sounds/r/onda.wav', true], ['sounds/r/dos.ogg', true]]);
  for (const [w, esperado] of [[0, 1], [-2, 1], ['x', 1], [2.5, 2.5]]) {
    const p = crearPack(tmp(), {...defs([{name: 'sounds/r/a', weight: w}]), 'sounds/r/a.ogg': ogg});
    assert.equal(resolverSonidoUi(abrir([p]), 't.s').archivos[0].peso, esperado, String(w));
  }
  const vacio = resolverSonidoUi(abrir([crearPack(tmp(), defs([]))]), 't.s');
  assert.deepEqual([vacio.ok, vacio.motivo, vacio.archivos], [false, 'sin archivo', []]);
  const g = abrir([crearPack(tmp(), {...defs([{name: 'sounds/r/a', volume: [0.2, 0.6]}]), 'sounds/r/a.ogg': ogg})]);
  const antes = g.avisos.length;
  assert.equal(resolverSonidoUi(g, 't.s').archivos[0].volumen, 0.4);
  assert.equal(g.avisos.length, antes);
});

test('igual que el de criatura y bytesSonido', () => {
  const f = abrir([packCriatura(tmp(), {id: 'oso', addon: 'prueba'})]);
  const r = resolverSonidoUi(f, 'prueba.oso.golpe', {conDuracion: true});
  const s = construirPaquete(f, 'prueba:oso').sonidos['prueba.oso.golpe'];
  assert.deepEqual(r.archivos.map((a) => a.nombre), s.archivos);
  assert.deepEqual(s.archivos, ['sounds/prueba/oso/golpe.ogg']);
  assert.deepEqual(r.duraciones_s, s.duraciones_s);
  for (const k of ['peso', 'existe', 'motivo']) assert.equal(k in s, false, k);
  assert.ok(bytesSonido(f, 'prueba.oso.golpe', 0).length > 0);
  const g = fx();
  assert.equal(bytesSonido(g, 'regr.variado', 1).length, 106);
  assert.throws(() => bytesSonido(g, 'regr.parcial', 1), (e) => e instanceof ErrorCriatura && e.message === 'audio ausente: sounds/regr/ausente');
});
