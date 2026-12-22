// Sonido, Task 3: traza headless de sonidos (`nuevos.sonidos`), `api.resolverSonido` y fuente de cada entrada de log.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

const url = (p) => pathToFileURL(path.resolve(p)).href;
const registro = pathToFileURL(path.resolve('tools/simulador/node_registro.mjs')).href;
const FIX = path.resolve('tests/fixtures/sim/regresion');
const SON = path.join(FIX, 'sonidos');
const {sonidosDeLog} = await import(url('tools/simulador/recorrido/reproducir.mjs'));

function hijoCaso(caso, pantalla) {
  const r = spawnSync(process.execPath, ['--import', registro, 'tools/simulador/regresion/hijo.mjs', path.join(FIX, caso), '--pantalla', pantalla], {encoding: 'utf8', cwd: process.cwd(), timeout: 120000});
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout).traza;
}

const PASO0 = [
  {id: 'regr.pulsar', fuente: 'boton', tick: 5, volumen: 0.8, tono: 1.25, resuelto: true, candidatos: [{archivo: 'sounds/regr/pulsar.ogg', peso: 1}]},
  {id: 'regr.variado', fuente: 'script', tick: 6, volumen: 0.6, tono: 1, resuelto: true, candidatos: [{archivo: 'sounds/regr/pulsar.ogg', peso: 3}, {archivo: 'sounds/regr/variante.ogg', peso: 1}]},
];
const PASO1 = [{id: 'regr.grave', fuente: 'boton', tick: 8, volumen: 1, tono: 1, resuelto: false, motivo: "sonido 'regr.grave': sin definición en sound_definitions", candidatos: []}];

test('traza del caso sonidos: idéntica en grabada y móvil; sin clave en el cierre', () => {
  const a = hijoCaso('sonidos', 'grabada');
  const b = hijoCaso('sonidos', 'movil');
  for (const t of [a, b]) {
    assert.deepEqual(t.pasos[0].nuevos.sonidos, PASO0);
    assert.deepEqual(t.pasos[1].nuevos.sonidos, PASO1);
    assert.equal('sonidos' in t.pasos[2].nuevos, false);
  }
  assert.deepEqual(a.pasos.map((p) => p.nuevos.sonidos), b.pasos.map((p) => p.nuevos.sonidos));
  assert.deepEqual(hijoCaso('sonidos', 'grabada'), a); // determinista
});

test('los otros casos no llevan nuevos.sonidos', () => {
  for (const c of ['tienda', 'misiones', 'bestiario', 'cosmeticos']) for (const p of hijoCaso(c, 'grabada').pasos) assert.equal('sonidos' in p.nuevos, false, c);
});

function api(pasos, escenarios = path.join(SON, 'escenarios')) {
  const codigo = `
    import {ejecutarHeadless} from ${JSON.stringify(url('tools/simulador/headless.mjs'))};
    let salida;
    const traza = await ejecutarHeadless('sonidos', {dir: ${JSON.stringify(escenarios)}, router: {registro: ${JSON.stringify(path.join(SON, 'registro.json'))}, cwd: ${JSON.stringify(SON)}}, hermetico: true,
      pantalla: {preset: 'pc-1080p', escalaGui: 3}, pasos: async (api) => { await api.formulario(); await api.avanzar(5); salida = await (async () => {${pasos}})(); }});
    const log = traza.log.filter((e) => e.tipo === 'sonido').map((e) => ({sonido: e.sonido, fuente: e.fuente, tick: e.tick, opciones: e.opciones}));
    console.log('@@' + JSON.stringify({salida, log, errores: traza.errores}));
  `;
  const r = spawnSync(process.execPath, ['--import', registro, '--input-type=module', '-e', codigo], {encoding: 'utf8', cwd: process.cwd(), timeout: 120000});
  assert.equal(r.status, 0, r.stderr);
  const o = JSON.parse(r.stdout.split('\n').find((x) => x.startsWith('@@')).slice(2));
  assert.deepEqual(o.errores, []);
  return o.log;
}

test('pulsar no suena como botón; clic, arrastre y clicObjetivo sí', () => {
  assert.deepEqual(api('await api.pulsar(1);'), []);
  assert.deepEqual(api('await api.pulsar(0);'), [{sonido: 'regr.variado', fuente: 'script', tick: 7, opciones: {volume: 0.6}}]);
  const dos = [{sonido: 'regr.pulsar', fuente: 'boton', tick: 6}, {sonido: 'regr.variado', fuente: 'script', tick: 8, opciones: {volume: 0.6}}];
  const sinOpc = (l) => l.map((e) => (e.opciones === undefined ? {sonido: e.sonido, fuente: e.fuente, tick: e.tick} : e));
  assert.deepEqual(sinOpc(api('await api.clic(365, 238);')).map(({sonido, fuente}) => ({sonido, fuente})), dos.map(({sonido, fuente}) => ({sonido, fuente})));
  assert.deepEqual(api('await api.arrastrar([365, 238], [365, 238]);').map((e) => e.sonido), ['regr.pulsar', 'regr.variado']);
  assert.deepEqual(api('await api.arrastrar([365, 238], [365, 238], {via: [365, 240]});').map((e) => e.sonido), ['regr.pulsar', 'regr.variado']);
  const g = api('await api.clicObjetivo(2);');
  assert.deepEqual(g.map((e) => [e.sonido, e.fuente]), [['regr.grave', 'boton']]);
});

test('runCommand deja fuente comando; la marca no lleva fuente', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'wl-sonido-'));
  try {
    fs.writeFileSync(path.join(d, 'sonidos.mjs'), `export default {nombre: 'sonidos', descripcion: 'x', jugador: {id: 'sim-1', name: 'Jugador'}, pantalla: {preset: 'pc-1080p'},
      async arranque() {}, async abrir(ctx) { ctx.jugador.runCommand('playsound regr.pulsar'); ctx.jugador.playSound('regr.pulsar'); ctx.sim.avanzar?.(0); }};\n`);
    const codigo = `
      import {ejecutarHeadless} from ${JSON.stringify(url('tools/simulador/headless.mjs'))};
      import {sim} from ${JSON.stringify(url('tools/simulador/mc/nucleo.js'))};
      let marcas;
      const t = await ejecutarHeadless('sonidos', {dir: ${JSON.stringify(d)}, hermetico: true, pasos: async (api) => { await api.avanzar(5); marcas = sim.marcas.filter((m) => m.tipo === 'sonido'); }});
      console.log('@@' + JSON.stringify({log: t.log.filter((e) => e.tipo === 'sonido').map((e) => [e.sonido, e.fuente]), marcas: marcas.map((m) => 'fuente' in m)}));
    `;
    const r = spawnSync(process.execPath, ['--import', registro, '--input-type=module', '-e', codigo], {encoding: 'utf8', cwd: process.cwd(), timeout: 120000});
    assert.equal(r.status, 0, r.stderr);
    const o = JSON.parse(r.stdout.split('\n').find((x) => x.startsWith('@@')).slice(2));
    assert.deepEqual(o.log, [['regr.pulsar', 'comando'], ['regr.pulsar', 'script']]);
    assert.ok(o.marcas.every((x) => x === false));
  } finally { fs.rmSync(d, {recursive: true, force: true}); }
});

test('sonidosDeLog con un resolvedor falso', () => {
  const r = (ok, extra = {}) => ({ok, volumen: 0.5, tono: 2, archivos: [{nombre: 'a.ogg', reproducible: true, peso: 2}, {nombre: 'b.fsb', reproducible: false, peso: 1}], ...extra});
  const res = (id) => (id === 'parcial' ? r(true, {motivo: 'sin archivo'}) : r(true));
  const e = (sonido, tick, opciones) => ({tipo: 'sonido', sonido, tick, fuente: 'script', opciones});
  const s = sonidosDeLog([{tipo: 'chat', tick: 1}, e('x', 12, {volume: 0.3, pitch: 1.5}), e('parcial', 13), e('y', 14, {volume: 'x', pitch: NaN}), e('z', 15, {volume: Infinity})], res, 10);
  assert.deepEqual(s.map((o) => o.id), ['x', 'parcial', 'y', 'z']);
  assert.deepEqual(s.map((o) => o.tick), [2, 3, 4, 5]);
  assert.deepEqual(s.map((o) => [o.volumen, o.tono]), [[0.3, 1.5], [0.5, 2], [0.5, 2], [0.5, 2]]);
  assert.equal(s[1].resuelto, true);
  assert.equal(s[1].motivo, "sonido 'parcial': sin archivo");
  assert.equal('motivo' in s[0], false);
  assert.deepEqual(s[0].candidatos, [{archivo: 'a.ogg', peso: 2}]);
});
