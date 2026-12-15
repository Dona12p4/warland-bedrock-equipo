import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const load = (p) => import(pathToFileURL(path.resolve(p)).href);
const {main} = await load('tools/ui/cli.mjs');

const FIXTURES = path.resolve('tests/fixtures/ui');
const COMPLETO = path.join(FIXTURES, 'completo.ui.json');
const OTRO = path.join(FIXTURES, 'otro_ns.ui.json');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'wlui-ui-cli-'));

function run(args, cwd = path.resolve('.')) {
  let out = '';
  let err = '';
  const origOut = process.stdout.write;
  const origErr = process.stderr.write;
  process.stdout.write = (s) => { out += s; return true; };
  process.stderr.write = (s) => { err += s; return true; };
  try {
    return {code: main(args, {cwd}), out, err};
  } finally {
    process.stdout.write = origOut;
    process.stderr.write = origErr;
  }
}
/** Lista de archivos (relativa) bajo `dir`. */
const tree = (dir) => fs.readdirSync(dir, {recursive: true}).filter((f) => fs.statSync(path.join(dir, f)).isFile()).map((f) => f.split(path.sep).join('/')).sort();

test('escribe <rp>/ui/<ns>.json y añade la entrada a _ui_defs.json sin tocar las existentes', () => {
  const rp = tmp();
  fs.mkdirSync(path.join(rp, 'ui'));
  fs.writeFileSync(path.join(rp, 'ui/_ui_defs.json'), JSON.stringify({ui_defs: ['ui/ajeno.json', 'ui/otro.json']}, null, 2));
  const r = run(['--spec', COMPLETO, '--rp', rp]);
  assert.equal(r.code, 0, r.err);
  const doc = JSON.parse(fs.readFileSync(path.join(rp, 'ui/prueba_libro.json'), 'utf8'));
  assert.equal(doc.namespace, 'prueba_libro');
  const defs = JSON.parse(fs.readFileSync(path.join(rp, 'ui/_ui_defs.json'), 'utf8')).ui_defs;
  assert.deepEqual(defs, ['ui/ajeno.json', 'ui/otro.json', 'ui/prueba_libro.json']);
  assert.deepEqual(tree(rp), ['ui/_ui_defs.json', 'ui/prueba_libro.json']);
});

test('crea _ui_defs.json si no existe', () => {
  const rp = tmp();
  const r = run(['--spec', COMPLETO, '--rp', rp]);
  assert.equal(r.code, 0, r.err);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(rp, 'ui/_ui_defs.json'), 'utf8')), {ui_defs: ['ui/prueba_libro.json']});
});

test('idempotente: la segunda ejecución deja bytes idénticos', () => {
  const rp = tmp();
  assert.equal(run(['--spec', COMPLETO, '--rp', rp]).code, 0);
  const a = fs.readFileSync(path.join(rp, 'ui/prueba_libro.json'));
  const da = fs.readFileSync(path.join(rp, 'ui/_ui_defs.json'));
  assert.equal(run(['--spec', COMPLETO, '--rp', rp]).code, 0);
  assert.ok(a.equals(fs.readFileSync(path.join(rp, 'ui/prueba_libro.json'))));
  assert.ok(da.equals(fs.readFileSync(path.join(rp, 'ui/_ui_defs.json'))));
});

test('--check: 0 al día; 1 si está modificado, ausente o sin entrada en _ui_defs', () => {
  const rp = tmp();
  const missing = run(['--spec', COMPLETO, '--rp', rp, '--check']);
  assert.equal(missing.code, 1);
  assert.match(missing.err, /npm run ui/);
  assert.deepEqual(tree(rp), [], '--check no escribe');
  assert.equal(run(['--spec', COMPLETO, '--rp', rp]).code, 0);
  const ok = run(['--spec', COMPLETO, '--rp', rp, '--check']);
  assert.equal(ok.code, 0, ok.err);
  const file = path.join(rp, 'ui/prueba_libro.json');
  fs.appendFileSync(file, ' ');
  const changed = run(['--spec', COMPLETO, '--rp', rp, '--check']);
  assert.equal(changed.code, 1);
  assert.match(changed.err, /ejecute npm run ui/);
  assert.equal(run(['--spec', COMPLETO, '--rp', rp]).code, 0);
  fs.writeFileSync(path.join(rp, 'ui/_ui_defs.json'), JSON.stringify({ui_defs: []}));
  const noDef = run(['--spec', COMPLETO, '--rp', rp, '--check']);
  assert.equal(noDef.code, 1);
  assert.match(noDef.err, /_ui_defs/);
});

test('la lista de texturas se imprime siempre', () => {
  const rp = tmp();
  for (const extra of [[], ['--check']]) {
    const r = run(['--spec', COMPLETO, '--rp', rp, ...extra]);
    assert.match(r.out, /textures\/prueba\/papel_crema/);
    assert.match(r.out, /textures\/prueba\/barra_lapiz/);
  }
});

test('--check-textures: 1 y lista las faltantes; 0 cuando existen como .png o .tga bajo <rp>/', () => {
  const rp = tmp();
  const r = run(['--spec', OTRO, '--rp', rp, '--check-textures']);
  assert.equal(r.code, 1);
  assert.match(r.err, /textures\/otro\/fondo_pizarra/);
  fs.mkdirSync(path.join(rp, 'textures/otro'), {recursive: true});
  fs.writeFileSync(path.join(rp, 'textures/otro/fondo_pizarra.tga'), '');
  const ok = run(['--spec', OTRO, '--rp', rp, '--check-textures']);
  assert.equal(ok.code, 0, ok.err);
  assert.ok(!fs.existsSync(path.join(rp, 'textures/textures')), 'no busca bajo <rp>/textures/textures');
});

test('un .mjs con export default funciona', () => {
  const dir = tmp();
  const spec = path.join(dir, 'desc.ui.mjs');
  fs.writeFileSync(spec, `const base = ${fs.readFileSync(OTRO, 'utf8')};\nexport default {...base, namespace: 'desde_js'};\n`);
  const rp = path.join(dir, 'rp');
  const r = run(['--spec', spec, '--rp', rp]);
  assert.equal(r.code, 0, r.err);
  assert.equal(JSON.parse(fs.readFileSync(path.join(rp, 'ui/desde_js.json'), 'utf8')).namespace, 'desde_js');
});

test('una descripción inválida imprime todos los errores con path y sale con 1 sin escribir nada', () => {
  const dir = tmp();
  const bad = JSON.parse(fs.readFileSync(COMPLETO, 'utf8'));
  bad.namespace = 'MAL';
  delete bad.tree.background;
  bad.tree.children[1].type = 'nada';
  const spec = path.join(dir, 'roto.ui.json');
  fs.writeFileSync(spec, JSON.stringify(bad));
  const rp = path.join(dir, 'rp');
  const r = run(['--spec', spec, '--rp', rp]);
  assert.equal(r.code, 1);
  for (const p of ['namespace', 'tree.background', 'tree.children[1].type']) assert.ok(r.err.includes(p), `falta ${p} en ${r.err}`);
  assert.ok(!fs.existsSync(rp), 'no escribió nada');
});

test('--spec sin --rp es un error', () => {
  const r = run(['--spec', COMPLETO]);
  assert.equal(r.code, 1);
  assert.match(r.err, /--rp/);
});

// ---- Modo registro -------------------------------------------------------------------------------

function registryDir(consumers, files = {}) {
  const dir = tmp();
  fs.mkdirSync(path.join(dir, 'registro/ui'), {recursive: true});
  fs.writeFileSync(path.join(dir, 'registro/consumidores.json'), JSON.stringify({schemaVersion: 1, consumers}));
  for (const [rel, content] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), {recursive: true});
    fs.writeFileSync(path.join(dir, rel), content);
  }
  return dir;
}
const nsIface = (interfaceId, control, uiSpec) => ({interfaceId, design: {kind: 'namespace', control, ...(uiSpec ? {uiSpec} : {})}});
const completoText = fs.readFileSync(COMPLETO, 'utf8');

test('sin --spec recorre solo las interfaces con uiSpec y escribe en el RP de su consumidor', () => {
  const dir = registryDir([
    {addonId: 'prueba', contractVersion: 1, rpPath: 'rp_prueba', interfaces: [
      nsIface('libro', 'prueba_libro.root', 'registro/ui/libro.ui.json'),
      nsIface('otra', 'prueba_otra.root'),
    ]},
    {addonId: 'inl', contractVersion: 1, rpPath: 'rp_inl', interfaces: [{interfaceId: 'x', design: {kind: 'inline', prefix: 'p_', panel: 'p_x'}}]},
  ], {'registro/ui/libro.ui.json': completoText});
  const r = run([], dir);
  assert.equal(r.code, 0, r.err);
  assert.deepEqual(tree(path.join(dir, 'rp_prueba')), ['ui/_ui_defs.json', 'ui/prueba_libro.json']);
  assert.ok(!fs.existsSync(path.join(dir, 'rp_inl')));
  assert.equal(run(['--check'], dir).code, 0);
});

test('modo registro: namespace, addonId e interfaceId de la descripción deben coincidir con el registro', () => {
  for (const [addonId, iface, control] of [['otro', 'libro', 'prueba_libro.root'], ['prueba', 'otra', 'prueba_libro.root'], ['prueba', 'libro', 'distinto.root'], ['prueba', 'libro', 'prueba_libro.panel']]) {
    const dir = registryDir([{addonId, contractVersion: 1, rpPath: 'rp', interfaces: [nsIface(iface, control, 'registro/ui/libro.ui.json')]}], {'registro/ui/libro.ui.json': completoText});
    const r = run([], dir);
    assert.equal(r.code, 1, `${addonId}/${iface} ${control}`);
    assert.match(r.err, /no coincide|root/);
    assert.ok(!fs.existsSync(path.join(dir, 'rp')), 'no escribe');
  }
});

test('modo registro: nunca escribe fuera de warland_ui (rpPath con .. o absoluto rechazado)', () => {
  for (const rpPath of ['../fuera', '/tmp/absoluto', 'a/../../b']) {
    const dir = registryDir([{addonId: 'prueba', contractVersion: 1, rpPath, interfaces: [nsIface('libro', 'prueba_libro.root', 'registro/ui/libro.ui.json')]}], {'registro/ui/libro.ui.json': completoText});
    const r = run([], dir);
    assert.equal(r.code, 1, rpPath);
    assert.match(r.err, /rpPath/);
    assert.ok(!fs.existsSync(path.join(path.dirname(dir), 'fuera')));
  }
});

test('modo registro: uiSpec ausente es un error salvo con --allow-missing-specs', () => {
  const dir = registryDir([{addonId: 'prueba', contractVersion: 1, rpPath: 'rp', interfaces: [nsIface('libro', 'prueba_libro.root', 'registro/ui/no_existe.ui.json')]}]);
  const r = run([], dir);
  assert.equal(r.code, 1);
  assert.match(r.err, /no_existe\.ui\.json/);
  const allowed = run(['--check', '--allow-missing-specs'], dir);
  assert.equal(allowed.code, 0, allowed.err);
  assert.match(allowed.err, /aviso/);
});

test('modo registro: un error en una interfaz impide escribir todas', () => {
  const bad = JSON.parse(completoText);
  bad.namespace = 'prueba_b';
  bad.interfaceId = 'b';
  delete bad.tree.background;
  const dir = registryDir([{addonId: 'prueba', contractVersion: 1, rpPath: 'rp', interfaces: [
    nsIface('libro', 'prueba_libro.root', 'registro/ui/libro.ui.json'),
    nsIface('b', 'prueba_b.root', 'registro/ui/b.ui.json'),
  ]}], {'registro/ui/libro.ui.json': completoText, 'registro/ui/b.ui.json': JSON.stringify(bad)});
  const r = run([], dir);
  assert.equal(r.code, 1);
  assert.match(r.err, /tree\.background/);
  assert.ok(!fs.existsSync(path.join(dir, 'rp')));
});

test('el registro real pasa con --check --allow-missing-specs (descripción de diagnóstico pendiente de la Task 10)', () => {
  const r = run(['--check', '--allow-missing-specs']);
  assert.equal(r.code, 0, r.err);
});
