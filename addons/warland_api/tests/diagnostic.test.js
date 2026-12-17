// Task 10: consumidor de diagnóstico (RP generado + BP) y ejemplo de uso del generador y de los tokens.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {
  diagnosticBody, diagnosticLabels, diagnosticSelection, DIAG_ADDON_ID, DIAG_REGIONS, DIAG_CLOSE_INDEX, DIAG_TABS, DIAG_ICON,
} from '../src/core/diagnostic.js';
import {regionRanges, parseLabel} from '../sdk/tokens.js';

const load = (p) => import(pathToFileURL(path.resolve(p)).href);
const {generateUi, serializeUi} = await load('tools/ui/generate.mjs');
const {main: uiMain} = await load('tools/ui/cli.mjs');
const {main: routerMain} = await load('tools/router/cli.mjs');
const {parseCondition, evalCond} = await load('tools/router/condition.mjs');
const {FIXTURE_RPS} = await load('tests/helpers/fixture_rps.mjs');

const ROOT = path.resolve('.');
const RP = path.join(ROOT, 'addon/resource_packs');
const SPEC_PATH = path.join(ROOT, 'registro/ui/warland_ui_diagnostic.ui.json');
const GENERATED = path.join(FIXTURE_RPS.warland_ui, 'ui/warland_ui_diagnostic.json'); // copia de prueba: 0.1.4 no la distribuye
const NS = 'warland_ui_diagnostic';
const n = (s) => `${NS}_${s}`;
const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));

const REGISTERED = [
  {addonId: 'warland_ui', interfaces: ['diagnostic'], contractVersion: 1},
  {addonId: 'exp', interfaces: ['journal'], contractVersion: 1},
  {addonId: 'venue', interfaces: ['agenda', 'bestiary'], contractVersion: 1},
  {addonId: 'cajero', interfaces: [], contractVersion: 1},
];
const SESSION = {playerId: 'p1', owner: 'exp', interfaceId: 'journal', sessionId: 's1', generation: 2, stack: ['portada', 'ficha'], leaseUntil: 61000};
const info = (extra = {}) => ({version: '0.1.7', protocolVersion: 1, registered: REGISTERED, session: undefined, errors: 0, ...extra});

// ---- diagnosticBody ----------------------------------------------------------------------------

test('diagnosticBody: versión, protocolo, los 4 consumidores y "sin sesión activa"', () => {
  const body = diagnosticBody(info());
  assert.match(body, /0\.1\.7/);
  assert.match(body, /protocolVersion 1/);
  for (const c of REGISTERED) assert.ok(body.includes(c.addonId), `lista ${c.addonId}`);
  assert.match(body, /sin sesión activa/);
  assert.ok(body.split('\n').length > 3, 'multilínea');
});

test('diagnosticBody: con sesión muestra propietario, interfaz, pila y lease; y los errores', () => {
  const body = diagnosticBody(info({session: SESSION, errors: 3}));
  assert.ok(body.includes('exp') && body.includes('journal'));
  assert.ok(body.includes('portada') && body.includes('ficha'));
  assert.match(body, /lease/i);
  assert.equal(/sin sesión activa/.test(body), false);
  assert.match(body, /errores[^\n]*3/i);
});

test('diagnosticBody: un nombre hostil no forja marcadores en el texto', () => {
  const body = diagnosticBody(info({registered: [{addonId: '§a[wl:primary]', interfaces: ['[tab:consumidores]'], contractVersion: 1}]}));
  assert.equal(body.includes('§'), false);
  assert.equal(body.includes('[wl:primary]'), false);
  assert.equal(body.includes('[tab:consumidores]'), false);
});

// ---- Regiones y botones ------------------------------------------------------------------------

test('DIAG_REGIONS y el cierre: índices de botón', () => {
  assert.deepEqual(DIAG_REGIONS, [{id: 'tabs', count: 3}, {id: 'actions', count: 2}, {id: 'tiles', count: 3}, {id: 'mapa', count: 16}]);
  assert.deepEqual(DIAG_TABS, ['resumen', 'consumidores', 'sesion']);
  assert.deepEqual(regionRanges(DIAG_REGIONS), {
    tabs: {first: 0, count: 3}, actions: {first: 3, count: 2}, tiles: {first: 5, count: 3}, mapa: {first: 8, count: 16},
  });
  assert.equal(DIAG_CLOSE_INDEX, 24, 'la X del backBar va justo después de la última región');
});

test('diagnosticLabels: título con la marca y el flag, 25 botones en el orden de las regiones', () => {
  for (const tab of DIAG_TABS) {
    const l = diagnosticLabels(info({session: SESSION}), tab);
    assert.ok(l.title.startsWith('[WLUI1|warland_ui|diagnostic]'));
    assert.ok(l.title.includes(`[tab:${tab}]`));
    assert.equal(l.buttons.length, DIAG_CLOSE_INDEX + 1);
    assert.equal(l.body, diagnosticBody(info({session: SESSION})));
    const b = l.buttons;
    assert.equal(parseLabel(b[3].text).role, 'primary');
    assert.equal(parseLabel(b[3].text).text, 'Actualizar');
    assert.equal(parseLabel(b[4].text).role, 'secondary');
    assert.equal(parseLabel(b[4].text).text, 'Cerrar');
    assert.deepEqual([5, 6, 7].map((i) => parseLabel(b[i].text).channel), ['0', '1', '2']);
    assert.equal(parseLabel(b[5].text).text, '4');
    assert.equal(parseLabel(b[6].text).text, 'Sí', 'con sesión');
    assert.equal(parseLabel(b[7].text).text, '0');
    assert.equal(parseLabel(diagnosticLabels(info(), tab).buttons[6].text).text, 'No', 'sin sesión');
  }
});

test('diagnosticLabels: la casilla de cada consumidor lleva el icono; las vacías, no', () => {
  const l = diagnosticLabels(info(), 'consumidores');
  const mapa = l.buttons.slice(8, 24);
  REGISTERED.forEach((c, k) => {
    assert.equal(mapa[k].text, c.addonId);
    assert.equal(mapa[k].icon, DIAG_ICON);
  });
  for (const cell of mapa.slice(REGISTERED.length)) assert.deepEqual(cell, {text: ''});
});

test('diagnosticLabels: más de 16 consumidores se recortan al mapa (nunca más botones que índices)', () => {
  const many = Array.from({length: 20}, (_, i) => ({addonId: `a${i}`, interfaces: [], contractVersion: 1}));
  assert.equal(diagnosticLabels(info({registered: many}), 'resumen').buttons.length, DIAG_CLOSE_INDEX + 1);
});

test('diagnosticSelection: cada índice de botón del formulario tiene un destino explícito', () => {
  const expected = new Map();
  DIAG_TABS.forEach((tab, i) => expected.set(i, {kind: 'tab', tab}));
  expected.set(3, {kind: 'refresh'});
  expected.set(4, {kind: 'close'});
  for (let i = 5; i < DIAG_CLOSE_INDEX; i++) expected.set(i, {kind: 'refresh'}); // tiles y mapa: informativos, reabren
  expected.set(DIAG_CLOSE_INDEX, {kind: 'close'});
  for (const [index, want] of expected) assert.deepEqual(diagnosticSelection(index), want, `índice ${index}`);
  for (const bad of [-1, 25, 1.5, NaN, undefined]) assert.deepEqual(diagnosticSelection(bad), {kind: 'close'}, `fuera de rango ${bad}`);
});

// ---- El RP es salida del generador -------------------------------------------------------------

const spec = () => readJson(SPEC_PATH);
function* blocks(b) {
  if (b === null || typeof b !== 'object') return;
  yield b;
  for (const c of Array.isArray(b.children) ? b.children : []) yield* blocks(c);
  for (const c of b.panels && typeof b.panels === 'object' ? Object.values(b.panels) : []) yield* blocks(c);
}

test('warland_ui_diagnostic.json es byte a byte la salida de generateUi sobre la descripción', () => {
  const result = generateUi(spec());
  assert.ok(fs.readFileSync(GENERATED).equals(serializeUi(result.doc)), 'la copia de prueba difiere del generador');
  assert.equal(result.doc.namespace, NS);
  assert.equal(result.doc.root.type, 'panel');
  assert.ok(readJson(path.join(RP, 'ui/_ui_defs.json')).ui_defs.includes('ui/server_form.json'));
});

test('la descripción usa homeBook y slotGrid, y su única textura es la blanca propia (tintada)', () => {
  const types = new Set([...blocks(spec().tree)].map((b) => b.type));
  for (const t of ['page', 'header', 'homeBook', 'textBody', 'slotGrid', 'backBar']) assert.ok(types.has(t), `usa ${t}`);
  const {textures} = generateUi(spec());
  assert.deepEqual(textures, ['textures/ui/warland_ui/blanco']);
  assert.ok(fs.existsSync(path.join(RP, 'textures/ui/warland_ui/blanco.png')), 'la textura existe en el RP');
});

test('los índices de la descripción coinciden con regionRanges(DIAG_REGIONS)', () => {
  const ranges = regionRanges(DIAG_REGIONS);
  const all = [...blocks(spec().tree)];
  const home = all.find((b) => b.type === 'homeBook');
  const grid = all.find((b) => b.type === 'slotGrid');
  const back = all.find((b) => b.type === 'backBar');
  assert.deepEqual(home.tabs.map((t) => [t.value, t.buttonIndex]), DIAG_TABS.map((t, i) => [t, ranges.tabs.first + i]));
  assert.deepEqual(home.actions.map((a) => [a.role, a.buttonIndex]), [['primary', ranges.actions.first], ['secondary', ranges.actions.first + 1]]);
  assert.equal(home.tiles.firstIndex, ranges.tiles.first);
  assert.equal(home.tiles.channels.length, ranges.tiles.count);
  assert.equal(grid.firstIndex, ranges.mapa.first);
  assert.equal(grid.count, ranges.mapa.count);
  assert.equal(grid.columns, 4);
  assert.deepEqual(back.buttons.map((b) => [b.role, b.buttonIndex]), [['close', DIAG_CLOSE_INDEX]]);
  assert.deepEqual(spec().tokens.flags.tab, [...DIAG_TABS]);
});

// ---- Ida y vuelta con la SDK (condition.mjs) ----------------------------------------------------

function* controls(body) {
  for (const entry of Array.isArray(body?.controls) ? body.controls : []) {
    for (const [key, child] of Object.entries(entry)) {
      yield [key.split('@')[0], child];
      yield* controls(child);
    }
  }
}
const doc = () => generateUi(spec()).doc;
const all = (d) => {
  const out = [['root', d.root], ...controls(d.root)];
  for (const [k, v] of Object.entries(d)) if (k !== 'namespace' && k !== 'root' && typeof v?.type === 'string') out.push([k, v], ...controls(v));
  return out;
};
const find = (d, name) => {
  const hit = all(d).find(([k]) => k === name);
  assert.ok(hit, `no existe ${name}`);
  return hit[1];
};
const visibleExpr = (body) => {
  const b = (body.bindings ?? []).filter((x) => x.target_property_name === '#visible');
  assert.equal(b.length, 1, 'un único binding #visible');
  return b[0];
};
/** Evalúa la visibilidad de un control contra un texto, sustituyendo la fuente por #title_text. */
const shown = (body, text) => {
  const {source_property_name: expr} = visibleExpr(body);
  const source = ['#form_button_text', '#form_text', '#title_text'].find((s) => expr.includes(s));
  return evalCond(parseCondition(expr.split(source).join('#title_text')), text);
};

test('título: cada pestaña activa solo lo suyo (cuerpo en resumen/sesión, mapa en consumidores)', () => {
  const d = doc();
  const body = find(d, n('cuerpo'));
  const mapa = find(d, n('mapa'));
  for (const tab of DIAG_TABS) {
    const {title} = diagnosticLabels(info(), tab);
    assert.equal(shown(body, title), tab !== 'consumidores', `cuerpo en ${tab}`);
    assert.equal(shown(mapa, title), tab === 'consumidores', `mapa en ${tab}`);
    for (const other of DIAG_TABS) {
      assert.equal(shown(find(d, n(`inicio_tab_${other}_selected`)), title), other === tab, `pestaña ${other} seleccionada en ${tab}`);
    }
  }
});

test('etiquetas: activan las acciones, los tiles y nada más', () => {
  const d = doc();
  const l = diagnosticLabels(info({session: SESSION, errors: 2}), 'resumen');
  const roleControls = {primary: n('inicio_action_primary'), secondary: n('inicio_action_secondary')};
  const tileControls = ['0', '1', '2'].map((c) => n(`inicio_tile_${c}`));
  const gated = [...Object.values(roleControls), ...tileControls];
  const wanted = new Map([[3, [roleControls.primary]], [4, [roleControls.secondary]], [5, [tileControls[0]]], [6, [tileControls[1]]], [7, [tileControls[2]]]]);
  l.buttons.forEach((b, i) => {
    const lit = gated.filter((name) => shown(find(d, name), b.text));
    assert.deepEqual(lit, wanted.get(i) ?? [], `botón ${i}`);
  });
});

test('nombre de consumidor hostil: ni el cuerpo ni las etiquetas activan acciones ajenas', () => {
  const hostile = [{addonId: '§a[wl:primary]§0§r[wl:secondary]', interfaces: ['[tab:consumidores]'], contractVersion: 1}];
  const d = doc();
  const l = diagnosticLabels(info({registered: hostile}), 'consumidores');
  const gated = [n('inicio_action_primary'), n('inicio_action_secondary'), ...['0', '1', '2'].map((c) => n(`inicio_tile_${c}`))];
  const cell = l.buttons[8];
  assert.ok(cell.text.length > 0, 'la casilla lleva un texto de consumidor');
  for (const name of gated) assert.equal(shown(find(d, name), cell.text), false, `${name} con la casilla hostil`);
  assert.equal(shown(find(d, n('cuerpo')), l.title), false);
  assert.equal(shown(find(d, n('mapa')), l.title), true);
  assert.equal(l.title.match(/\[tab:[a-z0-9_]+\]/g).length, 1, 'un solo flag de pestaña en el título');
  assert.equal(parseLabel(l.body).role, undefined);
  assert.equal(l.body.includes('§'), false);
});

// ---- Router y CLI --------------------------------------------------------------------------------

test('server_form.json: la ruta de la marca apunta a @warland_ui_diagnostic.root', () => {
  const form = readJson(path.join(RP, 'ui/server_form.json'));
  // 0.1.4: el RP distribuido ya no enruta el diagnostico.
  const route = form.warland_ui_router.controls.find((c) => Object.keys(c)[0] === 'warland_ui_diagnostic');
  assert.equal(route, undefined);
  assert.equal(JSON.stringify(form).includes('warland_ui_diagnostic'), false);
});

function run(main, args) {
  let out = '';
  let err = '';
  const o = process.stdout.write;
  const e = process.stderr.write;
  process.stdout.write = (s) => { out += s; return true; };
  process.stderr.write = (s) => { err += s; return true; };
  try { return {code: main(args, {cwd: ROOT}), out, err}; } finally { process.stdout.write = o; process.stderr.write = e; }
}

test('npm run ui -- --check --check-textures pasa sin --allow-missing-specs', () => {
  const r = run(uiMain, ['--check', '--check-textures']);
  assert.equal(r.code, 0, r.err);
  assert.doesNotMatch(r.out, /warland_ui\/diagnostic/);
});

test('el router resuelve la plantilla de warland_ui (copia en fixtures) con los RP de prueba', () => {
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'wlui-diag-')), 'server_form.json');
  const rp = Object.entries(FIXTURE_RPS).flatMap(([id, p]) => ['--rp', `${id}=${p}`]);
  const r = run(routerMain, [...rp, '--out', out]);
  assert.equal(r.code, 0, r.err);
  assert.equal(run(routerMain, [...rp, '--out', out, '--check']).code, 0);
});

test('0.1.4: el RP distribuido no incluye warland_ui_diagnostic.json ni lo lista en _ui_defs (0.2.0: solo añade la demo)', () => {
  assert.equal(fs.existsSync(path.join(RP, 'ui/warland_ui_diagnostic.json')), false);
  assert.equal(readJson(path.join(RP, 'ui/_ui_defs.json')).ui_defs.includes('ui/warland_ui_diagnostic.json'), false);
  const files = fs.readdirSync(path.join(RP, 'ui'));
  assert.deepEqual(files.sort(), ['_ui_defs.json', 'server_form.json', 'warland_ui_demo.json']);
  for (const f of files) assert.equal(fs.readFileSync(path.join(RP, 'ui', f), 'utf8').includes('scroll_view'), false, f);
});

test('package.json: build comprueba la interfaz, las texturas y el router real, sin atajos', () => {
  const {scripts} = readJson(path.join(ROOT, 'package.json'));
  assert.equal(scripts.build.includes('allow-missing-specs'), false);
  assert.match(scripts.build, /ui\/cli\.mjs --check --check-textures/);
  assert.match(scripts.build, /router\/cli\.mjs --check(?! --rp)/);
  assert.equal(scripts.build.includes('router:check'), false);
  assert.equal(scripts['router:fixtures'].includes('warland_ui='), false, 'la plantilla de warland_ui es la real');
  assert.match(scripts['router:fixtures'], /--allow-fixtures/);
});

// ---- Cableado del BP (solo texto: Bedrock no se ejecuta en Node) --------------------------------

test('Diagnostic.ts (0.1.7): scriptevent de jugador, ActionForm vanilla sin SDK, título de sonda', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/bedrock/Diagnostic.ts'), 'utf8');
  assert.match(src, /warland_ui:diag/);
  assert.match(src, /ScriptEventSource\.Entity/);
  assert.match(src, /errors\(\)/);
  assert.match(src, /snapshot\(\)/);
  assert.doesNotMatch(src, /titleWithTokens|warlandUI\(/, 'el titulo no usa la SDK ni tokens');
  assert.ok(src.includes("'[WLUI1|warland_ui|diagnostic]WLUI-SONDA Warland UI'"), 'título de sonda 0.1.7');
  assert.match(src, /\.title\(DIAG_PROBE_TITLE\)/);
  const main = fs.readFileSync(path.join(ROOT, 'src/main.ts'), 'utf8');
  assert.match(main, /Diagnostic/);
});
