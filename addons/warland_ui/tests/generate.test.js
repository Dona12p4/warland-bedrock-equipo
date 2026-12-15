import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const load = (p) => import(pathToFileURL(path.resolve(p)).href);
const {buildServerForm, serializeServerForm, ROUTER_CONTROL} = await load('tools/router/generate.mjs');
const {parseCondition, evalCond} = await load('tools/router/condition.mjs');
const {loadRegistry} = await load('tools/router/registry.mjs');
const {FIXTURE_RPS} = await load('tests/helpers/fixture_rps.mjs');

const realRegistry = () => loadRegistry(path.resolve('registro/consumidores.json'));
const build = (registry = realRegistry(), rps = FIXTURE_RPS) => buildServerForm(registry, rps).serverForm;

const childName = (entry) => Object.keys(entry)[0];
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
    'warland_ui_diagnostic',
    'cajero',
  ]);
  assert.deepEqual(router.controls[2].warland_ui_diagnostic.controls, [{'warland_ui_diagnostic@warland_ui_diagnostic.root': {}}]);
  assert.deepEqual(router.controls[3].cajero.controls, [{'normal@warland_book.route': {}}]);
  assert.deepEqual(router.controls[3].cajero.size, ['100%', '100%']);
  assert.deepEqual(router.controls[2].warland_ui_diagnostic.size, [0, 0]);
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

// Review Focus 5: exactamente un hijo visible por título.
const ROUTE = {
  exp: 'exp_journal@server_form.warland_experiencias_cuaderno',
  venue: 'venue_agenda@server_form.warland_venue_agenda',
  diag: 'warland_ui_diagnostic',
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
  // Marca desconocida + prefijo heredado: lo desconocido nunca cae en una ruta heredada.
  ['Cuaderno de pesca · [WLUI1|desconocido|x]', 'cajero'],
  ['[WLUI1|exp|journa]', 'cajero'],
  ['[wlui1|exp|journal]', 'cajero'],
];
for (const [title, expected] of BATTERY) {
  test(`batería de títulos: ${JSON.stringify(title)} → ${expected}`, () => {
    const doc = build();
    const visible = doc[ROUTER_CONTROL].controls
      .filter((entry) => evalCond(parseCondition(visibleOf(doc, entry)[0].source_property_name), title))
      .map(childName);
    assert.deepEqual(visible, [ROUTE[expected]]);
  });
}

test('la batería también se cumple con una ruta heredada de un consumidor namespace', () => {
  const reg = realRegistry();
  reg.consumers.find((c) => c.addonId === 'warland_ui').interfaces[0].legacyTitlePrefixes = ['Diagnóstico · '];
  const doc = build(reg);
  const names = doc[ROUTER_CONTROL].controls.map(childName);
  assert.deepEqual(names, [ROUTE.exp, ROUTE.venue, 'warland_ui_diagnostic', 'warland_ui_diagnostic_heredado', 'cajero']);
  const cases = [
    ['Diagnóstico · x', 'warland_ui_diagnostic_heredado'],
    ['[WLUI1|warland_ui|diagnostic]', 'warland_ui_diagnostic'],
    ['Diagnóstico · [WLUI1|warland_ui|diagnostic]', 'warland_ui_diagnostic'],
    ['Cuaderno de pesca · Diagnóstico · ', ROUTE.exp],
    ['Diagnóstico · [WLUI1|otro|x]', 'cajero'],
    ['nada', 'cajero'],
  ];
  for (const [title, want] of cases) {
    const visible = doc[ROUTER_CONTROL].controls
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
