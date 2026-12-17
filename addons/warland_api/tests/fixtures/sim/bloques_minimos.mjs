// Descripciones mínimas (solo los campos obligatorios de cada validador) de los 20 tipos de bloque del generador,
// los formularios que las dibujan y lo que debe verse. Escrito a mano leyendo tools/ui/schema.mjs y
// catalog_schema.mjs; sin texturas ni material de Mojang (las rutas son nombres de prueba).
//
// Cada mínimo comparte namespace, ids de bloque, índices de botón, roles y marcadores con la entrada completa
// de su grupo (tests/fixtures/ui/completo.ui.json para los básicos, catalogo.ui.json para los de catálogo), de
// modo que un mismo formulario (FORMULARIOS[tipo]) sirve para las dos variantes. ESPERADOS[tipo].nodos y
// .textos valen para ambas; .nodosCompleto y .textosCompleto, solo para la entrada completa.
import {makeMark} from '../../../tools/common/ids.mjs';
import {roleToken, flagToken, slotToken, bitToken} from '../../../tools/ui/token_bindings.mjs';

export const NS_BASICO = 'prueba_libro';
export const NS_CATALOGO = 'prueba_catalogo';
const MARCA_BASICO = makeMark('prueba', 'libro');
const MARCA_CATALOGO = makeMark('prueba', 'catalogo');
export const TITULO = 'Título de prueba';
export const CUERPO = 'Cuerpo de prueba';

// ---- Ayudantes de descripción -------------------------------------------------------------------------
const tx = (n) => `textures/prueba/${n}`;
const estados = (n) => ({default: tx(`${n}_reposo`), hover: tx(`${n}_foco`), pressed: tx(`${n}_pulsado`)});
const fuente = {color: [0.2, 0.2, 0.2], scale: 1, align: 'left'};
const etiqueta = {color: [0.2, 0.2, 0.2], scale: 1, inset: 2};
const caja = (x, y, w, h) => ({font: fuente, offset: [x, y], size: [w, h]});
const estilo = (n) => ({texture: tx(n)});
const golpe = (x, y, w, h) => ({offset: [x, y], size: [w, h]});
const barra = {width: 4, barTexture: tx('barra')};

const pagina = (hijo) => ({type: 'page', id: 'hoja', size: [312, 214], background: estilo('papel'), children: hijo ? [hijo] : []});
const espec = (ns, interfaceId, tree, tokens) => ({
  schemaVersion: 1, namespace: ns, addonId: 'prueba', interfaceId, ...(tokens ? {tokens} : {}), tree,
});
const basico = (bloque) => espec(NS_BASICO, 'libro', bloque.type === 'page' ? bloque : pagina(bloque));
const catalogo = (bloque, flags) => espec(NS_CATALOGO, 'catalogo', pagina(bloque), flags ? {flags} : undefined);

// ---- MINIMOS --------------------------------------------------------------------------------------------
export const MINIMOS = {
  page: basico(pagina()),
  group: basico({type: 'group', id: 'pie', size: [312, 30], children: []}),
  header: basico({type: 'header', id: 'titulo', size: [280, 13], font: fuente}),
  buttonList: basico({
    type: 'buttonList', id: 'indice', size: [270, 140], firstIndex: 2, pageSize: 4, rowHeight: 19,
    row: {textures: estados('fila'), label: etiqueta, icon: null},
  }),
  cardGrid: basico({
    type: 'cardGrid', id: 'cromos', size: [270, 140], firstIndex: 10, columns: 3, rows: 2, gap: [5, 6],
    card: {size: [86, 64], textures: estados('cromo'), label: etiqueta, icon: null},
  }),
  tabs: basico({
    type: 'tabs', id: 'secciones', size: [280, 170], bar: {offset: [0, 0], size: [280, 17], tabSize: [71, 17]},
    tabs: [{id: 'lista', token: '[tab:lista]', buttonIndex: 0, textures: estados('pestana'), label: etiqueta}], panels: {},
  }),
  imageSlot: basico({type: 'imageSlot', id: 'sello', size: [22, 22], texture: tx('sello')}),
  textBody: basico({type: 'textBody', id: 'nota', size: [180, 26], font: fuente}),
  backBar: basico({
    type: 'backBar', id: 'salida', size: [312, 30],
    buttons: [{role: 'back', buttonIndex: 17, size: [24, 24], offset: [5, 3], textures: estados('flecha'), label: null, icon: null}],
  }),

  homeBook: catalogo({
    type: 'homeBook', id: 'inicio', size: [306, 174], frame: estilo('marco'), tabFlag: 'tab',
    tabs: [{value: 'perfil', buttonIndex: 0, hit: golpe(8, 27, 99, 22), textures: estados('pestana'), label: etiqueta, icon: null, selectedStyle: estilo('pestana_activa')}],
    actions: [],
  }, {tab: ['perfil']}),
  detailCard: catalogo({
    type: 'detailCard', id: 'ficha', size: [306, 174], heading: caja(12, 8, 200, 14), description: caja(120, 30, 170, 100),
    answers: [
      {role: 'cancel', buttonIndex: 15, hit: golpe(120, 140, 80, 22), textures: estados('boton'), label: etiqueta, icon: null},
      {role: 'confirm', buttonIndex: 16, hit: golpe(205, 140, 80, 22), textures: estados('boton'), label: etiqueta, icon: null},
    ],
  }),
  referenceText: catalogo({
    type: 'referenceText', id: 'articulo', size: [306, 174], heading: caja(12, 6, 180, 14), wordRole: 'palabra',
    xKeys: '01', yKeys: '89', widthKeys: 'gh', heightKeys: '01',
    body: {offset: [114, 27], size: [183, 135], font: fuente, lineHeight: 11, scroll: barra}, link: {style: estilo('subrayado'), height: 1},
  }),
  illustratedCells: catalogo({
    type: 'illustratedCells', id: 'dibujo', size: [306, 174], art: {style: estilo('forja'), size: [180, 120], offset: [10, 30]},
    region: {firstIndex: 18},
    cells: ['input', 'fuel'].map((role, i) => ({
      role, offset: [18 + 27 * i, 82], size: [25, 25], interactive: estados(`celda_${role}`), staticStyle: estilo(`celda_${role}_fija`), icon: null,
    })),
  }),
  recipeDiagram: catalogo({
    type: 'recipeDiagram', id: 'receta', size: [306, 174], layerFlag: 'capa', layers: [{id: 'rejilla', background: estilo('capa_rejilla')}],
    region: {firstIndex: 22},
    slots: [
      {role: 'g0', kind: 'ingredient', offset: [40, 60], size: [22, 22], icon: {size: [16, 16], offset: [3, 3]}},
      {role: 'out', kind: 'result', offset: [213, 62], size: [60, 60], icon: {size: [48, 48], offset: [6, 6]}},
    ],
  }, {capa: ['rejilla']}),
  shopGrid: catalogo({
    type: 'shopGrid', id: 'tienda', size: [306, 174], categoryFlag: 'cat',
    categories: [{value: 'salud', style: estilo('categoria_salud'), icon: {size: [40, 40], offset: [38, 35]}}],
    balance: caja(20, 120, 90, 12), offers: {firstIndex: 26, count: 2, availabilityFlag: 'av'}, offersOffset: [119, 50], rowSize: [171, 36], rowGap: 3,
    item: {hit: golpe(0, 0, 171, 36), textures: estados('oferta'), label: etiqueta, icon: null}, price: caja(100, 22, 66, 10),
    availability: {disponible: {style: estilo('oferta_disponible')}},
    exit: {role: 'exit', hit: golpe(119, 132, 171, 23), textures: estados('boton'), label: etiqueta, icon: null},
  }, {cat: ['salud'], av: ['disponible']}),
  confirmPurchase: catalogo({
    type: 'confirmPurchase', id: 'compra', size: [306, 174], heading: caja(12, 8, 180, 14), quote: caja(120, 36, 169, 94),
    confirm: {buttonIndex: 33, hit: golpe(120, 140, 80, 22), textures: estados('boton'), label: etiqueta, icon: null},
    cancel: {buttonIndex: 34, hit: golpe(205, 140, 80, 22), textures: estados('boton'), label: etiqueta, icon: null},
  }),
  slotGrid: catalogo({
    type: 'slotGrid', id: 'mochila', size: [306, 174], firstIndex: 36, count: 4, columns: 2,
    cell: {size: [18, 18], gap: [1, 2], background: estilo('casilla'), icon: {size: [16, 16], offset: [1, 1]}, count: caja(0, 9, 17, 8)},
  }),
  welcomeNotice: catalogo({
    type: 'welcomeNotice', id: 'aviso', size: [296, 174], background: estilo('aviso_fondo'),
    lines: [{text: 'ANTES DE EMPEZAR', font: fuente, offset: [0, 44], size: [272, 10]}],
    choices: [{role: 'settings', buttonIndex: 80, hit: golpe(12, 140, 130, 24), textures: estados('boton'), label: etiqueta, icon: null}],
  }),
  progressBar: catalogo({
    type: 'progressBar', id: 'avance', size: [104, 10], steps: 10, source: {from: 'button', buttonIndex: 82},
    track: estilo('barra_fondo'), fill: estilo('barra_relleno'),
  }),
  achievementBadge: catalogo({
    type: 'achievementBadge', id: 'logro', size: [40, 48], buttonIndex: 83, states: ['locked', 'unlocked'],
    styles: {locked: estilo('logro_bloqueado'), unlocked: estilo('logro_abierto')},
  }),
};

// ---- FORMULARIOS ----------------------------------------------------------------------------------------
/** Botones por índice (los huecos van con texto vacío). `mapa`: índice → texto | {texto, icono}. */
function botones(mapa) {
  const max = Math.max(-1, ...Object.keys(mapa).map(Number));
  return Array.from({length: max + 1}, (_, i) => {
    const b = mapa[i];
    return typeof b === 'string' ? {texto: b} : b ?? {texto: ''};
  });
}
const form = (marca, tokens, mapa, cuerpo = CUERPO) => ({titulo: `${marca}${TITULO}${tokens.join('')}`, cuerpo, botones: botones(mapa)});
const fb = (tokens, mapa, cuerpo) => form(MARCA_BASICO, tokens, mapa, cuerpo);
const fc = (tokens, mapa, cuerpo) => form(MARCA_CATALOGO, tokens, mapa, cuerpo);
const rol = (r, texto = '') => `${roleToken(r)}${texto}`;
const FILAS = {2: 'Fila 2', 3: 'Fila 3', 4: 'Fila 4', 5: 'Fila 5'};
const CROMOS = Object.fromEntries([10, 11, 12, 13, 14, 15].map((i) => [i, `Cromo ${i}`]));
const PALABRA = `${rol('palabra')}${bitToken('1')}${bitToken('9')}${bitToken('h')}Hola`;
const ICONO = 'textures/prueba/objeto';

export const FORMULARIOS = {
  page: fb([], {}),
  group: fb([], {}),
  header: fb([], {}),
  buttonList: fb([flagToken('tab', 'lista'), flagToken('pag', '1')], {0: 'Pestaña lista', ...FILAS}),
  cardGrid: fb([flagToken('tab', 'rejilla')], CROMOS),
  tabs: fb([flagToken('tab', 'lista'), flagToken('pag', '1')], {0: 'Pestaña lista', 2: 'Fila 2'}),
  imageSlot: fb(['[sello]'], {}),
  textBody: fb([], {}),
  backBar: fb([], {18: 'Cerrar'}),

  homeBook: fc([flagToken('tab', 'perfil')], {0: 'Perfil', 6: rol('primary', 'Acción'), 9: `${slotToken('0')}12 h`}),
  detailCard: fc([], {15: rol('cancel', 'Cancelar'), 16: {texto: rol('confirm', 'Confirmar'), icono: 'textures/catalogo/motion_1'}}),
  referenceText: fc([], {0: PALABRA, 17: {texto: '', icono: ICONO}}),
  illustratedCells: fc([], {18: rol('input'), 19: rol('fuel_static')}),
  recipeDiagram: fc([], {22: {texto: rol('g0'), icono: ICONO}, 23: {texto: rol('out'), icono: ICONO}}, `${CUERPO}${flagToken('capa', 'rejilla')}`),
  shopGrid: fc([flagToken('cat', 'salud')], {
    26: 'Poción', 27: rol('price', '10'), 28: `${flagToken('av', 'agotado')}Agotado`,
    29: 'Manzana', 30: rol('price', '5'), 31: `${flagToken('av', 'disponible')}`, 32: rol('exit', 'Salir'),
  }),
  confirmPurchase: fc([], {33: rol('confirm', 'Comprar'), 34: rol('cancel', 'Cancelar'), 35: rol('price', '25')}),
  slotGrid: fc([], {
    36: {texto: '12', icono: ICONO}, 37: {texto: '7', icono: ICONO}, 38: {texto: '', icono: ICONO}, 39: '3', 78: rol('back', 'Volver'),
  }),
  welcomeNotice: fc([], {80: rol('settings', 'Ajustes'), 81: rol('start', 'Empezar')}),
  progressBar: fc([], {82: `${flagToken('pg', '7')}70 %`}),
  achievementBadge: fc([], {83: {texto: `${flagToken('ach', 'unlocked')}Maestro`, icono: ICONO}}),
};

// ---- ESPERADOS ------------------------------------------------------------------------------------------
const B = (s) => `${NS_BASICO}_${s}`;
const C = (s) => `${NS_CATALOGO}_${s}`;

export const ESPERADOS = {
  page: {nodos: ['root', B('hoja_background')], textos: [], textosCompleto: [TITULO]},
  group: {nodos: [B('pie')], textos: []},
  header: {nodos: [B('titulo')], textos: [TITULO]},
  buttonList: {nodos: [B('indice'), B('indice_row_2'), B('indice_row_5')], textos: ['Fila 2', 'Fila 5']},
  cardGrid: {nodos: [B('cromos'), B('cromos_card_10'), B('cromos_card_15')], textos: ['Cromo 10', 'Cromo 15']},
  tabs: {nodos: [B('secciones'), B('secciones_bar'), B('secciones_tab_lista')], nodosCompleto: [B('indice')], textos: ['Pestaña lista']},
  imageSlot: {nodos: [B('sello')], textos: []},
  textBody: {nodos: [B('nota')], textos: [CUERPO]},
  backBar: {nodos: [B('salida'), B('salida_back')], nodosCompleto: [B('salida_close')], textos: [], textosCompleto: ['Cerrar']},

  homeBook: {
    nodos: [C('inicio'), C('inicio_frame'), C('inicio_tab_perfil'), C('inicio_tab_perfil_selected')], textos: ['Perfil'],
    nodosCompleto: [C('inicio_action_primary'), C('inicio_tile_0')], textosCompleto: ['Acción', 'Tiempo', '12 h'],
  },
  detailCard: {
    nodos: [C('ficha'), C('ficha_heading'), C('ficha_description'), C('ficha_answer_cancel'), C('ficha_answer_confirm')],
    textos: [TITULO, CUERPO, 'Cancelar', 'Confirmar'], nodosCompleto: [C('ficha_motion')],
  },
  referenceText: {
    nodos: [C('articulo'), C('articulo_heading'), C('articulo_body'), C('articulo_words'), C('articulo_placement')],
    textos: [TITULO, 'Hola'], nodosCompleto: [C('articulo_art')],
  },
  illustratedCells: {
    nodos: [C('dibujo'), C('dibujo_art'), C('dibujo_cells'), C('dibujo_cell_input'), C('dibujo_cell_fuel_static')], textos: [],
  },
  recipeDiagram: {
    nodos: [C('receta'), C('receta_layer_rejilla'), C('receta_slots'), C('receta_slot_g0'), C('receta_slot_out')], textos: [],
  },
  shopGrid: {
    nodos: [C('tienda'), C('tienda_category_salud'), C('tienda_balance'), C('tienda_offer_0_item'), C('tienda_offer_1_av_disponible'), C('tienda_exit')],
    textos: [CUERPO, 'Poción', '10', 'Manzana', '5', 'Salir'], nodosCompleto: [C('tienda_offer_0_av_agotado')], textosCompleto: ['Agotado'],
  },
  confirmPurchase: {
    nodos: [C('compra'), C('compra_heading'), C('compra_quote'), C('compra_answer_confirm'), C('compra_answer_cancel')],
    textos: [TITULO, CUERPO, 'Comprar', 'Cancelar'], nodosCompleto: [C('compra_price')], textosCompleto: ['25'],
  },
  slotGrid: {
    nodos: [C('mochila'), C('mochila_slot_36'), C('mochila_slot_36_background'), C('mochila_slot_36_icon'), C('mochila_slot_36_count')],
    textos: ['12', '7'], nodosCompleto: [C('mochila_action_back')], textosCompleto: ['Volver'],
  },
  welcomeNotice: {
    nodos: [C('aviso'), C('aviso_background'), C('aviso_line_0'), C('aviso_choice_settings')], textos: ['ANTES DE EMPEZAR', 'Ajustes'],
    nodosCompleto: [C('aviso_image'), C('aviso_choice_start')], textosCompleto: ['Empezar'],
  },
  progressBar: {
    nodos: [C('avance'), C('avance_bar'), C('avance_track'), C('avance_fill7')], textos: [], textosCompleto: ['70 %'],
  },
  achievementBadge: {
    nodos: [C('logro'), C('logro_carrier'), C('logro_state_unlocked'), C('logro_state_unlocked_background')], textos: [],
    nodosCompleto: [C('logro_state_unlocked_caption'), C('logro_hit')], textosCompleto: ['Maestro'],
  },
};
