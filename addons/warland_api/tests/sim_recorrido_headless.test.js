// Recorridos, Task 3: reproducción headless, traza determinista y CLI `npm run recorrido`.
import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

const url = (p) => pathToFileURL(path.resolve(p)).href;
const registro = pathToFileURL(path.resolve('tools/simulador/node_registro.mjs')).href;
const OVERRIDES = {
  exp: 'tests/fixtures/rps/experiencias', venue: 'tests/fixtures/rps/venue', cajero: 'tests/fixtures/rps/cajero', warland_ui: 'tests/fixtures/rps/warland_ui',
};
const ESC = 'tests/fixtures/sim/scroll/escenarios';
const BASICO = 'tests/fixtures/sim/recorrido/basico.json';
const ERROR = 'tests/fixtures/sim/recorrido/con_error.json';
const {diferenciaCuentas, filtrarLog, limpiarTraza} = await import(url('tools/simulador/recorrido/reproducir.mjs'));

function cli(args, {env} = {}) {
  return spawnSync(process.execPath, ['--import', registro, 'tools/simulador/recorrido/cli.mjs', ...args],
    {encoding: 'utf8', cwd: process.cwd(), timeout: 120000, env: {...process.env, WARLAND_SIM_RP_OVERRIDES: JSON.stringify(OVERRIDES), ...env}});
}
const traza = (args) => { const r = cli(args); return {r, t: r.stdout ? JSON.parse(r.stdout) : null}; };
const limpiar = [];
test.after(() => { for (const d of limpiar) fs.rmSync(d, {recursive: true, force: true}); });
const tmp = (obj) => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'rec-'));
  limpiar.push(d);
  const f = path.join(d, 'r.json');
  fs.writeFileSync(f, typeof obj === 'string' ? obj : JSON.stringify(obj));
  return f;
};

test('basico: cabecera, ticks, retraso y resultados', () => {
  const {r, t} = traza([BASICO, '--escenarios', ESC]);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(t.versionTraza, 1);
  assert.equal(t.aviso, 'Evidencia del simulador, no validación de Bedrock');
  assert.equal(t.recorrido.escenarioEjecutado, 'lista_larga');
  assert.match(t.huella, /^[0-9a-f]{64}$/);
  assert.deepEqual(t.errores, []);
  assert.deepEqual(t.noSimulado, []);
  assert.deepEqual(t.pasos.map((p) => p.tick), [5, 7, 10, 10, 10, 11, 13, 15]);
  assert.deepEqual(t.pasos.map((p) => p.retraso), [undefined, 1, undefined, undefined, undefined, undefined, undefined, undefined]);
  const p = t.pasos;
  assert.deepEqual(p[0].resultado, {x: 365, y: 234, destino: 0, causa: 'ok'});
  assert.equal('objetivo_distinto' in p[0], false);
  assert.deepEqual(p[1].resultado, {x: 365, y: 253, destino: null, causa: 'desplazado'});
  assert.equal(p[1].desplazamientos[0].y, 24);
  assert.deepEqual(p[2].resultado, {x: 365, y: 223, destino: null, causa: 'arrastre'});
  assert.equal(p[2].desplazamientos[0].y, 44);
  assert.deepEqual(p[3].resultado, {x: 365, y: 254, destino: null, causa: 'arrastre'});
  assert.equal(p[3].desplazamientos[0].y, 43);
  assert.deepEqual(p[4].resultado, {x: 365, y: 254, destino: null, causa: 'desplazado'});
  assert.equal(p[4].desplazamientos[0].y, 0);
  assert.deepEqual(p[5].resultado, {indice: 2});
  assert.deepEqual(p[6].resultado, {cerrado: true});
  assert.deepEqual([p[6].formulario, p[6].desplazamientos, p[6].resumen], [null, null, null]);
  assert.deepEqual(p[7].resultado, {cerrado: false});
  assert.ok(p[0].resumen.textos.includes('pulsado: 0'));
  assert.deepEqual(p[0].resumen.botones.slice(0, 4), [0, 1, 2, 3]);
  assert.equal(p[0].formulario.titulo, '[WLUI1|scrollfix|lista]Lista larga');
  assert.equal('ms' in p[0].entrada, false);
  for (const s of p) assert.deepEqual(s.nuevos, {log: [], noSimulado: []});
});

test('determinista, sin rutas y `ms` no cambia la salida', () => {
  const a = cli([BASICO, '--escenarios', ESC]).stdout;
  assert.equal(cli([BASICO, '--escenarios', ESC]).stdout, a);
  for (const s of [os.homedir(), process.cwd(), os.tmpdir()]) assert.equal(a.includes(s), false, s);
  assert.equal(/(^|[\s"'])\/(home|var|tmp|Users)\//.test(a), false);
  const o = JSON.parse(fs.readFileSync(BASICO, 'utf8'));
  o.pasos[0].ms = 812;
  assert.equal(cli([tmp(o), '--escenarios', ESC]).stdout, a);
});

test('diferenciaCuentas, filtrarLog y limpiarTraza', () => {
  assert.deepEqual(diferenciaCuentas([{api: 'a', cuenta: 1}], [{api: 'a', cuenta: 3}, {api: 'b', cuenta: 1}]), [{api: 'a', cuenta: 2}, {api: 'b', cuenta: 1}]);
  const x = [{api: 'a', cuenta: 1}];
  assert.deepEqual(diferenciaCuentas(x, x), []);
  const f = filtrarLog([
    {tipo: 'error', tick: 1, mensaje: 'falla', pila: 'en /home/x'}, {tipo: 'aviso', tick: 2, api: 'marcas', texto: 'ojo'},
    {tipo: 'marca', tick: 3, texto: 'm'}, {tipo: 'no_simulado', tick: 4, api: 'z'},
  ]);
  assert.deepEqual(f, [{tipo: 'error', tick: 1, texto: 'falla'}, {tipo: 'aviso', tick: 2, api: 'marcas', texto: 'ojo'}]);
  const l = limpiarTraza({
    pasos: [{resultado: {error: 'falló /home/x/y.json'}, resumen: {textos: ['Página 1 /2', 'Usa /hub']}, formulario: {titulo: 'Usa /hub'},
      nuevos: {log: [{tipo: 'error', tick: 1, texto: 'en /home/x/z.js'}], noSimulado: []}}],
    formularios: [{titulo: 'Usa /hub', cuerpo: 'Página 1 /2', botones: [{texto: 'Página 1 /2'}]}],
    n: [2.345, 0.1234, 1.005], u: undefined,
  });
  assert.deepEqual(l.formularios, [{titulo: 'Usa /hub', cuerpo: 'Página 1 /2', botones: [{texto: 'Página 1 /2'}]}]);
  assert.equal(l.pasos[0].nuevos.log[0].texto, 'en <ruta>/z.js');
  assert.equal(l.pasos[0].resultado.error, 'falló <ruta>/y.json');
  assert.deepEqual(l.pasos[0].resumen.textos, ['Página 1 /2', 'Usa /hub']);
  assert.equal(l.pasos[0].formulario.titulo, 'Usa /hub');
  assert.deepEqual(l.n, [2.35, 0.12, 1]);
  assert.equal('u' in l, false);
});

test('con_error: salida 2 y errores por paso', () => {
  const {r, t} = traza([ERROR, '--escenarios', ESC]);
  assert.equal(r.status, 2);
  assert.match(t.huella, /^[0-9a-f]{64}$/);
  assert.equal(t.pasos.length, 2);
  assert.deepEqual(t.pasos[0].resultado, {cerrado: true});
  assert.equal(t.pasos[0].tick, 3);
  assert.equal(t.pasos[1].tick, 5);
  assert.equal(t.pasos[1].retraso, 1);
  assert.deepEqual(t.pasos[1].resultado, {error: 'pulsar(0): no hay formulario abierto para sim-1'});
  assert.deepEqual([t.pasos[1].formulario, t.pasos[1].desplazamientos, t.pasos[1].resumen], [null, null, null]);
});

test('--escenario distinto: objetivo_distinto y salida 2', () => {
  const {r, t} = traza([BASICO, '--escenario', 'texto_largo', '--escenarios', ESC]);
  assert.equal(r.status, 2);
  assert.equal(t.recorrido.escenarioEjecutado, 'texto_largo');
  assert.equal(t.recorrido.escenario, 'lista_larga');
  assert.deepEqual(t.pasos[0].resultado, {x: 365, y: 234, destino: null, causa: 'sin_boton'});
  assert.deepEqual(t.pasos[0].objetivo_distinto, {grabado: 0, reproducido: null});
  assert.equal(t.pasos[0].tick, 5);
  assert.ok(t.pasos[5].resultado.error);
});

test('pantalla forzada: las coordenadas caen en el mismo sitio', () => {
  const o = JSON.parse(fs.readFileSync(BASICO, 'utf8'));
  o.pantalla = {preset: 'pc-1080p', escalaGui: 2};
  const sin = cli([tmp(o), '--escenarios', ESC]);
  assert.equal(JSON.parse(sin.stdout).pasos[0].resultado.causa, 'sin_boton');
  assert.equal(JSON.parse(sin.stdout).pasos[0].resultado.destino, null);
  Object.assign(o.pasos[0], {x: 525, y: 324});
  Object.assign(o.pasos[1], {x: 525, y: 343});
  const t = JSON.parse(cli([tmp(o), '--escenarios', ESC]).stdout);
  assert.equal(t.pasos[0].resultado.destino, 0);
  assert.equal(t.pasos[1].desplazamientos[0].y, 24);
});

test('códigos 1 sin traza ni rutas', () => {
  const casos = [
    [path.join(os.tmpdir(), 'no-existe-rec.json')], [tmp('{roto')], [tmp({version: 2})],
    [BASICO, '--escenario', 'inventado', '--escenarios', ESC], [BASICO, '--zz'], [BASICO, BASICO], [BASICO, '--escenario', '--escenarios', ESC],
  ];
  for (const a of casos) {
    const r = cli(a);
    assert.equal(r.status, 1, `${a} ${r.stderr}`);
    assert.equal(r.stdout, '');
    assert.equal(/(^|[\s"'])\/(home|var|tmp|Users)\//.test(r.stderr), false, r.stderr);
  }
});

test('npm run recorrido termina en 0', () => {
  const r = spawnSync('npm', ['run', '--silent', 'recorrido', '--', BASICO, '--escenarios', ESC],
    {encoding: 'utf8', timeout: 120000, env: {...process.env, WARLAND_SIM_RP_OVERRIDES: JSON.stringify(OVERRIDES)}});
  assert.equal(r.status, 0, r.stderr);
  assert.equal(JSON.parse(r.stdout).versionTraza, 1);
});

test('si observar tras el paso lanza, queda en la traza del paso y se continúa', async () => {
  const {reproducirRecorrido} = await import(url('tools/simulador/recorrido/reproducir.mjs'));
  let t = 0;
  const api = {
    huella: () => 'h', tick: () => t, avanzar: async (n) => { t += n; }, cerrar: async () => ({}),
    formularioActual: () => ({titulo: 'x'}), desplazamiento: () => { throw new Error('JSON UI roto'); }, dibujo: async () => ({textos: [], botones: []}),
  };
  const sim = {log: [], avisos: []};
  const rec = {pasos: [{tipo: 'cerrar', tick: 1}, {tipo: 'cerrar', tick: 2}]};
  const {pasos} = await reproducirRecorrido(rec, api, sim);
  assert.equal(pasos.length, 2);
  assert.equal(pasos[0].resultado.error, 'JSON UI roto');
  assert.equal(pasos[0].desplazamientos, null);
  assert.equal(pasos[0].resumen, null);
});
