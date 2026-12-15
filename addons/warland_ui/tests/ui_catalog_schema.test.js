import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const load = (p) => import(pathToFileURL(path.resolve(p)).href);
const {validateSpec, UiSpecError, BLOCK_TYPES, BLOCK_VALIDATORS} = await load('tools/ui/schema.mjs');
const {CATALOG_BLOCK_TYPES} = await load('tools/ui/catalog_schema.mjs');
const {BLOCKS} = await load('tools/ui/blocks.mjs');

const catalogo = () => JSON.parse(fs.readFileSync(path.resolve('tests/fixtures/ui/catalogo.ui.json'), 'utf8'));
const P = {header: 0, home: 1, detail: 2, ref: 3, cells: 4, recipe: 5, shop: 6, buy: 7, slots: 8, notice: 9, progress: 10, badge: 11};
const at = (k) => `tree.children[${P[k]}]`;
const mutate = (fn) => { const d = catalogo(); fn(d.tree.children, d); return d; };

function errorsOf(doc) {
  try {
    validateSpec(doc);
  } catch (e) {
    assert.ok(e instanceof UiSpecError, `se esperaba UiSpecError y llegó ${e}`);
    return e.errors;
  }
  assert.fail('validateSpec no lanzó');
}
const hasError = (doc, pathText, re) => {
  const errs = errorsOf(doc);
  assert.ok(errs.some((e) => e.path === pathText && (re === undefined || re.test(e.message))),
    `no hay error en ${pathText}${re ? ` (${re})` : ''}; errores: ${JSON.stringify(errs, null, 1)}`);
};

test('BLOCK_TYPES = 9a + las once piezas del catálogo, cada una con validador y generador', () => {
  assert.deepEqual(CATALOG_BLOCK_TYPES, ['homeBook', 'detailCard', 'referenceText', 'illustratedCells', 'recipeDiagram', 'shopGrid',
    'confirmPurchase', 'slotGrid', 'welcomeNotice', 'progressBar', 'achievementBadge']);
  assert.deepEqual(BLOCK_TYPES, ['page', 'group', 'header', 'buttonList', 'cardGrid', 'tabs', 'imageSlot', 'textBody', 'backBar', ...CATALOG_BLOCK_TYPES]);
  for (const t of BLOCK_TYPES) {
    assert.equal(typeof BLOCK_VALIDATORS[t], 'function', `validador de ${t}`);
    assert.equal(typeof BLOCKS[t], 'function', `generador de ${t}`);
  }
});

test('la descripción del catálogo y la alternativa son válidas', () => {
  assert.doesNotThrow(() => validateSpec(catalogo()));
  assert.doesNotThrow(() => validateSpec(JSON.parse(fs.readFileSync(path.resolve('tests/fixtures/ui/catalogo_alt.ui.json'), 'utf8'))));
});

test('los errores se agregan: varias piezas rotas a la vez, todos con path', () => {
  const errs = errorsOf(mutate((c) => { delete c[P.home].frame; delete c[P.notice].background; c[P.progress].steps = 0; }));
  const paths = errs.map((e) => e.path);
  for (const p of [`${at('home')}.frame`, `${at('notice')}.background`, `${at('progress')}.steps`]) assert.ok(paths.includes(p), p);
});

// ---- Sin estilo obligatorio (una prueba por pieza) -------------------------------------------------

test('rechaza cada pieza sin su estilo obligatorio', () => {
  const cases = [
    ['home', (b) => delete b.frame, 'frame'],
    ['home', (b) => delete b.tabs[0].selectedStyle, 'tabs[0].selectedStyle'],
    ['home', (b) => delete b.tabs[0].textures, 'tabs[0].textures'],
    ['home', (b) => delete b.tiles.background, 'tiles.background'],
    ['home', (b) => delete b.tiles.caption.font, 'tiles.caption.font'],
    ['detail', (b) => delete b.heading.font, 'heading.font'],
    ['detail', (b) => delete b.answers[0].textures, 'answers[0].textures'],
    ['ref', (b) => delete b.body.font, 'body.font'],
    ['ref', (b) => delete b.link.style, 'link.style'],
    ['ref', (b) => delete b.body.scroll, 'body.scroll'],
    ['cells', (b) => delete b.art.style, 'art.style'],
    ['cells', (b) => delete b.cells[0].interactive, 'cells[0].interactive'],
    ['cells', (b) => delete b.cells[0].staticStyle, 'cells[0].staticStyle'],
    ['recipe', (b) => delete b.layers[0].background, 'layers[0].background'],
    ['recipe', (b) => delete b.slots[0].icon, 'slots[0].icon'],
    ['shop', (b) => delete b.balance.font, 'balance.font'],
    ['shop', (b) => delete b.item.textures, 'item.textures'],
    ['shop', (b) => delete b.categories[0].style, 'categories[0].style'],
    ['shop', (b) => delete b.availability.agotado.style, 'availability.agotado.style'],
    ['buy', (b) => delete b.quote.font, 'quote.font'],
    ['buy', (b) => delete b.confirm.textures, 'confirm.textures'],
    ['slots', (b) => delete b.cell.background, 'cell.background'],
    ['slots', (b) => delete b.cell.count.font, 'cell.count.font'],
    ['notice', (b) => delete b.background, 'background'],
    ['notice', (b) => delete b.lines[0].font, 'lines[0].font'],
    ['progress', (b) => delete b.track, 'track'],
    ['progress', (b) => delete b.fill, 'fill'],
    ['badge', (b) => delete b.styles, 'styles'],
  ];
  for (const [k, fn, sub] of cases) hasError(mutate((c) => fn(c[P[k]])), `${at(k)}.${sub}`);
  // Un Style sin textura (solo color) no existe: JSON UI no pinta un color sin textura.
  hasError(mutate((c) => { c[P.home].frame = {color: [1, 0, 0]}; }), `${at('home')}.frame.texture`, /textura obligatoria/);
});

// ---- Por pieza ----------------------------------------------------------------------------------

test('homeBook: valores de pestaña dentro del flag, índices únicos, flag declarado', () => {
  hasError(mutate((c) => { c[P.home].tabs[1].value = 'mapa'; }), `${at('home')}.tabs[1].value`, /no está en tokens\.flags\.tab/);
  hasError(mutate((c) => { c[P.home].actions[0].buttonIndex = 2; }), `${at('home')}.actions[0].buttonIndex`, /buttonIndex 2/);
  hasError(mutate((c) => { c[P.home].tiles.firstIndex = 7; }), `${at('home')}.tiles.firstIndex`, /buttonIndex 7/);
  hasError(mutate((c) => { c[P.home].tabFlag = 'pestana'; }), `${at('home')}.tabFlag`, /no está declarado/);
  hasError(mutate((c) => { c[P.home].tabs[1].value = 'perfil'; }), `${at('home')}.tabs[1].value`, /repetid/);
  hasError(mutate((c) => { c[P.home].actions[1].role = 'primary'; }), `${at('home')}.actions[1].role`, /repetid/);
  hasError(mutate((c) => { c[P.home].tiles.channels = '01g'; }), `${at('home')}.tiles.channels`);
  hasError(mutate((c) => { c[P.home].tiles.channels = '0012'; }), `${at('home')}.tiles.channels`);
  hasError(mutate((c) => { c[P.home].tiles.captions.pop(); }), `${at('home')}.tiles.captions`, /una leyenda por canal/);
});

test('detailCard: solo [back] o [cancel, confirm]; flipbook completo', () => {
  hasError(mutate((c) => { c[P.detail].answers.shift(); }), `${at('detail')}.answers`, /\[back\] o \[cancel, confirm\]/);
  hasError(mutate((c) => { c[P.detail].answers[0].role = 'back'; }), `${at('detail')}.answers`, /\[back\] o \[cancel, confirm\]/);
  hasError(mutate((c) => { c[P.detail].answers[0].role = 'otro'; }), `${at('detail')}.answers[0].role`);
  hasError(mutate((c) => { delete c[P.detail].flipbook.fps; }), `${at('detail')}.flipbook.fps`);
  hasError(mutate((c) => { c[P.detail].flipbook.texturePrefix = "textures/x'y"; }), `${at('detail')}.flipbook.texturePrefix`);
  hasError(mutate((c) => { c[P.detail].answers[1].buttonIndex = 15; }), `${at('detail')}.answers[1].buttonIndex`, /buttonIndex 15/);
  const back = mutate((c) => { c[P.detail].answers = [{...c[P.detail].answers[0], role: 'back'}]; });
  assert.doesNotThrow(() => validateSpec(back));
});

test('referenceText: claves de bit únicas, disjuntas y sin r', () => {
  hasError(mutate((c) => { c[P.ref].yKeys = '79abcdefo'; }), `${at('ref')}.yKeys`, /comparte la clave "7"/);
  hasError(mutate((c) => { c[P.ref].widthKeys = 'ghijmnpr'; }), `${at('ref')}.widthKeys`, /r/);
  hasError(mutate((c) => { c[P.ref].xKeys = '0123456a7'.replace('a', '0'); }), `${at('ref')}.xKeys`, /repetid/);
  hasError(mutate((c) => { c[P.ref].heightKeys = ''; }), `${at('ref')}.heightKeys`);
  hasError(mutate((c) => { c[P.ref].wordRole = 'Palabra'; }), `${at('ref')}.wordRole`);
});

test('illustratedCells: rol repetido o con sufijo reservado _static', () => {
  hasError(mutate((c) => { c[P.cells].cells[1].role = 'input'; }), `${at('cells')}.cells[1].role`, /repetid/);
  hasError(mutate((c) => { c[P.cells].cells[1].role = 'fuel_static'; }), `${at('cells')}.cells[1].role`, /_static/);
  hasError(mutate((c) => { c[P.cells].cells[1].role = 'x'.repeat(26); }), `${at('cells')}.cells[1].role`);
});

test('recipeDiagram: un result, al menos un ingredient, capas = valores del flag', () => {
  hasError(mutate((c) => { c[P.recipe].slots[0].kind = 'result'; }), `${at('recipe')}.slots`, /exactamente un result/);
  hasError(mutate((c) => { c[P.recipe].slots = [c[P.recipe].slots[3]]; }), `${at('recipe')}.slots`, /al menos un ingredient/);
  hasError(mutate((c) => { c[P.recipe].layers.pop(); }), `${at('recipe')}.layers`, /horno/);
  hasError(mutate((c) => { c[P.recipe].layers[1].id = 'fragua'; }), `${at('recipe')}.layers[1].id`, /no está en tokens\.flags\.capa/);
  hasError(mutate((c) => { c[P.recipe].slots[1].role = 'g0'; }), `${at('recipe')}.slots[1].role`, /repetid/);
});

test('shopGrid: disponibilidad = conjunto del flag, salida fuera de las ofertas, count > 0', () => {
  hasError(mutate((c) => { delete c[P.shop].availability.agotado; }), `${at('shop')}.availability`, /agotado/);
  hasError(mutate((c) => { c[P.shop].availability.rebajado = {style: {texture: 'textures/catalogo/x'}}; }), `${at('shop')}.availability.rebajado`, /no está en tokens\.flags\.av/);
  hasError(mutate((c) => { c[P.shop].exit.buttonIndex = 28; }), `${at('shop')}.exit.buttonIndex`, /buttonIndex 28/);
  hasError(mutate((c) => { c[P.shop].offers.count = 0; }), `${at('shop')}.offers.count`);
  hasError(mutate((c) => { c[P.shop].categories[0].value = 'otra'; }), `${at('shop')}.categories[0].value`, /no está en tokens\.flags\.cat/);
  hasError(mutate((c) => { c[P.shop].offers.availabilityFlag = 'nada'; }), `${at('shop')}.offers.availabilityFlag`, /no está declarado/);
});

test('confirmPurchase: confirm y cancel con índices distintos', () => {
  hasError(mutate((c) => { c[P.buy].cancel.buttonIndex = 33; }), `${at('buy')}.cancel.buttonIndex`, /buttonIndex 33/);
  hasError(mutate((c) => { c[P.buy].price.buttonIndex = 34; }), `${at('buy')}.price.buttonIndex`, /buttonIndex 34/);
});

test('slotGrid: count y columns enteros > 0, acciones fuera de la región', () => {
  hasError(mutate((c) => { c[P.slots].count = 0; }), `${at('slots')}.count`);
  hasError(mutate((c) => { c[P.slots].count = 4.5; }), `${at('slots')}.count`);
  hasError(mutate((c) => { c[P.slots].columns = 0; }), `${at('slots')}.columns`);
  hasError(mutate((c) => { c[P.slots].actions[0].buttonIndex = 40; }), `${at('slots')}.actions[0].buttonIndex`, /buttonIndex 40/);
});

test('welcomeNotice: 1 a 4 elecciones y líneas con texto', () => {
  hasError(mutate((c) => { c[P.notice].choices = []; }), `${at('notice')}.choices`);
  hasError(mutate((c) => { const ch = c[P.notice].choices; c[P.notice].choices = [0, 1, 2, 3, 4].map((i) => ({...ch[0], role: `r${i}`, buttonIndex: 80 + i})); }), `${at('notice')}.choices`, /entre 1 y 4/);
  hasError(mutate((c) => { c[P.notice].lines[0].text = ''; }), `${at('notice')}.lines[0].text`);
  hasError(mutate((c) => { c[P.notice].lines[0].text = '#title_text'; }), `${at('notice')}.lines[0].text`);
});

test('progressBar: steps 1..100 enteros, estilos, etiqueta, fuente y clave', () => {
  for (const s of [0, 101, 2.5]) hasError(mutate((c) => { c[P.progress].steps = s; }), `${at('progress')}.steps`);
  hasError(mutate((c) => { delete c[P.progress].labelFont; }), `${at('progress')}.labelFont`);
  hasError(mutate((c) => { delete c[P.progress].labelOffset; }), `${at('progress')}.labelOffset`);
  hasError(mutate((c) => { delete c[P.progress].source.buttonIndex; }), `${at('progress')}.source.buttonIndex`);
  hasError(mutate((c) => { c[P.progress].source = {from: 'title', buttonIndex: 3}; }), `${at('progress')}.source.buttonIndex`);
  hasError(mutate((c) => { c[P.progress].key = 'tab'; }), `${at('progress')}.key`, /tokens\.flags/);
  hasError(mutate((c) => { c[P.progress].key = 'wl'; }), `${at('progress')}.key`, /reservad/);
  hasError(mutate((c) => { c[P.progress].source.buttonIndex = 33; }), `${at('progress')}.source.buttonIndex`, /buttonIndex 33/);
  hasError(mutate((c) => { c[P.progress].size = ['100%', 10]; }), `${at('progress')}.size`);
  hasError(mutate((c) => { c[P.progress].fillInset = [60, 1]; }), `${at('progress')}.fillInset`);
  const noLabel = mutate((c) => { delete c[P.progress].label; delete c[P.progress].labelFont; delete c[P.progress].labelOffset; });
  assert.doesNotThrow(() => validateSpec(noLabel));
  hasError(mutate((c) => { delete c[P.progress].label; }), `${at('progress')}.labelFont`, /solo con label/);
});

test('achievementBadge: estados, estilos por estado, newMark e icono', () => {
  hasError(mutate((c) => { c[P.badge].states = ['unlocked']; }), `${at('badge')}.states`);
  hasError(mutate((c) => { c[P.badge].states = ['locked']; }), `${at('badge')}.states`);
  hasError(mutate((c) => { c[P.badge].states = ['locked', 'unlocked', 'oro']; }), `${at('badge')}.states`);
  hasError(mutate((c) => { delete c[P.badge].styles.new; }), `${at('badge')}.styles.new`);
  hasError(mutate((c) => { c[P.badge].states = ['locked', 'unlocked']; }), `${at('badge')}.newMark`, /new/);
  hasError(mutate((c) => { c[P.badge].states = ['locked', 'unlocked']; delete c[P.badge].newMark; }), `${at('badge')}.styles.new`, /no declarado/);
  hasError(mutate((c) => { delete c[P.badge].icon.size; }), `${at('badge')}.icon.size`);
  hasError(mutate((c) => { c[P.badge].buttonIndex = 82; }), `${at('badge')}.buttonIndex`, /buttonIndex 82/);
  hasError(mutate((c) => { c[P.badge].key = 'cat'; }), `${at('badge')}.key`, /tokens\.flags/);
  const two = mutate((c) => { c[P.badge].states = ['locked', 'unlocked']; delete c[P.badge].newMark; delete c[P.badge].styles.new; });
  assert.doesNotThrow(() => validateSpec(two));
});

// ---- Globales -----------------------------------------------------------------------------------

test('tokens: flags con valores válidos, no vacíos y sin la clave reservada wl', () => {
  hasError(mutate((c, d) => { d.tokens.flags.tab[2] = 'Guía'; }), 'tokens.flags.tab[2]');
  hasError(mutate((c, d) => { d.tokens.flags.cat = []; }), 'tokens.flags.cat', /al menos 1/);
  hasError(mutate((c, d) => { d.tokens.flags.av.push('agotado'); }), 'tokens.flags.av[2]', /repetid/);
  hasError(mutate((c, d) => { d.tokens.flags.wl = ['x']; }), 'tokens.flags.wl', /reservad/);
  hasError(mutate((c, d) => { d.tokens.flags.Tab = ['x']; }), 'tokens.flags.Tab');
  hasError(mutate((c, d) => { d.tokens.otro = 1; }), 'tokens.otro');
  hasError(mutate((c, d) => { delete d.tokens; }), `${at('home')}.tabFlag`, /no está declarado/);
});

test('visibleWhen… no puede duplicar un binding de token de la propia pieza', () => {
  hasError(mutate((c) => { c[P.home].visibleWhenTitleHas = '[tab:perfil]'; }), `${at('home')}.visibleWhenTitleHas`, /token/);
  hasError(mutate((c) => { c[P.badge].visibleWhenTitleLacks = '[ach:new]'; }), `${at('badge')}.visibleWhenTitleLacks`, /token/);
  hasError(mutate((c) => { c[P.buy].visibleWhenTitleHas = '[wl:confirm]'; }), `${at('buy')}.visibleWhenTitleHas`, /token/);
  // Se comparan tokens enteros: un texto que solo es parte de un marcador de la pieza sí vale.
  assert.doesNotThrow(() => validateSpec(mutate((c) => { c[P.badge].visibleWhenTitleHas = 'a'; })));
  assert.doesNotThrow(() => validateSpec(mutate((c) => { c[P.home].visibleWhenTitleLacks = 'tab'; })));
  // Un token de pantalla propio (no declarado por la pieza) sí vale.
  assert.doesNotThrow(() => validateSpec(mutate((c) => { c[P.buy].visibleWhenTitleHas = '[pantalla:compra]'; })));
});

test('índices: solapes entre piezas visibles a la vez son error; pantallas excluyentes por flag o pestaña no', () => {
  hasError(mutate((c) => { c[P.badge].buttonIndex = 40; }), `${at('badge')}.buttonIndex`, /ya usado en tree\.children\[8\]/);
  // Dos pantallas exclusivas por un mismo flag declarado (un valor por clave en el título) pueden reutilizar índices.
  const screens = mutate((c, d) => {
    d.tokens.flags.pantalla = ['tienda', 'compra'];
    c[P.shop].visibleWhenTitleHas = '[pantalla:tienda]';
    c[P.buy].visibleWhenTitleHas = '[pantalla:compra]';
    c[P.buy].confirm.buttonIndex = 26; c[P.buy].cancel.buttonIndex = 27; c[P.buy].price.buttonIndex = 28;
  });
  assert.doesNotThrow(() => validateSpec(screens));
  // Con un token libre (no declarado) no se puede probar la exclusión: es error.
  const free = mutate((c) => {
    c[P.shop].visibleWhenTitleHas = '[pantalla_tienda]';
    c[P.buy].visibleWhenTitleHas = '[pantalla_compra]';
    c[P.buy].confirm.buttonIndex = 26;
  });
  hasError(free, `${at('buy')}.confirm.buttonIndex`, /buttonIndex 26/);
  // Paneles distintos de una misma pieza tabs (9a) nunca se ven juntos.
  const tabbed = mutate((c, d) => {
    const shop = c[P.shop];
    const buy = c[P.buy];
    buy.confirm.buttonIndex = 26; buy.cancel.buttonIndex = 27; buy.price.buttonIndex = 28;
    const t = (id, idx) => ({id, token: `[vista:${id}]`, buttonIndex: idx, textures: {default: 'textures/catalogo/v', hover: 'textures/catalogo/v', pressed: 'textures/catalogo/v'}, label: null});
    const tabs = {type: 'tabs', id: 'vistas', size: [306, 174], bar: {offset: [0, 0], size: [100, 10], tabSize: [50, 10]}, tabs: [t('tienda', 90), t('compra', 91)], panels: {tienda: shop, compra: buy}};
    d.tree.children = c.filter((x) => x !== shop && x !== buy).concat([tabs]);
  });
  assert.doesNotThrow(() => validateSpec(tabbed));
});
