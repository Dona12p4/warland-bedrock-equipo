// Simulador F2, Task 13: `--nuevo <addon>/<interfaz>` crea un menú nuevo sin tocar RP registrados ni addons ajenos.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

const cli = path.resolve('tools/simulador/cli.mjs');
const OVERRIDES = {
  exp: 'tests/fixtures/rps/experiencias', venue: 'tests/fixtures/rps/venue', cajero: 'tests/fixtures/rps/cajero', warland_ui: 'tests/fixtures/rps/warland_ui',
};

const crearTmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'sim-nuevo-'));

function lista(dir, acc = []) {
  if (!fs.existsSync(dir)) return acc;
  for (const e of fs.readdirSync(dir, {withFileTypes: true})) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) lista(p, acc); else acc.push(p);
  }
  return acc.sort();
}

function hashDir(dir) {
  const h = crypto.createHash('sha256');
  for (const f of lista(dir)) { const st = fs.statSync(f); h.update(`${f}\0${st.size}\0${st.mtimeMs}\n`); }
  return h.digest('hex');
}

const gitEstado = () => spawnSync('git', ['status', '--porcelain', '--', '.'], {encoding: 'utf8'}).stdout;

function ejecutar(args, externo) {
  return spawnSync(process.execPath, [cli, ...args], {
    encoding: 'utf8', timeout: 90000,
    env: {...process.env, WARLAND_EXTERNAL_ROOT: externo, WARLAND_SIM_RP_OVERRIDES: JSON.stringify(OVERRIDES)},
  });
}

test('--nuevo crea el menú, lo abre en headless y lo dibuja sin avisos', () => {
  const tmp = crearTmp();
  const externo = fs.mkdtempSync(path.join(tmp, 'externo-'));
  const antesGit = gitEstado();
  const antesExterno = hashDir(externo);
  try {
    const args = ['--nuevo', 'prueba/menu', '--destino', path.join(tmp, 'nuevos'), '--escenarios', path.join(tmp, 'esc'), '--headless'];
    const r = ejecutar(args, externo);
    assert.equal(r.status, 0, r.stderr);
    const base = path.join(tmp, 'nuevos', 'prueba_menu');
    for (const rel of ['menu.ui.json', 'scripts/abrir.js', 'rp/ui/prueba_menu.json', 'rp/ui/_ui_defs.json', 'rp/textures/prueba_menu/fondo.png', 'rp/textures/prueba_menu/fila_reposo.png', 'rp/textures/prueba_menu/volver_pulsado.png']) {
      assert.ok(fs.existsSync(path.join(base, rel)), rel);
    }
    assert.ok(fs.existsSync(path.join(tmp, 'esc', 'prueba_menu.mjs')));
    assert.match(r.stderr, /prueba_menu\.mjs/);
    const traza = JSON.parse(r.stdout);
    assert.equal(traza.dibujos.length, 1);
    assert.equal(traza.dibujos[0].ruta, 'prueba_menu');
    assert.deepEqual(traza.dibujos[0].noSoportados, []);
    assert.deepEqual(traza.dibujos[0].texturasAusentes, []);
    assert.deepEqual(traza.errores, []);
    assert.deepEqual(traza.dibujos[0].botones, [0, 1]);
    assert.ok(traza.dibujos[0].textos.some((t) => String(t).includes('Ver detalle')));

    // Repetir: ya existe, no se sobrescribe.
    const antes = hashDir(tmp);
    const dup = ejecutar(args, externo);
    assert.equal(dup.status, 1);
    assert.match(dup.stderr, /ya existe/);
    assert.equal(hashDir(tmp), antes);
  } finally { fs.rmSync(tmp, {recursive: true, force: true}); }
  assert.equal(gitEstado(), antesGit);
  assert.equal(hashDir(externo), antesExterno);
});

test('--nuevo rechaza ids, namespace largo y addonId del registro sin crear archivos', () => {
  const tmp = crearTmp();
  const externo = fs.mkdtempSync(path.join(tmp, 'externo-'));
  const antes = hashDir(tmp);
  try {
    const comun = ['--destino', path.join(tmp, 'nuevos'), '--escenarios', path.join(tmp, 'esc')];
    const casos = [
      [['--nuevo', 'Prueba/menu'], /id válido/],
      [['--nuevo', 'prueba'], /<addon>\/<interfaz>/],
      [['--nuevo', 'exp/x'], /addonId del registro/],
      [['--nuevo', `${'a'.repeat(32)}/${'b'.repeat(32)}`], /namespace/],
    ];
    for (const [a, patron] of casos) {
      const r = ejecutar([...a, ...comun], externo);
      assert.equal(r.status, 1, `${a.join(' ')}: ${r.stderr}`);
      assert.match(r.stderr, patron);
    }
    assert.equal(hashDir(tmp), antes);
  } finally { fs.rmSync(tmp, {recursive: true, force: true}); }
});

test('--nuevo no escribe dentro de un RP registrado (destino ni escenarios)', () => {
  const tmp = crearTmp();
  const externo = fs.mkdtempSync(path.join(tmp, 'externo-'));
  const rp = 'tests/fixtures/rps/experiencias';
  const antesRp = hashDir(rp);
  const antes = hashDir(tmp);
  const antesGit = gitEstado();
  try {
    const dest = ejecutar(['--nuevo', 'prueba/menu', '--destino', path.join(rp, 'nuevos'), '--escenarios', path.join(tmp, 'esc')], externo);
    assert.equal(dest.status, 1);
    assert.match(dest.stderr, /RP del consumidor exp/);
    const esc = ejecutar(['--nuevo', 'prueba/menu', '--destino', path.join(tmp, 'nuevos'), '--escenarios', path.join(rp, 'esc')], externo);
    assert.equal(esc.status, 1);
    assert.match(esc.stderr, /RP del consumidor exp/);
    assert.equal(hashDir(tmp), antes);
  } finally { fs.rmSync(tmp, {recursive: true, force: true}); }
  assert.equal(hashDir(rp), antesRp);
  assert.equal(gitEstado(), antesGit);
});

test('--nuevo no escribe dentro de una raíz externa de addons', () => {
  const tmp = crearTmp();
  const externo = fs.mkdtempSync(path.join(tmp, 'externo-'));
  fs.mkdirSync(path.join(externo, 'venue'));
  try {
    const r = ejecutar(['--nuevo', 'prueba/menu', '--destino', path.join(externo, 'venue', 'x'), '--escenarios', path.join(tmp, 'esc')], externo);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /raíz externa de addons venue/);
    assert.deepEqual(lista(externo), []);
  } finally { fs.rmSync(tmp, {recursive: true, force: true}); }
});

// --- Atomicidad, protección de RP reales y enlaces (en proceso: no escribe en el repo) ---
const {crearMenuNuevo} = await import(pathToFileURL(path.resolve('tools/simulador/nuevo.mjs')).href);
const {destinoPermitido} = await import(pathToFileURL(path.resolve('tools/simulador/render/recursos.mjs')).href);
const {loadRegistry} = await import(pathToFileURL(path.resolve('tools/router/registry.mjs')).href);

test('un fallo a mitad de la escritura no deja nada en el destino y el reintento funciona', () => {
  const tmp = crearTmp();
  const externo = path.join(tmp, 'externo');
  const opciones = {objetivo: 'prueba/menu', destino: path.join(tmp, 'nuevos'), dirEscenarios: path.join(tmp, 'esc'), externalRoot: externo};
  try {
    // El generador escribe algo y falla (código 1), luego lanza.
    for (const generador of [
      (argv, io) => { io.write(path.join(argv[3], 'ui', 'parcial.json'), 'x'); return 1; },
      (argv, io) => { io.write(path.join(argv[3], 'ui', 'parcial.json'), 'x'); throw new Error('boom'); },
    ]) {
      assert.throws(() => crearMenuNuevo({...opciones, generador}), /generador|boom/);
      assert.deepEqual(lista(tmp), [], 'no queda nada');
      assert.deepEqual(fs.readdirSync(tmp), [], 'ni directorios');
    }
    const r = crearMenuNuevo(opciones);
    assert.ok(fs.existsSync(r.escenario));
    assert.ok(fs.existsSync(path.join(tmp, 'nuevos', 'prueba_menu', 'rp', 'ui', 'prueba_menu.json')));
    assert.deepEqual(fs.readdirSync(path.join(tmp, 'nuevos')), ['prueba_menu'], 'sin directorio de preparación');
  } finally { fs.rmSync(tmp, {recursive: true, force: true}); }
});

test('un override suma protección: el RP real del registro sigue protegido', () => {
  const registro = loadRegistry(path.resolve('registro/consumidores.json'));
  const externalRoot = crearTmp();
  try {
    for (const overrides of [{}, OVERRIDES, {warland_ui: 'tests/fixtures/rps/warland_ui'}]) {
      const real = destinoPermitido('addon/resource_packs/x', {registro, overrides, externalRoot});
      assert.equal(real.ok, false, JSON.stringify(overrides));
    }
    assert.equal(destinoPermitido('tests/fixtures/rps/warland_ui/x', {registro, overrides: OVERRIDES, externalRoot}).ok, false);
  } finally { fs.rmSync(externalRoot, {recursive: true, force: true}); }
});

test('rechaza enlaces (también colgantes) en los destinos finales y destinos bajo un enlace a un RP', () => {
  const tmp = crearTmp();
  const externo = path.join(tmp, 'externo');
  const nuevos = path.join(tmp, 'nuevos');
  const esc = path.join(tmp, 'esc');
  const opciones = {objetivo: 'prueba/menu', destino: nuevos, dirEscenarios: esc, externalRoot: externo, overrides: OVERRIDES};
  const rp = path.resolve('tests/fixtures/rps/experiencias');
  const antesRp = hashDir(rp);
  try {
    fs.mkdirSync(nuevos); fs.mkdirSync(esc);
    // Enlace colgante donde iría el menú.
    fs.symlinkSync(path.join(tmp, 'no_existe'), path.join(nuevos, 'prueba_menu'));
    assert.throws(() => crearMenuNuevo(opciones), /enlace/);
    fs.rmSync(path.join(nuevos, 'prueba_menu'));
    // Enlace del escenario hacia el RP registrado.
    fs.symlinkSync(path.join(rp, 'x.mjs'), path.join(esc, 'prueba_menu.mjs'));
    assert.throws(() => crearMenuNuevo(opciones), /enlace/);
    fs.rmSync(path.join(esc, 'prueba_menu.mjs'));
    // Directorio de destino que es un enlace a un RP.
    fs.rmSync(nuevos, {recursive: true});
    fs.symlinkSync(rp, nuevos);
    assert.throws(() => crearMenuNuevo(opciones), /RP del consumidor exp/);
    fs.rmSync(nuevos);
    assert.deepEqual(fs.readdirSync(esc), []);
  } finally { fs.rmSync(tmp, {recursive: true, force: true}); }
  assert.equal(hashDir(rp), antesRp);
});

test('el --escenarios por defecto también pasa por la regla de destino (sin escribir en el repo)', () => {
  const tmp = crearTmp();
  const antesGit = gitEstado();
  try {
    const comun = {objetivo: 'prueba/menu', destino: path.join(tmp, 'nuevos'), externalRoot: path.join(tmp, 'externo')};
    // Sin overrides: el RP real de warland_ui.
    assert.throws(() => crearMenuNuevo({...comun, dirEscenarios: 'addon/resource_packs/esc'}), /RP del consumidor warland_ui/);
    // Con override: el RP sustituido.
    assert.throws(() => crearMenuNuevo({...comun, dirEscenarios: 'tests/fixtures/rps/venue/esc', overrides: OVERRIDES}), /RP del consumidor venue/);
    assert.deepEqual(fs.readdirSync(tmp), []);
  } finally { fs.rmSync(tmp, {recursive: true, force: true}); }
  assert.equal(gitEstado(), antesGit);
});
