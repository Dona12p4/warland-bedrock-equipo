// Piezas estructurales del generador JSON UI: tabla de despacho `BLOCKS` (una función pura por pieza).
//
//   BLOCKS[type](block, ctx) → {name, control}
//   ctx = {ns, mark, anims, textures: Set<string>, nameOf(id), blockName(block), emit(block, extraConds?),
//          spec, titleTokens: string[], define(name, body)}
//
// Las piezas del catálogo (Task 9b) viven en catalog_blocks.mjs y se suman a BLOCKS al final.
//
// Cada pieza construye solo lo propio; `ctx.emit` añade después lo común a todas (size, offset, ancla,
// capa, anims y el único binding #visible). Técnica tomada de experiencias/addon/tools/libro_ui.py
// (solo estructura, nunca aspecto): resta de fragmentos del título, filas ligadas a `form_buttons`
// por `collection_index`, etiqueta recortada e icono de `#form_button_texture`; el desplazamiento usa
// el tipo nativo `scroll_view` (decisión del plan: no referenciar `common.scrolling_panel`).
//
// Contrato de maquetación: las texturas de fondo, estado, barra e imageSlot RELLENAN su hueco
// (`keep_ratio: false`, como en el libro de referencia); el creador puede pedir `keepRatio: true` en un
// Style o en un imageSlot. Así el aspecto nunca depende del valor por omisión del motor (que conserva
// la proporción y dejaría bandas).
// Valores que pone el generador (estructurales, no estilo): "100%"/"100%c"/"default" de los rellenos,
// keep_ratio false de las imágenes del creador (salvo keepRatio),
// ancla top_left de los sub-elementos que él mismo coloca (filas, tarjetas, pestañas, etiqueta, icono),
// capas relativas 1/2 de etiqueta e icono sobre el botón, y los mapeos de botón del formulario.
// Sin sonido, sombra, fuente ni ningún otro valor visual implícito.
import {renderCond} from '../router/condition.mjs';
import {pageToken} from './schema.mjs';
import {catalogBlocks} from './catalog_blocks.mjs';

export const COLLECTION = 'form_buttons';
export const TOP_LEFT = {anchor_from: 'top_left', anchor_to: 'top_left'};
export const FILL = ['100%', '100%'];
export const BUTTON_MAPPINGS = [
  {from_button_id: 'button.menu_select', to_button_id: 'button.form_button_click', mapping_type: 'pressed'},
  {from_button_id: 'button.menu_ok', to_button_id: 'button.form_button_click', mapping_type: 'focused'},
];

// ---- Condiciones y bindings ----------------------------------------------------------------------

export const contains = (text) => ({op: 'contains', text});
export const lacks = (text) => ({op: 'not', arg: contains(text)});

/** Condiciones propias de un bloque (visibleWhenTitleHas/Lacks). */
export function ownConds(block) {
  const out = [];
  if (block.visibleWhenTitleHas !== undefined) out.push(contains(block.visibleWhenTitleHas));
  if (block.visibleWhenTitleLacks !== undefined) out.push(lacks(block.visibleWhenTitleLacks));
  return out;
}

/** Añade a `control` el ÚNICO binding #visible (por vista sobre #title_text) que une `conds`. */
export function addTitleVisibility(control, conds) {
  if (conds.length === 0) return control;
  const bindings = Array.isArray(control.bindings) ? control.bindings : [];
  if (bindings.some((b) => b.target_property_name === '#visible')) throw new Error('el control ya tiene un binding #visible');
  if (!bindings.some((b) => b.binding_name === '#title_text' && Object.keys(b).length === 1)) bindings.push({binding_name: '#title_text'});
  bindings.push({
    binding_type: 'view',
    source_property_name: renderCond(conds.length === 1 ? conds[0] : {op: 'and', args: conds}),
    target_property_name: '#visible',
  });
  control.bindings = bindings;
  return control;
}

/** "(#src - 'a' - 'b')": el texto sin los fragmentos (el motor elimina todas las apariciones). */
export const subtract = (source, parts) => `(${source}${parts.map((p) => ` - '${p}'`).join('')})`;

export const collectionBinding = (name, override) => ({
  binding_name: name, binding_type: 'collection', binding_collection_name: COLLECTION,
  ...(override ? {binding_name_override: override} : {}),
});

/** Icono del botón (collection_index heredado o propio): textura que envía el script. */
export const iconBindings = () => [
  collectionBinding('#form_button_texture', '#texture'),
  collectionBinding('#form_button_texture_file_system', '#texture_file_system'),
  {binding_type: 'view', source_property_name: "(not ((#texture = '') or (#texture = 'loading')))", target_property_name: '#visible'},
];

// ---- Ayudantes compartidos ---------------------------------------------------------------------

export const entry = (name, control) => ({[name]: control});

/** Imagen a tamaño completo con una textura del creador (ruta o Style {texture, nineSlice?, color?}). */
export function skinImage(ctx, skin) {
  const style = typeof skin === 'string' ? {texture: skin} : skin;
  ctx.textures.add(style.texture);
  return {
    type: 'image', size: FILL, texture: style.texture, keep_ratio: style.keepRatio === true,
    ...(style.nineSlice ? {nineslice_size: style.nineSlice} : {}),
    ...(style.color ? {color: style.color} : {}),
  };
}

/** Etiqueta de botón ligada a #form_button_text, con los fragmentos `strip` restados. */
function buttonLabel(label) {
  const strip = label.strip ?? [];
  const bindings = [collectionBinding('#form_button_text')];
  if (strip.length > 0) bindings.push({binding_type: 'view', source_property_name: subtract('#form_button_text', strip), target_property_name: '#text'});
  return {
    // Centrada en vertical: un label dibuja el texto desde la parte alta de su caja, así que la caja mide `default`.
    type: 'label', anchor_from: 'left_middle', anchor_to: 'left_middle', offset: [label.inset, 0], size: [`100% - ${label.inset}px`, 'default'], layer: 1,
    text: strip.length > 0 ? '#text' : '#form_button_text',
    color: label.color, font_scale_factor: label.scale, localize: false,
    bindings,
  };
}

const HAY_TEXTO = "(not (#form_button_text = ''))";
const HAY_ICONO = "(not ((#texture = '') or (#texture = 'loading')))";

/**
 * Guarda de existencia de un botón de índice fijo: sin ella, una fila cuyo índice supera los botones enviados
 * dibuja igualmente sus imágenes de estado (los hijos estáticos no dependen de la colección). Se une, en el
 * ÚNICO #visible del control, a las condiciones de título. Un botón solo con icono (sin etiqueta) se
 * considera presente por su textura; los demás, por su texto. Un botón de pura piel (label e icon nulos) NO
 * se guarda: un script puede enviarlo legítimamente con texto vacío y desaparecería sin aviso (son botones
 * posicionales únicos, con poco riesgo de fantasma). Los botones con rol del catálogo se ocultan por su
 * marcador de rol (un texto vacío no lo contiene) y no necesitan esta guarda.
 */
function addExistenceGuard(control, conds, soloIcono) {
  const bindings = Array.isArray(control.bindings) ? control.bindings : [];
  if (bindings.some((b) => b.target_property_name === '#visible')) throw new Error('el control ya tiene un binding #visible');
  if (conds.length > 0 && !bindings.some((b) => b.binding_name === '#title_text' && Object.keys(b).length === 1)) bindings.push({binding_name: '#title_text'});
  if (soloIcono) {
    bindings.push(collectionBinding('#form_button_texture', '#texture'), collectionBinding('#form_button_texture_file_system', '#texture_file_system'));
  } else {
    bindings.push(collectionBinding('#form_button_text'));
  }
  const guard = soloIcono ? HAY_ICONO : HAY_TEXTO;
  const title = conds.length === 0 ? undefined : renderCond(conds.length === 1 ? conds[0] : {op: 'and', args: conds});
  bindings.push({binding_type: 'view', source_property_name: title ? `(${title} and ${guard})` : guard, target_property_name: '#visible'});
  control.bindings = bindings;
  return control;
}

/**
 * Botón de formulario por índice fijo: panel con `collection_index`, botón de tres estados con las
 * texturas del creador, etiqueta e icono opcionales (null = no hay).
 */
export function stateButton(ctx, {name, index, textures, label, icon, size, offset, conds = [], guard = index !== undefined}) {
  // Un botón de pura piel (sin etiqueta ni icono, p. ej. un cierre) no lleva guarda: el script puede enviarlo con texto vacío.
  guard = guard && Boolean(label || icon);
  const states = ['default', 'hover', 'pressed'];
  const control = {
    type: 'panel', ...TOP_LEFT, size, offset, collection_index: index,
    controls: [
      entry(`${name}_button`, {
        type: 'button', size: FILL,
        default_control: `${name}_default`, hover_control: `${name}_hover`, pressed_control: `${name}_pressed`,
        button_mappings: BUTTON_MAPPINGS,
        bindings: [{binding_type: 'collection_details', binding_collection_name: COLLECTION}],
        controls: states.map((s) => entry(`${name}_${s}`, skinImage(ctx, textures[s]))),
      }),
      ...(label ? [entry(`${name}_label`, buttonLabel(label))] : []),
      ...(icon ? [entry(`${name}_icon`, {type: 'image', ...TOP_LEFT, offset: icon.offset, size: icon.size, layer: 2, bindings: iconBindings()})] : []),
    ],
  };
  return {name, control: guard ? addExistenceGuard(control, conds, label === null && icon !== null && icon !== undefined) : addTitleVisibility(control, conds)};
}

/** Contenedor con desplazamiento: `scroll_view` nativo con barra del creador. */
export function scrollView(ctx, name, scroll, content) {
  const bar = {type: 'image', size: FILL, texture: scroll.barTexture, keep_ratio: false, ...(scroll.barColor ? {color: scroll.barColor} : {})};
  ctx.textures.add(scroll.barTexture);
  return {
    type: 'scroll_view',
    scroll_view_port: `${name}_port`,
    scroll_content: `${name}_content`,
    scrollbar_track: `${name}_track`,
    scrollbar_box: `${name}_box`,
    scroll_box_and_track_panel: `${name}_bar`,
    controls: [
      entry(`${name}_port`, {
        type: 'panel', ...TOP_LEFT, size: [`100% - ${scroll.width}px`, '100%'], clips_children: true,
        controls: [entry(`${name}_content`, content)],
      }),
      entry(`${name}_bar`, {
        type: 'panel', anchor_from: 'top_right', anchor_to: 'top_right', size: [scroll.width, '100%'],
        controls: [entry(`${name}_track`, {type: 'panel', size: FILL}), entry(`${name}_box`, bar)],
      }),
    ],
  };
}

const emitAll = (ctx, blocks) => blocks.map((b) => {
  const r = ctx.emit(b);
  return entry(r.name, r.control);
});

export const fontProps = (font) => ({color: font.color, font_scale_factor: font.scale, text_alignment: font.align, localize: false});

// ---- Piezas ------------------------------------------------------------------------------------

export const BLOCKS = {
  page(b, ctx) {
    const name = ctx.blockName(b);
    return {name, control: {type: 'panel', controls: [entry(`${name}_background`, skinImage(ctx, b.background)), ...emitAll(ctx, b.children)]}};
  },

  group(b, ctx) {
    return {name: ctx.blockName(b), control: {type: 'panel', controls: emitAll(ctx, b.children)}};
  },

  header(b, ctx) {
    return {
      name: ctx.blockName(b),
      control: {
        type: 'label', text: '#text', ...fontProps(b.font),
        bindings: [
          {binding_name: '#title_text'},
          {binding_type: 'view', source_property_name: subtract('#title_text', [ctx.mark, ...(b.strip ?? []), ...(ctx.titleTokens ?? [])]), target_property_name: '#text'},
        ],
      },
    };
  },

  buttonList(b, ctx) {
    const name = ctx.blockName(b);
    const pages = b.pageTokenTemplate === undefined ? 1 : b.pages;
    const rows = [];
    for (let p = 1; p <= pages; p++) {
      const conds = b.pageTokenTemplate === undefined ? [] : [contains(pageToken(b.pageTokenTemplate, p))];
      for (let k = 0; k < b.pageSize; k++) {
        const index = b.firstIndex + (p - 1) * b.pageSize + k;
        const r = stateButton(ctx, {
          name: `${name}_row_${index}`, index, textures: b.row.textures, label: b.row.label, icon: b.row.icon,
          size: ['100%', b.rowHeight], offset: [0, k * b.rowHeight], conds,
        });
        rows.push(entry(r.name, r.control));
      }
    }
    if (!b.scroll) return {name, control: {type: 'panel', collection_name: COLLECTION, controls: rows}};
    const content = {type: 'panel', ...TOP_LEFT, size: ['100%', b.pageSize * b.rowHeight], collection_name: COLLECTION, controls: rows};
    return {name, control: scrollView(ctx, name, b.scroll, content)};
  },

  cardGrid(b, ctx) {
    const name = ctx.blockName(b);
    const [w, h] = b.card.size;
    const cards = [];
    for (let k = 0; k < b.columns * b.rows; k++) {
      const index = b.firstIndex + k;
      const col = k % b.columns;
      const row = Math.floor(k / b.columns);
      const r = stateButton(ctx, {
        name: `${name}_card_${index}`, index, textures: b.card.textures, label: b.card.label, icon: b.card.icon,
        size: [w, h], offset: [col * (w + b.gap[0]), row * (h + b.gap[1])],
      });
      cards.push(entry(r.name, r.control));
    }
    return {name, control: {type: 'panel', collection_name: COLLECTION, controls: cards}};
  },

  tabs(b, ctx) {
    const name = ctx.blockName(b);
    const [tw, th] = b.bar.tabSize;
    const buttons = b.tabs.map((t, i) => {
      const r = stateButton(ctx, {name: `${name}_tab_${t.id}`, index: t.buttonIndex, textures: t.textures, label: t.label, icon: null, size: [tw, th], offset: [i * tw, 0]});
      return entry(r.name, r.control);
    });
    const panels = b.tabs.filter((t) => b.panels[t.id] !== undefined).map((t) => {
      const r = ctx.emit(b.panels[t.id], [contains(t.token)]);
      return entry(r.name, r.control);
    });
    return {
      name,
      control: {
        type: 'panel',
        controls: [
          entry(`${name}_bar`, {type: 'panel', ...TOP_LEFT, offset: b.bar.offset, size: b.bar.size, collection_name: COLLECTION, controls: buttons}),
          ...panels,
        ],
      },
    };
  },

  imageSlot(b, ctx) {
    const name = ctx.blockName(b);
    if (b.source !== 'button_icon') {
      ctx.textures.add(b.texture);
      return {name, control: {type: 'image', texture: b.texture, keep_ratio: b.keepRatio === true}};
    }
    return {
      name,
      control: {
        type: 'panel', collection_name: COLLECTION,
        controls: [
          entry(`${name}_frame`, skinImage(ctx, {texture: b.texture, ...(b.keepRatio !== undefined ? {keepRatio: b.keepRatio} : {})})),
          entry(`${name}_icon`, {type: 'image', size: FILL, layer: 1, collection_index: b.buttonIndex, bindings: iconBindings()}),
        ],
      },
    };
  },

  textBody(b, ctx) {
    const name = ctx.blockName(b);
    const label = (size) => ({type: 'label', text: '#form_text', ...(size ? {size} : {}), ...fontProps(b.font), bindings: [{binding_name: '#form_text'}]});
    if (!b.scroll) return {name, control: label()};
    const content = {
      type: 'stack_panel', ...TOP_LEFT, orientation: 'vertical', size: ['100%', '100%c'],
      controls: [entry(`${name}_text`, label(['100%', 'default']))],
    };
    return {name, control: scrollView(ctx, name, b.scroll, content)};
  },

  backBar(b, ctx) {
    const name = ctx.blockName(b);
    const buttons = b.buttons.map((x) => {
      const r = stateButton(ctx, {name: `${name}_${x.role}`, index: x.buttonIndex, textures: x.textures, label: x.label, icon: x.icon, size: x.size, offset: x.offset});
      return entry(r.name, r.control);
    });
    return {name, control: {type: 'panel', collection_name: COLLECTION, controls: buttons}};
  },
};

// catalogBlocks es una declaración de función: se puede llamar aunque catalog_blocks.mjs aún no se haya
// evaluado (ciclo de importación).
Object.assign(BLOCKS, catalogBlocks());
