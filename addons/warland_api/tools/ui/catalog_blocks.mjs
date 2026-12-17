// Generadores de las piezas del catálogo del libro principal (Task 9b): solo estructura tomada del
// análisis de Cajero (catalogo_piezas_cajero.md), todo valor visual sale de la descripción.
//
// Técnica común:
//   - raíz `panel` con `collection_name: form_buttons`; controles fijos por `collection_index`
//     (botones, portadores sin `hit`), o factoría `form_buttons` (stack_panel + plantilla de primer
//     nivel `<ns>_<id>_entry`, entradas de alto 0 para que los offsets por rol sean absolutos);
//   - datos por token en título, cuerpo o etiqueta, con las expresiones de token_bindings.mjs (todas de
//     renderCond, semántica «contiene»); nunca igualdad de texto;
//   - un único binding #visible de tipo view por control (bindVisible lanza si ya hay uno);
//   - las imágenes del creador rellenan su hueco (keep_ratio false) salvo keepRatio:true (skinImage).
// Valores estructurales que pone el generador (no estilo): anclas top_left de lo que él coloca, rellenos
// "100%", el origen [0, 0] de capas sin margen, initial_uv [0, 0] del flip_book y el alto 0 de las
// entradas de factoría. La geometría resultante se acredita con cliente real (Task 11).
//
// Ciclo de módulos: blocks.mjs importa este archivo y este importa de blocks.mjs; por eso aquí nada de
// blocks.mjs se usa al evaluar el módulo, solo dentro de las funciones.
import {
  stateButton, skinImage, scrollView, COLLECTION, TOP_LEFT, FILL, BUTTON_MAPPINGS, collectionBinding,
  iconBindings, entry, fontProps,
} from './blocks.mjs';
import {
  flagExpr, roleExpr, slotExpr, bitExpr, stripExpr, containsExpr, roleToken, flagToken, slotToken, bitToken,
  PROGRESS_KEY, ACHIEVEMENT_KEY,
} from './token_bindings.mjs';

/** Generadores por tipo (declaración de función: utilizable desde blocks.mjs durante el ciclo). */
export function catalogBlocks() {
  return {
    homeBook, detailCard, referenceText, illustratedCells, recipeDiagram, shopGrid, confirmPurchase, slotGrid,
    welcomeNotice, progressBar, achievementBadge,
  };
}

// ---- Ayudantes ----------------------------------------------------------------------------------

function sourceBinding(source) {
  if (source === '#form_button_text') return collectionBinding('#form_button_text');
  if (source === '#title_text' || source === '#form_text') return {binding_name: source};
  throw new Error(`fuente desconocida ${source}`);
}

/** Añade el ÚNICO binding #visible del control: `expr` evaluada sobre `source`. */
function bindVisible(control, source, expr) {
  const bindings = Array.isArray(control.bindings) ? control.bindings : [];
  if (bindings.some((b) => b.target_property_name === '#visible')) throw new Error('el control ya tiene un binding #visible');
  const sb = sourceBinding(source);
  if (!bindings.some((b) => JSON.stringify(b) === JSON.stringify(sb))) bindings.push(sb);
  bindings.push({binding_type: 'view', source_property_name: expr, target_property_name: '#visible'});
  control.bindings = bindings;
  return control;
}

/** Texto de una fuente menos marcadores (o la fuente tal cual si no hay nada que restar). */
function textFrom(source, strip = []) {
  const bindings = [sourceBinding(source)];
  if (strip.length > 0) bindings.push({binding_type: 'view', source_property_name: stripExpr(source, strip), target_property_name: '#text'});
  return {text: strip.length > 0 ? '#text' : source, bindings};
}

/** Etiqueta en la caja del creador con el texto de una fuente menos marcadores. */
const sourceLabel = (box, source, strip = []) => ({type: 'label', ...TOP_LEFT, offset: box.offset, size: box.size, ...fontProps(box.font), ...textFrom(source, strip)});

/** Cabecera: título menos la marca y los tokens de título declarados (como la cabecera de 9a). */
const titleLabel = (ctx, box) => sourceLabel(box, '#title_text', [ctx.mark, ...ctx.titleTokens]);

/** Texto literal del creador. */
const fixedLabel = (box, text) => ({type: 'label', ...TOP_LEFT, offset: box.offset, size: box.size, text, ...fontProps(box.font)});

/** Imagen del creador colocada (Style + tamaño + desplazamiento). */
const placedImage = (ctx, placed) => ({...skinImage(ctx, placed.style), ...TOP_LEFT, size: placed.size, offset: placed.offset});

/** Icono que pone el script (#form_button_texture) en la geometría del creador. */
const scriptIcon = (icon) => ({type: 'image', ...TOP_LEFT, offset: icon.offset, size: icon.size, layer: 2, bindings: iconBindings()});

/**
 * Botón del catálogo: stateButton de 9a en `hit`, con `index` fijo (o sin collection_index dentro de una
 * factoría) y, si hay rol, visible solo con su '[wl:<rol>]' y con el marcador restado de la etiqueta.
 */
function button(ctx, name, s, {index, role, size, offset} = {}) {
  const label = s.label && role !== undefined ? {...s.label, strip: [...(s.label.strip ?? []), roleToken(role)]} : s.label ?? null;
  const {control} = stateButton(ctx, {
    name, index, textures: s.textures, label, icon: s.icon ?? null,
    size: size ?? s.hit.size, offset: offset ?? s.hit.offset, guard: index !== undefined && role === undefined,
  });
  if (index === undefined) delete control.collection_index;
  if (role !== undefined) bindVisible(control, '#form_button_text', roleExpr('#form_button_text', role));
  return control;
}

const root = (controls) => ({type: 'panel', collection_name: COLLECTION, controls});

/** Factoría sobre form_buttons: una entrada `entryBody` por botón enviado. */
function factory(ctx, entryName, entryBody, size = FILL) {
  const ref = ctx.define(entryName, entryBody);
  return {
    type: 'stack_panel', ...TOP_LEFT, size, orientation: 'vertical', collection_name: COLLECTION,
    factory: {name: 'buttons', control_ids: {button: ref}},
    bindings: [{binding_name: '#form_button_contents', binding_name_override: '#collection_length'}],
  };
}

/** Elecciones por rol compartidas por detailCard y confirmPurchase (catálogo: `answer` y `buy`). */
const confirmChoices = (ctx, name, choices) =>
  choices.map(({role, spec, index}) => entry(`${name}_answer_${role}`, button(ctx, `${name}_answer_${role}`, spec, {index, role})));

/** Portador por rol sin hit: panel con collection_index, visible con '[wl:<rol>]', texto sin el marcador. */
function carrier(ctx, name, index, role, box) {
  const control = {type: 'panel', ...TOP_LEFT, size: FILL, collection_index: index, controls: [entry(`${name}_text`, sourceLabel(box, '#form_button_text', [roleToken(role)]))]};
  return bindVisible(control, '#form_button_text', roleExpr('#form_button_text', role));
}

// ---- Piezas ------------------------------------------------------------------------------------

function homeBook(b, ctx) {
  const name = ctx.blockName(b);
  const tabs = b.tabs.map((t) => {
    const tabName = `${name}_tab_${t.value}`;
    const control = button(ctx, tabName, t, {index: t.buttonIndex});
    const selected = bindVisible({...skinImage(ctx, t.selectedStyle)}, '#title_text', flagExpr('#title_text', b.tabFlag, t.value));
    control.controls.splice(1, 0, entry(`${tabName}_selected`, selected));
    return entry(tabName, control);
  });
  const actions = b.actions.map((a) => entry(`${name}_action_${a.role}`, button(ctx, `${name}_action_${a.role}`, a, {index: a.buttonIndex, role: a.role})));
  const tiles = [];
  if (b.tiles) {
    const t = b.tiles;
    const [w, h] = t.tileSize;
    [...t.channels].forEach((c, i) => {
      const tileName = `${name}_tile_${c}`;
      const col = i % t.columns;
      const row = Math.floor(i / t.columns);
      const control = {
        type: 'panel', ...TOP_LEFT, size: [w, h], offset: [t.offset[0] + col * (w + t.gap[0]), t.offset[1] + row * (h + t.gap[1])],
        collection_index: t.firstIndex + i,
        controls: [
          entry(`${tileName}_background`, skinImage(ctx, t.background)),
          entry(`${tileName}_caption`, fixedLabel(t.caption, t.captions[i])),
          entry(`${tileName}_value`, sourceLabel(t.value, '#form_button_text', [slotToken(c)])),
        ],
      };
      tiles.push(entry(tileName, bindVisible(control, '#form_button_text', slotExpr('#form_button_text', c))));
    });
  }
  return {name, control: root([entry(`${name}_frame`, skinImage(ctx, b.frame)), ...tabs, ...actions, ...tiles])};
}

function detailCard(b, ctx) {
  const name = ctx.blockName(b);
  const controls = [
    entry(`${name}_heading`, titleLabel(ctx, b.heading)),
    entry(`${name}_description`, sourceLabel(b.description, '#form_text')),
    ...confirmChoices(ctx, name, b.answers.map((a) => ({role: a.role, spec: a, index: a.buttonIndex}))),
  ];
  if (b.flipbook) {
    const f = b.flipbook;
    const animName = `${name}_flipbook`;
    const ref = `@${ctx.ns}.${animName}`;
    ctx.define(animName, {
      anim_type: 'flip_book', initial_uv: [0, 0], frame_count: f.frames, frame_step: f.frameStep, fps: f.fps, ...(f.loop ? {next: ref} : {looping: false}),
    });
    controls.push(entry(`${name}_motion`, {
      type: 'image', ...TOP_LEFT, offset: f.offset, size: f.size, uv_size: f.uvSize, texture: '#texture', keep_ratio: f.keepRatio === true,
      // La tira de cuadros se anima por `uv` (como el libro de referencia), no por `anims`.
      collection_index: f.source.buttonIndex, uv: ref,
      bindings: [
        collectionBinding('#form_button_texture', '#texture'),
        collectionBinding('#form_button_texture_file_system', '#texture_file_system'),
        {binding_type: 'view', source_property_name: containsExpr('#texture', f.texturePrefix), target_property_name: '#visible'},
      ],
    }));
  }
  return {name, control: root(controls)};
}

/** Paneles de espacio `<prefix>_gap_i` de 2^i px en el eje dado, visibles por '§<keys[i]>'. */
const gaps = (prefix, keys, axis, source) => [...keys].map((k, i) => entry(`${prefix}_gap_${i}`, bindVisible({
  type: 'panel', size: axis === 'x' ? [2 ** i, '100%'] : ['100%', 2 ** i],
}, source, bitExpr(source, k))));

function referenceText(b, ctx) {
  const name = ctx.blockName(b);
  const lh = b.body.lineHeight;
  const lk = b.link.height;
  const marks = [roleToken(b.wordRole), ...[...b.xKeys, ...b.yKeys, ...b.widthKeys].map(bitToken)];
  const word = {
    type: 'stack_panel', orientation: 'vertical', size: ['100%c', '100%'],
    controls: [
      entry(`${name}_word_text`, {type: 'label', size: ['default', `100% - ${lk}px`], ...fontProps(b.body.font), ...textFrom('#form_button_text', marks)}),
      entry(`${name}_underline`, {
        type: 'stack_panel', orientation: 'horizontal', size: ['100%c', lk],
        controls: [...b.widthKeys].map((k, i) => entry(`${name}_w_gap_${i}`, bindVisible({
          type: 'panel', size: [2 ** i, '100%'], controls: [entry(`${name}_w_gap_${i}_image`, skinImage(ctx, b.link.style))],
        }, '#form_button_text', bitExpr('#form_button_text', k)))),
      }),
    ],
  };
  // Entrada de alto fijo 0 (como illustratedCells): ninguna palabra empuja a las siguientes, todas
  // parten del mismo origen y su `placement` desborda hacia abajo. Así x e y son ABSOLUTAS dentro del
  // cuerpo y dos palabras pueden compartir línea. (La referencia usa entradas de 1 px y codifica
  // y − índice; con 0 px la codificación no depende del orden de los botones.)
  const placement = bindVisible({
    type: 'stack_panel', ...TOP_LEFT, orientation: 'vertical', size: ['100%', '100%c'],
    controls: [
      ...gaps(`${name}_y`, b.yKeys, 'y', '#form_button_text'),
      entry(`${name}_line`, {
        type: 'stack_panel', orientation: 'horizontal', size: ['100%', lh],
        controls: [...gaps(`${name}_x`, b.xKeys, 'x', '#form_button_text'), entry(`${name}_word`, word)],
      }),
    ],
  }, '#form_button_text', roleExpr('#form_button_text', b.wordRole));
  const wordEntry = {type: 'panel', size: ['100%', 0], controls: [entry(`${name}_placement`, placement)]};
  const content = {
    type: 'panel', ...TOP_LEFT, size: ['100%', '100%c'],
    controls: [
      // Las entradas miden 0: el alto desplazable del cuerpo lo da solo esta pila, por bits del cuerpo.
      entry(`${name}_heights`, {type: 'stack_panel', ...TOP_LEFT, orientation: 'vertical', size: ['100%', '100%c'], controls: gaps(`${name}_h`, b.heightKeys, 'y', '#form_text')}),
      entry(`${name}_words`, factory(ctx, `${name}_entry`, wordEntry, ['100%', '100%c'])),
    ],
  };
  const controls = [entry(`${name}_heading`, titleLabel(ctx, b.heading))];
  if (b.art) {
    controls.push(entry(`${name}_art`, {
      type: 'panel', ...TOP_LEFT, offset: b.art.offset, size: b.art.size, collection_index: b.art.source.buttonIndex,
      controls: [entry(`${name}_art_icon`, {type: 'image', size: FILL, bindings: iconBindings()})],
    }));
  }
  controls.push(entry(`${name}_body`, {...scrollView(ctx, `${name}_body`, b.body.scroll, content), ...TOP_LEFT, offset: b.body.offset, size: b.body.size}));
  return {name, control: root(controls)};
}

function illustratedCells(b, ctx) {
  const name = ctx.blockName(b);
  const cells = b.cells.flatMap((c) => {
    const cellName = `${name}_cell_${c.role}`;
    const live = button(ctx, cellName, {textures: c.interactive, label: null, icon: c.icon}, {role: c.role, size: c.size, offset: c.offset});
    const fixed = bindVisible({
      type: 'panel', ...TOP_LEFT, offset: c.offset, size: c.size,
      controls: [
        entry(`${cellName}_static_image`, skinImage(ctx, c.staticStyle)),
        ...(c.icon ? [entry(`${cellName}_static_icon`, scriptIcon(c.icon))] : []),
      ],
    }, '#form_button_text', roleExpr('#form_button_text', `${c.role}_static`));
    return [entry(cellName, live), entry(`${cellName}_static`, fixed)];
  });
  const entryBody = {type: 'panel', size: ['100%', 0], controls: cells};
  return {name, control: root([entry(`${name}_art`, placedImage(ctx, b.art)), entry(`${name}_cells`, factory(ctx, `${name}_entry`, entryBody))])};
}

function recipeDiagram(b, ctx) {
  const name = ctx.blockName(b);
  const layers = b.layers.map((l) => entry(`${name}_layer_${l.id}`, bindVisible(skinImage(ctx, l.background), '#form_text', flagExpr('#form_text', b.layerFlag, l.id))));
  const slots = b.slots.map((s) => {
    const slotName = `${name}_slot_${s.role}`;
    const controls = [];
    if (s.states) controls.push(entry(`${slotName}_cell`, button(ctx, `${slotName}_cell`, {textures: s.states, label: null, icon: null}, {size: FILL, offset: [0, 0]})));
    controls.push(entry(`${slotName}_icon`, scriptIcon(s.icon)));
    return entry(slotName, bindVisible({type: 'panel', ...TOP_LEFT, offset: s.offset, size: s.size, controls}, '#form_button_text', roleExpr('#form_button_text', s.role)));
  });
  const entryBody = {type: 'panel', size: ['100%', 0], controls: slots};
  return {name, control: root([...layers, entry(`${name}_slots`, factory(ctx, `${name}_entry`, entryBody))])};
}

function shopGrid(b, ctx) {
  const name = ctx.blockName(b);
  const categories = b.categories.map((c) => entry(`${name}_category_${c.value}`, bindVisible(
    placedImage(ctx, {style: c.style, size: c.icon.size, offset: c.icon.offset}), '#title_text', flagExpr('#title_text', b.categoryFlag, c.value),
  )));
  const avFlag = b.offers.availabilityFlag;
  const [rw, rh] = b.rowSize;
  const offers = [];
  for (let i = 0; i < b.offers.count; i++) {
    const rowName = `${name}_offer_${i}`;
    const base = b.offers.firstIndex + 3 * i;
    const values = Object.keys(b.availability).sort();
    const availability = {
      type: 'panel', ...TOP_LEFT, size: FILL, collection_index: base + 2,
      controls: values.map((v) => {
        const a = b.availability[v];
        const avName = `${rowName}_av_${v}`;
        return entry(avName, bindVisible({
          type: 'panel', size: FILL,
          controls: [
            entry(`${avName}_image`, skinImage(ctx, a.style)),
            ...(a.text ? [entry(`${avName}_text`, sourceLabel(a.text, '#form_button_text', [flagToken(avFlag, v)]))] : []),
          ],
        }, '#form_button_text', flagExpr('#form_button_text', avFlag, v)));
      }),
    };
    offers.push(entry(rowName, {
      type: 'panel', ...TOP_LEFT, size: [rw, rh], offset: [b.offersOffset[0], b.offersOffset[1] + i * (rh + b.rowGap)], collection_name: COLLECTION,
      controls: [
        entry(`${rowName}_availability`, availability),
        entry(`${rowName}_item`, button(ctx, `${rowName}_item`, b.item, {index: base})),
        entry(`${rowName}_price`, carrier(ctx, `${rowName}_price`, base + 1, 'price', b.price)),
      ],
    }));
  }
  const exitIndex = b.exit.buttonIndex ?? b.offers.firstIndex + 3 * b.offers.count;
  return {
    name,
    control: root([
      ...categories,
      entry(`${name}_balance`, sourceLabel(b.balance, '#form_text')),
      ...offers,
      entry(`${name}_exit`, button(ctx, `${name}_exit`, b.exit, {index: exitIndex, role: b.exit.role})),
    ]),
  };
}

function confirmPurchase(b, ctx) {
  const name = ctx.blockName(b);
  return {
    name,
    control: root([
      entry(`${name}_heading`, titleLabel(ctx, b.heading)),
      entry(`${name}_quote`, sourceLabel(b.quote, '#form_text')),
      ...confirmChoices(ctx, name, [{role: 'confirm', spec: b.confirm, index: b.confirm.buttonIndex}, {role: 'cancel', spec: b.cancel, index: b.cancel.buttonIndex}]),
      ...(b.price ? [entry(`${name}_price`, carrier(ctx, `${name}_price`, b.price.buttonIndex, 'price', b.price))] : []),
    ]),
  };
}

function slotGrid(b, ctx) {
  const name = ctx.blockName(b);
  const c = b.cell;
  const [w, h] = c.size;
  const cells = [];
  for (let k = 0; k < b.count; k++) {
    const index = b.firstIndex + k;
    const cellName = `${name}_slot_${index}`;
    const offset = [(k % b.columns) * (w + c.gap[0]), Math.floor(k / b.columns) * (h + c.gap[1])];
    const parts = [entry(`${cellName}_background`, skinImage(ctx, c.background))];
    if (c.states) parts.push(entry(`${cellName}_cell`, button(ctx, `${cellName}_cell`, {textures: c.states, label: null, icon: null}, {size: FILL, offset: [0, 0]})));
    parts.push(entry(`${cellName}_icon`, scriptIcon(c.icon)));
    parts.push(entry(`${cellName}_count`, sourceLabel(c.count, '#form_button_text')));
    cells.push(entry(cellName, {type: 'panel', ...TOP_LEFT, size: [w, h], offset, collection_index: index, controls: parts}));
  }
  const actions = (b.actions ?? []).map((a) => entry(`${name}_action_${a.role}`, button(ctx, `${name}_action_${a.role}`, a, {index: a.buttonIndex, role: a.role})));
  return {name, control: root([...cells, ...actions])};
}

function welcomeNotice(b, ctx) {
  const name = ctx.blockName(b);
  const choices = b.choices.map((ch) => {
    const control = button(ctx, `${name}_choice_${ch.role}`, ch, {index: ch.buttonIndex, role: ch.role});
    control.visible = false;
    return entry(`${name}_choice_${ch.role}`, control);
  });
  return {
    name,
    control: root([
      entry(`${name}_background`, skinImage(ctx, b.background)),
      ...(b.image ? [entry(`${name}_image`, placedImage(ctx, b.image))] : []),
      ...b.lines.map((l, i) => entry(`${name}_line_${i}`, fixedLabel(l, l.text))),
      ...choices,
    ]),
  };
}

function progressBar(b, ctx) {
  const name = ctx.blockName(b);
  const key = b.key ?? PROGRESS_KEY;
  const source = b.source.from === 'title' ? '#title_text' : '#form_button_text';
  const [w, h] = b.size;
  const [ix, iy] = b.fillInset ?? [0, 0];
  const steps = Array.from({length: b.steps + 1}, (_, k) => flagToken(key, String(k)));
  const fills = [];
  for (let k = 1; k <= b.steps; k++) {
    const layer = {...skinImage(ctx, b.fill), ...TOP_LEFT, offset: [ix, iy], size: [Math.round((k * (w - 2 * ix)) / b.steps), h - 2 * iy]};
    fills.push(entry(`${name}_fill${k}`, bindVisible(layer, source, flagExpr(source, key, String(k)))));
  }
  const controls = [entry(`${name}_track`, skinImage(ctx, b.track)), ...fills];
  if (b.label) {
    const strip = source === '#title_text' ? [ctx.mark, ...ctx.titleTokens] : steps;
    controls.push(entry(`${name}_label`, sourceLabel({font: b.labelFont, offset: b.labelOffset, size: FILL}, source, strip)));
  }
  const bar = {type: 'panel', ...TOP_LEFT, size: FILL, ...(source === '#form_button_text' ? {collection_index: b.source.buttonIndex} : {}), controls};
  return {name, control: root([entry(`${name}_bar`, bar)])};
}

function achievementBadge(b, ctx) {
  const name = ctx.blockName(b);
  const key = b.key ?? ACHIEVEMENT_KEY;
  const marks = b.states.map((s) => flagToken(key, s));
  const panels = b.states.map((s) => {
    const stateName = `${name}_state_${s}`;
    const parts = [entry(`${stateName}_background`, skinImage(ctx, b.styles[s]))];
    if (s === 'locked') {
      if (b.lockedIcon) parts.push(entry(`${stateName}_locked_icon`, placedImage(ctx, b.lockedIcon)));
    } else {
      if (b.icon) parts.push(entry(`${stateName}_icon`, scriptIcon(b.icon)));
      if (b.caption) parts.push(entry(`${stateName}_caption`, sourceLabel(b.caption, '#form_button_text', marks)));
    }
    if (s === 'new' && b.newMark) parts.push(entry(`${stateName}_new_mark`, placedImage(ctx, b.newMark)));
    return entry(stateName, bindVisible({type: 'panel', size: FILL, controls: parts}, '#form_button_text', flagExpr('#form_button_text', key, s)));
  });
  if (b.interactive) {
    // Botón sin aspecto propio sobre el dibujo (catálogo T3): recibe el clic, no pinta nada.
    panels.push(entry(`${name}_hit`, {
      type: 'button', size: FILL, default_control: `${name}_hit_default`, hover_control: `${name}_hit_hover`, pressed_control: `${name}_hit_pressed`,
      button_mappings: BUTTON_MAPPINGS, bindings: [{binding_type: 'collection_details', binding_collection_name: COLLECTION}],
      controls: ['default', 'hover', 'pressed'].map((st) => entry(`${name}_hit_${st}`, {type: 'panel', size: FILL})),
    }));
  }
  return {name, control: root([entry(`${name}_carrier`, {type: 'panel', ...TOP_LEFT, size: FILL, collection_index: b.buttonIndex, controls: panels})])};
}

