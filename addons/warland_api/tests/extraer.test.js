import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const load = (p) => import(pathToFileURL(path.resolve(p)).href);
const {extractDesign, unresolvedRefs, collectRefs, main} = await load('tools/extraer_diseno.mjs');
const {buildServerForm} = await load('tools/router/generate.mjs');
const {loadRegistry} = await load('tools/router/registry.mjs');
const {inlineWarnings} = await load('tools/router/cli.mjs');
const {FIXTURE_RPS, INLINE_RPS, withExpInline} = await load('tests/helpers/fixture_rps.mjs');

const shipped = () => loadRegistry(path.resolve('registro/consumidores.json'));
const inlineRegistry = () => withExpInline(shipped());
const isObj = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
const CASES = [
  {addon: 'exp', interfaz: 'journal', ns: 'warland_experiencias_cuaderno', prefix: 'warland_experiencias_cuaderno'},
  {addon: 'venue', interfaz: 'agenda', ns: 'warland_venue_agenda', prefix: 'warland_venue_'},
];
const tmp = [];
test.after(() => { for (const d of tmp) fs.rmSync(d, {recursive: true, force: true}); });
const tmpDir = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'wlui-extraer-')); tmp.push(d); return d; };

const mapStrings = (v, fk, fs_) => (Array.isArray(v) ? v.map((x) => mapStrings(x, fk, fs_))
  : isObj(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [fk(k), mapStrings(x, fk, fs_)])) : typeof v === 'string' ? fs_(v) : v);
const dropRootVisible = (controls, panel) => {
  for (const [k, v] of Object.entries(controls)) {
    if (k.split('@')[0] === panel) v.bindings = v.bindings.filter((b) => b.target_property_name !== '#visible');
  }
  return controls;
};

for (const c of CASES) {
  test(`${c.addon}/${c.interfaz}: el extraído equivale a la copia inline que genera el enrutador (tras normalizar referencias)`, () => {
    const registry = inlineRegistry();
    const r = extractDesign(registry, INLINE_RPS, {addon: c.addon, interfaz: c.interfaz});
    assert.equal(r.namespace, c.ns);
    assert.deepEqual(r.unresolved, []);
    assert.deepEqual(r.leftovers, []);
    const copy = Object.fromEntries(Object.entries(buildServerForm(registry, INLINE_RPS).serverForm).filter(([k]) => k.startsWith(c.prefix)));
    const back = new RegExp(`(?<![\\w.])${c.ns}\\.`, 'g');
    const norm = (s) => s.replace(back, 'server_form.');
    const {namespace, ...extracted} = r.doc;
    assert.equal(namespace, c.ns);
    assert.deepEqual(Object.keys(mapStrings(extracted, norm, norm)), Object.keys(copy), 'mismo conjunto de controles y mismo orden');
    assert.deepEqual(dropRootVisible(mapStrings(extracted, norm, norm), c.ns), dropRootVisible(copy, c.ns));
  });

  test(`${c.addon}/${c.interfaz}: todas las referencias resuelven dentro del namespace nuevo o vanilla; ninguna a server_form`, () => {
    const {doc} = extractDesign(inlineRegistry(), INLINE_RPS, {addon: c.addon, interfaz: c.interfaz});
    assert.deepEqual(unresolvedRefs(doc), []);
    assert.ok(collectRefs(doc).length > 0);
    assert.ok(!/(?<![\w.])server_form\./.test(JSON.stringify(doc)));
    assert.ok(Object.keys(doc).some((k) => k === c.ns || k.startsWith(`${c.ns}@`)), 'el panel raíz existe');
    JSON.parse(JSON.stringify(doc));
  });
}

test('el extraído lleva resta de marca y once integrados; el panel raíz ya no filtra #visible', () => {
  const {doc, stripped, once} = extractDesign(inlineRegistry(), INLINE_RPS, {addon: 'exp', interfaz: 'journal'});
  assert.ok(stripped > 0 && once > 0);
  const s = JSON.stringify(doc);
  assert.ok(s.includes("(#title_text - '[WLUI1|exp|journal]')"));
  const root = doc.warland_experiencias_cuaderno;
  assert.deepEqual(root.bindings, [{binding_name: '#title_text'}]);
});

test('una referencia a un control de server_form que no se puede mover se lista y falla el comando', () => {
  const rp = tmpDir();
  fs.mkdirSync(path.join(rp, 'ui'));
  fs.writeFileSync(path.join(rp, 'ui/server_form.json'), JSON.stringify({
    namespace: 'server_form',
    mi_panel: {type: 'panel', bindings: [{binding_name: '#title_text'}], controls: [{'x@server_form.ajeno': {}}, {'y@common.foo': {}}]},
  }));
  const registry = {schemaVersion: 1, consumers: [{addonId: 'x', contractVersion: 1, rpPath: 'rp', interfaces: [{interfaceId: 'i', design: {kind: 'inline', prefix: 'mi_', panel: 'mi_panel'}}]}]};
  const r = extractDesign(registry, {x: rp}, {addon: 'x', interfaz: 'i'});
  assert.deepEqual(r.unresolved, ['ajeno']);
  const reg = path.join(rp, 'reg.json');
  fs.writeFileSync(reg, JSON.stringify(registry));
  let err = '';
  assert.equal(main(['--registry', reg, '--rp', `x=${rp}`, '--addon', 'x', '--interfaz', 'i', '--out', path.join(rp, 'o')], {out: () => {}, err: (s) => { err += s; }}), 1);
  assert.match(err, /no se pueden mover/);
});

test('--namespace sobrescribe el nombre; una entrada namespace o desconocida se rechaza', () => {
  assert.equal(extractDesign(inlineRegistry(), INLINE_RPS, {addon: 'venue', interfaz: 'agenda', namespace: 'otro_ns'}).doc.namespace, 'otro_ns');
  assert.throws(() => extractDesign(shipped(), FIXTURE_RPS, {addon: 'exp', interfaz: 'journal'}), /ya es 'namespace'/);
  assert.throws(() => extractDesign(shipped(), FIXTURE_RPS, {addon: 'nadie', interfaz: 'x'}), /addon desconocido/);
});

test('CLI --todas procesa cada entrada inline y escribe <out>/<addon>_<interfaz>/ui/<ns>.json', () => {
  const dir = tmpDir();
  const reg = path.join(dir, 'reg.json');
  fs.writeFileSync(reg, JSON.stringify(inlineRegistry()));
  const rps = Object.entries(INLINE_RPS).flatMap(([id, p]) => ['--rp', `${id}=${p}`]);
  let out = '';
  assert.equal(main(['--registry', reg, ...rps, '--todas', '--out', path.join(dir, 'o')], {out: (s) => { out += s; }, err: () => {}}), 0);
  assert.ok(fs.existsSync(path.join(dir, 'o/exp_journal/ui/warland_experiencias_cuaderno.json')));
  assert.ok(fs.existsSync(path.join(dir, 'o/venue_agenda/ui/warland_venue_agenda.json')));
  assert.match(out, /_ui_defs\.json/);
});

test('las propuestas versionadas son JSON válido, resuelven y la de exp es la fixture del enrutador', () => {
  for (const [dir, ns] of [['exp_journal', 'warland_experiencias_cuaderno'], ['venue_agenda', 'warland_venue_agenda']]) {
    const doc = JSON.parse(fs.readFileSync(path.resolve(`propuestas/${dir}/ui/${ns}.json`), 'utf8'));
    assert.equal(doc.namespace, ns);
    assert.deepEqual(unresolvedRefs(doc), []);
  }
  assert.ok(fs.readFileSync(path.resolve('propuestas/exp_journal/ui/warland_experiencias_cuaderno.json'))
    .equals(fs.readFileSync(path.join(FIXTURE_RPS.exp, 'ui/warland_experiencias_cuaderno.json'))));
});

test('0.2.2: exp/journal es namespace, conserva su prefijo heredado y el enrutador lo envuelve sin copiar controles', () => {
  const reg = shipped();
  const it = reg.consumers.find((c) => c.addonId === 'exp').interfaces[0];
  assert.deepEqual(it.design, {kind: 'namespace', control: 'warland_experiencias_cuaderno.warland_experiencias_cuaderno'});
  assert.deepEqual(it.legacyTitlePrefixes, ['Cuaderno de pesca · ']);
  const {serverForm} = buildServerForm(reg, FIXTURE_RPS);
  assert.ok(!Object.keys(serverForm).some((k) => k.startsWith('warland_experiencias_cuaderno')));
  const child = serverForm.warland_ui_router.controls.find((e) => 'exp_journal' in e).exp_journal;
  assert.equal(child.controls[0]['exp_journal@warland_experiencias_cuaderno.warland_experiencias_cuaderno'] !== undefined, true);
  const src = child.bindings.find((b) => b.target_property_name === '#visible').source_property_name;
  assert.ok(src.includes('[WLUI1|exp|journal]') && src.includes('Cuaderno de pesca · '));
});

test('0.2.2: la generación FALLA si el RP del consumidor no trae el diseño namespace (Experiencias antiguo)', () => {
  const dir = tmpDir();
  // RP "antiguo": solo el server_form.json inline, sin el archivo de namespace.
  fs.cpSync(path.join(INLINE_RPS.exp), dir, {recursive: true});
  assert.throws(() => buildServerForm(shipped(), {...FIXTURE_RPS, exp: dir}), /server_form\.json|Warland API es el único dueño/);
  // RP nuevo sin el archivo: error explícito.
  const vacio = tmpDir();
  fs.mkdirSync(path.join(vacio, 'ui'));
  assert.throws(() => buildServerForm(shipped(), {...FIXTURE_RPS, exp: vacio}), /warland_experiencias_cuaderno/);
  // El archivo existe pero sin registrar en _ui_defs.json.
  const sinDefs = tmpDir();
  fs.cpSync(FIXTURE_RPS.exp, sinDefs, {recursive: true});
  fs.writeFileSync(path.join(sinDefs, 'ui/_ui_defs.json'), '{"ui_defs": []}');
  assert.throws(() => buildServerForm(shipped(), {...FIXTURE_RPS, exp: sinDefs}), /_ui_defs\.json/);
});

test('inline obsoleto: un aviso por entrada inline con el comando de migración; exp ya no avisa', () => {
  const w = inlineWarnings(shipped());
  assert.equal(w.length, 1);
  assert.match(w[0], /venue\/agenda/);
  assert.match(w[0], /npm run extraer -- --addon venue --interfaz agenda/);
  assert.equal(inlineWarnings(inlineRegistry()).length, 2);
});
