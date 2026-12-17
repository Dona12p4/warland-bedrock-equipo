import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const load = (p) => import(pathToFileURL(path.resolve(p)).href);
const {generateUi, serializeUi, mergeUiDefs} = await load('tools/ui/generate.mjs');
const {UiSpecError} = await load('tools/ui/schema.mjs');
const {parseCondition, evalCond} = await load('tools/router/condition.mjs');
const {buildServerForm} = await load('tools/router/generate.mjs');
const {FIXTURE_RPS} = await load('tests/helpers/fixture_rps.mjs');

const FIXTURES = path.resolve('tests/fixtures/ui');
const readFixture = (name) => JSON.parse(fs.readFileSync(path.join(FIXTURES, name), 'utf8'));
const completo = () => readFixture('completo.ui.json');
const MARK = '[WLUI1|prueba|libro]';
const NS = 'prueba_libro';

// ---- Ayudantes -----------------------------------------------------------------------------------

/** Recorre todos los controles anidados: [nombre (sin @…), cuerpo, clave completa]. */
function* controls(body) {
  for (const entry of Array.isArray(body?.controls) ? body.controls : []) {
    for (const [key, child] of Object.entries(entry)) {
      yield [key.split('@')[0], child, key];
      yield* controls(child);
    }
  }
}
function allControls(doc) {
  const out = [['root', doc.root, 'root']];
  for (const c of controls(doc.root)) out.push(c);
  return out;
}
const find = (doc, name, opcional = false) => {
  const hit = allControls(doc).find(([n]) => n === name);
  if (opcional && !hit) return undefined;
  assert.ok(hit, `no existe el control ${name}`);
  return hit[1];
};
const visibleBindings = (body) => (body.bindings ?? []).filter((b) => b.target_property_name === '#visible');
const visibleCond = (body) => {
  const vis = visibleBindings(body);
  assert.equal(vis.length, 1, 'un único binding #visible');
  assert.equal(vis[0].binding_type, 'view');
  // La guarda de existencia del botón (fila presente) se une al #visible por título; aquí se evalúa solo la parte de título.
  const fuente = vis[0].source_property_name.replace(/^\((.*) and \(not \(#form_button_text = ''\)\)\)$/, '$1');
  return parseCondition(fuente);
};
/** Todos los valores hoja de un JSON, por tipo. */
function leaves(v, out = {strings: new Set(), numbers: new Set(), arrays: new Set()}) {
  if (typeof v === 'string') out.strings.add(v);
  else if (typeof v === 'number') out.numbers.add(v);
  else if (Array.isArray(v)) { out.arrays.add(JSON.stringify(v)); v.forEach((x) => leaves(x, out)); }
  else if (v && typeof v === 'object') Object.values(v).forEach((x) => leaves(x, out));
  return out;
}
/** Pares [clave, valor] de todo el documento (recursivo). */
function* pairs(v) {
  if (Array.isArray(v)) for (const x of v) yield* pairs(x);
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { yield [k, x]; yield* pairs(x); }
}
/** Evalúa localmente una resta de cadenas "(#src - 'a' - 'b')" como el motor: elimina todas las apariciones. */
function evalSubtract(expr, value) {
  const m = /^\((#[a-z_]+)((?: - '[^']*')+)\)$/.exec(expr);
  assert.ok(m, `no es una resta: ${expr}`);
  return [...m[2].matchAll(/'([^']*)'/g)].reduce((acc, [, t]) => acc.split(t).join(''), value);
}
/** Bloques con id de la descripción. */
function* blocks(b) {
  yield b;
  for (const c of b.children ?? []) yield* blocks(c);
  for (const c of Object.values(b.panels ?? {})) yield* blocks(c);
}

/** Cambia todos los valores de estilo del creador, sin tocar la estructura. */
function restyle(spec) {
  const s = structuredClone(spec);
  const color = (c) => c.map((x, i) => (i < 3 ? Number((x * 0.5 + 0.251).toFixed(3)) : x));
  const walk = (v, key) => {
    if (Array.isArray(v)) {
      if (key === 'color' || key === 'barColor') return color(v);
      if (key === 'nineSlice') return v.map((x) => x + 1);
      return v.map((x) => walk(x));
    }
    if (typeof v === 'string' && v.startsWith('textures/')) return v.replace('textures/prueba/', 'textures/alterna/') + '_b';
    if (typeof v === 'boolean' && key === 'keepRatio') return !v;
    if (typeof v === 'number' && key === 'scale') return Number((v + 0.111).toFixed(3));
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x, k)]));
    return v;
  };
  return walk(s);
}
const shape = (doc) => allControls(doc).map(([name, body]) => `${name}:${body.type}`);

const valuesFor = (doc, keys) => {
  const out = new Set();
  for (const [k, v] of pairs(doc)) if (keys.includes(k)) out.add(JSON.stringify(v));
  return out;
};

// ---- Pruebas -------------------------------------------------------------------------------------

test('salida determinista: dos llamadas, bytes idénticos', () => {
  const a = generateUi(completo());
  const b = generateUi(completo());
  assert.ok(Buffer.isBuffer(serializeUi(a.doc)));
  assert.ok(serializeUi(a.doc).equals(serializeUi(b.doc)));
  assert.deepEqual(a.textures, b.textures);
  assert.equal(a.path, `ui/${NS}.json`);
  assert.equal(a.uiDefsEntry, `ui/${NS}.json`);
  const text = serializeUi(a.doc).toString('utf8');
  assert.ok(text.endsWith('}\n'));
  assert.deepEqual(Object.keys(JSON.parse(text)).slice(0, 2), ['namespace', 'root']);
});

test('el orden de las claves de la entrada no cambia la salida', () => {
  const spec = completo();
  const reversed = JSON.parse(JSON.stringify(spec, (k, v) => (v && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(Object.entries(v).reverse()) : v)));
  assert.ok(serializeUi(generateUi(spec).doc).equals(serializeUi(generateUi(reversed).doc)));
});

test('coincide con la instantánea completo.esperado.json', () => {
  const file = path.join(FIXTURES, 'completo.esperado.json');
  const bytes = serializeUi(generateUi(completo()).doc);
  if (process.env.UPDATE_SNAPSHOT === '1') fs.writeFileSync(file, bytes);
  assert.ok(fs.existsSync(file), 'falta la instantánea: UPDATE_SNAPSHOT=1 npm test');
  assert.equal(bytes.toString('utf8'), fs.readFileSync(file, 'utf8'));
});

test('generateUi valida y lanza UiSpecError sin devolver nada a medias', () => {
  const bad = completo();
  delete bad.tree.background;
  assert.throws(() => generateUi(bad), UiSpecError);
});

test('solo valores del creador: texturas, colores, escalas, alineación, nineslice y animaciones', () => {
  const spec = completo();
  const {doc} = generateUi(spec);
  const input = leaves(spec);
  for (const [k, v] of pairs(doc)) {
    if (k === 'texture') assert.ok(input.strings.has(v), `textura ajena ${v}`);
    if (k === 'color' || k === 'nineslice_size') assert.ok(input.arrays.has(JSON.stringify(v)), `${k} ajeno ${JSON.stringify(v)}`);
    if (k === 'font_scale_factor') assert.ok(input.numbers.has(v), `escala ajena ${v}`);
    if (k === 'text_alignment') assert.ok(input.strings.has(v), `alineación ajena ${v}`);
  }
  for (const [name, anim] of Object.entries(spec.animations)) {
    const out = doc[`${NS}_${name}`];
    for (const k of ['anim_type', 'duration', 'from', 'to', 'easing']) assert.deepEqual(out[k], anim[k], `${name}.${k}`);
  }
});

test('solo valores del creador: tamaño, desplazamiento, ancla y capa de cada pieza', () => {
  const spec = completo();
  const {doc} = generateUi(spec);
  for (const b of blocks(spec.tree)) {
    const body = b === spec.tree ? doc.root : find(doc, `${NS}_${b.id}`);
    assert.deepEqual(body.size, b.size, `${b.id}.size`);
    assert.deepEqual(body.offset, b.offset, `${b.id}.offset`);
    assert.equal(body.anchor_from, b.anchor, `${b.id}.anchor_from`);
    assert.equal(body.anchor_to, b.anchor, `${b.id}.anchor_to`);
    assert.equal(body.layer, b.layer, `${b.id}.layer`);
  }
});

const keepRatioByControl = (doc) => new Map(allControls(doc).filter(([, b]) => b.type === 'image' && typeof b.texture === 'string').map(([n, b]) => [n, b.keep_ratio]));

test('keep_ratio: las imágenes del creador rellenan su hueco salvo keepRatio:true en la descripción', () => {
  const {doc} = generateUi(completo());
  const kr = keepRatioByControl(doc);
  assert.ok(kr.size > 20);
  const trues = [...kr].filter(([, v]) => v === true).map(([n]) => n).sort();
  assert.deepEqual(trues, [
    `${NS}_cromos_card_10_default`, `${NS}_cromos_card_11_default`, `${NS}_cromos_card_12_default`,
    `${NS}_cromos_card_13_default`, `${NS}_cromos_card_14_default`, `${NS}_cromos_card_15_default`, `${NS}_sello`,
  ]);
  for (const [n, v] of kr) assert.equal(typeof v, 'boolean', `${n} sin keep_ratio explícito`);
});

test('con otro estilo cambian todos los valores visuales y la estructura de controles no', () => {
  const a = generateUi(completo());
  const b = generateUi(restyle(completo()));
  assert.deepEqual(shape(b.doc), shape(a.doc));
  for (const keys of [['texture'], ['color'], ['font_scale_factor'], ['nineslice_size']]) {
    const va = valuesFor(a.doc, keys);
    const vb = valuesFor(b.doc, keys);
    assert.ok(va.size > 0, `${keys} presente`);
    for (const x of va) assert.ok(!vb.has(x), `${keys}: ${x} sobrevive al cambio de estilo`);
  }
  assert.equal(b.textures.filter((t) => a.textures.includes(t)).length, 0);
  const ka = keepRatioByControl(a.doc);
  const kb = keepRatioByControl(b.doc);
  for (const [n, v] of ka) {
    if (v === true) assert.equal(kb.get(n), false, `${n}: keepRatio del creador no se respeta`);
    else assert.equal(kb.get(n), false, `${n}: keep_ratio estructural`);
  }
  assert.ok([...kb.values()].every((v) => v === false));
});

test('aislamiento de namespace: nombres y referencias solo del consumidor', () => {
  const {doc} = generateUi(completo());
  assert.equal(doc.namespace, NS);
  for (const k of Object.keys(doc)) {
    if (k === 'namespace' || k === 'root') continue;
    assert.ok(k.startsWith(`${NS}_`), `clave de primer nivel ${k}`);
  }
  for (const [name] of allControls(doc)) {
    if (name !== 'root') assert.ok(name.startsWith(`${NS}_`), `control ${name}`);
  }
  const text = JSON.stringify(doc);
  const refs = [...text.matchAll(/@([A-Za-z0-9_]+)\./g)].map((m) => m[1]);
  assert.ok(refs.length > 0, 'hay referencias que comprobar (animaciones)');
  for (const r of refs) assert.equal(r, NS);
  assert.doesNotMatch(text, /@common|@server_form|server_form\.|common\./);
  for (const [, , key] of allControls(doc)) assert.ok(!key.includes('@') || key.split('@')[1].startsWith(`${NS}.`), key);
});

test('dos descripciones de namespaces distintos generan conjuntos de nombres disjuntos', () => {
  const names = (doc) => new Set([...Object.keys(doc), ...allControls(doc).map(([n]) => n)].filter((n) => n !== 'namespace' && n !== 'root'));
  const a = names(generateUi(completo()).doc);
  const b = names(generateUi(readFixture('otro_ns.ui.json')).doc);
  assert.ok(a.size > 0 && b.size > 0);
  for (const n of b) assert.ok(!a.has(n), `nombre compartido ${n}`);
  assert.ok([...b].every((n) => n.startsWith('otro_panel_')));
});

test('texturas reportadas: exactamente las de la descripción, únicas, ordenadas y sin extensión', () => {
  const spec = completo();
  const {doc, textures} = generateUi(spec);
  const expected = [...leaves(spec).strings].filter((s) => s.startsWith('textures/')).sort();
  assert.deepEqual(textures, expected);
  assert.deepEqual(textures, [...new Set(textures)].sort());
  assert.ok(textures.includes('textures/prueba/barra_lapiz'), 'barra de scroll');
  assert.ok(textures.includes('textures/prueba/marco_retrato'), 'imageSlot');
  for (const [k, v] of pairs(doc)) if (k === 'texture') assert.ok(textures.includes(v), `${v} no está en la lista`);
});

test('marca recortada: la cabecera ata #title_text y resta la marca propia más strip', () => {
  const {doc} = generateUi(completo());
  const header = find(doc, `${NS}_titulo`);
  assert.equal(header.type, 'label');
  assert.equal(header.text, '#text');
  assert.ok(header.bindings.some((b) => b.binding_name === '#title_text' && Object.keys(b).length === 1));
  const textB = header.bindings.filter((b) => b.target_property_name === '#text');
  assert.equal(textB.length, 1);
  assert.equal(textB[0].binding_type, 'view');
  assert.equal(textB[0].source_property_name, `(#title_text - '${MARK}' - '[pag:1]' - '[pag:2]' - '[tab:lista]' - '[tab:rejilla]')`);
  assert.equal(evalSubtract(textB[0].source_property_name, `${MARK}[tab:lista][pag:2]Capturas`), 'Capturas');
  assert.equal(visibleBindings(header).length, 0);
});

test('etiqueta de fila: #form_button_text menos strip', () => {
  const {doc} = generateUi(completo());
  const row = find(doc, `${NS}_indice_row_2`);
  const label = [...controls(row)].find(([n]) => n.endsWith('_label'))[1];
  const textB = label.bindings.find((b) => b.target_property_name === '#text');
  assert.equal(textB.source_property_name, "(#form_button_text - '[nuevo]')");
  assert.ok(label.bindings.some((b) => b.binding_name === '#form_button_text' && b.binding_type === 'collection' && b.binding_collection_name === 'form_buttons'));
});

test('visibilidad por título: un único binding #visible de tipo view', () => {
  const {doc} = generateUi(completo());
  const sello = visibleCond(find(doc, `${NS}_sello`));
  assert.equal(evalCond(sello, `${MARK}[sello]Hoja`), true);
  assert.equal(evalCond(sello, `${MARK}Hoja`), false);
  const pie = visibleCond(find(doc, `${NS}_pie`));
  assert.equal(evalCond(pie, `${MARK}Hoja`), true);
  assert.equal(evalCond(pie, `${MARK}[sin_pie]Hoja`), false);
  for (const [name, body] of allControls(doc)) {
    assert.ok(visibleBindings(body).length <= 1, `${name} tiene más de un #visible`);
    if (visibleBindings(body).length === 1) {
      assert.equal(visibleBindings(body)[0].binding_type, 'view', name);
    }
  }
});

test('paginación: con pageSize 4 y [pag:{n}] cada página es visible solo con su token', () => {
  const {doc} = generateUi(completo());
  const list = find(doc, `${NS}_indice`);
  const rows = [...controls(list)].filter(([, b]) => b.collection_index !== undefined && b.type === 'panel');
  assert.deepEqual(rows.map(([, b]) => b.collection_index), [2, 3, 4, 5, 6, 7, 8, 9]);
  for (const [name, body] of rows) {
    const c = visibleCond(body);
    const page = body.collection_index < 6 ? 1 : 2;
    assert.equal(evalCond(c, `${MARK}[pag:${page}]`), true, name);
    assert.equal(evalCond(c, `${MARK}[pag:${3 - page}]`), false, name);
    assert.equal(evalCond(c, MARK), false, name);
  }
  assert.deepEqual(rows.slice(0, 4).map(([, b]) => b.offset), [[0, 0], [0, 19], [0, 38], [0, 57]]);
});

test('lista con scroll: scroll_view nativo con barra del creador', () => {
  const {doc} = generateUi(completo());
  const list = find(doc, `${NS}_indice`);
  assert.equal(list.type, 'scroll_view');
  for (const k of ['scroll_view_port', 'scroll_content', 'scrollbar_track', 'scrollbar_box', 'scroll_box_and_track_panel']) {
    const target = list[k];
    assert.equal(typeof target, 'string', k);
    assert.ok(target.startsWith(`${NS}_indice_`), k);
    find(doc, target);
  }
  assert.equal(find(doc, list.scrollbar_box).texture, 'textures/prueba/barra_lapiz');
  const content = find(doc, list.scroll_content);
  assert.equal(content.collection_name, 'form_buttons');
});

test('pestañas: cada panel visible solo con el token de su pestaña y cada botón usa su collection_index', () => {
  const {doc} = generateUi(completo());
  const lista = visibleCond(find(doc, `${NS}_indice`));
  const rejilla = visibleCond(find(doc, `${NS}_cromos`));
  assert.equal(evalCond(lista, `${MARK}[tab:lista]`), true);
  assert.equal(evalCond(lista, `${MARK}[tab:rejilla]`), false);
  assert.equal(evalCond(rejilla, `${MARK}[tab:rejilla]`), true);
  assert.equal(evalCond(rejilla, `${MARK}[tab:lista]`), false);
  assert.equal(find(doc, `${NS}_secciones_tab_lista`).collection_index, 0);
  assert.equal(find(doc, `${NS}_secciones_tab_rejilla`).collection_index, 1);
  assert.deepEqual(find(doc, `${NS}_secciones_tab_rejilla`).offset, [71, 0]);
});

test('rejilla de tarjetas: índices consecutivos y desplazamiento columna·(tamaño+hueco)', () => {
  const {doc} = generateUi(completo());
  const grid = find(doc, `${NS}_cromos`);
  const cards = [...controls(grid)].filter(([, b]) => b.collection_index !== undefined);
  assert.deepEqual(cards.map(([, b]) => b.collection_index), [10, 11, 12, 13, 14, 15]);
  assert.deepEqual(cards.map(([, b]) => b.offset), [[0, 0], [91, 0], [182, 0], [0, 70], [91, 70], [182, 70]]);
  assert.equal(grid.collection_name, 'form_buttons');
});

test('botones de estado: texturas del creador y enlace a form_buttons', () => {
  const {doc} = generateUi(completo());
  const back = find(doc, `${NS}_salida_back`);
  assert.equal(back.collection_index, 17);
  const button = [...controls(back)].find(([, b]) => b.type === 'button')[1];
  const states = ['default_control', 'hover_control', 'pressed_control'].map((k) => find(doc, button[k]).texture);
  assert.deepEqual(states, ['textures/prueba/flecha_reposo', 'textures/prueba/flecha_foco', 'textures/prueba/flecha_pulsada']);
  assert.ok(button.bindings.some((b) => b.binding_type === 'collection_details' && b.binding_collection_name === 'form_buttons'));
  assert.ok(button.button_mappings.some((m) => m.to_button_id === 'button.form_button_click'));
  assert.equal(button.sound_name, undefined, 'sin sonido por defecto');
});

test('imageSlot button_icon: marco fijo e icono del botón indicado', () => {
  const {doc} = generateUi(completo());
  const slot = find(doc, `${NS}_retrato`);
  const kids = [...controls(slot)].map(([, b]) => b);
  assert.ok(kids.some((b) => b.texture === 'textures/prueba/marco_retrato'));
  const icon = kids.find((b) => b.collection_index === 16);
  assert.ok(icon.bindings.some((b) => b.binding_name === '#form_button_texture' && b.binding_name_override === '#texture'));
});

test('animaciones: anims prefijadas y cadena next prefijada, sin campos del generador', () => {
  const {doc} = generateUi(completo());
  assert.deepEqual(doc.root.anims, [`@${NS}.${NS}_giro_ida`]);
  assert.deepEqual(find(doc, `${NS}_sello`).anims, [`@${NS}.${NS}_latido_a`]);
  assert.equal(doc[`${NS}_giro_ida`].next, `@${NS}.${NS}_giro_vuelta`);
  assert.equal(doc[`${NS}_latido_b`].next, `@${NS}.${NS}_latido_a`);
  assert.equal(doc[`${NS}_giro_vuelta`].next, undefined);
  assert.equal(doc[`${NS}_latido_a`].cycle, undefined);
});

test('un id que choca con un nombre generado es un UiSpecError, no una salida ambigua', () => {
  const spec = completo();
  spec.tree.children[2].id = 'salida_back';
  assert.throws(() => generateUi(spec), (e) => e instanceof UiSpecError && /salida_back/.test(e.message));
});

test('mergeUiDefs añade la entrada sin duplicar ni tocar el resto', () => {
  assert.deepEqual(mergeUiDefs(undefined, 'ui/a.json'), {ui_defs: ['ui/a.json']});
  const existing = {ui_defs: ['ui/x.json', 'ui/y.json'], otro: 1};
  const merged = mergeUiDefs(existing, 'ui/a.json');
  assert.deepEqual(merged, {ui_defs: ['ui/x.json', 'ui/y.json', 'ui/a.json'], otro: 1});
  assert.deepEqual(existing.ui_defs, ['ui/x.json', 'ui/y.json'], 'no muta la entrada');
  assert.deepEqual(mergeUiDefs(merged, 'ui/a.json'), merged);
  assert.throws(() => mergeUiDefs({ui_defs: 'x'}, 'ui/a.json'));
});

test('compatible con el enrutador: buildServerForm enruta la marca a <ns>.root', () => {
  const rp = fs.mkdtempSync(path.join(os.tmpdir(), 'wlui-ui-rp-'));
  try {
    const result = generateUi(completo());
    fs.mkdirSync(path.join(rp, 'ui'), {recursive: true});
    fs.writeFileSync(path.join(rp, result.path), serializeUi(result.doc));
    fs.writeFileSync(path.join(rp, 'ui/_ui_defs.json'), JSON.stringify(mergeUiDefs(undefined, result.uiDefsEntry)));
    const registry = {
      schemaVersion: 1,
      consumers: [
        {addonId: 'prueba', contractVersion: 1, rpPath: 'x', interfaces: [{interfaceId: 'libro', design: {kind: 'namespace', control: `${NS}.root`}}]},
        {addonId: 'cajero', contractVersion: 1, rpPath: 'y', interfaces: [], legacyFactory: {routes: {long_form: '@warland_book.route', custom_form: '@warland_cash.dispatch'}}},
      ],
    };
    let serverForm;
    assert.doesNotThrow(() => { serverForm = buildServerForm(registry, {prueba: rp, cajero: FIXTURE_RPS.cajero}).serverForm; });
    const routes = serverForm.warland_ui_router.controls;
    const wrapper = routes.find((e) => Object.keys(e)[0] === 'prueba_libro').prueba_libro;
    assert.deepEqual(wrapper.controls, [{[`prueba_libro@${NS}.root`]: {}}]);
    const title = `${MARK}x`;
    assert.equal(evalCond(visibleCond(wrapper), title), true);
    const fallback = routes.find((e) => Object.keys(e)[0] === 'cajero').cajero;
    assert.equal(evalCond(visibleCond(fallback), title), false);
  } finally {
    fs.rmSync(rp, {recursive: true, force: true});
  }
});

test('buttonList: las filas fijas llevan guarda de existencia (una fila sin botón no dibuja su piel)', () => {
  const {doc} = generateUi(completo());
  const rows = [...allControls(doc)].filter(([n]) => /_row_\d+$/.test(n));
  assert.ok(rows.length >= 4);
  for (const [name, body] of rows) {
    const vis = visibleBindings(body);
    assert.equal(vis.length, 1, `${name}: un único #visible`);
    assert.match(vis[0].source_property_name, /\(not \(#form_button_text = ''\)\)/, name);
    assert.ok(body.bindings.some((b) => b.binding_name === '#form_button_text' && b.binding_type === 'collection'), `${name}: enlaza #form_button_text`);
  }
  // Con paginación, la guarda se une a la condición de página dentro del mismo binding.
  const paged = rows.filter(([, b]) => /pag:/.test(visibleBindings(b)[0].source_property_name));
  assert.ok(paged.length > 0);
  assert.ok(paged.every(([, b]) => / and \(not \(#form_button_text = ''\)\)\)$/.test(visibleBindings(b)[0].source_property_name)));
});

test('buttonList: etiqueta de fila centrada en vertical (left_middle, alto default) con el margen horizontal', () => {
  const {doc} = generateUi(completo());
  const [name, label] = [...allControls(doc)].find(([n]) => /_row_2_label$/.test(n));
  assert.equal(label.anchor_from, 'left_middle', name);
  assert.equal(label.anchor_to, 'left_middle');
  assert.equal(label.size[1], 'default');
  assert.match(String(label.size[0]), /^100% - \d+(\.\d+)?px$/);
  assert.equal(label.offset[1], 0);
});

test('cardGrid, pestañas y backBar: cada botón de índice fijo lleva guarda de existencia; un botón solo con icono se guarda por su textura', () => {
  const {doc} = generateUi(completo());
  for (const re of [/_card_\d+$/, /_tab_[a-z]+$/]) {
    const hits = [...allControls(doc)].filter(([n]) => re.test(n));
    assert.ok(hits.length > 0, String(re));
    for (const [n, b] of hits) {
      const conLabel = Boolean(find(doc, `${n}_label`, true));
      if (conLabel) assert.match(visibleBindings(b)[0].source_property_name, /#form_button_text = ''/, n);
      else assert.equal(visibleBindings(b).length, 0, `${n}: botón de pura piel sin guarda`);
    }
  }
  const spec = completo();
  const back = JSON.parse(JSON.stringify(spec));
  const barra = (function buscar(x) {
    if (Array.isArray(x)) { for (const i of x) { const r = buscar(i); if (r) return r; } return undefined; }
    if (x && typeof x === 'object') { if (x.type === 'backBar') return x; for (const v of Object.values(x)) { const r = buscar(v); if (r) return r; } }
    return undefined;
  })(back.tree);
  assert.ok(barra, 'la descripción completa tiene un backBar');
  barra.buttons[0].label = null;
  barra.buttons[0].icon = {offset: [0, 0], size: [8, 8]};
  const {doc: d2} = generateUi(back);
  const [, b] = [...allControls(d2)].find(([n]) => /_back$/.test(n));
  assert.match(visibleBindings(b)[0].source_property_name, /#texture/);
  barra.buttons[0].icon = null; // pura piel: sin etiqueta ni icono, sin guarda
  const {doc: d3} = generateUi(back);
  assert.equal(visibleBindings([...allControls(d3)].find(([n]) => /_back$/.test(n))[1]).length, 0);
});
