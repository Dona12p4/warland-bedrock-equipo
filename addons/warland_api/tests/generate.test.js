import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const load = (p) => import(pathToFileURL(path.resolve(p)).href);
const {buildServerForm, serializeServerForm, stripMarkInContentBindings, ROUTER_CONTROL, PROBE_CONTROL, PROBE_TOKEN, PROBE_MARK, PROBE_TESTS} = await load('tools/router/generate.mjs');
const {parseCondition, evalCond} = await load('tools/router/condition.mjs');
const {loadRegistry} = await load('tools/router/registry.mjs');
const {INLINE_RPS: FIXTURE_RPS, withExpInline} = await load('tests/helpers/fixture_rps.mjs'); // 0.2.2: el mecanismo inline se prueba con exp inline

const shippedRegistry = () => withExpInline(loadRegistry(path.resolve('registro/consumidores.json')));
// El registro real (0.1.4) NO enruta el diagnostico; estas pruebas ejercitan el generador con la interfaz
// de diagnostico reactivada (la especificacion y el generador siguen en el repositorio).
const realRegistry = () => {
  const reg = shippedRegistry();
  reg.consumers.find((c) => c.addonId === 'warland_ui').interfaces.push({
    interfaceId: 'diagnostic',
    design: {kind: 'namespace', control: 'warland_ui_diagnostic.root', uiSpec: 'registro/ui/warland_ui_diagnostic.ui.json'},
  });
  return reg;
};
const build = (registry = realRegistry(), rps = FIXTURE_RPS) => buildServerForm(registry, rps).serverForm;

const childName = (entry) => Object.keys(entry)[0];
// 0.1.7: la sonda es un hijo del enrutador pero no una ruta.
const routeEntries = (doc) => doc[ROUTER_CONTROL].controls.filter((e) => childName(e) !== PROBE_CONTROL);
const visibleOf = (doc, entry) => {
  // El filtro de un hijo está en su propio cuerpo (envoltorio o respaldo) o, si es una referencia
  // `nombre@server_form.panel`, en el panel copiado al documento.
  const [key, body] = Object.entries(entry)[0];
  const target = Array.isArray(body.bindings) ? body : doc[key.split('@server_form.')[1]];
  return target.bindings.filter((b) => b.target_property_name === '#visible');
};

test('ROUTER_CONTROL es warland_ui_router', () => { assert.equal(ROUTER_CONTROL, 'warland_ui_router'); });

test('salida determinista: dos construcciones dan bytes idénticos', () => {
  const a = serializeServerForm(build());
  const b = serializeServerForm(build());
  assert.ok(Buffer.isBuffer(a));
  assert.ok(a.equals(b));
  const text = a.toString('utf8');
  assert.ok(text.endsWith('}\n'));
  assert.ok(text.includes('Maestría de Warland · '), 'UTF-8 sin escapar');
  assert.equal(text, JSON.stringify(JSON.parse(text), null, 2) + '\n');
});

test('main_screen_content: factory de Cajero con long_form → @server_form.warland_ui_router', () => {
  const doc = build();
  assert.equal(doc.namespace, 'server_form');
  assert.deepEqual(Object.keys(doc).slice(0, 3), ['namespace', 'main_screen_content', ROUTER_CONTROL]);
  assert.deepEqual(doc.main_screen_content, {
    type: 'panel', size: ['100%', '100%'],
    controls: [{server_form_factory: {type: 'factory', control_ids: {
      long_form: '@server_form.warland_ui_router', custom_form: '@warland_cash.dispatch',
    }, size: ['100%', '100%']}}],
  });
});

test('router: hijos en orden marca/inline → heredado → respaldo', () => {
  const doc = build();
  const router = doc[ROUTER_CONTROL];
  assert.equal(router.type, 'panel');
  assert.deepEqual(router.size, ['100%', '100%'], 'hereda el tamaño del factory de Cajero 1.2.17');
  assert.deepEqual(router.controls.map(childName), [
    'exp_journal@server_form.warland_experiencias_cuaderno',
    'venue_agenda@server_form.warland_venue_agenda',
    'warland_ui_demo',
    'warland_ui_diagnostic',
    'cajero',
    PROBE_CONTROL,
  ]);
  assert.deepEqual(router.controls[2].warland_ui_demo.controls, [{'warland_ui_demo@warland_ui_demo.demo': {}}]);
  assert.deepEqual(router.controls[3].warland_ui_diagnostic.controls, [{'warland_ui_diagnostic@warland_ui_diagnostic.root': {}}]);
  assert.deepEqual(router.controls[4].cajero.controls, [{'normal@warland_book.route': {}}]);
  assert.deepEqual(router.controls[4].cajero.size, ['100%', '100%']);
  assert.deepEqual(router.controls[3].warland_ui_diagnostic.size, [0, 0]);
});

test('Cajero sin size en el factory (< 1.2.17) sigue aceptándose y el enrutador queda a 0x0', () => {
  const rps = copyFixtures();
  editJson(path.join(rps.cajero, 'ui/server_form.json'), (d) => { delete d.main_screen_content.controls[0].server_form_factory.size; });
  assert.deepEqual(build(realRegistry(), rps)[ROUTER_CONTROL].size, [0, 0]);
});

test('los controles inline se copian con su prefijo y sin main_screen_content ajeno', () => {
  const doc = build();
  const keys = Object.keys(doc);
  assert.ok(keys.includes('warland_experiencias_cuaderno_desplazamiento@common.scrollbar_box_image'));
  assert.ok(keys.includes('warland_venue_leaf_button'));
  assert.ok(!keys.includes('warland_experiencias_ruta'));
  assert.ok(!keys.includes('long_form'));
});

test('cada panel destino tiene exactamente un binding #visible de tipo view y vincula #title_text', () => {
  const doc = build();
  for (const entry of doc[ROUTER_CONTROL].controls) {
    const vis = visibleOf(doc, entry);
    assert.equal(vis.length, 1, childName(entry));
    assert.equal(vis[0].binding_type, 'view');
    assert.doesNotThrow(() => parseCondition(vis[0].source_property_name));
    const [key, body] = Object.entries(entry)[0];
    const target = Array.isArray(body.bindings) ? body : doc[key.split('@server_form.')[1]];
    assert.ok(target.bindings.some((b) => b.binding_name === '#title_text'));
  }
});

// 0.1.5 (docs/OPTIMIZACION_UI.md): el título de un formulario no cambia mientras está abierto, así que los
// bindings que el enrutador genera se evalúan una sola vez (`binding_condition: "once"`, patrón vanilla
// progress_screen/manifest_validation_screen) en vez de en cada fotograma.
const titleBindingIndex = (bindings) => bindings.findIndex((b) => b.binding_name === '#title_text' && b.binding_type === undefined);

test('0.1.5: el filtro #visible de cada ruta se evalúa una sola vez (binding_condition once)', () => {
  const doc = build();
  for (const entry of doc[ROUTER_CONTROL].controls) {
    const [vis] = visibleOf(doc, entry);
    assert.equal(vis.binding_condition, 'once', childName(entry));
  }
});

test('0.1.5: en los envoltorios propios (respaldo y namespace) #title_text también es once y precede al filtro', () => {
  const doc = build();
  const wrappers = doc[ROUTER_CONTROL].controls.map((e) => Object.values(e)[0]).filter((b) => Array.isArray(b.bindings));
  assert.ok(wrappers.length >= 2, 'respaldo + diagnóstico');
  for (const w of wrappers) {
    assert.deepEqual(w.bindings[0], {binding_name: '#title_text', binding_condition: 'once'});
    assert.equal(w.bindings[1].target_property_name, '#visible');
  }
});

test('0.1.5: en los paneles inline copiados solo cambia el filtro #visible; su #title_text queda intacto y va antes', () => {
  const doc = build();
  for (const panel of ['warland_experiencias_cuaderno', 'warland_venue_agenda']) {
    const b = doc[panel].bindings;
    const t = titleBindingIndex(b);
    const v = b.findIndex((x) => x.target_property_name === '#visible');
    assert.deepEqual(b[t], {binding_name: '#title_text'}, panel);
    assert.ok(t < v, `${panel}: #title_text antes del filtro`);
  }
});

test('0.1.5: lanza si el panel inline vincula #title_text después del filtro (once leería un título vacío)', () => {
  const rps = copyFixtures();
  editJson(path.join(rps.venue, 'ui/server_form.json'), (d) => {
    d.warland_venue_agenda.bindings.reverse();
  });
  assert.throws(() => build(realRegistry(), rps), /warland_venue_agenda.*#title_text.*antes/);
});

// Review Focus 5: exactamente un hijo visible por título.
const ROUTE = {
  exp: 'exp_journal@server_form.warland_experiencias_cuaderno',
  venue: 'venue_agenda@server_form.warland_venue_agenda',
  diag: 'warland_ui_diagnostic',
  demo: 'warland_ui_demo',
  cajero: 'cajero',
};
const BATTERY = [
  ['[WLUI1|exp|journal]x', 'exp'],
  ['[WLUI1|venue|agenda]x', 'venue'],
  ['[WLUI1|warland_ui|diagnostic]x', 'diag'],
  ['Cuaderno de pesca · x', 'exp'],
  ['Agenda de Warland · x', 'venue'],
  ['Bestiario de Warland · x', 'venue'],
  ['Maestría de Warland · x', 'venue'],
  ['Cuaderno de pesca · [WLUI1|venue|agenda]', 'venue'],
  ['[WLUI1|desconocido|x]', 'cajero'],
  ['[WLUI2|exp|journal]', 'cajero'],
  ['Cofre', 'cajero'],
  ['', 'cajero'],
  // Pre-flight F4: prefijos heredados en un mismo título → gana el anterior en el registro (como el puente).
  ['Cuaderno de pesca · Agenda de Warland · x', 'exp'],
  ['Agenda de Warland · Cuaderno de pesca · x', 'exp'],
  // Dos marcas: gana la primera en orden de registro (no la primera en el título; límite documentado).
  ['[WLUI1|exp|journal][WLUI1|venue|agenda]', 'exp'],
  ['[WLUI1|venue|agenda][WLUI1|exp|journal]', 'exp'],
  ['[WLUI1|warland_ui|diagnostic] texto [WLUI1|venue|agenda]', 'venue'],
  // Marca dentro de texto de usuario: el enrutador la ve igual (no puede anclar al inicio).
  ['Agenda de Warland · nota del jugador [WLUI1|exp|journal]', 'exp'],
  // 0.1.7: marca desconocida + prefijo heredado → la interfaz del prefijo (solo excluye marcas registradas de otras).
  ['Cuaderno de pesca · [WLUI1|desconocido|x]', 'exp'],
  ['Bestiario de Warland · [WLUI1|desconocido|x]', 'venue'],
  // 0.1.7: título marcado que además lleva su prefijo heredado (cuaderno migrado al SDK).
  ['[WLUI1|exp|journal]Cuaderno de pesca · Bitácora[seca]', 'exp'],
  ['[WLUI1|venue|agenda]Bestiario de Warland · I', 'venue'],
  // 0.1.7: marca de otra interfaz + prefijo heredado → la interfaz marcada.
  ['[WLUI1|venue|agenda]Cuaderno de pesca · x', 'venue'],
  ['[WLUI1|exp|journal]Bestiario de Warland · x', 'exp'],
  ['[WLUI1|warland_ui|diagnostic]Agenda de Warland · x', 'diag'],
  // Título de la sonda: el formulario sigue en el respaldo (en el registro de pruebas con diagnóstico, va a él).
  ['[WLUI1|warland_ui|diagnostic]WLUI-SONDA Warland UI', 'diag'],
  ['WLUI-SONDA', 'cajero'],
  ['[WLUI1|exp|journa]', 'cajero'],
  // 0.2.0: interfaz demo, ruta solo-marca (sin prefijo heredado).
  ['[WLUI1|warland_ui|demo]WLUI-SONDA Demo de Warland UI', 'demo'],
  ['[WLUI1|warland_ui|demo]', 'demo'],
  ['Cuaderno de pesca · [WLUI1|warland_ui|demo]', 'demo'],
  ['[WLUI1|warland_ui|demo]Agenda de Warland · x', 'demo'],
  ['[WLUI1|exp|journal][WLUI1|warland_ui|demo]', 'exp'],
  ['WLUI-SONDA Demo de Warland UI', 'cajero'],
  ['[wlui1|exp|journal]', 'cajero'],
];
for (const [title, expected] of BATTERY) {
  test(`batería de títulos: ${JSON.stringify(title)} → ${expected}`, () => {
    const doc = build();
    const visible = routeEntries(doc)
      .filter((entry) => evalCond(parseCondition(visibleOf(doc, entry)[0].source_property_name), title))
      .map(childName);
    assert.deepEqual(visible, [ROUTE[expected]]);
  });
}

test('la batería también se cumple con una ruta heredada de un consumidor namespace (un solo hijo, 0.2.2)', () => {
  const reg = realRegistry();
  reg.consumers.find((c) => c.addonId === 'warland_ui').interfaces.find((i) => i.interfaceId === 'diagnostic').legacyTitlePrefixes = ['Diagnóstico · '];
  const doc = build(reg);
  const names = doc[ROUTER_CONTROL].controls.map(childName);
  assert.deepEqual(names, [ROUTE.exp, ROUTE.venue, 'warland_ui_demo', 'warland_ui_diagnostic', 'cajero', PROBE_CONTROL]);
  const cases = [
    ['Diagnóstico · x', 'warland_ui_diagnostic'],
    ['[WLUI1|warland_ui|diagnostic]', 'warland_ui_diagnostic'],
    ['Diagnóstico · [WLUI1|warland_ui|diagnostic]', 'warland_ui_diagnostic'],
    ['Cuaderno de pesca · Diagnóstico · ', ROUTE.exp],
    ['Diagnóstico · [WLUI1|otro|x]', 'warland_ui_diagnostic'],
    ['[WLUI1|exp|journal]Diagnóstico · ', ROUTE.exp],
    ['nada', 'cajero'],
  ];
  for (const [title, want] of cases) {
    const visible = routeEntries(doc)
      .filter((entry) => evalCond(parseCondition(visibleOf(doc, entry)[0].source_property_name), title))
      .map(childName);
    assert.deepEqual(visible, [want], title);
  }
});

// ---- Errores --------------------------------------------------------------------------------------

const tmpRoots = [];
test.after(() => { for (const d of tmpRoots) fs.rmSync(d, {recursive: true, force: true}); });

/** Copia las fixtures a un directorio temporal y devuelve el mapa addonId → ruta copiada. */
const copyFixtures = () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'wlui-rps-'));
  tmpRoots.push(root);
  const out = {};
  for (const [id, src] of Object.entries(FIXTURE_RPS)) {
    out[id] = path.join(root, id);
    fs.cpSync(src, out[id], {recursive: true});
  }
  return out;
};
const editJson = (file, fn) => {
  const doc = JSON.parse(fs.readFileSync(file, 'utf8'));
  const res = fn(doc);
  fs.writeFileSync(file, JSON.stringify(res ?? doc));
};

test('lanza si un consumidor namespace trae ui/server_form.json', () => {
  const rps = copyFixtures();
  fs.writeFileSync(path.join(rps.warland_ui, 'ui/server_form.json'), JSON.stringify({namespace: 'server_form', main_screen_content: {type: 'panel'}}));
  assert.throws(() => build(realRegistry(), rps), /warland_ui.*server_form\.json/);
});

test('lanza si falta la plantilla ui/<ns>.json de un consumidor namespace', () => {
  const rps = copyFixtures();
  fs.rmSync(path.join(rps.warland_ui, 'ui/warland_ui_diagnostic.json'));
  assert.throws(() => build(realRegistry(), rps), /warland_ui.*warland_ui_diagnostic\.json/);
});

test('lanza si la plantilla existe pero falta el control', () => {
  const rps = copyFixtures();
  editJson(path.join(rps.warland_ui, 'ui/warland_ui_diagnostic.json'), (d) => { delete d.root; });
  assert.throws(() => build(realRegistry(), rps), /warland_ui_diagnostic\.root/);
});

test('lanza si la plantilla tiene otro namespace', () => {
  const rps = copyFixtures();
  editJson(path.join(rps.warland_ui, 'ui/warland_ui_diagnostic.json'), (d) => { d.namespace = 'otro'; });
  assert.throws(() => build(realRegistry(), rps), /namespace/);
});

test('lanza si _ui_defs.json del consumidor namespace no registra su plantilla', () => {
  const rps = copyFixtures();
  editJson(path.join(rps.warland_ui, 'ui/_ui_defs.json'), (d) => { d.ui_defs = []; });
  assert.throws(() => build(realRegistry(), rps), /_ui_defs\.json/);
});

test('lanza si el factory de Cajero no es el esperado', () => {
  const rps = copyFixtures();
  editJson(path.join(rps.cajero, 'ui/server_form.json'), (d) => { d.main_screen_content.controls[0].server_form_factory.control_ids.long_form = '@otro.x'; });
  assert.throws(() => build(realRegistry(), rps), /Cajero|cajero/);
});

test('lanza si server_form.json de Cajero tiene claves extra', () => {
  const rps = copyFixtures();
  editJson(path.join(rps.cajero, 'ui/server_form.json'), (d) => { d.extra = {}; });
  assert.throws(() => build(realRegistry(), rps), /cajero/i);
});

test('lanza si _ui_defs.json de Cajero no registra una ruta', () => {
  const rps = copyFixtures();
  editJson(path.join(rps.cajero, 'ui/_ui_defs.json'), (d) => { d.ui_defs = ['ui/warland_cash.json']; });
  assert.throws(() => build(realRegistry(), rps), /_ui_defs\.json/);
});

test('lanza si falta el panel destino de una ruta de Cajero', () => {
  const rps = copyFixtures();
  editJson(path.join(rps.cajero, 'ui/warland_book.json'), (d) => { delete d.route; });
  assert.throws(() => build(realRegistry(), rps), /warland_book\.route/);
});

test('lanza si una referencia local server_form.x no tiene control', () => {
  const rps = copyFixtures();
  editJson(path.join(rps.venue, 'ui/server_form.json'), (d) => { d.warland_venue_agenda.controls.push({'x@server_form.warland_venue_fantasma': {}}); });
  assert.throws(() => build(realRegistry(), rps), /warland_venue_fantasma/);
});

test('lanza si falta el panel inline', () => {
  const rps = copyFixtures();
  editJson(path.join(rps.exp, 'ui/server_form.json'), (d) => { delete d.warland_experiencias_cuaderno; });
  assert.throws(() => build(realRegistry(), rps), /warland_experiencias_cuaderno/);
});

test('lanza si el panel inline no vincula #title_text', () => {
  const rps = copyFixtures();
  editJson(path.join(rps.venue, 'ui/server_form.json'), (d) => {
    d.warland_venue_agenda.bindings = d.warland_venue_agenda.bindings.filter((b) => b.binding_name !== '#title_text');
  });
  assert.throws(() => build(realRegistry(), rps), /#title_text/);
});

test('lanza si el panel inline tiene dos filtros de visibilidad', () => {
  const rps = copyFixtures();
  editJson(path.join(rps.venue, 'ui/server_form.json'), (d) => {
    d.warland_venue_agenda.bindings.push({binding_type: 'view', source_property_name: '(true)', target_property_name: '#visible'});
  });
  assert.throws(() => build(realRegistry(), rps), /visibilidad/);
});

test('lanza si el filtro de visibilidad no es de tipo view', () => {
  const rps = copyFixtures();
  editJson(path.join(rps.venue, 'ui/server_form.json'), (d) => {
    const b = d.warland_venue_agenda.bindings.find((x) => x.target_property_name === '#visible');
    b.binding_type = 'global';
  });
  assert.throws(() => build(realRegistry(), rps), /visibilidad/);
});

test('lanza si falta la ruta RP de un consumidor', () => {
  const {venue, ...rest} = FIXTURE_RPS;
  void venue;
  assert.throws(() => build(realRegistry(), rest), /venue/);
});

test('lanza ante dos interfaces con la misma marca (re-verificación del generador)', () => {
  const reg = realRegistry();
  const exp = reg.consumers.find((c) => c.addonId === 'exp');
  exp.interfaces.push({...exp.interfaces[0], legacyTitlePrefixes: undefined});
  assert.throws(() => build(reg), /marca duplicada.*\[WLUI1\|exp\|journal\]/);
});

test('lanza ante dos interfaces inline con el mismo panel o prefijo', () => {
  const reg = realRegistry();
  reg.consumers.find((c) => c.addonId === 'exp').interfaces.push({
    interfaceId: 'otra', design: {kind: 'inline', prefix: 'warland_experiencias_cuaderno', panel: 'warland_experiencias_cuaderno'},
  });
  assert.throws(() => build(reg), /ruta ambigua.*warland_experiencias_cuaderno/);
});

test('lanza ante dos interfaces namespace con el mismo control', () => {
  const reg = realRegistry();
  reg.consumers.find((c) => c.addonId === 'warland_ui').interfaces.push({
    interfaceId: 'otra', design: {kind: 'namespace', control: 'warland_ui_diagnostic.root'},
  });
  assert.throws(() => build(reg), /ruta ambigua.*warland_ui_diagnostic\.root/);
});

test('lanza si dos rutas producen el mismo nombre de hijo', () => {
  // a_b/c y a/b_c darían ambos el hijo "a_b_c".
  const reg = realRegistry();
  reg.consumers.push(
    {addonId: 'a_b', contractVersion: 1, rpPath: 'x', interfaces: [{interfaceId: 'c', design: {kind: 'namespace', control: 'uno.root'}}]},
    {addonId: 'a', contractVersion: 1, rpPath: 'x', interfaces: [{interfaceId: 'b_c', design: {kind: 'namespace', control: 'dos.root'}}]},
  );
  assert.throws(() => build(reg, {...FIXTURE_RPS, a_b: FIXTURE_RPS.warland_ui, a: FIXTURE_RPS.warland_ui}), /nombre de ruta duplicado.*a_b_c/);
});

test('lanza si los prefijos inline se solapan y copian el mismo control dos veces', () => {
  const reg = realRegistry();
  const venue = reg.consumers.find((c) => c.addonId === 'venue');
  venue.interfaces.push({interfaceId: 'leaf', design: {kind: 'inline', prefix: 'warland_venue_leaf', panel: 'warland_venue_leaf_button'}});
  assert.throws(() => build(reg), /control duplicado.*warland_venue_leaf_button/);
});

// Task 10: la plantilla de warland_ui vive en el propio RP de salida, que ya contiene server_form.json.
test('opts.outRp: el server_form.json del RP de salida no cuenta como redefinición ajena', () => {
  const rps = copyFixtures();
  fs.writeFileSync(path.join(rps.warland_ui, 'ui/server_form.json'), JSON.stringify({namespace: 'server_form', main_screen_content: {type: 'panel'}}));
  assert.throws(() => buildServerForm(realRegistry(), rps), /warland_ui.*server_form\.json/);
  assert.doesNotThrow(() => buildServerForm(realRegistry(), rps, {outRp: rps.warland_ui}));
  assert.throws(() => buildServerForm(realRegistry(), rps, {outRp: path.join(rps.warland_ui, '..')}), /warland_ui.*server_form\.json/);
});

test('0.1.4: el registro real no enruta el diagnostico (sin ruta ni namespace en el router)', () => {
  const doc = build(shippedRegistry());
  const names = doc[ROUTER_CONTROL].controls.map(childName);
  assert.ok(!names.some((n) => n.includes('warland_ui_diagnostic')), names.join(','));
  assert.ok(!JSON.stringify(doc).includes('warland_ui_diagnostic.root'));
});

// 0.1.6 (informe de Codex 2026-12-15): con el título marcado, las expresiones del consumidor que derivan
// contenido de #title_text (#texture, #text...) conservarían la marca por delante. El generador resta la marca
// antes de la expresión del consumidor; los filtros #visible no se tocan.
const MARK_EXP = '[WLUI1|exp|journal]';
const MARK_VENUE = '[WLUI1|venue|agenda]';

// Evaluador mínimo de la resta de cadenas de JSON UI: `(#title_text - 'a' - 'b')` quita cada texto del título.
function evalSub(expr, title) {
  const toks = expr.match(/#title_text|'[^']*'|\(|\)|-/g);
  let i = 0;
  const term = () => {
    const t = toks[i++];
    if (t === '(') { const v = sub(); assert.equal(toks[i++], ')'); return v; }
    return t === '#title_text' ? title : t.slice(1, -1);
  };
  const sub = () => {
    let v = term();
    while (toks[i] === '-') { i++; v = v.split(term()).join(''); }
    return v;
  };
  const out = sub();
  assert.equal(i, toks.length, expr);
  return out;
}

const collect = (node, pred, out = []) => {
  if (Array.isArray(node)) node.forEach((n) => collect(n, pred, out));
  else if (node && typeof node === 'object') {
    if (typeof node.source_property_name === 'string' && pred(node)) out.push(node);
    Object.values(node).forEach((n) => collect(n, pred, out));
  }
  return out;
};
const isContent = (b) => b.target_property_name !== '#visible' && b.source_property_name.includes('#title_text');
const sourceDoc = (rp) => JSON.parse(fs.readFileSync(path.join(rp, 'ui/server_form.json'), 'utf8'));

test('0.1.6: #texture sobre #title_text resta la marca y da la misma ruta con título marcado y heredado', () => {
  const doc = build();
  const orig = collect(sourceDoc(FIXTURE_RPS.experiencias ?? FIXTURE_RPS.exp), isContent);
  const gen = collect(doc.warland_experiencias_cuaderno, isContent);
  assert.ok(orig.length > 0 && gen.length > 0);
  const tex = gen.find((b) => b.target_property_name === '#texture');
  assert.ok(tex);
  assert.ok(tex.source_property_name.includes(`(#title_text - '${MARK_EXP}')`));
  const origTex = orig.find((b) => b.target_property_name === '#texture');
  // La expresión original, evaluada con el título legacy, es la referencia.
  const legacy = 'Cuaderno de pesca · Ficha[capturas]';
  const marked = `${MARK_EXP}${legacy}`;
  assert.equal(evalSub(tex.source_property_name, marked), evalSub(tex.source_property_name, legacy));
  assert.equal(evalSub(tex.source_property_name, legacy), evalSub(origTex.source_property_name, legacy));
  // sin la corrección la marca quedaría delante
  assert.ok(evalSub(origTex.source_property_name, marked).startsWith(MARK_EXP));
});

test('0.1.6: toda expresión de contenido copiada, con todas sus apariciones de #title_text, queda envuelta', () => {
  const doc = build();
  const all = [...collect(doc.warland_experiencias_cuaderno, isContent)];
  const exp = JSON.stringify(sourceDoc(FIXTURE_RPS.experiencias ?? FIXTURE_RPS.exp));
  assert.ok(all.length > 0);
  for (const b of all) {
    const total = b.source_property_name.split('#title_text').length - 1;
    const wrapped = b.source_property_name.split(`(#title_text - '${MARK_EXP}')`).length - 1;
    assert.equal(wrapped, total, b.source_property_name);
  }
  assert.ok(exp.length > 0);
  // varias apariciones en una misma expresión
  const node = {bindings: [{source_property_name: "((#title_text - 'a') + #title_text)", target_property_name: '#text'}]};
  assert.equal(stripMarkInContentBindings(node, MARK_EXP), 1);
  assert.equal(node.bindings[0].source_property_name, `(((#title_text - '${MARK_EXP}') - 'a') + (#title_text - '${MARK_EXP}'))`);
});

test('0.1.6: los bindings #visible y los que no usan #title_text quedan intactos', () => {
  const doc = build();
  for (const [panel, rpKey] of [['warland_experiencias_cuaderno', 'experiencias'], ['warland_venue_agenda', 'venue']]) {
    const key = FIXTURE_RPS[rpKey] ? rpKey : 'exp';
    const orig = collect(sourceDoc(FIXTURE_RPS[key]), (b) => b.target_property_name === '#visible').map((b) => b.source_property_name);
    const gen = collect(doc[panel], (b) => b.target_property_name === '#visible').map((b) => b.source_property_name);
    // todos los filtros anidados del original (menos el del panel raíz, reescrito por el enrutador) siguen idénticos
    // el único #visible que cambia es el del panel raíz (reescrito por el enrutador, con marcas)
    const changed = gen.filter((g) => !orig.includes(g));
    assert.equal(changed.length, 1, panel);
    assert.ok(changed[0].includes('[WLUI1|'));
    assert.ok(gen.every((g) => !g.includes(`(#title_text - '${MARK_EXP}') -`)));
  }
  const noTitle = {bindings: [{source_property_name: "('a' + 'b')", target_property_name: '#text'}, {source_property_name: "(#title_text = 'x')", target_property_name: '#visible'}]};
  assert.equal(stripMarkInContentBindings(noTitle, MARK_EXP), 0);
  assert.equal(noTitle.bindings[1].source_property_name, "(#title_text = 'x')");
});

test('0.1.6: cada consumidor inline usa su propia marca', () => {
  const doc = build();
  const wrappedWith = (panel, mark) => collect(doc[panel], (b) => isContent(b) && b.source_property_name.includes(`(#title_text - '${mark}')`));
  assert.ok(wrappedWith('warland_experiencias_cuaderno', MARK_EXP).length > 0);
  assert.equal(wrappedWith('warland_experiencias_cuaderno', MARK_VENUE).length, 0);
  // los bindings de contenido de la agenda (si los hay) llevan solo la marca de venue
  assert.equal(wrappedWith('warland_venue_agenda', MARK_EXP).length, 0);
});

test('0.1.6: idempotente (regenerar da los mismos bytes) y no vuelve a envolver una expresión ya envuelta', () => {
  const a = serializeServerForm(build());
  const b = serializeServerForm(build());
  assert.ok(a.equals(b));
  const node = {bindings: [{source_property_name: `((#title_text - '${MARK_EXP}') - 'x')`, target_property_name: '#text'}]};
  assert.equal(stripMarkInContentBindings(node, MARK_EXP), 0);
  assert.equal(stripMarkInContentBindings(node, MARK_EXP), 0);
});

// ---- 0.1.7: enrutado robusto y sonda --------------------------------------------------------------

// Evaluador con un cliente "que no reconoce" ciertos literales: contains(T) es falso si fails(T).
const evalClient = (c, title, fails) => {
  switch (c.op) {
    case 'contains': return !fails(c.text) && title.includes(c.text);
    case 'not': return !evalClient(c.arg, title, fails);
    case 'and': return c.args.every((a) => evalClient(a, title, fails));
    case 'or': return c.args.some((a) => evalClient(a, title, fails));
    default: throw new Error(c.op);
  }
};
const visibleWith = (doc, title, fails) => routeEntries(doc)
  .filter((entry) => evalClient(parseCondition(visibleOf(doc, entry)[0].source_property_name), title, fails))
  .map(childName);
const CLIENTS = {
  'todo casa': () => false,
  'marcas completas no casan': (t) => /^\[WLUI1\|[a-z0-9_]+\|[a-z0-9_]+\]$/.test(t),
  'nada con corchetes casa': (t) => t.includes('[') || t.includes(']'),
};

for (const [client, fails] of Object.entries(CLIENTS)) {
  test(`0.1.7 (${client}): título marcado + heredado llega a su interfaz y exactamente una ruta es visible`, () => {
    for (const doc of [build(), build(shippedRegistry())]) {
      assert.deepEqual(visibleWith(doc, '[WLUI1|exp|journal]Cuaderno de pesca · Bitácora[seca]', fails), [ROUTE.exp]);
      assert.deepEqual(visibleWith(doc, '[WLUI1|venue|agenda]Bestiario de Warland · I', fails), [ROUTE.venue]);
      assert.deepEqual(visibleWith(doc, 'Cuaderno de pesca · Mapa', fails), [ROUTE.exp]);
      assert.deepEqual(visibleWith(doc, 'Cofre', fails), ['cajero']);
      assert.deepEqual(visibleWith(doc, '[WLUI1|desconocido|x]', fails), ['cajero']);
      for (const [title] of BATTERY) assert.equal(visibleWith(doc, title, fails).length, 1, `${client}: ${JSON.stringify(title)}`);
    }
  });
}

test('0.1.7: filtro del cuaderno = marca propia OR (heredado AND sin marcas de otras interfaces)', () => {
  const doc = build(shippedRegistry());
  const [vis] = visibleOf(doc, routeEntries(doc)[0]);
  // 0.2.0: la marca de la demo es una marca registrada más que la rama heredada excluye.
  assert.equal(vis.source_property_name,
    "((not ((#title_text - '[WLUI1|exp|journal]') = #title_text)) or ((not ((#title_text - 'Cuaderno de pesca · ') = #title_text)) and ((#title_text - '[WLUI1|venue|agenda]' - '[WLUI1|warland_ui|demo]') = #title_text)))");
  for (const e of routeEntries(doc)) {
    assert.ok(!visibleOf(doc, e)[0].source_property_name.includes("'[WLUI1|'"), `${childName(e)}: sin guarda genérica [WLUI1|`);
  }
});

test('0.1.7: el respaldo es el complemento exacto de la unión de rutas', () => {
  const doc = build(shippedRegistry());
  const entries = routeEntries(doc);
  const fallback = parseCondition(visibleOf(doc, entries.at(-1))[0].source_property_name);
  const others = entries.slice(0, -1).map((e) => parseCondition(visibleOf(doc, e)[0].source_property_name));
  const titles = [...BATTERY.map(([t]) => t), 'Maestría de Warland · [WLUI1|exp|journal]', '[WLUI1|warland_ui|diagnostic]WLUI-SONDA Warland UI'];
  for (const t of titles) assert.equal(evalCond(fallback, t), !others.some((c) => evalCond(c, t)), t);
});

test('0.1.7: el título del diagnóstico cae en el respaldo con el registro real', () => {
  const doc = build(shippedRegistry());
  assert.deepEqual(visibleWith(doc, '[WLUI1|warland_ui|diagnostic]WLUI-SONDA Warland UI', () => false), ['cajero']);
});

