import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

const {serializarRegistro} = await import(pathToFileURL(path.resolve('tools/registro/escribir.mjs')).href);
const fx = path.resolve('tests/fixtures/rps');
const real = fs.readFileSync('registro/consumidores.json', 'utf8');
const hash = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const rpArgs = (exp = `${fx}/experiencias`, ui = path.resolve('addon/resource_packs')) => ['--rp', `exp=${exp}`, '--rp', `venue=${fx}/venue`, '--rp', `cajero=${fx}/cajero`, '--rp', `warland_ui=${ui}`];

function entorno(t, mutar = (d) => d) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wl-registrar-'));
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  const registro = path.join(dir, 'consumidores.json');
  fs.writeFileSync(registro, serializarRegistro(mutar(JSON.parse(real))));
  // Copia del RP de Warland API: su server_form.json es la salida y no cuenta como ajeno.
  fs.cpSync('addon/resource_packs', path.join(dir, 'rp'), {recursive: true});
  const out = path.join(dir, 'rp/ui/server_form.json');
  const run = (...extra) => spawnSync(process.execPath, ['tools/registro/cli.mjs', '--registry', registro, '--out', out, ...extra], {encoding: 'utf8'});
  const rp = (exp) => rpArgs(exp, path.join(dir, 'rp'));
  return {dir, registro, out, run, rp};
}
const sinHogar = (d) => { const e = d.consumers.find((c) => c.addonId === 'exp'); e.interfaces = e.interfaces.filter((i) => i.interfaceId !== 'hogar'); return d; };
const leer = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));

test('el registro real ya está en el formato del serializador', () => {
  assert.equal(serializarRegistro(JSON.parse(real)), real);
});

test('sin exp/hogar: la tabla dice nueva y --escribir lo añade y regenera el enrutador', (t) => {
  const e = entorno(t, sinHogar);
  const tabla = e.run(...e.rp());
  assert.match(tabla.stdout, /journal\s+igual/);
  assert.match(tabla.stdout, /hogar\s+nueva/);
  const w = e.run('--escribir', '--allow-fixtures', ...e.rp());
  assert.equal(w.status, 0, w.stderr);
  const hogar = leer(e.registro).consumers.find((c) => c.addonId === 'exp').interfaces.find((i) => i.interfaceId === 'hogar');
  assert.deepEqual(hogar, {interfaceId: 'hogar', design: {kind: 'namespace', control: 'warland_experiencias_hogar.warland_experiencias_hogar'}, legacyTitlePrefixes: ['Hogar · Catálogo de muebles']});
  assert.match(fs.readFileSync(e.out, 'utf8'), /warland_experiencias_hogar/);
  assert.match(w.stdout, /escrito: /);
  assert.doesNotMatch(w.stdout, /escrito: \//, 'rutas relativas');
});

test('un prefijo registrado de más nunca se borra', (t) => {
  const e = entorno(t, (d) => { d.consumers.find((c) => c.addonId === 'exp').interfaces.find((i) => i.interfaceId === 'journal').legacyTitlePrefixes.push('Diario viejo · '); return d; });
  const w = e.run('--escribir', '--allow-fixtures', ...e.rp());
  assert.equal(w.status, 0, w.stderr);
  const j = leer(e.registro).consumers.find((c) => c.addonId === 'exp').interfaces.find((i) => i.interfaceId === 'journal');
  assert.ok(j.legacyTitlePrefixes.includes('Diario viejo · '));
  assert.ok(j.legacyTitlePrefixes.includes('Cuaderno de pesca · '));
});

test('--escribir dos veces: la segunda no cambia nada', (t) => {
  const e = entorno(t, sinHogar);
  assert.equal(e.run('--escribir', '--allow-fixtures', ...e.rp()).status, 0);
  const h = [hash(e.registro), hash(e.out)];
  const w = e.run('--escribir', '--allow-fixtures', ...e.rp());
  assert.equal(w.status, 0, w.stderr);
  assert.deepEqual([hash(e.registro), hash(e.out)], h);
  assert.match(w.stdout, /sin cambios/);
});

test('con la fixture mezclada --escribir sale con 1 y no escribe', (t) => {
  const e = entorno(t, sinHogar);
  const antes = hash(e.registro);
  const salida = hash(e.out);
  const w = e.run('--escribir', '--allow-fixtures', ...e.rp(`${fx}/experiencias_mezclado`));
  assert.equal(w.status, 1);
  assert.equal(hash(e.registro), antes);
  assert.equal(hash(e.out), salida);
});

const CLI = path.resolve('tools/registro/cli.mjs');
const {rpPathValido} = await import(pathToFileURL(path.resolve('tools/registro/escribir.mjs')).href);
const marcado = (dir, ns, controles, marca = '[WLUI1|nuevo|menu]') => {
  fs.mkdirSync(path.join(dir, 'ui'), {recursive: true});
  fs.writeFileSync(path.join(dir, 'ui/_ui_defs.json'), JSON.stringify({ui_defs: [`ui/${ns}.json`]}));
  const doc = {namespace: ns};
  for (const c of controles) doc[c] = {controls: [{t: {type: 'label', bindings: [{source_property_name: `(#title_text - '${marca}')`}]}}]};
  fs.writeFileSync(path.join(dir, `ui/${ns}.json`), JSON.stringify(doc));
};

// Copia mínima del proyecto (registro y RP de Warland API) para ejecutar con los valores por defecto sin riesgo.
function proyecto(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wl-proyecto-'));
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  fs.mkdirSync(path.join(dir, 'registro'));
  fs.writeFileSync(path.join(dir, 'registro/consumidores.json'), real);
  fs.cpSync('addon/resource_packs', path.join(dir, 'addon/resource_packs'), {recursive: true});
  const reg = path.join(dir, 'registro/consumidores.json');
  const sf = path.join(dir, 'addon/resource_packs/ui/server_form.json');
  const run = (...a) => spawnSync(process.execPath, [CLI, ...a], {encoding: 'utf8', cwd: dir});
  return {dir, reg, sf, run};
}
const base = (p, nuevoRp) => ['--rp', `exp=${fx}/experiencias`, '--rp', `venue=${fx}/venue`, '--rp', `cajero=${fx}/cajero`, '--rp', `warland_ui=${p.dir}/addon/resource_packs`, ...(nuevoRp ? ['--rp', `nuevo=${nuevoRp}`] : [])];

test('--rp de un addon nuevo con una marca lo registra con contractVersion 1 y un rpPath admitido', (t) => {
  const p = proyecto(t);
  marcado(path.join(p.dir, 'rp_nuevo'), 'nuevo_menu', ['menu']);
  const args = [...base(p, 'rp_nuevo'), '--allow-fixtures'];
  assert.match(p.run(...args).stdout, /menu\s+nueva/);
  const w = p.run('--escribir', ...args);
  assert.equal(w.status, 0, w.stderr);
  const c = leer(p.reg).consumers.find((x) => x.addonId === 'nuevo');
  assert.equal(c.contractVersion, 1);
  assert.equal(c.rpPath, 'rp_nuevo');
  assert.ok(rpPathValido(c.rpPath));
  assert.deepEqual(c.interfaces.map((i) => i.interfaceId), ['menu']);
});

test('un RP nuevo fuera de warland_api y de la raíz externa da error y no escribe', (t) => {
  const p = proyecto(t);
  const fuera = fs.mkdtempSync(path.join(os.tmpdir(), 'wl-fuera-'));
  t.after(() => fs.rmSync(fuera, {recursive: true, force: true}));
  marcado(fuera, 'nuevo_menu', ['menu']);
  const antes = [hash(p.reg), hash(p.sf)];
  const w = p.run('--escribir', ...base(p, fuera), '--allow-fixtures');
  assert.equal(w.status, 1);
  assert.match(w.stderr, /no se puede registrar/);
  assert.deepEqual([hash(p.reg), hash(p.sf)], antes);
});

test('un RP nuevo bajo la raíz externa se registra como ../<ruta>', (t) => {
  const p = proyecto(t);
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'wl-raiz-'));
  t.after(() => fs.rmSync(raiz, {recursive: true, force: true}));
  marcado(path.join(raiz, 'hermano/rp'), 'nuevo_menu', ['menu']);
  const w = p.run('--escribir', ...base(p, path.join(raiz, 'hermano/rp')), '--external-root', raiz, '--allow-fixtures');
  assert.equal(w.status, 0, w.stderr);
  assert.equal(leer(p.reg).consumers.find((x) => x.addonId === 'nuevo').rpPath, '../hermano/rp');
});

test('un addon por --rp sin marcas no escribe ningún consumidor vacío', (t) => {
  const p = proyecto(t);
  fs.mkdirSync(path.join(p.dir, 'rp_vacio/ui'), {recursive: true});
  const w = p.run('--escribir', ...base(p, 'rp_vacio'), '--allow-fixtures');
  assert.equal(w.status, 0, w.stderr);
  assert.ok(!leer(p.reg).consumers.some((x) => x.addonId === 'nuevo'));
  assert.equal(fs.readFileSync(p.reg, 'utf8'), real);
});

test('un sin_registrar sin control deducible bloquea --escribir y nombra la interfaz', (t) => {
  const p = proyecto(t);
  marcado(path.join(p.dir, 'rp_nuevo'), 'nuevo_menu', ['uno', 'otro']);
  const antes = [hash(p.reg), hash(p.sf)];
  const w = p.run('--escribir', ...base(p, 'rp_nuevo'), '--allow-fixtures');
  assert.equal(w.status, 1);
  assert.match(w.stderr, /nuevo\/menu/);
  assert.match(w.stderr, /no se pudo deducir el control/);
  assert.deepEqual([hash(p.reg), hash(p.sf)], antes);
});

test('con RP de fixtures y sin --allow-fixtures se niega a escribir el enrutador real', (t) => {
  const p = proyecto(t);
  const antes = [hash(p.reg), hash(p.sf)];
  const w = p.run('--escribir', '--registry', p.reg, ...base(p));
  assert.equal(w.status, 1);
  assert.match(w.stderr, /allow-fixtures/);
  assert.deepEqual([hash(p.reg), hash(p.sf)], antes);
});

test('con RP de fixtures y sin --allow-fixtures se niega a escribir el registro real aunque --out sea otro', (t) => {
  const p = proyecto(t);
  const antes = [hash(p.reg), hash(p.sf)];
  const out = path.join(p.dir, 'otro/ui/server_form.json');
  const w = p.run('--escribir', '--out', out, ...base(p));
  assert.equal(w.status, 1);
  assert.match(w.stderr, /allow-fixtures/);
  assert.deepEqual([hash(p.reg), hash(p.sf)], antes);
  assert.ok(!fs.existsSync(out));
});

test('--escribir con RP de fixtures bajo addon/ exige --allow-fixtures', (t) => {
  const e = entorno(t);
  const out = path.resolve('addon/resource_packs/ui/server_form.json');
  const antes = hash(out);
  const r = spawnSync(process.execPath, ['tools/registro/cli.mjs', '--registry', e.registro, '--escribir', ...e.rp()], {encoding: 'utf8'});
  assert.equal(r.status, 1);
  assert.match(r.stderr, /allow-fixtures/);
  assert.equal(hash(out), antes);
});

test('un literal ajeno en una interfaz existente sale como propuesto: --comprobar da aviso y --escribir no toca el registro', (t) => {
  const p = proyecto(t);
  const demo = path.join(p.dir, 'addon/resource_packs/ui/warland_ui_demo.json');
  const texto = fs.readFileSync(demo, 'utf8');
  assert.ok(texto.includes("- 'WLUI-SONDA ')"));
  fs.writeFileSync(demo, texto.replace("- 'WLUI-SONDA ')", "- 'WLUI-SONDA ' - 'Tienda · Ofertas')"));
  const args = base(p);
  const c = p.run('--comprobar', ...args);
  assert.equal(c.status, 0, c.stderr);
  assert.match(c.stderr, /Tienda · Ofertas/);
  const tabla = p.run(...args);
  assert.match(tabla.stdout, /demo\s+igual\s.*propuestos.*"Tienda · Ofertas"/);
  const antes = hash(p.reg);
  const w = p.run('--escribir', '--allow-fixtures', ...args);
  assert.equal(w.status, 0, w.stderr);
  assert.equal(hash(p.reg), antes);
  assert.ok(!fs.readFileSync(p.reg, 'utf8').includes('Tienda'));
});

test('--registry explícito hacia el registro real también exige --allow-fixtures con RP de fixtures', (t) => {
  const p = proyecto(t);
  const antes = [hash(p.reg), hash(p.sf)];
  const out = path.join(p.dir, 'otro/ui/server_form.json');
  const w = p.run('--escribir', '--registry', 'registro/consumidores.json', '--out', out, ...base(p));
  assert.equal(w.status, 1);
  assert.match(w.stderr, /allow-fixtures/);
  assert.deepEqual([hash(p.reg), hash(p.sf)], antes);
  assert.ok(!fs.existsSync(out));
});

test('tras un --escribir con éxito, la entrada inline de venue y la legacyFactory de cajero quedan idénticas', (t) => {
  const p = proyecto(t);
  fs.writeFileSync(p.reg, serializarRegistro(sinHogar(JSON.parse(real))));
  const entradas = (f) => ['venue', 'cajero'].map((id) => leer(f).consumers.find((c) => c.addonId === id));
  const antes = entradas(p.reg);
  const w = p.run('--escribir', '--allow-fixtures', ...base(p));
  assert.equal(w.status, 0, w.stderr);
  assert.match(w.stdout, /escrito: /);
  assert.deepEqual(entradas(p.reg), antes);
});
