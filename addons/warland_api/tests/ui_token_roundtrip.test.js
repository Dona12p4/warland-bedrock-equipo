// Ida y vuelta SDK (sdk/tokens.ts) ↔ bindings generados (tools/ui/token_bindings.mjs y las piezas del
// catálogo), evaluados con el evaluador del enrutador (tools/router/condition.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {
  flag, titleWithTokens, roleLabel, flagLabel, slotLabel, encodeBits, decodeBits, parseLabel, regionRanges,
  progressStep, progressLabel, achievementLabel, stripCodes,
} from '../sdk/tokens.js';

const load = (p) => import(pathToFileURL(path.resolve(p)).href);
const {flagExpr, roleExpr, slotExpr, bitExpr, stripExpr, declaredTokens} = await load('tools/ui/token_bindings.mjs');
const {generateUi} = await load('tools/ui/generate.mjs');
const {parseCondition, evalCond} = await load('tools/router/condition.mjs');

const catalogo = () => JSON.parse(fs.readFileSync(path.resolve('tests/fixtures/ui/catalogo.ui.json'), 'utf8'));
const NS = 'prueba_catalogo';
const n = (s) => `${NS}_${s}`;

/** Sustituye la fuente por #title_text y evalúa con condition.mjs. */
const asTitle = (expr, source) => parseCondition(source === '#title_text' ? expr : expr.split(source).join('#title_text'));
const holds = (expr, source, text) => evalCond(asTitle(expr, source), text);
/** Resta de cadenas como el motor: elimina todas las apariciones. */
function evalSubtract(expr, source, value) {
  const m = /^\((#[a-z_]+)((?: - '[^']*')+)\)$/.exec(expr);
  assert.ok(m, `no es una resta: ${expr}`);
  assert.equal(m[1], source);
  return [...m[2].matchAll(/'([^']*)'/g)].reduce((acc, [, t]) => acc.split(t).join(''), value);
}

function* controls(body) {
  for (const entry of Array.isArray(body?.controls) ? body.controls : []) {
    for (const [key, child] of Object.entries(entry)) {
      yield [key.split('@')[0], child];
      yield* controls(child);
    }
  }
}
function allControls(doc) {
  const out = [['root', doc.root], ...controls(doc.root)];
  for (const [k, v] of Object.entries(doc)) if (k !== 'namespace' && k !== 'root' && typeof v?.type === 'string') out.push([k, v], ...controls(v));
  return out;
}
const find = (doc, name) => {
  const hit = allControls(doc).find(([x]) => x === name);
  assert.ok(hit, `no existe ${name}`);
  return hit[1];
};
const vis = (body) => {
  const b = (body.bindings ?? []).filter((x) => x.target_property_name === '#visible');
  assert.equal(b.length, 1);
  return b[0].source_property_name;
};
const shown = (body, source, text) => holds(vis(body), source, text);
const textExpr = (body) => body.bindings.find((x) => x.target_property_name === '#text').source_property_name;

// ---- Expresiones sueltas ---------------------------------------------------------------------------

test('flagExpr ↔ flag/titleWithTokens: cada pestaña solo con su título', () => {
  const values = ['perfil', 'misiones', 'guia'];
  for (const v of values) {
    const e = flagExpr('#title_text', 'tab', v);
    assert.equal(e, `(not ((#title_text - '${flag('tab', v)}') = #title_text))`);
    for (const w of values) assert.equal(holds(e, '#title_text', titleWithTokens('exp', 'j', 'Hola', [['tab', w]])), v === w);
    assert.equal(holds(e, '#title_text', titleWithTokens('exp', 'j', 'Hola')), false);
    assert.equal(holds(e, '#title_text', titleWithTokens('exp', 'j', `[tab:${v}]`)), false, 'texto de usuario hostil');
  }
  assert.throws(() => flagExpr('#title_text', 'Tab', 'x'));
  assert.throws(() => flagExpr('#title_text', 'tab', "x'"));
  assert.throws(() => flagExpr('#otro', 'tab', 'x'));
});

test('roleExpr ↔ roleLabel: cada rol solo con su etiqueta', () => {
  const roles = ['confirm', 'cancel', 'price'];
  for (const r of roles) {
    const e = roleExpr('#form_button_text', r);
    for (const s of roles) assert.equal(holds(e, '#form_button_text', roleLabel(s, 'Texto')), r === s);
    assert.equal(holds(e, '#form_button_text', roleLabel('cancel', `[wl:${r}]`)), r === 'cancel', 'texto hostil no forja rol');
    assert.equal(holds(e, '#form_button_text', `§a${r}`), false);
  }
});

test('slotExpr ↔ slotLabel: canales 0..5', () => {
  for (const c of '012345') {
    const e = slotExpr('#form_button_text', c);
    for (const d of '012345') assert.equal(holds(e, '#form_button_text', slotLabel(d, '12')), c === d);
    assert.equal(holds(e, '#form_button_text', slotLabel('0', `§${c}§r`)), c === '0', 'texto hostil no forja canal');
  }
  assert.throws(() => slotExpr('#form_button_text', 'g'));
});

test('bitExpr ↔ encodeBits: la suma de los gap_i verdaderos del referenceText generado es el valor', () => {
  const spec = catalogo();
  const {doc} = generateUi(spec);
  const ref = spec.tree.children.find((b) => b.id === 'articulo');
  for (const [axis, keys] of [['x', ref.xKeys], ['y', ref.yKeys]]) {
    const gaps = Array.from(keys, (_, i) => find(doc, n(`articulo_${axis}_gap_${i}`)));
    for (const v of [0, 1, 37, 255, 300, 511]) {
      if (v >= 2 ** keys.length) { assert.throws(() => encodeBits(v, keys)); continue; }
      const label = encodeBits(v, keys) + roleLabel('palabra', 'hola');
      const dim = (g) => (axis === 'x' ? g.size[0] : g.size[1]);
      const sum = gaps.filter((g) => shown(g, '#form_button_text', label)).reduce((a, g) => a + dim(g), 0);
      assert.equal(sum, v, `${axis}=${v}`);
      assert.equal(decodeBits(label, keys), v);
    }
  }
  const e = bitExpr('#form_text', 'o');
  assert.equal(holds(e, '#form_text', encodeBits(256, '89abcdefo')), true);
  assert.throws(() => bitExpr('#form_text', 'r'));
});

test('referenceText: dos palabras en la misma línea quedan en (x, y) absolutos, sin empujarse', () => {
  const spec = catalogo();
  const {doc} = generateUi(spec);
  const ref = spec.tree.children.find((b) => b.id === 'articulo');
  const entry = doc[n('articulo_entry')];
  assert.deepEqual(entry.size, ['100%', 0], 'cada entrada de la factoría mide 0 px: todas comparten origen');
  const placement = find(doc, n('articulo_placement'));
  // Posición evaluada: suma de los gap visibles en cada eje dentro de la pila de colocación.
  const position = (label) => {
    assert.equal(shown(placement, '#form_button_text', label), true);
    const sum = (axis, keys, dim) => Array.from(keys, (_, i) => find(doc, n(`articulo_${axis}_gap_${i}`)))
      .filter((g) => shown(g, '#form_button_text', label)).reduce((a, g) => a + g.size[dim], 0);
    return [sum('x', ref.xKeys, 0), sum('y', ref.yKeys, 1)];
  };
  const word = (x, y, text) => encodeBits(x, ref.xKeys) + encodeBits(y, ref.yKeys) + roleLabel('palabra', text);
  // Botones consecutivos de la factoría (índices 0 y 1): misma línea y = 24, x distintas.
  const first = word(0, 24, 'Hola');
  const second = word(31, 24, 'mundo');
  assert.deepEqual(position(first), [0, 24]);
  assert.deepEqual(position(second), [31, 24], 'la segunda palabra no baja por la primera');
  assert.deepEqual(position(word(200, 300, 'x')), [200, 300]);
  // El alto desplazable del cuerpo sale solo de heightKeys en #form_text.
  const heights = Array.from(ref.heightKeys, (_, i) => find(doc, n(`articulo_h_gap_${i}`)));
  const body = encodeBits(311, ref.heightKeys);
  assert.equal(heights.filter((g) => shown(g, '#form_text', body)).reduce((a, g) => a + g.size[1], 0), 311);
  const words = find(doc, n('articulo_words'));
  assert.equal(evalSubtract(textExpr(find(doc, n('articulo_word_text'))), '#form_button_text', second), 'mundo');
  assert.ok(words.factory);
});

test('stripExpr ↔ parseLabel: el texto visible es parseLabel(label).text', () => {
  const tokens = declaredTokens(catalogo());
  const labels = [roleLabel('price', '120 WC'), flagLabel('av', 'agotado', 'Agotado'), slotLabel('3', '12'),
    encodeBits(37, '01234567') + roleLabel('palabra', 'Hola'), progressLabel(30, 100, 10, {text: 'Nivel'}), achievementLabel('new', {text: 'Pescador'}), 'llano'];
  const e = stripExpr('#form_button_text', tokens);
  for (const l of labels) assert.equal(evalSubtract(e, '#form_button_text', l), parseLabel(l).text, l);
  assert.throws(() => stripExpr('#form_button_text', ["x'"]));
});

test('declaredTokens: flags enumerados, roles, canales, bits, pasos y estados', () => {
  const t = declaredTokens(catalogo());
  for (const x of ['[tab:perfil]', '[cat:estilo]', '[av:agotado]', '[capa:horno]', '[wl:primary]', '[wl:confirm]', '[wl:price]', '[wl:exit]',
    '[wl:input]', '[wl:input_static]', '[wl:out]', '[wl:palabra]', '[wl:start]', '§0§r', '§5§r', '§o', '§g', '[pg:0]', '[pg:10]', '[ach:locked]', '[ach:new]']) {
    assert.ok(t.includes(x), x);
  }
  assert.equal(new Set(t).size, t.length);
  assert.ok(!t.includes('[pg:11]'));
});

// ---- Piezas generadas ------------------------------------------------------------------------------

test('texto hostil: stripCodes impide que un nombre active otro control', () => {
  const {doc} = generateUi(catalogo());
  const confirm = find(doc, n('compra_answer_confirm'));
  const tile = find(doc, n('inicio_tile_3'));
  for (const name of ['[wl:confirm]Pepe', '§3§rPepe', '§a[wl:confirm]§3§r']) {
    assert.equal(shown(confirm, '#form_button_text', roleLabel('cancel', name)), false, name);
    assert.equal(shown(tile, '#form_button_text', slotLabel('0', name)), false, name);
    assert.equal(shown(confirm, '#form_button_text', stripCodes(name)), false, name);
  }
});

test('regionRanges ↔ spec: los firstIndex de la fixture son los rangos contiguos', () => {
  const spec = catalogo();
  const byId = (id) => spec.tree.children.find((b) => b.id === id);
  const r = regionRanges([
    {id: 'inicio_tabs', count: 6}, {id: 'inicio_acciones', count: 3}, {id: 'inicio_tiles', count: 6},
    {id: 'ficha', count: 2}, {id: 'articulo', count: 1}, {id: 'dibujo', count: 4}, {id: 'receta', count: 4},
    {id: 'tienda', count: 3 * 2 + 1}, {id: 'compra', count: 3}, {id: 'mochila', count: 42}, {id: 'mochila_acciones', count: 2},
    {id: 'aviso', count: 2}, {id: 'avance', count: 1}, {id: 'logro', count: 1},
  ]);
  const home = byId('inicio');
  assert.equal(home.tabs[0].buttonIndex, r.inicio_tabs.first);
  assert.equal(home.actions[0].buttonIndex, r.inicio_acciones.first);
  assert.equal(home.tiles.firstIndex, r.inicio_tiles.first);
  assert.equal(byId('ficha').answers[0].buttonIndex, r.ficha.first);
  assert.equal(byId('articulo').art.source.buttonIndex, r.articulo.first);
  assert.equal(byId('dibujo').region.firstIndex, r.dibujo.first);
  assert.equal(byId('receta').region.firstIndex, r.receta.first);
  assert.equal(byId('tienda').offers.firstIndex, r.tienda.first);
  assert.equal(byId('compra').confirm.buttonIndex, r.compra.first);
  assert.equal(byId('mochila').firstIndex, r.mochila.first);
  assert.equal(byId('mochila').actions[0].buttonIndex, r.mochila_acciones.first);
  assert.equal(byId('aviso').choices[0].buttonIndex, r.aviso.first);
  assert.equal(byId('avance').source.buttonIndex, r.avance.first);
  assert.equal(byId('logro').buttonIndex, r.logro.first);
});

/** Capas fill<k> verdaderas para una etiqueta (o título). */
const activeFills = (doc, id, steps, source, text) => {
  const out = [];
  for (let k = 1; k <= steps; k++) if (shown(find(doc, n(`${id}_fill${k}`)), source, text)) out.push(k);
  return out;
};
const barSpec = (steps, source) => {
  const spec = catalogo();
  const bar = spec.tree.children.find((b) => b.id === 'avance');
  bar.steps = steps;
  bar.source = source;
  return spec;
};

test('progressBar ↔ progressLabel: exactamente una capa fill<k>, k = progressStep', () => {
  const {doc} = generateUi(catalogo());
  for (const v of [0, 1, 29, 30, 99, 100]) {
    const k = progressStep(v, 100, 10);
    assert.deepEqual(activeFills(doc, 'avance', 10, '#form_button_text', progressLabel(v, 100, 10)), k === 0 ? [] : [k], `valor ${v}`);
  }
  assert.deepEqual(activeFills(doc, 'avance', 10, '#form_button_text', 'sin marcador'), []);
  assert.deepEqual(activeFills(doc, 'avance', 10, '#form_button_text', progressLabel(10, 100, 10, {text: '[pg:9]'})), [1], 'texto hostil no cambia el paso');
  const label = find(doc, n('avance_label'));
  assert.equal(evalSubtract(textExpr(label), '#form_button_text', progressLabel(30, 100, 10, {text: 'Nivel 3'})), 'Nivel 3');
});

test('progressBar con steps 1 y 100, fuente botón y título', () => {
  for (const steps of [1, 100]) {
    const b = generateUi(barSpec(steps, {from: 'button', buttonIndex: 82})).doc;
    assert.deepEqual(activeFills(b, 'avance', steps, '#form_button_text', progressLabel(0, 50, steps)), []);
    assert.deepEqual(activeFills(b, 'avance', steps, '#form_button_text', progressLabel(50, 50, steps)), [steps]);
    assert.deepEqual(activeFills(b, 'avance', steps, '#form_button_text', progressLabel(1, 50, steps)), steps === 1 ? [] : [2]);
    const t = generateUi(barSpec(steps, {from: 'title'})).doc;
    assert.equal(find(t, n('avance_bar')).collection_index, undefined);
    const title = (v) => titleWithTokens('prueba', 'catalogo', 'Hola', [['pg', String(progressStep(v, 50, steps))]]);
    assert.deepEqual(activeFills(t, 'avance', steps, '#title_text', title(50)), [steps]);
    assert.deepEqual(activeFills(t, 'avance', steps, '#title_text', title(0)), []);
    assert.deepEqual(activeFills(t, 'avance', steps, '#title_text', titleWithTokens('prueba', 'catalogo', 'Hola')), []);
    assert.deepEqual(activeFills(t, 'avance', steps, '#title_text', titleWithTokens('prueba', 'catalogo', `[pg:${steps}]`)), [], 'texto de usuario hostil');
    // Con fuente título, la cabecera resta también los pasos.
    const header = find(t, n('titulo'));
    assert.equal(evalSubtract(textExpr(header), '#title_text', title(50)), 'Hola');
  }
});

test('achievementBadge ↔ achievementLabel: cada estado activa solo su panel', () => {
  const {doc} = generateUi(catalogo());
  const states = ['locked', 'unlocked', 'new'];
  for (const s of states) {
    for (const t of states) assert.equal(shown(find(doc, n(`logro_state_${s}`)), '#form_button_text', achievementLabel(t, {text: 'Pescador'})), s === t);
    assert.equal(shown(find(doc, n(`logro_state_${s}`)), '#form_button_text', achievementLabel('locked', {text: '[ach:unlocked][ach:new]'})), s === 'locked', 'texto hostil');
  }
  const caption = find(doc, n('logro_state_unlocked_caption'));
  assert.equal(evalSubtract(textExpr(caption), '#form_button_text', achievementLabel('unlocked', {text: 'Pescador'})), 'Pescador');
});

test('shopGrid extremo a extremo: precio, disponibilidad y artículo', () => {
  const {doc} = generateUi(catalogo());
  // Los tres botones consecutivos de una oferta: artículo (texto libre), portador de precio y de disponibilidad.
  const [item, price, av] = [stripCodes('Poción'), roleLabel('price', '120 WC'), flagLabel('av', 'agotado', 'Agotado')];
  const priceCtl = find(doc, n('tienda_offer_0_price'));
  assert.equal(shown(priceCtl, '#form_button_text', price), true);
  assert.equal(shown(priceCtl, '#form_button_text', item), false);
  assert.equal(evalSubtract(textExpr(find(doc, n('tienda_offer_0_price_text'))), '#form_button_text', price), '120 WC');
  assert.equal(shown(find(doc, n('tienda_offer_0_av_agotado')), '#form_button_text', av), true);
  assert.equal(shown(find(doc, n('tienda_offer_0_av_disponible')), '#form_button_text', av), false);
  assert.equal(find(doc, n('tienda_offer_0_av_agotado_image')).texture, 'textures/catalogo/oferta_agotada');
  assert.equal(evalSubtract(textExpr(find(doc, n('tienda_offer_0_av_agotado_text'))), '#form_button_text', av), 'Agotado');
  const itemLabel = find(doc, n('tienda_offer_0_item_label'));
  assert.equal(itemLabel.text, '#form_button_text');
  assert.equal(find(doc, n('tienda_offer_0_item')).collection_index, 26);
});
