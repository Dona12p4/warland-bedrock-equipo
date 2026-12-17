import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

const {comprobarRegistro} = await import(pathToFileURL(path.resolve('tools/registro/comprobar.mjs')).href);
const {resolveRps} = await import(pathToFileURL(path.resolve('tools/router/cli.mjs')).href);
const fx = path.resolve('tests/fixtures/rps');
const registro = () => JSON.parse(fs.readFileSync('registro/consumidores.json', 'utf8'));
const rpsFixtures = (over = {}) => ({
  exp: `${fx}/experiencias`, venue: `${fx}/venue`, cajero: `${fx}/cajero`, warland_ui: path.resolve('addon/resource_packs'), ...over,
});
const tipos = (r) => r.errores.map((e) => e.tipo);

test('el registro real concuerda con las fixtures y avisa del inline de venue', () => {
  const r = comprobarRegistro(registro(), rpsFixtures());
  assert.deepEqual(r.errores, []);
  assert.ok(r.avisos.some((a) => a.includes('venue/agenda')));
});

test('la fixture mezclada da pantalla_ajena con el catálogo dentro del cuaderno', () => {
  const r = comprobarRegistro(registro(), rpsFixtures({exp: `${fx}/experiencias_mezclado`}));
  const e = r.errores.filter((x) => x.tipo === 'pantalla_ajena');
  assert.equal(e.length, 1);
  assert.equal(e[0].literal, 'Hogar · Catálogo de muebles');
  assert.equal(e[0].archivo, 'ui/warland_experiencias_cuaderno.json');
  assert.match(e[0].mensaje, /ui\/warland_experiencias_cuaderno\.json/);
  assert.match(e[0].mensaje, /Hogar · Catálogo de muebles/);
});

test('una marca sin entrada en el registro da sin_registrar', () => {
  const reg = registro();
  reg.consumers.find((c) => c.addonId === 'exp').interfaces = reg.consumers.find((c) => c.addonId === 'exp').interfaces.filter((i) => i.interfaceId !== 'hogar');
  const r = comprobarRegistro(reg, rpsFixtures());
  const e = r.errores.filter((x) => x.tipo === 'sin_registrar');
  assert.equal(e.length, 1);
  assert.equal(e[0].interfaceId, 'hogar');
});

test('un control que no existe da control_inexistente', () => {
  const reg = registro();
  reg.consumers.find((c) => c.addonId === 'exp').interfaces.find((i) => i.interfaceId === 'hogar').design.control = 'warland_experiencias_hogar.no_existe';
  const r = comprobarRegistro(reg, rpsFixtures());
  assert.deepEqual(tipos(r), ['control_inexistente']);
  assert.equal(r.errores[0].interfaceId, 'hogar');
});

function rpTemporal(archivos) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wl-comprobar-'));
  fs.mkdirSync(path.join(dir, 'ui'));
  fs.writeFileSync(path.join(dir, 'ui/_ui_defs.json'), JSON.stringify({ui_defs: Object.keys(archivos).map((n) => `ui/${n}`)}));
  for (const [n, doc] of Object.entries(archivos)) fs.writeFileSync(path.join(dir, 'ui', n), JSON.stringify(doc));
  return dir;
}
const pantalla = (ns, marcas) => ({
  namespace: ns,
  [ns]: {controls: [{t: {type: 'label', bindings: [{source_property_name: marcas.map((m) => `(#title_text - '${m}')`).join(' + ')}]}}]},
});

test('un archivo con dos marcas distintas da mezcla', (t) => {
  const dir = rpTemporal({'a.json': pantalla('wl_a', ['[WLUI1|exp|journal]', '[WLUI1|exp|hogar]'])});
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  const r = comprobarRegistro(registro(), rpsFixtures({exp: dir}));
  const e = r.errores.filter((x) => x.tipo === 'mezcla');
  assert.equal(e.length, 1);
  assert.equal(e[0].archivo, 'ui/a.json');
});

test('una marca de otro addon en el RP de exp da addon_ajeno', (t) => {
  const dir = rpTemporal({'a.json': pantalla('wl_a', ['[WLUI1|venue|x]'])});
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  const r = comprobarRegistro(registro(), rpsFixtures({exp: dir}));
  const e = r.errores.filter((x) => x.tipo === 'addon_ajeno');
  assert.equal(e.length, 1);
  assert.equal(e[0].interfaceId, 'x');
  assert.ok(!tipos(r).includes('sin_registrar'));
});

test('un JSON mal formado es un error de lectura que nombra el archivo', (t) => {
  const dir = rpTemporal({});
  fs.writeFileSync(path.join(dir, 'ui/roto.json'), '{ // no\n');
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  const r = comprobarRegistro(registro(), rpsFixtures({exp: dir}));
  const e = r.errores.filter((x) => x.tipo === 'lectura');
  assert.equal(e.length, 1);
  assert.match(e[0].mensaje, /ui\/roto\.json/);
});

const EXTERNAL = process.env.WARLAND_EXTERNAL_ROOT;
test('el registro real concuerda con los RP reales', (t) => {
  if (!EXTERNAL) {
    console.warn('AVISO: sin WARLAND_EXTERNAL_ROOT; se omite la comprobación contra los RP reales');
    t.skip('sin WARLAND_EXTERNAL_ROOT');
    return;
  }
  const reg = registro();
  const rps = resolveRps(reg, {cwd: process.cwd(), externalRoot: EXTERNAL});
  assert.deepEqual(comprobarRegistro(reg, rps).errores, []);
});

const cli = (...args) => spawnSync(process.execPath, ['tools/registro/cli.mjs', '--comprobar', ...args], {encoding: 'utf8'});
const rpArgs = (exp) => ['--rp', `exp=${exp}`, '--rp', `venue=${fx}/venue`, '--rp', `cajero=${fx}/cajero`];

test('la CLI sale con 0 sobre las fixtures y con 1 sobre la mezclada', () => {
  assert.equal(cli(...rpArgs(`${fx}/experiencias`)).status, 0);
  const r = cli(...rpArgs(`${fx}/experiencias_mezclado`));
  assert.equal(r.status, 1);
  assert.match(r.stderr, /Hogar · Catálogo de muebles/);
});

test('un RP inexistente da un solo error rp_ausente con la pista de la raíz externa', () => {
  const reg = registro();
  reg.consumers.find((c) => c.addonId === 'exp').rpPath = '../no_existe/addon/RP';
  const r = comprobarRegistro(reg, rpsFixtures({exp: path.join(os.tmpdir(), 'wl-no-existe-xyz')}));
  const e = r.errores.filter((x) => x.addonId === 'exp');
  assert.equal(e.length, 1);
  assert.equal(e[0].tipo, 'rp_ausente');
  assert.match(e[0].mensaje, /WARLAND_EXTERNAL_ROOT/);
  assert.match(e[0].mensaje, /\.\.\/no_existe\/addon\/RP/);
  assert.ok(!tipos(r).includes('control_inexistente'));
});

test('un RP inexistente de un addon solo inline o legacyFactory no falla', () => {
  const r = comprobarRegistro(registro(), rpsFixtures({venue: '/nada/venue', cajero: '/nada/cajero'}));
  assert.deepEqual(r.errores, []);
});

test('un literal inesperado en una interfaz sin legacyTitlePrefixes es solo aviso', (t) => {
  const dir = rpTemporal({'d.json': pantalla('warland_ui_demo', ['[WLUI1|warland_ui|demo]', 'Demo · Sub'])});
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  const r = comprobarRegistro(registro(), rpsFixtures({warland_ui: dir}));
  assert.deepEqual(r.errores.filter((x) => x.tipo === 'pantalla_ajena'), []);
  assert.equal(r.avisos.filter((a) => a.includes('Demo · Sub') && a.includes('ui/d.json')).length, 1);
});

test('un control que existe pero cuyo archivo no está en _ui_defs.json da control_inexistente', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wl-comprobar-'));
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  fs.cpSync(`${fx}/experiencias`, dir, {recursive: true});
  const defs = path.join(dir, 'ui/_ui_defs.json');
  const d = JSON.parse(fs.readFileSync(defs, 'utf8'));
  d.ui_defs = d.ui_defs.filter((f) => !f.includes('hogar'));
  fs.writeFileSync(defs, JSON.stringify(d));
  const r = comprobarRegistro(registro(), rpsFixtures({exp: dir}));
  const e = r.errores.filter((x) => x.tipo === 'control_inexistente');
  assert.equal(e.length, 1);
  assert.equal(e[0].interfaceId, 'hogar');
  assert.match(e[0].mensaje, /_ui_defs\.json/);
});
