// 0.2.0: interfaz demo solo-marca, sonda de rutas (control negativo, filtros exactos, rejilla perezosa) y
// binding_condition "once" en los bindings derivados del título de las copias inline.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const load = (p) => import(pathToFileURL(path.resolve(p)).href);
const {
  buildServerForm, onceTitleBindings, routeConditions, ROUTER_CONTROL, PROBE_CONTROL, PROBE_TOKEN, PROBE_NEVER, PROBE_MARK,
  DEMO_MARK, PROBE_CELL, PROBE_GRIDS,
} = await load('tools/router/generate.mjs');
const {parseCondition, evalCond, renderCond} = await load('tools/router/condition.mjs');
const {loadRegistry} = await load('tools/router/registry.mjs');
const {INLINE_RPS: FIXTURE_RPS, withExpInline} = await load('tests/helpers/fixture_rps.mjs'); // 0.2.2: el mecanismo inline se prueba con exp inline

const registry = () => withExpInline(loadRegistry(path.resolve('registro/consumidores.json')));
const build = () => buildServerForm(registry(), FIXTURE_RPS);
const buildGrid = () => buildServerForm(registry(), FIXTURE_RPS, {probeGrid: true});
const childName = (e) => Object.keys(e)[0];
const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const DEMO_TITLE = '[WLUI1|warland_ui|demo]WLUI-SONDA Demo de Warland UI';
const DIAG_TITLE = '[WLUI1|warland_ui|diagnostic]WLUI-SONDA Warland UI';

const probeOf = (doc) => doc[ROUTER_CONTROL].controls.find((e) => childName(e) === PROBE_CONTROL)[PROBE_CONTROL];
const labelsOf = (probe) => Object.fromEntries(probe.controls.map((e) => Object.entries(e)[0]));
const visOf = (c) => c.bindings.find((b) => b.target_property_name === '#visible');
const filterOfChild = (doc, entry) => {
  const [key, body] = Object.entries(entry)[0];
  const target = Array.isArray(body.bindings) ? body : doc[key.split('@server_form.')[1]];
  return visOf(target).source_property_name;
};

// ---- 1. Demo ---------------------------------------------------------------------------------------

test('demo: registrada como namespace propio, sin prefijo heredado', () => {
  const ui = registry().consumers.find((c) => c.addonId === 'warland_ui');
  assert.deepEqual(ui.interfaces, [{interfaceId: 'demo', design: {kind: 'namespace', control: 'warland_ui_demo.demo'}}]);
  assert.equal(DEMO_MARK, '[WLUI1|warland_ui|demo]');
});

test('demo: hijo del enrutador con envoltorio y filtro solo de marca', () => {
  const {serverForm: doc} = build();
  const entry = doc[ROUTER_CONTROL].controls.find((e) => childName(e) === 'warland_ui_demo');
  assert.deepEqual(entry.warland_ui_demo.controls, [{'warland_ui_demo@warland_ui_demo.demo': {}}]);
  const cond = parseCondition(filterOfChild(doc, entry));
  assert.equal(evalCond(cond, DEMO_TITLE), true);
  assert.equal(evalCond(cond, 'WLUI-SONDA Demo de Warland UI'), false);
  assert.ok(!doc[ROUTER_CONTROL].controls.some((e) => childName(e) === 'warland_ui_demo_heredado'));
});

test('demo: diseño pequeño, tamaño fijo, solo etiquetas e imágenes; la copia de la fixture es idéntica', () => {
  const file = path.resolve('addon/resource_packs/ui/warland_ui_demo.json');
  const doc = readJson(file);
  assert.equal(doc.namespace, 'warland_ui_demo');
  assert.ok(doc.demo.size.every((n) => typeof n === 'number'));
  const text = JSON.stringify(doc);
  for (const bad of ['scroll', 'factory', 'anim', 'grid', 'stack_panel', 'button', 'collection']) assert.ok(!text.includes(bad), bad);
  for (const c of doc.demo.controls) assert.ok(['label', 'image'].includes(Object.values(c)[0].type));
  for (const c of doc.demo.controls) {
    const body = Object.values(c)[0];
    if (body.texture) assert.ok(fs.existsSync(path.resolve('addon/resource_packs', `${body.texture}.png`)), body.texture);
  }
  assert.ok(text.includes(`(#title_text - '${DEMO_MARK}'`), 'el título visible no muestra la marca');
  assert.ok(fs.readFileSync(path.join(FIXTURE_RPS.warland_ui, 'ui/warland_ui_demo.json')).equals(fs.readFileSync(file)));
  assert.ok(readJson(path.resolve('addon/resource_packs/ui/_ui_defs.json')).ui_defs.includes('ui/warland_ui_demo.json'));
});

test('demo: el BP la abre con título solo-marca + WLUI-SONDA y el banco la usa', () => {
  const src = fs.readFileSync(path.resolve('src/bedrock/Bench.ts'), 'utf8');
  assert.ok(src.includes("warlandUI('warland_ui')"));
  assert.ok(src.includes("export const DEMO_TITLE_TEXT = 'WLUI-SONDA Demo de Warland UI';"));
  assert.match(src, /ui\.title\(DEMO_INTERFACE_ID, DEMO_TITLE_TEXT\)/);
  assert.match(src, /ev\.sourceType !== ScriptEventSource\.Entity/, 'misma política de origen que el diagnóstico');
  assert.ok(!/coordinator\.handle\(/.test(src), 'el banco no se salta el transporte del coordinador');
  const main = fs.readFileSync(path.resolve('src/main.ts'), 'utf8');
  assert.match(main, /registerBench\(wired\)/);
});

// ---- 2. Sonda de rutas -----------------------------------------------------------------------------

test('sonda: último hijo, arriba, capa superior, solo etiquetas y las rejillas del experimento', () => {
  const {serverForm: doc} = build();
  assert.equal(childName(doc[ROUTER_CONTROL].controls.at(-1)), PROBE_CONTROL);
  const probe = probeOf(doc);
  assert.equal(probe.anchor_from, 'top_middle');
  assert.ok(probe.layer >= 50);
  assert.ok(probe.size.every((n) => typeof n === 'number' && n <= 320));
  const text = JSON.stringify(probe);
  for (const bad of ['scroll', 'factory', 'anim', 'button', 'image', 'stack']) assert.ok(!text.includes(bad), bad);
  for (const c of probe.controls) assert.equal(Object.values(c)[0].type, 'label');
  assert.deepEqual(parseCondition(visOf(probe).source_property_name), {op: 'contains', text: PROBE_TOKEN});
});

test('sonda: una fila sí/no por cada filtro EXACTO del enrutador (y por rama en las inline)', () => {
  const {serverForm: doc} = build();
  const labels = labelsOf(probeOf(doc));
  const routes = doc[ROUTER_CONTROL].controls.filter((e) => childName(e) !== PROBE_CONTROL);
  routes.forEach((entry, i) => {
    const exact = filterOfChild(doc, entry);
    const yes = labels[`${PROBE_CONTROL}_f${i}_si`];
    const no = labels[`${PROBE_CONTROL}_f${i}_no`];
    assert.ok(yes && no, childName(entry));
    assert.equal(visOf(yes).source_property_name, exact, childName(entry));
    assert.equal(visOf(no).source_property_name, `(not ${exact})`);
    assert.equal(visOf(yes).binding_condition, 'once');
    assert.equal(labels[`${PROBE_CONTROL}_f${i}_nombre`].text, childName(entry).split('@')[0]);
  });
  // Ramas de las rutas inline: marca y heredada por separado, con las condiciones del generador.
  const rc = routeConditions(registry());
  for (const [i, f] of rc.filters.entries()) {
    if (f.route?.design.kind !== 'inline') continue;
    for (const b of rc.branches.filter((x) => x.route === f.route)) {
      assert.equal(visOf(labels[`${PROBE_CONTROL}_f${i}_${b.kind}_si`]).source_property_name, renderCond(b.cond));
    }
  }
});

test('sonda: con el título de la demo y del diagnóstico, exactamente un filtro dice SI', () => {
  const {serverForm: doc} = build();
  const labels = labelsOf(probeOf(doc));
  const n = doc[ROUTER_CONTROL].controls.length - 1;
  for (const [title, want] of [[DEMO_TITLE, 'warland_ui_demo'], [DIAG_TITLE, 'cajero']]) {
    const yes = [];
    for (let i = 0; i < n; i++) {
      const y = evalCond(parseCondition(visOf(labels[`${PROBE_CONTROL}_f${i}_si`]).source_property_name), title);
      const no = evalCond(parseCondition(visOf(labels[`${PROBE_CONTROL}_f${i}_no`]).source_property_name), title);
      assert.notEqual(y, no, 'sí y no se excluyen');
      if (y) yes.push(labels[`${PROBE_CONTROL}_f${i}_nombre`].text);
    }
    assert.deepEqual(yes, [want], title);
  }
});

test('sonda: control positivo visible y control negativo oculto con cualquier título real', () => {
  const {serverForm: doc} = build();
  const labels = labelsOf(probeOf(doc));
  const pos = parseCondition(visOf(labels[`${PROBE_CONTROL}_positivo`]).source_property_name);
  const neg = parseCondition(visOf(labels[`${PROBE_CONTROL}_negativo`]).source_property_name);
  assert.deepEqual(neg, {op: 'contains', text: PROBE_NEVER});
  for (const t of [DEMO_TITLE, DIAG_TITLE]) {
    assert.equal(evalCond(pos, t), true);
    assert.equal(evalCond(neg, t), false);
  }
  assert.ok(!JSON.stringify(labels).replace(new RegExp(`'${PROBE_NEVER}'`, 'g'), '').includes(PROBE_NEVER), 'el literal solo aparece en las expresiones');
});

test('sonda: igualdad cruda de marca en #visible y R con la resta en #text', () => {
  const {serverForm: doc} = build();
  const labels = labelsOf(probeOf(doc));
  for (const [suffix, mark] of [['diag', PROBE_MARK], ['demo', DEMO_MARK]]) {
    const yes = visOf(labels[`${PROBE_CONTROL}_eq_${suffix}_si`]).source_property_name;
    assert.equal(yes, `((#title_text - '${mark}') = #title_text)`);
  }
  const r = labels[`${PROBE_CONTROL}_r`].bindings[1];
  assert.equal(r.target_property_name, '#text');
  assert.equal(r.source_property_name, `('R: ' + (#title_text - '${PROBE_MARK}' - '${DEMO_MARK}'))`);
});

test('0.2.1: la salida por defecto no tiene ningún grid ni plantilla de celda', () => {
  const {serverForm: doc} = build();
  const text = JSON.stringify(doc);
  assert.ok(!text.includes('"grid"'));
  assert.ok(!text.includes('grid_item_template'));
  assert.ok(!text.includes(PROBE_CELL));
  assert.ok(!text.includes('#maximum_grid_items'));
  assert.equal(doc[PROBE_CELL], undefined);
});

test('--probe-grid (experimento, nunca en npm run generate/package): rejilla perezosa 1x1 solo dentro de la sonda', () => {
  const {serverForm: doc} = buildGrid();
  const probe = probeOf(doc);
  const grids = probe.controls.map((e) => Object.entries(e)[0]).filter(([, c]) => c.type === 'grid');
  assert.equal(grids.length, PROBE_GRIDS.length);
  for (const [name, g] of grids) {
    assert.deepEqual(g.grid_dimensions, [1, 1]);
    assert.equal(g.grid_item_template, `server_form.${PROBE_CELL}`);
    const expr = PROBE_GRIDS.find(([s]) => name.endsWith(`_g_${s}`))[2];
    if (expr === undefined) { assert.deepEqual(g.bindings, []); continue; }
    const view = g.bindings.find((b) => b.binding_type === 'view');
    assert.equal(view.target_property_name, '#maximum_grid_items');
    assert.equal(view.source_property_name, expr);
    for (const b of g.bindings) assert.equal(b.binding_condition, 'visible', 'solo se evalúa con la sonda visible');
  }
  // Fuera de la sonda no hay rejillas que usen la celda ni #maximum_grid_items.
  const rest = {...doc, [ROUTER_CONTROL]: {...doc[ROUTER_CONTROL], controls: doc[ROUTER_CONTROL].controls.slice(0, -1)}};
  delete rest[PROBE_CELL];
  const outside = JSON.stringify(rest);
  assert.ok(!outside.includes(PROBE_CELL));
  assert.ok(!outside.includes('#maximum_grid_items'));
  assert.deepEqual(doc[PROBE_CELL].type, 'label');
});

// ---- 4. once en copias inline ----------------------------------------------------------------------

test('onceTitleBindings: solo views que leen únicamente #title_text, sin condición y con el título vinculado antes', () => {
  const fetch = {binding_name: '#title_text'};
  const v = (src, extra = {}) => ({binding_type: 'view', source_property_name: src, target_property_name: '#visible', ...extra});
  const node = {controls: [
    {a: {bindings: [fetch, v("((#title_text - 'x') = #title_text)")]}},
    {b: {bindings: [fetch, v("(#title_text + #form_button_text)")]}},
    {c: {bindings: [fetch, v("(#title_text = 'x')", {binding_condition: 'always'})]}},
    {d: {bindings: [v("(#title_text = 'x')"), fetch]}},
    {e: {bindings: [v("(#title_text = 'x')")]}},
    {f: {bindings: [{binding_name: '#title_text', binding_type: 'collection', binding_collection_name: 'x'}, v("(#title_text = 'x')")]}},
    {g: {bindings: [fetch, {binding_name: '#form_text'}, v("(not (#title_text = 'x'))", {target_property_name: '#text'})]}},
  ]};
  assert.equal(onceTitleBindings(node), 2);
  const cond = (k) => node.controls.find((c) => c[k])[k].bindings.find((b) => b.binding_type === 'view').binding_condition;
  assert.deepEqual(['a', 'b', 'c', 'd', 'e', 'f', 'g'].map(cond), ['once', undefined, 'always', undefined, undefined, undefined, 'once']);
  assert.equal(onceTitleBindings(node), 0, 'idempotente');
});

test('once en copias: cada view de título puro de las copias inline lleva condición y el recuento coincide', () => {
  const src = (rp) => readJson(path.join(rp, 'ui/server_form.json'));
  const pure = (b) => b.binding_type === 'view' && typeof b.source_property_name === 'string'
    && new Set(b.source_property_name.match(/#[A-Za-z0-9_]+/g)).size === 1 && b.source_property_name.includes('#title_text');
  const collect = (node, out = []) => {
    if (Array.isArray(node)) node.forEach((n) => collect(n, out));
    else if (node && typeof node === 'object') {
      if (Array.isArray(node.bindings)) for (const b of node.bindings) if (b && pure(b)) out.push(b);
      Object.values(node).forEach((n) => collect(n, out));
    }
    return out;
  };
  const {serverForm: doc, onceBindings} = build();
  for (const [where, rp, prefix] of [['exp/journal', FIXTURE_RPS.exp, 'warland_experiencias_cuaderno'], ['venue/agenda', FIXTURE_RPS.venue, 'warland_venue_']]) {
    const pick = (d) => Object.entries(d).filter(([k]) => k.startsWith(prefix)).map(([, v]) => v);
    const before = collect(pick(src(rp))).filter((b) => b.binding_condition === undefined).length;
    const after = collect(pick(doc));
    assert.ok(onceBindings[where] > 0, where);
    // El filtro #visible del panel raíz también es de título puro en el origen, pero lo reescribe el enrutador (ya once).
    assert.equal(onceBindings[where], before - 1, where);
    assert.ok(after.every((b) => b.binding_condition !== undefined), `${where}: ningún view de título puro queda sin condición`);
  }
});

test('once en copias: fuera de los views de título puro, ningún binding cambia de condición', () => {
  const conds = (node, out = []) => {
    if (Array.isArray(node)) node.forEach((n) => conds(n, out));
    else if (node && typeof node === 'object') {
      if (Array.isArray(node.bindings)) for (const b of node.bindings) {
        const props = new Set(String(b?.source_property_name ?? '').match(/#[A-Za-z0-9_]+/g));
        const pureTitle = b?.binding_type === 'view' && props.size === 1 && props.has('#title_text');
        if (!pureTitle && b?.target_property_name !== '#visible') out.push(b.binding_condition ?? '-');
      }
      Object.values(node).forEach((n) => conds(n, out));
    }
    return out;
  };
  const {serverForm: doc} = build();
  for (const [rp, prefix] of [[FIXTURE_RPS.exp, 'warland_experiencias_cuaderno'], [FIXTURE_RPS.venue, 'warland_venue_']]) {
    const pick = (d) => Object.entries(d).filter(([k]) => k.startsWith(prefix)).map(([, v]) => v);
    assert.deepEqual(conds(pick(doc)).sort(), conds(pick(readJson(path.join(rp, 'ui/server_form.json')))).sort(), prefix);
  }
});

test('0.2.1: recuento exacto de once por interfaz inline (convertidos por onceTitleBindings y totales en la copia)', () => {
  const {serverForm: doc, onceBindings} = build();
  assert.deepEqual(onceBindings, {'exp/journal': 32, 'venue/agenda': 22});
  const count = (node) => {
    let c = 0;
    const walk = (v) => {
      if (Array.isArray(v)) return v.forEach(walk);
      if (!v || typeof v !== 'object') return;
      if (v.binding_condition === 'once') c++;
      Object.values(v).forEach(walk);
    };
    walk(node);
    return c;
  };
  const of = (prefix) => count(Object.entries(doc).filter(([k]) => k.startsWith(prefix)).map(([, v]) => v));
  // +1 en cada una: el filtro de visibilidad del panel raíz, que ya era once desde 0.1.7.
  assert.equal(of('warland_experiencias_cuaderno'), 33);
  assert.equal(of('warland_venue_'), 23);
});
