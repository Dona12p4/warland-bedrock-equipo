// Regresiones, Task 5: CLI `npm run regresion` (hijo por caso y pantalla, comparación y aprobación).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

const {entornoDelHijo, ENTORNO_EXTERNO} = await import(pathToFileURL(path.resolve('tools/simulador/regresion/entorno_hijo.mjs')).href);
const temporales = [];
test.after(() => { for (const d of temporales) fs.rmSync(d, {recursive: true, force: true}); });

const registro = pathToFileURL(path.resolve('tools/simulador/node_registro.mjs')).href;
const FIX = path.resolve('tests/fixtures/sim/regresion');
const INEXISTENTE = path.join(os.tmpdir(), 'wl-regresion-casos-no-existe');
const LIMPIO = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('WARLAND_')));

function cli(args, {env = LIMPIO} = {}) {
  const r = spawnSync(process.execPath, ['--import', registro, 'tools/simulador/regresion/cli.mjs', ...args], {encoding: 'utf8', cwd: process.cwd(), env, timeout: 300000});
  return {status: r.status, out: r.stdout, err: r.stderr};
}
const temporal = (todos = false) => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'wl-regr-'));
  temporales.push(d);
  if (todos) fs.cpSync(FIX, d, {recursive: true}); else fs.cpSync(path.join(FIX, 'tienda'), path.join(d, 'tienda'), {recursive: true});
  return d;
};
const arbol = (d, rel = '') => fs.readdirSync(path.join(d, rel), {withFileTypes: true}).sort((a, b) => (a.name < b.name ? -1 : 1))
  .flatMap((e) => (e.isDirectory() ? arbol(d, path.join(rel, e.name)) : [`${path.join(rel, e.name)}\n${fs.readFileSync(path.join(d, rel, e.name)).toString('base64')}`]));
const leer = (d, ...r) => fs.readFileSync(path.join(d, ...r), 'utf8');
const editar = (d, r, de, a) => { const p = path.join(d, ...r); const t = fs.readFileSync(p, 'utf8'); assert.ok(t.includes(de), de); fs.writeFileSync(p, t.replace(de, a)); };
function aprobado() {
  const d = temporal();
  fs.rmSync(path.join(d, 'tienda', 'bueno'), {recursive: true, force: true});
  const r = cli([d, '--aprobar']);
  assert.equal(r.status, 0, r.err);
  return d;
}

test('aprobar, repetir y comprobar sin escribir', () => {
  const d = temporal();
  fs.rmSync(path.join(d, 'tienda', 'bueno'), {recursive: true, force: true});
  const a = cli([d, '--aprobar']);
  assert.equal(a.status, 0, a.err);
  assert.match(a.out, /tienda · grabada · aprobado \(8 cambios\)/);
  assert.match(a.out, /tienda · movil · aprobado \(8 cambios\)/);
  const nombres = fs.readdirSync(path.join(d, 'tienda', 'bueno', 'movil')).sort();
  assert.deepEqual(nombres, ['inicial.lista.json', ...[0, 1, 2, 3, 4, 5].map((i) => `paso-000${i}.lista.json`), 'traza.json']);
  const antes = arbol(d);
  const b = cli([d, '--aprobar']);
  assert.equal(b.status, 0);
  assert.match(b.out, /tienda · grabada · sin cambios/);
  assert.match(b.out, /tienda · movil · sin cambios/);
  const c = cli([d]);
  assert.equal(c.status, 0, c.err);
  assert.match(c.out, /tienda · grabada · igual \(7 pasos\)/);
  assert.match(c.out, /tienda · movil · igual \(7 pasos\)/);
  assert.match(c.out, /Resumen: 1 casos, 2 pantallas, 14 pasos comparados, 14 iguales, 0 distintos, 0 no reproducibles, 0 no comparables/);
  assert.deepEqual(arbol(d), antes);
  // Informe determinista y sin rutas.
  const c2 = cli([d]);
  assert.equal(c2.out, c.out);
  for (const ruta of [d, os.homedir(), process.cwd(), os.tmpdir()]) assert.ok(!c.out.includes(ruta));
  // --aprobar con una pantalla solo toca esa.
  fs.rmSync(path.join(d, 'tienda', 'bueno'), {recursive: true});
  assert.equal(cli([d, '--aprobar', '--pantallas', 'movil']).status, 0);
  assert.deepEqual(fs.readdirSync(path.join(d, 'tienda', 'bueno')), ['movil']);
});

test('--aprobar restaura lo cambiado y borra lo huérfano', () => {
  const d = aprobado();
  const base = arbol(d);
  editar(d, ['tienda', 'bueno', 'grabada', 'paso-0001.lista.json'], '"left":"1005px"', '"left":"1010px"');
  fs.writeFileSync(path.join(d, 'tienda', 'bueno', 'grabada', 'paso-0099.lista.json'), '[]\n');
  const r = cli([d, '--aprobar']);
  assert.match(r.out, /tienda · grabada · aprobado \(2 cambios\)/);
  assert.deepEqual(arbol(d), base);
});

test('bueno alterado: diferencias con salida 2', () => {
  let d = aprobado();
  editar(d, ['tienda', 'bueno', 'grabada', 'traza.json'], '"causa": "ok"', '"causa": "tapado"');
  let r = cli([d]);
  assert.equal(r.status, 2);
  assert.match(r.out, /tienda · grabada · distinto \(1 diferencias\)/);
  assert.match(r.out, /^  paso 0 · resultado\.causa: "tapado" → "ok"$/m);
  d = aprobado();
  editar(d, ['tienda', 'bueno', 'grabada', 'paso-0001.lista.json'], '"left":"1005px"', '"left":"1010px"');
  r = cli([d]);
  assert.equal(r.status, 2);
  assert.match(r.out, /^  lista paso 1 · lista\[0\] cuerpo · estilo\.left: "1010px" → "1005px"$/m);
  d = aprobado();
  editar(d, ['tienda', 'bueno', 'grabada', 'paso-0001.lista.json'], 'pulsado: 3', 'pulsado: 4');
  assert.equal(cli([d]).status, 2);
});

test('sin bueno, bueno incompleto y entorno distinto', () => {
  let d = aprobado();
  fs.rmSync(path.join(d, 'tienda', 'bueno', 'movil'), {recursive: true});
  let r = cli([d]);
  assert.equal(r.status, 2);
  assert.match(r.out, /tienda · movil · sin resultado aprobado/);
  d = aprobado();
  fs.rmSync(path.join(d, 'tienda', 'bueno', 'grabada', 'traza.json'));
  r = cli([d]);
  assert.equal(r.status, 3);
  assert.match(r.out, /tienda · grabada · no comparable/);
  assert.match(r.out, /^  bueno incompleto: falta traza\.json$/m);
  d = aprobado();
  editar(d, ['tienda', 'bueno', 'movil', 'traza.json'], '"vanilla": false', '"vanilla": true');
  r = cli([d]);
  assert.equal(r.status, 3);
  assert.match(r.out, /^  entorno: /m);
  editar(d, ['tienda', 'bueno', 'grabada', 'traza.json'], '"causa": "ok"', '"causa": "tapado"');
  assert.equal(cli([d]).status, 2);
});

test('entorno hostil en el padre no cambia la salida hermética', () => {
  const d = aprobado();
  const limpio = cli([d]);
  const sucio = cli([d], {env: {...LIMPIO, WARLAND_BEDROCK_VERSION_DIR: INEXISTENTE, WARLAND_SIM_RP_OVERRIDES: JSON.stringify({regr: INEXISTENTE}), WARLAND_EXTERNAL_ROOT: INEXISTENTE}});
  assert.equal(sucio.status, 0, sucio.err);
  assert.equal(sucio.out, limpio.out);
});

test('el padre quita las variables externas solo en casos herméticos', () => {
  const sucio = {PATH: 'x', ...Object.fromEntries(ENTORNO_EXTERNO.map((v) => [v, 'y']))};
  assert.deepEqual(entornoDelHijo(sucio, true), {PATH: 'x'});
  assert.deepEqual(entornoDelHijo(sucio, false), sucio);
});

test('bueno con JSON corrupto: no comparable, bueno incompleto', () => {
  const d = aprobado();
  fs.writeFileSync(path.join(d, 'tienda', 'bueno', 'movil', 'paso-0001.lista.json'), '{no es json');
  const r = cli([d]);
  assert.equal(r.status, 3, r.err);
  assert.match(r.out, /^  bueno incompleto: falta paso-0001\.lista\.json$/m);
});

test('caso sin registro.json: no hermético', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'wl-regr-nh-'));
  temporales.push(d);
  fs.mkdirSync(path.join(d, 'basico'));
  fs.copyFileSync('tests/fixtures/sim/recorrido/basico.json', path.join(d, 'basico', 'recorrido.json'));
  const OV = {exp: 'tests/fixtures/rps/experiencias', venue: 'tests/fixtures/rps/venue', cajero: 'tests/fixtures/rps/cajero', warland_ui: 'tests/fixtures/rps/warland_ui'};
  const env = {...LIMPIO, WARLAND_SIM_RP_OVERRIDES: JSON.stringify(OV)};
  const esc = ['--escenarios', 'tests/fixtures/sim/scroll/escenarios'];
  assert.equal(cli([d, ...esc, '--aprobar'], {env}).status, 0);
  assert.match(leer(d, 'basico', 'bueno', 'grabada', 'traza.json'), /"hermetico": false/);
  assert.equal(cli([d, ...esc], {env}).status, 0);
  const r = cli([d], {env});
  assert.equal(r.status, 1);
  assert.equal(r.out, '');
});

test('selección de pantallas y casos', () => {
  const d = aprobado();
  const m = cli([d, '--pantallas', 'movil']);
  assert.match(m.out, /tienda · movil/);
  assert.ok(!m.out.includes('grabada'));
  fs.cpSync(path.join(d, 'tienda'), path.join(d, 'otra'), {recursive: true});
  const ambos = cli([d]);
  assert.match(ambos.out, /^otra · grabada/m);
  const solo = cli([d, '--caso', 'tienda']);
  assert.match(solo.out, /^tienda · grabada/m);
  assert.ok(!solo.out.includes('otra'));
  assert.match(solo.out, /Resumen: 1 casos, 2 pantallas/);
});

test('entradas inválidas: código 1, stdout vacío, stderr sin rutas', () => {
  const d = temporal();
  const vacia = fs.mkdtempSync(path.join(os.tmpdir(), 'wl-regr-vacia-'));
  temporales.push(vacia);
  const v2 = temporal();
  editar(v2, ['tienda', 'recorrido.json'], '"version": 1', '"version": 2');
  const sinEsc = temporal();
  editar(sinEsc, ['tienda', 'recorrido.json'], '"escenario": "tienda"', '"escenario": "nada"');
  fs.rmSync(path.join(sinEsc, 'tienda', 'escenarios'), {recursive: true});
  const casos = [[[path.join(d, 'nada')], /no existe la carpeta/], [[vacia], /no tiene casos/], [[d, '--caso', 'inventado'], /caso desconocido: inventado/], [[d, '--pantallas', 'lunar'], /pantalla desconocida: lunar/],
    [[d, '--hermetico'], /desconocido/], [[d, 'sobra'], /sobra/], [[v2], /^tienda: versión de recorrido no soportada: 2$/m], [[sinEsc], /^tienda: /m], [[], /uso/]];
  for (const [args, patron] of casos) {
    const r = cli(args);
    assert.equal(r.status, 1, `${args.join(' ')}: ${r.err}`);
    assert.equal(r.out, '');
    assert.match(r.err, patron);
    for (const ruta of [d, v2, sinEsc, vacia, os.homedir(), process.cwd(), os.tmpdir()]) assert.ok(!r.err.includes(ruta), r.err);
  }
});

test('error del addon: hijo sale 0, traza con errores y frente al bueno limpio da 2', () => {
  const d = aprobado();
  const bueno = path.join(d, 'tienda', 'bueno');
  const buenoLimpio = arbol(bueno);
  editar(d, ['tienda', 'escenarios', 'tienda.mjs'], '{ pulsado = r.selection; mostrar(); }', "{ pulsado = r.selection; if (pulsado === 1) throw new Error('boom'); mostrar(); }");
  fs.writeFileSync(path.join(d, 'tienda', 'recorrido.json'), JSON.stringify({version: 1, escenario: 'tienda', pantalla: {preset: 'pc-1080p', escalaGui: 3}, pasos: [
    {tipo: 'clic', tick: 5, x: 365, y: 248, objetivo: {indice: 1}}, {tipo: 'cerrar', tick: 8}]}));
  const r = cli([d, '--pantallas', 'grabada']);
  assert.equal(r.status, 2, r.err);
  assert.match(r.out, /^  errores\[0\]: \(ausente\) → "tienda: boom"$/m);
  assert.deepEqual(arbol(bueno), buenoLimpio); // sin --aprobar no se toca el bueno
  assert.equal(cli([d, '--aprobar', '--pantallas', 'grabada']).status, 0);
  const t = JSON.parse(leer(d, 'tienda', 'bueno', 'grabada', 'traza.json'));
  assert.deepEqual(t.errores, ['tienda: boom']);
  assert.deepEqual(t.pasos[0].nuevos.log, [{tipo: 'error', tick: 6, texto: 'tienda: boom'}]);
  assert.equal(t.pasos[0].formulario, null);
  assert.equal(t.pasos[0].resumen, null);
  assert.deepEqual(t.pasos[1].resultado, {cerrado: false});
  assert.deepEqual(fs.readdirSync(path.join(bueno, 'grabada')).sort(), ['inicial.lista.json', 'traza.json']);
  assert.equal(cli([d, '--pantallas', 'grabada']).status, 0);
});

test('npm run regresion sobre los fixtures termina en 0', () => {
  const antes = arbol(FIX);
  const r = spawnSync('npm', ['run', '--silent', 'regresion', '--', 'tests/fixtures/sim/regresion'], {encoding: 'utf8', cwd: process.cwd(), env: LIMPIO, timeout: 300000});
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Resumen: 5 casos, 10 pantallas, \d+ pasos comparados, \d+ iguales, 0 distintos, 0 no reproducibles, 0 no comparables/);
  assert.deepEqual(arbol(FIX), antes);
});

const CASOS = ['tienda', 'misiones', 'bestiario', 'cosmeticos', 'sonidos'];
const archivos = (d) => fs.readdirSync(d, {withFileTypes: true}).flatMap((e) => (e.isDirectory() ? archivos(path.join(d, e.name)) : [path.join(d, e.name)]));
const bytes = (d) => archivos(d).reduce((s, f) => s + fs.statSync(f).size, 0);

test('cada caso: 3-6 pasos (tienda 7), menos de 256 KiB y sin rutas ni contenido ajeno', () => {
  for (const c of CASOS) {
    const pasos = JSON.parse(leer(FIX, c, 'recorrido.json')).pasos.length;
    if (c === 'tienda') assert.equal(pasos, 7); else assert.ok(pasos >= 3 && pasos <= 6, `${c}: ${pasos}`);
    assert.ok(bytes(path.join(FIX, c)) < 256 * 1024, c);
    assert.ok(fs.existsSync(path.join(FIX, c, 'registro.json')), c);
  }
  for (const f of archivos(FIX).filter((x) => !/\.(png|ogg)$/.test(x))) {
    const t = fs.readFileSync(f, 'utf8');
    for (const malo of ['/home', '/var/', '/tmp', '/Users', 'Mojang', 'vanilla/']) assert.ok(!t.includes(malo), `${path.relative(FIX, f)}: ${malo}`);
    assert.ok(!/[\w.]+@[\w-]+\.(com|org|net|es)\b/.test(t), path.relative(FIX, f));
  }
});

test('bestiario avisa de la textura ausente, sonidos lista el sonido y misiones usa scroll_touch en móvil', () => {
  for (const p of ['grabada', 'movil']) assert.ok(leer(FIX, 'bestiario', 'bueno', p, 'inicial.lista.json').includes('textura no disponible: textures/regr/no_existe'), p);
  for (const p of ['grabada', 'movil']) assert.equal((leer(FIX, 'sonidos', 'bueno', p, 'inicial.lista.json').match(/"sonido":/g) ?? []).length, 4, p);
  for (const p of ['grabada', 'movil']) {
    const pasos = JSON.parse(leer(FIX, 'sonidos', 'bueno', p, 'traza.json')).pasos;
    assert.deepEqual([pasos[0].nuevos.sonidos.length, pasos[1].nuevos.sonidos.length], [2, 1], p);
    assert.equal(pasos[0].nuevos.sonidos[1].fuente, 'script');
  }
  const m = leer(FIX, 'misiones', 'bueno', 'movil', 'paso-0001.lista.json');
  assert.ok(m.includes('scroll_touch') && !m.includes('scroll_mouse'));
  assert.ok(leer(FIX, 'misiones', 'bueno', 'grabada', 'paso-0001.lista.json').includes('scroll_mouse'));
});

test('--aprobar sobre una copia temporal de los casos nuevos y segunda pasada 0', () => {
  const d = temporal(true);
  const antes = arbol(d);
  const a = cli([d, '--aprobar']);
  assert.equal(a.status, 0, a.err);
  assert.match(a.out, /misiones · movil · sin cambios/);
  assert.deepEqual(arbol(d), antes);
  assert.equal(cli([d]).status, 0);
});

test('una lista solo en la actual o solo en el bueno es diferencia (2), no bueno incompleto', () => {
  const d = temporal();
  const esc = path.join(d, 'tienda', 'escenarios', 'tienda.mjs');
  const original = fs.readFileSync(esc, 'utf8');
  editar(d, ['tienda', 'escenarios', 'tienda.mjs'], 'pulsado = r.selection; mostrar();', 'pulsado = r.selection; if (r.selection !== 0) mostrar();');
  fs.rmSync(path.join(d, 'tienda', 'bueno'), {recursive: true});
  assert.equal(cli([d, '--aprobar', '--pantallas', 'grabada']).status, 0);
  fs.writeFileSync(esc, original);
  const r = cli([d, '--pantallas', 'grabada']);
  assert.equal(r.status, 2, r.out);
  assert.match(r.out, /^  lista paso 0 · solo en la actual$/m);
  assert.ok(!r.out.includes('bueno incompleto'));
  // Al revés: el bueno original tiene la lista y la actual ya no.
  const al = temporal();
  editar(al, ['tienda', 'escenarios', 'tienda.mjs'], 'pulsado = r.selection; mostrar();', 'pulsado = r.selection; if (r.selection !== 0) mostrar();');
  const r2 = cli([al, '--pantallas', 'grabada']);
  assert.equal(r2.status, 2, r2.out);
  assert.match(r2.out, /^  lista paso 0 · solo en el bueno$/m);
});

test('la CLI funciona desde otro cwd', () => {
  const d = temporal();
  const r = spawnSync(process.execPath, ['--import', registro, path.resolve('tools/simulador/regresion/cli.mjs'), path.relative(os.tmpdir(), d)], {encoding: 'utf8', cwd: os.tmpdir(), env: LIMPIO, timeout: 300000});
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /tienda · grabada · igual/);
});
