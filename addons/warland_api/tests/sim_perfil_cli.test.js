// Perfilado, Task 3: --perfil y --repeticiones en las CLI `recorrido` y `regresion`.
import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

const registro = pathToFileURL(path.resolve('tools/simulador/node_registro.mjs')).href;
const OVERRIDES = {
  exp: 'tests/fixtures/rps/experiencias', venue: 'tests/fixtures/rps/venue', cajero: 'tests/fixtures/rps/cajero', warland_ui: 'tests/fixtures/rps/warland_ui',
};
const ESC = 'tests/fixtures/sim/scroll/escenarios';
const ESC_PERFIL = 'tests/fixtures/sim/perfil/escenarios';
const BASICO = 'tests/fixtures/sim/recorrido/basico.json';
const FIX_REG = path.resolve('tests/fixtures/sim/regresion');
const LIMPIO = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('WARLAND_')));
const {compararCaso} = await import(pathToFileURL(path.resolve('tools/simulador/regresion/comparar.mjs')).href);

const temporales = [];
test.after(() => { for (const d of temporales) fs.rmSync(d, {recursive: true, force: true}); });
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'wl-perfil-')); temporales.push(d); return d; };

const rec = (args) => spawnSync(process.execPath, ['--import', registro, 'tools/simulador/recorrido/cli.mjs', ...args],
  {encoding: 'utf8', cwd: process.cwd(), timeout: 120000, env: {...process.env, WARLAND_SIM_RP_OVERRIDES: JSON.stringify(OVERRIDES)}});
const reg = (args) => spawnSync(process.execPath, ['--import', registro, 'tools/simulador/regresion/cli.mjs', ...args],
  {encoding: 'utf8', cwd: process.cwd(), timeout: 300000, env: LIMPIO});
const leerPerfil = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const sinRutaPropia = (texto) => { assert.ok(!texto.includes(process.cwd())); assert.ok(!texto.includes(os.tmpdir())); };

test('recorrido --perfil: stdout idéntico al de sin perfil y JSON v1 sin rutas', () => {
  const base = rec([BASICO, '--escenarios', ESC]);
  const f = path.join(tmp(), 'sub', 'p.json'); // el directorio padre se crea
  const r = rec([BASICO, '--escenarios', ESC, '--perfil', f, '--repeticiones', '2']);
  assert.equal(r.status, base.status, r.stderr);
  assert.equal(r.stdout, base.stdout);
  const p = leerPerfil(f);
  assert.equal(p.version, 1);
  assert.equal(p.repeticiones, 2);
  assert.equal(p.ejecuciones.length, 2);
  assert.equal(p.entorno.node, process.version);
  assert.deepEqual(p.avisos, []);
  assert.ok(p.resumen.recursos && p.resumen['ui.calculo']);
  sinRutaPropia(fs.readFileSync(f, 'utf8'));
});

test('recorrido: opciones inválidas dan salida 1 y no escriben', () => {
  const d = tmp();
  const f = path.join(d, 'p.json');
  for (const n of ['1.5', 'abc', '0', '51', '']) {
    const r = rec([BASICO, '--escenarios', ESC, '--perfil', f, '--repeticiones', n]);
    assert.equal(r.status, 1, `repeticiones ${JSON.stringify(n)}`);
  }
  assert.equal(rec([BASICO, '--escenarios', ESC, '--repeticiones', '3']).status, 1);
  assert.equal(rec([BASICO, '--escenarios', ESC, '--perfil']).status, 1);
  assert.equal(rec([BASICO, '--escenarios', ESC, '--perfil', path.join(d, 'bueno', 'p.json')]).status, 1);
  const copia = path.join(d, 'r.json');
  fs.copyFileSync(BASICO, copia);
  assert.equal(rec([copia, '--escenarios', ESC, '--perfil', copia]).status, 1);
  assert.deepEqual(fs.readFileSync(copia), fs.readFileSync(BASICO));
  assert.deepEqual(fs.readdirSync(d).sort(), ['r.json']);
});

test('recorrido: repeticiones que fallan se avisan y no cambian el código', () => {
  const base = rec(['tests/fixtures/sim/perfil/falla_repeticion.json', '--escenarios', ESC_PERFIL]);
  const f = path.join(tmp(), 'p.json');
  const r = rec(['tests/fixtures/sim/perfil/falla_repeticion.json', '--escenarios', ESC_PERFIL, '--perfil', f, '--repeticiones', '3']);
  assert.equal(r.status, base.status, r.stderr);
  const p = leerPerfil(f);
  assert.ok(p.avisos.some((a) => a.startsWith('repetición 2: falló (')));
  assert.ok(p.avisos.some((a) => a.startsWith('repetición 3: falló (')));
  assert.equal(p.ejecuciones.length, 1);
  sinRutaPropia(fs.readFileSync(f, 'utf8'));
});

test('recorrido: el ruido de console en la repetición no rompe el análisis', () => {
  const j = 'tests/fixtures/sim/perfil/ruidoso.json';
  const base = rec([j, '--escenarios', ESC_PERFIL]);
  const f = path.join(tmp(), 'p.json');
  const r = rec([j, '--escenarios', ESC_PERFIL, '--perfil', f, '--repeticiones', '2']);
  assert.equal(r.status, base.status, r.stderr);
  assert.equal(r.stdout, base.stdout);
  assert.ok(r.stdout.includes('RUIDO'));
  const p = leerPerfil(f);
  assert.equal(p.ejecuciones.length, 2);
  assert.deepEqual(p.avisos, []);
});

test('recorrido: una traza distinta en la repetición 2 se avisa', () => {
  const j = 'tests/fixtures/sim/perfil/no_determinista.json';
  const base = rec([j, '--escenarios', ESC_PERFIL]);
  const f = path.join(tmp(), 'p.json');
  const r = rec([j, '--escenarios', ESC_PERFIL, '--perfil', f, '--repeticiones', '2']);
  assert.equal(r.status, base.status, r.stderr);
  assert.ok(leerPerfil(f).avisos.some((a) => a.startsWith('repetición 2: la traza difiere de la repetición 1')));
});

function copiaTienda() {
  const d = tmp();
  fs.cpSync(path.join(FIX_REG, 'tienda'), path.join(d, 'tienda'), {recursive: true});
  return d;
}
const arbol = (d, rel = '') => fs.readdirSync(path.join(d, rel), {withFileTypes: true}).sort((a, b) => (a.name < b.name ? -1 : 1))
  .flatMap((e) => (e.isDirectory() ? arbol(d, path.join(rel, e.name)) : [`${path.join(rel, e.name)}\n${fs.readFileSync(path.join(d, rel, e.name)).toString('base64')}`]));

test('regresion --perfil: escribe <caso>.<pantalla>.perfil.json, informe igual y bueno/ intacto', () => {
  const d = copiaTienda();
  const antes = arbol(d);
  const base = reg([d, '--caso', 'tienda', '--pantallas', 'grabada']);
  const salida = path.join(tmp(), 'perfiles');
  const r = reg([d, '--caso', 'tienda', '--pantallas', 'grabada', '--perfil', salida, '--repeticiones', '2']);
  assert.equal(r.status, base.status, r.stderr);
  assert.equal(r.stdout, base.stdout);
  assert.ok(r.stderr.includes('perfil: 2 repeticiones × 1 casos × 1 pantallas = 2 ejecuciones'));
  const p = leerPerfil(path.join(salida, 'tienda.grabada.perfil.json'));
  assert.equal(p.version, 1);
  assert.equal(p.ejecuciones.length, 2);
  assert.deepEqual(p.avisos, []);
  sinRutaPropia(JSON.stringify(p));
  assert.deepEqual(arbol(d), antes);
  // los buenos del repositorio tampoco se tocan
  assert.equal(spawnSync('git', ['status', '--porcelain', '--', FIX_REG], {encoding: 'utf8'}).stdout, '');
});

test('regresion: opciones inválidas dan salida 1', () => {
  const d = copiaTienda();
  const antes = arbol(d);
  const args = [d, '--caso', 'tienda', '--pantallas', 'grabada'];
  assert.equal(reg([...args, '--aprobar', '--perfil', path.join(tmp(), 'p')]).status, 1);
  assert.equal(reg([...args, '--perfil', path.join(tmp(), 'bueno', 'p')]).status, 1);
  assert.equal(reg([...args, '--repeticiones', '2']).status, 1);
  assert.deepEqual(arbol(d), antes);
});

// Symlinks: la validación compara rutas resueltas.
test('recorrido: --perfil por un enlace al recorrido o a un directorio bueno/ da 1 sin tocar nada', () => {
  const d = tmp();
  const copia = path.join(d, 'r.json');
  fs.copyFileSync(BASICO, copia);
  fs.symlinkSync(copia, path.join(d, 'lnk.json'));
  fs.mkdirSync(path.join(d, 'bueno'));
  fs.symlinkSync(path.join(d, 'bueno'), path.join(d, 'x'));
  assert.equal(rec([copia, '--escenarios', ESC, '--perfil', path.join(d, 'lnk.json')]).status, 1);
  assert.equal(rec([copia, '--escenarios', ESC, '--perfil', path.join(d, 'x', 'sub', 'p.json')]).status, 1);
  assert.deepEqual(fs.readFileSync(copia), fs.readFileSync(BASICO));
  assert.deepEqual(fs.readdirSync(path.join(d, 'bueno')), []);
});

test('recorrido: --perfil por un enlace roto hacia bueno/ da 1 y no crea el destino', () => {
  const d = tmp();
  fs.mkdirSync(path.join(d, 'bueno'));
  const enl = path.join(d, 'roto.json');
  fs.symlinkSync(path.join(d, 'bueno', 'nuevo.json'), enl);
  const r = rec([BASICO, '--escenarios', ESC, '--perfil', enl]);
  assert.equal(r.status, 1);
  sinRutaPropia(r.stderr);
  assert.deepEqual(fs.readdirSync(path.join(d, 'bueno')), []);
});

test('regresion: --perfil por un enlace a un directorio bueno/ da 1 sin escribir', () => {
  const d = copiaTienda();
  const antes = arbol(d);
  const enl = path.join(tmp(), 'enl');
  fs.symlinkSync(path.join(d, 'tienda', 'bueno'), enl);
  assert.equal(reg([d, '--caso', 'tienda', '--pantallas', 'grabada', '--perfil', enl]).status, 1);
  assert.deepEqual(arbol(d), antes);
});

test('recorrido: si no se puede escribir el perfil, la traza sale y el error es 1 sin rutas', () => {
  const d = tmp();
  const base = rec([BASICO, '--escenarios', ESC]);
  const r = rec([BASICO, '--escenarios', ESC, '--perfil', d, '--repeticiones', '1']); // es un directorio
  assert.equal(r.status, 1);
  assert.equal(r.stdout, base.stdout);
  sinRutaPropia(r.stderr);
});

test('relanzar: una última línea que no es un objeto con traza/perfil es un fallo, no un TypeError', async () => {
  const {relanzar} = await import(pathToFileURL(path.resolve('tools/simulador/perfil/comun.mjs')).href);
  for (const l of ['null', '{}', '1', '{"traza":"x"}']) {
    const r = relanzar(['-e', `console.log(${JSON.stringify(l)})`]);
    assert.equal(r.fallo, 'salida inválida', l);
  }
});

test('la redirección de console al stderr funciona en --_repeticion y en el hijo de regresion', () => {
  const r = rec(['tests/fixtures/sim/perfil/ruidoso.json', '--escenarios', ESC_PERFIL, '--_repeticion']);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout.trim().split('\n').length, 1);
  assert.ok(JSON.parse(r.stdout).perfil);
  assert.ok(r.stderr.includes('RUIDO'));
  const d = copiaTienda();
  const esc = path.join(d, 'tienda', 'escenarios', 'tienda.mjs');
  fs.appendFileSync(esc, "\nconsole.log('RUIDO');\n");
  const h = spawnSync(process.execPath, ['--import', registro, 'tools/simulador/regresion/hijo.mjs', path.join(d, 'tienda'), '--pantalla', 'grabada', '--perfil'],
    {encoding: 'utf8', cwd: process.cwd(), timeout: 120000, env: LIMPIO});
  assert.equal(h.status, 0, h.stderr);
  assert.ok(JSON.parse(h.stdout).perfil); // stdout entero es un único JSON
  assert.ok(h.stderr.includes('RUIDO'));
});

test('regresion: el perfil de cada caso se escribe al terminar, aunque un caso posterior falle', () => {
  const d = tmp();
  fs.cpSync(path.join(FIX_REG, 'tienda'), path.join(d, 'a_tienda'), {recursive: true});
  fs.cpSync(path.join(FIX_REG, 'tienda'), path.join(d, 'b_rota'), {recursive: true});
  fs.writeFileSync(path.join(d, 'b_rota', 'escenarios', 'tienda.mjs'), 'throw new Error("rota");\n');
  const salida = path.join(tmp(), 'perf');
  const r = reg([d, '--pantallas', 'grabada', '--perfil', salida, '--repeticiones', '1']);
  assert.equal(r.status, 1);
  assert.ok(fs.existsSync(path.join(salida, 'a_tienda.grabada.perfil.json')));
});

test('regresion: un perfil por caso que ya es un enlace no se sigue (se avisa y no se escribe)', () => {
  const d = copiaTienda();
  const objetivo = path.join(d, 'tienda', 'bueno', 'grabada', 'traza.json');
  const antesObjetivo = fs.readFileSync(objetivo);
  const salida = tmp();
  fs.symlinkSync(objetivo, path.join(salida, 'tienda.grabada.perfil.json'));
  const base = reg([d, '--caso', 'tienda', '--pantallas', 'grabada']);
  const r = reg([d, '--caso', 'tienda', '--pantallas', 'grabada', '--perfil', salida, '--repeticiones', '1']);
  assert.equal(r.status, base.status, r.stderr);
  assert.ok(r.stderr.includes('perfil no escrito'));
  sinRutaPropia(r.stderr);
  assert.deepEqual(fs.readFileSync(objetivo), antesObjetivo);
});

test('compararCaso ignora la clave perfil', () => {
  const traza = JSON.parse(fs.readFileSync(path.join(FIX_REG, 'tienda', 'bueno', 'grabada', 'traza.json'), 'utf8'));
  const actual = {traza, listas: {}};
  const bueno = {traza, listas: {}};
  assert.deepEqual(compararCaso({caso: 'tienda', pantalla: 'grabada', bueno, actual: {...actual, perfil: {x: 1}}}),
    compararCaso({caso: 'tienda', pantalla: 'grabada', bueno, actual}));
});

test('regresion: un fallo al escribir el perfil avisa sin rutas y no cambia la salida', () => {
  const d = copiaTienda();
  const salida = tmp();
  fs.mkdirSync(path.join(salida, 'tienda.grabada.perfil.json')); // un directorio con ese nombre: la escritura lanza
  const base = reg([d, '--caso', 'tienda', '--pantallas', 'grabada']);
  const r = reg([d, '--caso', 'tienda', '--pantallas', 'grabada', '--perfil', salida, '--repeticiones', '1']);
  assert.equal(r.status, base.status, r.stderr);
  assert.ok(r.stderr.includes('perfil no escrito: tienda.grabada.perfil.json'));
  sinRutaPropia(r.stderr);
  assert.equal(r.stdout, base.stdout);
});
