// Generador del JSON UI de un consumidor a partir de su descripción (`npm run ui`).
//
//   generateUi(spec)  → {path: "ui/<ns>.json", doc, textures, uiDefsEntry}
//   serializeUi(doc)  → Buffer (indent 2, UTF-8, "\n" final, claves en orden estable)
//   mergeUiDefs(existing, entry) → _ui_defs con `entry` añadida (sin duplicar ni tocar el resto)
//
// La salida vive en el RP del consumidor y solo bajo su namespace: claves de primer nivel `namespace`,
// `root` (control que el registro referencia como `<ns>.root`) y `<ns>_<animación>`; todos los
// controles se llaman `<ns>_…`; las referencias `@` son `@<ns>.<ns>_<animación>` y, en las piezas del
// catálogo, `@<ns>.<ns>_<id>_…` (plantillas de factoría y animaciones flip_book que la pieza define con
// ctx.define en el primer nivel). Nunca toca
// ui/server_form.json: el enrutador alcanza `<ns>.root` por la marca del título.
import {makeMark} from '../common/ids.mjs';
import {UiSpecError, validateSpec, isObj} from './schema.mjs';
import {BLOCKS, ownConds, addTitleVisibility} from './blocks.mjs';
import {titleTokens} from './token_bindings.mjs';

/** Recorre los nombres de control (sin `@…`) de un árbol de controles. */
function* controlNames(body) {
  for (const item of Array.isArray(body?.controls) ? body.controls : []) {
    for (const [key, child] of Object.entries(item)) {
      yield key.split('@')[0];
      yield* controlNames(child);
    }
  }
}

function makeContext(spec) {
  const ns = spec.namespace;
  const names = new WeakMap();
  const counters = new Map();
  const animRef = (name) => `@${ns}.${ns}_${name}`;
  const ctx = {
    ns,
    mark: makeMark(spec.addonId, spec.interfaceId),
    anims: spec.animations ?? {},
    spec,
    titleTokens: titleTokens(spec),
    defs: new Map(),
    textures: new Set(),
    nameOf: (id) => `${ns}_${id}`,
    /** Definición de primer nivel propia de una pieza (`name` ya prefijado con el namespace). */
    define(name, body) {
      if (ctx.defs.has(name)) throw new UiSpecError([{path: 'tree', message: `definición repetida ${JSON.stringify(name)}`}]);
      ctx.defs.set(name, body);
      return `@${ns}.${name}`;
    },
    /** Nombre estable del bloque: su id o `<tipo>_<n>` por orden de emisión. */
    blockName(block) {
      if (!names.has(block)) {
        let id = block.id;
        if (id === undefined) {
          const base = block.type.toLowerCase();
          const n = (counters.get(base) ?? 0) + 1;
          counters.set(base, n);
          id = `${base}_${n}`;
        }
        names.set(block, ctx.nameOf(id));
      }
      return names.get(block);
    },
    /** Genera un bloque y le aplica lo común: geometría del creador, anims y visibilidad. */
    emit(block, extraConds = []) {
      const {name, control} = BLOCKS[block.type](block, ctx);
      control.size = block.size;
      if (block.offset !== undefined) control.offset = block.offset;
      if (block.anchor !== undefined) { control.anchor_from = block.anchor; control.anchor_to = block.anchor; }
      if (block.layer !== undefined) control.layer = block.layer;
      if (block.anim !== undefined) control.anims = (Array.isArray(block.anim) ? block.anim : [block.anim]).map(animRef);
      addTitleVisibility(control, [...ownConds(block), ...extraConds]);
      return {name, control};
    },
  };
  return {ctx, animRef};
}

export function generateUi(input) {
  const spec = validateSpec(input);
  const ns = spec.namespace;
  const {ctx, animRef} = makeContext(spec);
  const {control: root} = ctx.emit(spec.tree);
  const doc = {namespace: ns, root};
  for (const name of Object.keys(ctx.anims).sort()) {
    const {cycle: _cycle, next, ...fields} = ctx.anims[name];
    doc[`${ns}_${name}`] = {...fields, ...(next !== undefined ? {next: animRef(next)} : {})};
  }
  for (const [name, body] of [...ctx.defs].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
    if (name in doc) throw new UiSpecError([{path: 'tree', message: `nombre repetido ${JSON.stringify(name)}: una definición de pieza choca con una animación; cambie el id`}]);
    doc[name] = body;
  }
  const seen = new Set(Object.keys(doc).filter((k) => k !== 'namespace' && k !== 'root'));
  const defControls = [...ctx.defs.values()].flatMap((body) => [...controlNames(body)]);
  for (const name of [...controlNames(root), ...defControls]) {
    if (seen.has(name)) {
      throw new UiSpecError([{path: 'tree', message: `nombre de control repetido ${JSON.stringify(name)}: un id choca con un nombre generado o con una animación; cambie el id`}]);
    }
    seen.add(name);
  }
  const path = `ui/${ns}.json`;
  return {path, doc, textures: [...ctx.textures].sort(), uiDefsEntry: path};
}

function sortDeep(v) {
  if (Array.isArray(v)) return v.map(sortDeep);
  if (!isObj(v)) return v;
  return Object.fromEntries(Object.keys(v).sort().map((k) => [k, sortDeep(v[k])]));
}

export function serializeUi(doc) {
  const sorted = sortDeep(doc);
  const ordered = {};
  for (const k of ['namespace', 'root']) if (k in sorted) ordered[k] = sorted[k];
  Object.assign(ordered, sorted);
  return Buffer.from(`${JSON.stringify(ordered, null, 2)}\n`, 'utf8');
}

export function mergeUiDefs(existing, entry) {
  if (existing === undefined) return {ui_defs: [entry]};
  if (!isObj(existing) || !Array.isArray(existing.ui_defs)) throw new Error('_ui_defs.json: ui_defs debe ser una lista');
  if (existing.ui_defs.includes(entry)) return existing;
  return {...existing, ui_defs: [...existing.ui_defs, entry]};
}
