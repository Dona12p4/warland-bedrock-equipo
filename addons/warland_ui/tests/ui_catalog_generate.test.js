import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const load = (p) => import(pathToFileURL(path.resolve(p)).href);
const {generateUi, serializeUi, mergeUiDefs} = await load('tools/ui/generate.mjs');
const {parseCondition, evalCond} = await load('tools/router/condition.mjs');
const {buildServerForm} = await load('tools/router/generate.mjs');
const {FIXTURE_RPS} = await load('tests/helpers/fixture_rps.mjs');

const FIXTURES = path.resolve('tests/fixtures/ui');
const readFixture = (name) => JSON.parse(fs.readFileSync(path.join(FIXTURES, name), 'utf8'));
const catalogo = () => readFixture('catalogo.ui.json');
const NS = 'prueba_catalogo';
const MARK = '[WLUI1|prueba|catalogo]';
const n = (s) => `${NS}_${s}`;

// ---- Ayudantes -----------------------------------------------------------------------------------

function* controls(body) {
  for (const entry of Array.isArray(body?.controls) ? body.controls : []) {
    for (const [key, child] of Object.entries(entry)) {
      yield [key.split('@')[0], child, key];
      yield* controls(child);
    }
  }
}
/** Controles del documento: root, sus descendientes y las plantillas de primer nivel (factorías). */
function allControls(doc) {
  const out = [['root', doc.root, 'root'], ...controls(doc.root)];
  for (const [k, v] of Object.entries(doc)) {
    if (k === 'namespace' || k === 'root' || typeof v?.type !== 'string') continue;
    out.push([k, v, k], ...controls(v));
  }
  return out;
}
const find = (doc, name) => {
  const hit = allControls(doc).find(([x]) => x === name);
  assert.ok(hit, `no existe el control ${name}`);
  return hit[1];
};
const has = (doc, name) => allControls(doc).some(([x]) => x === name);
const visibleBindings = (body) => (body.bindings ?? []).filter((b) => b.target_property_name === '#visible');
/** Condición #visible evaluable con condition.mjs: la fuente se sustituye por #title_text. */
const visibleExpr = (body) => {
  const vis = visibleBindings(body);
  assert.equal(vis.length, 1, 'un único binding #visible');
  assert.equal(vis[0].binding_type, 'view');
  return vis[0].source_property_name;
};
const asTitle = (expr) => parseCondition(expr.replace(/#form_button_text|#form_text|#texture/g, '#title_text'));
const visibleWith = (body, text) => evalCond(asTitle(visibleExpr(body)), text);
const sourceOf = (body) => /#[a-z_]+/.exec(visibleExpr(body))[0];

function leaves(v, out = {strings: new Set(), numbers: new Set(), arrays: new Set()}) {
  if (typeof v === 'string') out.strings.add(v);
  else if (typeof v === 'number') out.numbers.add(v);
  else if (Array.isArray(v)) { out.arrays.add(JSON.stringify(v)); v.forEach((x) => leaves(x, out)); }
  else if (v && typeof v === 'object') Object.values(v).forEach((x) => leaves(x, out));
  return out;
}
function* pairs(v) {
  if (Array.isArray(v)) for (const x of v) yield* pairs(x);
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { yield [k, x]; yield* pairs(x); }
}
const valuesFor = (doc, keys) => {
  const out = new Set();
  for (const [k, v] of pairs(doc)) if (keys.includes(k)) out.add(JSON.stringify(v));
  return out;
};
const shape = (doc) => allControls(doc).map(([name, body]) => `${name}:${body.type}`);
const piece = (spec, id) => spec.tree.children.find((b) => b.id === id);

// ---- Generales -----------------------------------------------------------------------------------

test('salida determinista', () => {
  const a = generateUi(catalogo());
  const b = generateUi(catalogo());
  assert.ok(serializeUi(a.doc).equals(serializeUi(b.doc)));
  assert.deepEqual(a.textures, b.textures);
  assert.equal(a.path, `ui/${NS}.json`);
});

test('coincide con la instantánea catalogo.esperado.json', () => {
  const file = path.join(FIXTURES, 'catalogo.esperado.json');
  const bytes = serializeUi(generateUi(catalogo()).doc);
  if (process.env.UPDATE_SNAPSHOT === '1') fs.writeFileSync(file, bytes);
  assert.ok(fs.existsSync(file), 'falta la instantánea: UPDATE_SNAPSHOT=1 npm test');
  assert.equal(bytes.toString('utf8'), fs.readFileSync(file, 'utf8'));
});

test('la instantánea de 9a (completo) no cambia', () => {
  const bytes = serializeUi(generateUi(readFixture('completo.ui.json')).doc);
  assert.equal(bytes.toString('utf8'), fs.readFileSync(path.join(FIXTURES, 'completo.esperado.json'), 'utf8'));
});

test('solo valores del creador: texturas, colores, escalas, alineación, nineslice', () => {
  const spec = catalogo();
  const {doc} = generateUi(spec);
  const input = leaves(spec);
  let count = 0;
  for (const [k, v] of pairs(doc)) {
    if (k === 'texture' && !v.startsWith('#')) { assert.ok(input.strings.has(v), `textura ajena ${v}`); count++; }
    if (k === 'color' || k === 'nineslice_size') assert.ok(input.arrays.has(JSON.stringify(v)), `${k} ajeno ${JSON.stringify(v)}`);
    if (k === 'font_scale_factor') assert.ok(input.numbers.has(v), `escala ajena ${v}`);
    if (k === 'text_alignment') assert.ok(input.strings.has(v), `alineación ajena ${v}`);
    if (k === 'text' && !v.startsWith('#')) assert.ok(input.strings.has(v), `texto ajeno ${v}`);
    if (k === 'sound_name' || k === 'shadow' || k === 'font_type') assert.fail(`valor visual implícito ${k}`);
  }
  assert.ok(count > 50);
});

test('con catalogo_alt cambian todos los valores visuales y la estructura de controles no', () => {
  const a = generateUi(catalogo());
  const b = generateUi(readFixture('catalogo_alt.ui.json'));
  assert.deepEqual(shape(b.doc), shape(a.doc));
  for (const keys of [['texture'], ['color'], ['font_scale_factor'], ['nineslice_size'], ['size'], ['offset']]) {
    const va = [...valuesFor(a.doc, keys)].filter((x) => !x.startsWith('"#') && !x.includes('%'));
    const vb = valuesFor(b.doc, keys);
    assert.ok(va.length > 0, `${keys} presente`);
    for (const x of va) {
      if (keys[0] === 'offset' && x === '[0,0]') continue; // origen estructural de sub-elementos colocados por el generador
      assert.ok(!vb.has(x), `${keys}: ${x} sobrevive al cambio de estilo`);
    }
  }
  assert.equal(b.textures.filter((t) => a.textures.includes(t)).length, 0);
  assert.ok(b.doc[n('ficha_flipbook')].fps !== a.doc[n('ficha_flipbook')].fps);
});

test('aislamiento de namespace', () => {
  const {doc} = generateUi(catalogo());
  for (const k of Object.keys(doc)) if (k !== 'namespace' && k !== 'root') assert.ok(k.startsWith(`${NS}_`), `clave de primer nivel ${k}`);
  for (const [name] of allControls(doc)) if (name !== 'root') assert.ok(name.startsWith(`${NS}_`), `control ${name}`);
  const text = JSON.stringify(doc);
  const refs = [...text.matchAll(/@([A-Za-z0-9_]+)\./g)].map((m) => m[1]);
  assert.ok(refs.length > 0);
  for (const r of refs) assert.equal(r, NS);
  assert.doesNotMatch(text, /@common|@server_form|server_form\.|common\./);
  const other = structuredClone(catalogo());
  other.namespace = 'otro_catalogo';
  const names = (d) => new Set([...Object.keys(d), ...allControls(d).map(([x]) => x)].filter((x) => x !== 'namespace' && x !== 'root'));
  const b = names(generateUi(other).doc);
  for (const x of names(doc)) assert.ok(!b.has(x), `nombre compartido ${x}`);
});

test('texturas reportadas: las de los Style y estados, sin texturePrefix ni las del script', () => {
  const spec = catalogo();
  const {doc, textures} = generateUi(spec);
  const expected = new Set();
  for (const [k, v] of pairs(spec)) {
    if ((k === 'texture' || k === 'barTexture') && typeof v === 'string') expected.add(v);
    if (['default', 'hover', 'pressed'].includes(k) && typeof v === 'string') expected.add(v);
  }
  assert.deepEqual(textures, [...expected].sort());
  assert.deepEqual(textures, [...new Set(textures)].sort());
  assert.ok(!textures.some((t) => t.includes('motion_')), 'texturePrefix no es una textura');
  for (const [k, v] of pairs(doc)) if (k === 'texture' && !v.startsWith('#')) assert.ok(textures.includes(v), v);
});

test('un único binding #visible de tipo view por control', () => {
  const {doc} = generateUi(catalogo());
  let seen = 0;
  for (const [name, body] of allControls(doc)) {
    const vis = visibleBindings(body);
    assert.ok(vis.length <= 1, `${name} tiene ${vis.length} #visible`);
    if (vis.length === 1) {
      seen++;
      assert.equal(vis[0].binding_type, 'view', name);
      const src = sourceOf(body);
      if (src === '#form_button_text') assert.ok(body.bindings.some((b) => b.binding_name === '#form_button_text' && b.binding_type === 'collection'), `${name} sin binding de colección`);
      if (src === '#title_text') assert.ok(body.bindings.some((b) => b.binding_name === '#title_text'), name);
      if (src === '#form_text') assert.ok(body.bindings.some((b) => b.binding_name === '#form_text'), name);
    }
  }
  assert.ok(seen > 100);
});

test('sin índices solapados: los collection_index son únicos dentro y entre piezas', () => {
  const {doc} = generateUi(catalogo());
  const idx = allControls(doc).filter(([, b]) => b.collection_index !== undefined && b.type === 'panel' && (b.controls ?? []).length > 0)
    .map(([name, b]) => [name, b.collection_index]);
  const carriers = new Map();
  for (const [name, i] of idx) {
    if (name.endsWith('_icon')) continue;
    assert.ok(!carriers.has(i), `índice ${i} en ${name} y ${carriers.get(i)}`);
    carriers.set(i, name);
  }
  assert.deepEqual([...carriers.keys()].sort((a, b) => a - b), Array.from({length: 84}, (_, i) => i).filter((i) => i < 18 || i > 25), 'las celdas y la receta van por factoría (18..25 sin panel fijo)');
});

test('la cabecera resta la marca y los tokens de título declarados', () => {
  const {doc} = generateUi(catalogo());
  const header = find(doc, n('titulo'));
  const expr = header.bindings.find((b) => b.target_property_name === '#text').source_property_name;
  assert.ok(expr.startsWith(`(#title_text - '${MARK}'`));
  for (const t of ['[tab:perfil]', '[cat:salud]', '[capa:horno]', '[av:agotado]']) assert.ok(expr.includes(`'${t}'`), t);
  assert.ok(!expr.includes('[pg:'), 'la barra de la fixture lee de un botón: sus pasos no viajan en el título');
});

// ---- Por pieza ----------------------------------------------------------------------------------

test('homeBook: 6 pestañas por collection_index, pestaña activa por flag, acciones por rol, tiles por canal', () => {
  const {doc} = generateUi(catalogo());
  const tabs = ['perfil', 'misiones', 'guia', 'equipos', 'parcelas', 'lobby'];
  tabs.forEach((v, i) => {
    const tab = find(doc, n(`inicio_tab_${v}`));
    assert.equal(tab.collection_index, i);
    assert.deepEqual(tab.offset, [8, 27 + 23 * i]);
    assert.deepEqual(visibleBindings(tab).map((b) => b.source_property_name), ["(not (#form_button_text = ''))"], 'la pestaña solo se ve si existe su botón');
    const sel = find(doc, n(`inicio_tab_${v}_selected`));
    assert.equal(sel.texture, `textures/catalogo/pestana_${v}_activa`);
    for (const w of tabs) assert.equal(visibleWith(sel, `${MARK}[tab:${w}]Hola`), v === w, `${v} con ${w}`);
    assert.equal(visibleWith(sel, `${MARK}Hola`), false);
  });
  for (const [role, i] of [['primary', 6], ['secondary', 7], ['admin', 8]]) {
    const a = find(doc, n(`inicio_action_${role}`));
    assert.equal(a.collection_index, i);
    assert.equal(sourceOf(a), '#form_button_text');
    assert.equal(visibleWith(a, `[wl:${role}]Actualizar`), true);
    assert.equal(visibleWith(a, '[wl:otro]Actualizar'), false);
    assert.equal(visibleWith(a, 'Actualizar'), false);
  }
  const label = find(doc, n('inicio_action_primary_label'));
  assert.ok(label.bindings.some((b) => b.source_property_name === "(#form_button_text - '[wl:primary]')"));
  [...'012345'].forEach((c, i) => {
    const tile = find(doc, n(`inicio_tile_${c}`));
    assert.equal(tile.collection_index, 9 + i);
    assert.deepEqual(tile.offset, [118 + (i % 2) * 89, 30 + Math.floor(i / 2) * 32]);
    assert.equal(visibleWith(tile, `§${c}§r120`), true);
    assert.equal(visibleWith(tile, `§${(i + 1) % 6}§r120`), false);
    assert.equal(find(doc, n(`inicio_tile_${c}_caption`)).text, ['Tiempo', 'Bajas PvP', 'Criaturas', 'Muertes', 'Warcoins', 'Corazones'][i]);
    const value = find(doc, n(`inicio_tile_${c}_value`));
    assert.ok(value.bindings.some((b) => b.target_property_name === '#text' && b.source_property_name === `(#form_button_text - '§${c}§r')`));
  });
  assert.equal(find(doc, n('inicio')).collection_name, 'form_buttons');
});

test('detailCard: respuestas por rol y flip_book con los campos del creador', () => {
  const {doc} = generateUi(catalogo());
  const cancel = find(doc, n('ficha_answer_cancel'));
  const confirm = find(doc, n('ficha_answer_confirm'));
  assert.equal(cancel.collection_index, 15);
  assert.equal(confirm.collection_index, 16);
  assert.equal(visibleWith(confirm, '[wl:confirm]Confirmar'), true);
  assert.equal(visibleWith(confirm, '[wl:cancel]Confirmar'), false);
  assert.equal(visibleWith(confirm, 'Confirmar'), false, 'nunca por el texto visible');
  assert.equal(visibleWith(cancel, '[wl:cancel]x'), true);
  const anim = doc[n('ficha_flipbook')];
  assert.deepEqual(anim, {anim_type: 'flip_book', initial_uv: [0, 0], frame_count: 20, frame_step: 102, fps: 6, next: `@${NS}.${n('ficha_flipbook')}`});
  const motion = find(doc, n('ficha_motion'));
  assert.equal(motion.uv, `@${NS}.${n('ficha_flipbook')}`, 'la tira de cuadros se anima por uv, como la referencia');
  assert.equal(motion.anims, undefined, 'anims no anima un flip_book');
  assert.equal(motion.collection_index, 16);
  assert.deepEqual(motion.uv_size, [102, 102]);
  assert.equal(motion.texture, '#texture');
  assert.equal(visibleWith(motion, 'textures/catalogo/motion_lobo'), true);
  assert.equal(visibleWith(motion, 'textures/catalogo/mob_lobo'), false);
  const noLoop = catalogo();
  piece(noLoop, 'ficha').flipbook.loop = false;
  assert.equal(generateUi(noLoop).doc[n('ficha_flipbook')].next, undefined);
  assert.equal(generateUi(noLoop).doc[n('ficha_flipbook')].looping, false, 'Bedrock repite por defecto: loop:false debe emitir looping:false');
  assert.equal(doc[n('ficha_flipbook')].looping, undefined, 'con loop:true se repite por next/por defecto');
});

test('referenceText: gap_i de 2^i por clave, entrada por rol, subrayado y alto del cuerpo', () => {
  const spec = catalogo();
  const {doc} = generateUi(spec);
  const ref = piece(spec, 'articulo');
  for (const [axis, keys, source] of [['x', ref.xKeys, '#form_button_text'], ['y', ref.yKeys, '#form_button_text'], ['w', ref.widthKeys, '#form_button_text'], ['h', ref.heightKeys, '#form_text']]) {
    const gaps = allControls(doc).filter(([name]) => new RegExp(`^${n('articulo')}_${axis}_gap_\\d+$`).test(name));
    assert.equal(gaps.length, keys.length, axis);
    gaps.forEach(([name, body], i) => {
      assert.equal(name, n(`articulo_${axis}_gap_${i}`));
      const dim = axis === 'x' || axis === 'w' ? body.size[0] : body.size[1];
      assert.equal(dim, 2 ** i, name);
      assert.equal(sourceOf(body), source, name);
      assert.equal(visibleWith(body, `§${keys[i]}`), true, name);
      assert.equal(visibleWith(body, 'palabra'), false, name);
    });
  }
  const entry = doc[n('articulo_entry')];
  assert.equal(entry.type, 'panel');
  assert.deepEqual(entry.size, ['100%', 0], 'entrada de alto fijo 0: una palabra no empuja a las siguientes');
  assert.equal(visibleBindings(entry).length, 0, 'la entrada siempre ocupa su sitio (0 px)');
  const placement = find(doc, n('articulo_placement'));
  assert.equal(placement.type, 'stack_panel');
  assert.deepEqual(placement.size, ['100%', '100%c'], 'placement desborda la entrada');
  assert.equal(visibleWith(placement, '§1[wl:palabra]Hola'), true);
  assert.equal(visibleWith(placement, '[wl:back]Volver'), false, 'un botón sin el rol de palabra no se pinta como palabra');
  const words = find(doc, n('articulo_words'));
  assert.deepEqual(words.factory, {name: 'buttons', control_ids: {button: `@${NS}.${n('articulo_entry')}`}});
  assert.equal(words.collection_name, 'form_buttons');
  assert.ok(words.bindings.some((b) => b.binding_name_override === '#collection_length'));
  const body = find(doc, n('articulo_body'));
  assert.equal(body.type, 'scroll_view');
  assert.equal(find(doc, n('articulo_art')).collection_index, 17);
  const text = find(doc, n('articulo_word_text'));
  const strip = text.bindings.find((b) => b.target_property_name === '#text').source_property_name;
  for (const k of [...ref.xKeys, ...ref.yKeys, ...ref.widthKeys]) assert.ok(strip.includes(`'§${k}'`), k);
  assert.ok(strip.includes("'[wl:palabra]'"));
});

test('illustratedCells: cada rol produce par interactivo + _static en el mismo offset', () => {
  const spec = catalogo();
  const {doc} = generateUi(spec);
  const entry = doc[n('dibujo_entry')];
  assert.ok(entry, 'plantilla de factoría');
  for (const c of piece(spec, 'dibujo').cells) {
    const live = find(doc, n(`dibujo_cell_${c.role}`));
    const fixed = find(doc, n(`dibujo_cell_${c.role}_static`));
    assert.deepEqual(live.offset, c.offset);
    assert.deepEqual(fixed.offset, c.offset);
    assert.deepEqual(live.size, c.size);
    assert.equal(live.collection_index, undefined, 'la factoría da el índice');
    assert.equal(visibleWith(live, `[wl:${c.role}]`), true);
    assert.equal(visibleWith(live, `[wl:${c.role}_static]`), false);
    assert.equal(visibleWith(fixed, `[wl:${c.role}_static]`), true);
    assert.equal(visibleWith(fixed, `[wl:${c.role}]`), false);
  }
  assert.equal(find(doc, n('dibujo_art')).keep_ratio, true, 'keepRatio del creador');
  assert.deepEqual(find(doc, n('dibujo_cells')).factory.control_ids, {button: `@${NS}.${n('dibujo_entry')}`});
});

test('recipeDiagram: una capa visible por flag del cuerpo y casillas por rol', () => {
  const {doc} = generateUi(catalogo());
  for (const id of ['rejilla', 'horno']) {
    const layer = find(doc, n(`receta_layer_${id}`));
    assert.equal(sourceOf(layer), '#form_text');
    assert.equal(visibleWith(layer, `[capa:${id}]`), true);
    assert.equal(visibleWith(layer, `[capa:${id === 'horno' ? 'rejilla' : 'horno'}]`), false);
  }
  for (const role of ['g0', 'g1', 'fuel', 'out']) {
    const slot = find(doc, n(`receta_slot_${role}`));
    assert.equal(visibleWith(slot, `[wl:${role}]`), true);
    assert.ok(find(doc, n(`receta_slot_${role}_icon`)).bindings.some((b) => b.binding_name === '#form_button_texture'));
  }
  assert.ok(has(doc, n('receta_slot_g0_cell_button')), 'con states es botón');
  assert.ok(!has(doc, n('receta_slot_g1_cell_button')), 'sin states no hay botón');
  // Un rol no declarado no se pinta.
  const slots = allControls(doc).filter(([name]) => /^prueba_catalogo_receta_slot_[a-z0-9]+$/.test(name));
  assert.equal(slots.length, 4);
  for (const [, body] of slots) assert.equal(visibleWith(body, '[wl:alternate]'), false);
});

test('shopGrid: 3 botones por oferta, portadores sin hit, salida en firstIndex+3·count, categoría por título', () => {
  const {doc} = generateUi(catalogo());
  for (const i of [0, 1]) {
    const base = 26 + 3 * i;
    const item = find(doc, n(`tienda_offer_${i}_item`));
    const price = find(doc, n(`tienda_offer_${i}_price`));
    const av = find(doc, n(`tienda_offer_${i}_availability`));
    assert.deepEqual([item.collection_index, price.collection_index, av.collection_index], [base, base + 1, base + 2]);
    assert.ok([...controls(item)].some(([, b]) => b.type === 'button'));
    assert.ok(![...controls(price)].some(([, b]) => b.type === 'button'), 'portador de precio sin hit');
    assert.ok(![...controls(av)].some(([, b]) => b.type === 'button'), 'portador de disponibilidad sin hit');
    assert.deepEqual(find(doc, n(`tienda_offer_${i}`)).offset, [119, 50 + i * 39]);
  }
  const exit = find(doc, n('tienda_exit'));
  assert.equal(exit.collection_index, 32);
  assert.equal(visibleWith(exit, '[wl:exit]Cerrar'), true);
  assert.equal(visibleWith(exit, 'Cerrar'), false, 'la salida no se detecta por la etiqueta');
  for (const v of ['salud', 'provisiones', 'estilo']) {
    const cat = find(doc, n(`tienda_category_${v}`));
    assert.equal(visibleWith(cat, `${MARK}[cat:${v}]`), true);
    assert.equal(visibleWith(cat, `${MARK}[cat:${v === 'salud' ? 'estilo' : 'salud'}]`), false);
  }
  assert.ok(has(doc, n('tienda_offer_0_av_agotado_text')));
  assert.ok(!has(doc, n('tienda_offer_0_av_disponible_text')));
});

test('confirmPurchase: elecciones por rol y precio por portador', () => {
  const {doc} = generateUi(catalogo());
  const yes = find(doc, n('compra_answer_confirm'));
  const no = find(doc, n('compra_answer_cancel'));
  assert.deepEqual([yes.collection_index, no.collection_index], [33, 34]);
  assert.equal(visibleWith(yes, '[wl:confirm]Confirmar'), true);
  assert.equal(visibleWith(no, '[wl:confirm]Confirmar'), false);
  const price = find(doc, n('compra_price'));
  assert.equal(price.collection_index, 35);
  assert.equal(visibleWith(price, '[wl:price]120 WC'), true);
  const text = find(doc, n('compra_price_text'));
  assert.equal(text.bindings.find((b) => b.target_property_name === '#text').source_property_name, "(#form_button_text - '[wl:price]')");
});

test('slotGrid: 42 casillas en 9 columnas con índices consecutivos', () => {
  const {doc} = generateUi(catalogo());
  const cells = allControls(doc).filter(([name]) => /^prueba_catalogo_mochila_slot_\d+$/.test(name));
  assert.equal(cells.length, 42);
  cells.forEach(([name, body], k) => {
    assert.equal(body.collection_index, 36 + k, name);
    assert.deepEqual(body.offset, [(k % 9) * 19, Math.floor(k / 9) * 20], name);
    assert.deepEqual(body.size, [18, 18]);
  });
  assert.deepEqual(cells[41][1].offset, [5 * 19, 4 * 20], 'última casilla en la 5.ª fila');
  const count = find(doc, n('mochila_slot_36_count'));
  assert.equal(count.text, '#form_button_text');
  assert.ok(find(doc, n('mochila_slot_36_icon')).bindings.some((b) => b.binding_name === '#form_button_texture'));
  for (const [role, i] of [['back', 78], ['refresh', 79]]) {
    const a = find(doc, n(`mochila_action_${role}`));
    assert.equal(a.collection_index, i);
    assert.equal(visibleWith(a, `[wl:${role}]x`), true);
  }
});

test('welcomeNotice: elecciones visible:false por defecto con un único binding de rol', () => {
  const {doc} = generateUi(catalogo());
  for (const [role, i] of [['settings', 80], ['start', 81]]) {
    const c = find(doc, n(`aviso_choice_${role}`));
    assert.equal(c.visible, false);
    assert.equal(c.collection_index, i);
    assert.equal(visibleWith(c, `[wl:${role}]Empezar`), true);
    assert.equal(visibleWith(c, 'Empezar'), false);
  }
  assert.equal(find(doc, n('aviso_line_0')).text, 'ANTES DE EMPEZAR');
  assert.equal(find(doc, n('aviso_line_0')).localize, false);
});

test('progressBar: 10 capas fill1…fill10 crecientes, una por paso, track debajo', () => {
  const spec = catalogo();
  const {doc} = generateUi(spec);
  const bar = find(doc, n('avance_bar'));
  assert.equal(bar.collection_index, 82);
  const kids = bar.controls.map((e) => Object.keys(e)[0]);
  assert.equal(kids[0], n('avance_track'));
  assert.deepEqual(kids.slice(1, 11), Array.from({length: 10}, (_, i) => n(`avance_fill${i + 1}`)));
  assert.ok(!has(doc, n('avance_fill0')));
  const [w, h] = piece(spec, 'avance').size;
  const [ix, iy] = piece(spec, 'avance').fillInset;
  let prev = 0;
  for (let k = 1; k <= 10; k++) {
    const layer = find(doc, n(`avance_fill${k}`));
    assert.deepEqual(layer.size, [Math.round((k * (w - 2 * ix)) / 10), h - 2 * iy]);
    assert.ok(layer.size[0] > prev);
    prev = layer.size[0];
    assert.deepEqual(layer.offset, [ix, iy]);
    assert.equal(layer.texture, 'textures/catalogo/barra_relleno');
    assert.equal(sourceOf(layer), '#form_button_text');
    assert.equal(visibleWith(layer, `[pg:${k}]`), true);
    assert.equal(visibleWith(layer, `[pg:${k === 10 ? 1 : k + 1}]`), false);
    assert.equal(visibleWith(layer, '[pg:0]'), false);
  }
  assert.equal(prev, w - 2 * ix);
  const label = find(doc, n('avance_label'));
  const strip = label.bindings.find((b) => b.target_property_name === '#text').source_property_name;
  for (let k = 0; k <= 10; k++) assert.ok(strip.includes(`'[pg:${k}]'`));
  assert.deepEqual(label.offset, [0, 1]);
});

test('achievementBadge: un panel por estado declarado; icono, leyenda, candado y marca según el estado', () => {
  const spec = catalogo();
  const {doc} = generateUi(spec);
  assert.equal(find(doc, n('logro_carrier')).collection_index, 83);
  for (const s of ['locked', 'unlocked', 'new']) {
    const p = find(doc, n(`logro_state_${s}`));
    for (const t of ['locked', 'unlocked', 'new']) assert.equal(visibleWith(p, `[ach:${t}]Pescador`), s === t, `${s} con ${t}`);
    assert.equal(has(doc, n(`logro_state_${s}_icon`)), s !== 'locked');
    assert.equal(has(doc, n(`logro_state_${s}_caption`)), s !== 'locked');
    assert.equal(has(doc, n(`logro_state_${s}_locked_icon`)), s === 'locked');
    assert.equal(has(doc, n(`logro_state_${s}_new_mark`)), s === 'new');
  }
  assert.ok(has(doc, n('logro_hit')), 'interactive:true añade el botón');
  const two = catalogo();
  const b = piece(two, 'logro');
  b.states = ['locked', 'unlocked']; delete b.styles.new; delete b.newMark; b.interactive = false;
  const d2 = generateUi(two).doc;
  assert.ok(!has(d2, n('logro_state_new')), 'sin new declarado no existe el panel');
  assert.ok(!has(d2, n('logro_hit')));
  assert.ok(![...controls(find(d2, n('logro_carrier')))].some(([, x]) => x.type === 'button'), 'portador sin hit');
});

test('compatible con el enrutador: buildServerForm enruta la marca a <ns>.root', () => {
  const rp = fs.mkdtempSync(path.join(os.tmpdir(), 'wlui-cat-rp-'));
  try {
    const result = generateUi(catalogo());
    fs.mkdirSync(path.join(rp, 'ui'), {recursive: true});
    fs.writeFileSync(path.join(rp, result.path), serializeUi(result.doc));
    fs.writeFileSync(path.join(rp, 'ui/_ui_defs.json'), JSON.stringify(mergeUiDefs(undefined, result.uiDefsEntry)));
    const registry = {
      schemaVersion: 1,
      consumers: [
        {addonId: 'prueba', contractVersion: 1, rpPath: 'x', interfaces: [{interfaceId: 'catalogo', design: {kind: 'namespace', control: `${NS}.root`}}]},
        {addonId: 'cajero', contractVersion: 1, rpPath: 'y', interfaces: [], legacyFactory: {routes: {long_form: '@warland_book.route', custom_form: '@warland_cash.dispatch'}}},
      ],
    };
    const {serverForm} = buildServerForm(registry, {prueba: rp, cajero: FIXTURE_RPS.cajero});
    const wrapper = serverForm.warland_ui_router.controls.find((e) => Object.keys(e)[0] === NS)[NS];
    assert.deepEqual(wrapper.controls, [{[`${NS}@${NS}.root`]: {}}]);
    assert.equal(evalCond(parseCondition(visibleExpr(wrapper)), `${MARK}[tab:perfil]x`), true);
  } finally {
    fs.rmSync(rp, {recursive: true, force: true});
  }
});
