// Validador de la descripción declarativa de una UI (`npm run ui`). Sin dependencias.
//
// Principio: el generador no trae ningún valor visual. Toda textura, color, escala de fuente,
// alineación, tamaño, desplazamiento, capa y animación la pone el creador; un campo de estilo
// ausente es un error, nunca un valor implícito. Los errores se AGREGAN (todos, con su path) en un
// único UiSpecError.
//
// Puntos de extensión: `BLOCK_TYPES` y `BLOCK_VALIDATORS` aquí, `BLOCKS` en blocks.mjs. Un validador de
// pieza recibe (bloque, path, v) y usa los ayudantes de `v` (ver Validator) y los comprobadores
// exportados (checkTexture, checkStyle, checkFont, checkLabel, …). Las piezas del catálogo (Task 9b)
// viven en catalog_schema.mjs y se suman aquí; la sección opcional `tokens` y la comprobación de
// índices entre piezas también.
//
// Desviación respecto al brief: un fondo `{color}` sin textura no existe en JSON UI (una imagen
// necesita textura y el generador no aporta ninguna), así que Style = {texture, nineSlice?, color?}
// (color = tinte) y scroll = {width, barTexture, barColor?}.
import {isValidId} from '../common/ids.mjs';
import {catalogValidators, validateTokens, checkIndexClaims} from './catalog_schema.mjs';

export const SCHEMA_VERSION = 1;
export const BASIC_BLOCK_TYPES = ['page', 'group', 'header', 'buttonList', 'cardGrid', 'tabs', 'imageSlot', 'textBody', 'backBar'];
// catalogValidators es una declaración de función: se puede llamar aunque catalog_schema.mjs aún no se
// haya evaluado (ciclo de importación).
const CATALOG_VALIDATORS = catalogValidators();
export const BLOCK_TYPES = [...BASIC_BLOCK_TYPES, ...Object.keys(CATALOG_VALIDATORS)];
export const NAMESPACE_PATTERN = /^[a-z0-9_]{1,48}$/;
export const RESERVED_NAMESPACES = ['server_form', 'common'];
export const ANCHORS = ['top_left', 'top_middle', 'top_right', 'left_middle', 'center', 'right_middle', 'bottom_left', 'bottom_middle', 'bottom_right'];
export const ALIGNS = ['left', 'center', 'right'];
export const ANIM_TYPES = ['alpha', 'offset', 'size', 'uv', 'color', 'flip_book', 'aseprite_flip_book', 'wait', 'clip'];
export const COMMON_KEYS = ['type', 'id', 'size', 'offset', 'anchor', 'layer', 'anim', 'visibleWhenTitleHas', 'visibleWhenTitleLacks'];

const TEXTURE = /^textures\/[A-Za-z0-9_\-./]+$/;
const TEXTURE_EXT = /\.(png|tga|jpg|jpeg)$/i;
const DIM_TEXT = /^[0-9a-z%+\-*. ]+$/;

export const isObj = (x) => typeof x === 'object' && x !== null && !Array.isArray(x);
const isNum = (x) => typeof x === 'number' && Number.isFinite(x);
const isInt = (x) => Number.isInteger(x);
const show = (x) => JSON.stringify(x);

export class UiSpecError extends Error {
  constructor(errors) {
    const lines = errors.map((e) => `  ${e.path}: ${e.message}`).join('\n');
    super(`Descripción de UI inválida (${errors.length} ${errors.length === 1 ? 'error' : 'errores'}):\n${lines}`);
    this.name = 'UiSpecError';
    this.errors = errors;
  }
}

export const join = (path, key) => (typeof key === 'number' ? `${path}[${key}]` : path === '' ? key : `${path}.${key}`);

/** Acumulador de errores con los ayudantes comunes que usan los validadores de pieza. */
export class Validator {
  constructor() {
    this.errors = [];
    this.ids = new Map();
    this.animNames = new Set();
  }

  err(path, message) { this.errors.push({path, message}); }

  /** Solo admite las claves `allowed`; informa cada clave desconocida. */
  only(obj, path, allowed) {
    for (const k of Object.keys(obj)) if (!allowed.includes(k)) this.err(join(path, k), `campo desconocido ${show(k)}`);
  }

  /** Comprueba un campo: obligatorio salvo `optional`; `nullable` admite null explícito. Devuelve false si falla (un opcional ausente no falla). */
  field(obj, key, path, check, {optional = false, nullable = false} = {}) {
    const at = join(path, key);
    if (obj[key] === undefined) {
      if (!optional) this.err(at, nullable ? 'campo obligatorio ausente (use null para no tenerlo)' : 'campo obligatorio ausente');
      return optional;
    }
    if (obj[key] === null && nullable) return true;
    return check(this, obj[key], at) !== false;
  }

  /** Objeto con claves permitidas; devuelve false si no es objeto. */
  object(x, path, allowed) {
    if (!isObj(x)) { this.err(path, 'debe ser un objeto'); return false; }
    if (allowed) this.only(x, path, allowed);
    return true;
  }

  array(x, path, {min = 0} = {}) {
    if (!Array.isArray(x)) { this.err(path, 'debe ser una lista'); return false; }
    if (x.length < min) { this.err(path, `debe tener al menos ${min} ${min === 1 ? 'elemento' : 'elementos'}`); return false; }
    return true;
  }

  claimId(id, path) {
    if (this.ids.has(id)) this.err(path, `id repetido ${show(id)} (ya usado en ${this.ids.get(id)})`);
    else this.ids.set(id, path);
  }

  /** Valida una pieza: campos comunes y luego su validador por tipo. */
  block(b, path) {
    if (!isObj(b)) { this.err(path, 'la pieza debe ser un objeto'); return; }
    if (b.type === undefined) { this.err(join(path, 'type'), 'campo obligatorio ausente'); return; }
    const validate = BLOCK_TYPES.includes(b.type) ? BLOCK_VALIDATORS[b.type] : undefined;
    if (typeof validate !== 'function') {
      this.err(join(path, 'type'), `tipo de pieza desconocido ${show(b.type)}; tipos válidos: ${BLOCK_TYPES.join(', ')}`);
      return;
    }
    if (b.id !== undefined) {
      if (!isValidId(b.id)) this.err(join(path, 'id'), `id inválido ${show(b.id)}: debe cumplir [a-z0-9_]{1,32}`);
      else this.claimId(b.id, join(path, 'id'));
    }
    this.field(b, 'size', path, checkVec2);
    this.field(b, 'offset', path, checkVec2, {optional: true});
    this.field(b, 'anchor', path, checkEnum(ANCHORS), {optional: true});
    this.field(b, 'layer', path, checkInt(-1000), {optional: true});
    this.field(b, 'anim', path, checkAnimRefs, {optional: true});
    this.field(b, 'visibleWhenTitleHas', path, checkToken, {optional: true});
    this.field(b, 'visibleWhenTitleLacks', path, checkToken, {optional: true});
    validate(b, path, this);
  }

  /** Claves permitidas de una pieza: las comunes más las propias. */
  blockKeys(b, path, own) { this.only(b, path, [...COMMON_KEYS, ...own]); }
}

// ---- Comprobadores reutilizables (firma: (v, valor, path) → false si falla) -------------------------

export function checkDim(v, x, path) {
  if (isNum(x) || (typeof x === 'string' && x.trim() !== '' && DIM_TEXT.test(x))) return true;
  v.err(path, `dimensión inválida ${show(x)}: debe ser un número o una expresión como "100%" o "100% - 4px"`);
  return false;
}

export function checkVec2(v, x, path) {
  if (!Array.isArray(x) || x.length !== 2) { v.err(path, 'debe ser un par [x, y]'); return false; }
  return x.map((d, i) => checkDim(v, d, `${path}[${i}]`)).every(Boolean);
}

/** Par numérico (cuando el generador hace aritmética con él). */
export function checkNumVec2(v, x, path) {
  if (!Array.isArray(x) || x.length !== 2 || !x.every((n) => isNum(n) && n >= 0)) {
    v.err(path, 'debe ser un par numérico [x, y] con valores ≥ 0');
    return false;
  }
  return true;
}

export const checkInt = (min) => (v, x, path) => {
  if (!isInt(x) || x < min) { v.err(path, `debe ser un entero ≥ ${min}`); return false; }
  return true;
};

export function checkPositive(v, x, path) {
  if (!isNum(x) || x <= 0) { v.err(path, 'debe ser un número > 0'); return false; }
  return true;
}

export const checkEnum = (values) => (v, x, path) => {
  if (!values.includes(x)) { v.err(path, `valor inválido ${show(x)}; debe ser uno de: ${values.join(', ')}`); return false; }
  return true;
};

export function checkColor(v, x, path) {
  if (!Array.isArray(x) || (x.length !== 3 && x.length !== 4) || !x.every((n) => isNum(n) && n >= 0 && n <= 1)) {
    v.err(path, `debe ser un color [r, g, b] o [r, g, b, a] con valores entre 0 y 1; recibido ${show(x)}`);
    return false;
  }
  return true;
}

export function checkTexture(v, x, path) {
  const segments = typeof x === 'string' ? x.split('/') : [];
  if (typeof x !== 'string' || !TEXTURE.test(x) || segments.some((s) => s === '' || s === '.' || s === '..') || TEXTURE_EXT.test(x)) {
    v.err(path, `textura inválida ${show(x)}: debe empezar por "textures/", sin extensión, sin "..", y usar solo [A-Za-z0-9_-./]`);
    return false;
  }
  return true;
}

/** Texto que se busca o se resta del título o de una etiqueta. */
export function checkToken(v, x, path) {
  if (typeof x !== 'string' || x.length === 0) { v.err(path, 'debe ser un texto no vacío'); return false; }
  if (x.includes("'")) { v.err(path, `no puede contener comilla simple (rompería la expresión de binding): ${show(x)}`); return false; }
  return true;
}

export function checkTokenList(v, x, path) {
  if (!v.array(x, path)) return false;
  return x.map((t, i) => checkToken(v, t, `${path}[${i}]`)).every(Boolean);
}

/** Textos que no pueden activarse a la vez: ni iguales ni uno contenido en otro. */
export function checkDisjointTokens(v, entries) {
  for (let j = 0; j < entries.length; j++) {
    for (let i = 0; i < j; i++) {
      const [a, b] = [entries[i].token, entries[j].token];
      if (typeof a !== 'string' || typeof b !== 'string') continue;
      if (a === b) v.err(entries[j].path, `token repetido ${show(b)} (ya usado en ${entries[i].path})`);
      else if (a.includes(b) || b.includes(a)) v.err(entries[j].path, `el token ${show(b)} contiene a ${show(a)} o está contenido en él: ambos se activarían a la vez`);
    }
  }
}

export function checkBoolean(v, x, path) {
  if (typeof x !== 'boolean') { v.err(path, 'debe ser true o false'); return false; }
  return true;
}

/**
 * Fondo o imagen: textura obligatoria; nineSlice, color (tinte) y keepRatio opcionales. Sin keepRatio la
 * imagen rellena su hueco (keep_ratio false, contrato de maquetación del generador); keepRatio:true lo
 * cambia por decisión del creador.
 */
export function checkStyle(v, x, path) {
  if (!v.object(x, path, ['texture', 'nineSlice', 'color', 'keepRatio'])) return false;
  if (x.texture === undefined) {
    v.err(join(path, 'texture'), 'textura obligatoria: JSON UI pinta el color sobre una textura y el generador no aporta ninguna');
    return false;
  }
  let ok = checkTexture(v, x.texture, join(path, 'texture'));
  ok = v.field(x, 'nineSlice', path, checkNineSlice, {optional: true}) && ok;
  ok = v.field(x, 'color', path, checkColor, {optional: true}) && ok;
  ok = v.field(x, 'keepRatio', path, checkBoolean, {optional: true}) && ok;
  return ok;
}

export function checkNineSlice(v, x, path) {
  if (!Array.isArray(x) || x.length !== 4 || !x.every((n) => isInt(n) && n >= 0)) {
    v.err(path, 'debe ser [izquierda, arriba, derecha, abajo] con enteros ≥ 0');
    return false;
  }
  return true;
}

/** Textura de estado: ruta o Style. */
export function checkSkin(v, x, path) {
  return typeof x === 'string' ? checkTexture(v, x, path) : checkStyle(v, x, path);
}

export function checkStates(v, x, path) {
  if (!v.object(x, path, ['default', 'hover', 'pressed'])) return false;
  return ['default', 'hover', 'pressed'].map((k) => v.field(x, k, path, checkSkin)).every(Boolean);
}

export function checkFont(v, x, path) {
  if (!v.object(x, path, ['color', 'scale', 'align'])) return false;
  return [
    v.field(x, 'color', path, checkColor),
    v.field(x, 'scale', path, checkPositive),
    v.field(x, 'align', path, checkEnum(ALIGNS)),
  ].every(Boolean);
}

/** Etiqueta de botón: color, escala, margen izquierdo y textos a restar. */
export function checkLabel(v, x, path) {
  if (!v.object(x, path, ['color', 'scale', 'inset', 'strip'])) return false;
  return [
    v.field(x, 'color', path, checkColor),
    v.field(x, 'scale', path, checkPositive),
    v.field(x, 'inset', path, checkInt(0)),
    v.field(x, 'strip', path, checkTokenList, {optional: true}),
  ].every(Boolean);
}

export function checkIcon(v, x, path) {
  if (!v.object(x, path, ['size', 'offset'])) return false;
  return [v.field(x, 'size', path, checkVec2), v.field(x, 'offset', path, checkVec2)].every(Boolean);
}

export function checkScroll(v, x, path) {
  if (!v.object(x, path, ['width', 'barTexture', 'barColor'])) return false;
  return [
    v.field(x, 'width', path, checkPositive),
    v.field(x, 'barTexture', path, checkTexture),
    v.field(x, 'barColor', path, checkColor, {optional: true}),
  ].every(Boolean);
}

export function checkAnimRefs(v, x, path) {
  const refs = typeof x === 'string' ? [[x, path]] : Array.isArray(x) && x.length > 0 ? x.map((r, i) => [r, `${path}[${i}]`]) : null;
  if (refs === null) { v.err(path, 'debe ser un nombre de animación o una lista no vacía de nombres'); return false; }
  let ok = true;
  for (const [r, at] of refs) {
    if (!v.animNames.has(r)) { v.err(at, `la animación ${show(r)} no existe en animations`); ok = false; }
  }
  return ok;
}

/** Índices de botón únicos dentro de una pieza. */
export function checkUniqueIndices(v, entries) {
  const seen = new Map();
  for (const {index, path} of entries) {
    if (!isInt(index)) continue;
    if (seen.has(index)) v.err(path, `buttonIndex repetido ${index} (ya usado en ${seen.get(index)})`);
    else seen.set(index, path);
  }
}

/** Botón con estados (pestañas, barra de volver/cerrar): campos comunes más `extra` [[clave, check, opts]]. */
export const checkStateButton = (extra = []) => (v, x, path) => {
  if (!v.object(x, path, ['buttonIndex', 'textures', 'label', ...extra.map((e) => e[0])])) return false;
  const results = [
    v.field(x, 'buttonIndex', path, checkInt(0)),
    v.field(x, 'textures', path, checkStates),
    v.field(x, 'label', path, checkLabel, {nullable: true}),
    ...extra.map(([key, check, opts]) => v.field(x, key, path, check, opts)),
  ];
  return results.every(Boolean);
};

const children = (b, path, v) => {
  if (v.field(b, 'children', path, (vv, x, at) => vv.array(x, at))) b.children.forEach((c, i) => v.block(c, `${join(path, 'children')}[${i}]`));
};

export const pageToken = (template, n) => template.replace('{n}', String(n));

// ---- Validadores por pieza ----------------------------------------------------------------------

export const BLOCK_VALIDATORS = {
  page(b, path, v) {
    v.blockKeys(b, path, ['background', 'children']);
    v.field(b, 'background', path, checkStyle);
    children(b, path, v);
  },

  group(b, path, v) {
    v.blockKeys(b, path, ['children']);
    children(b, path, v);
  },

  header(b, path, v) {
    v.blockKeys(b, path, ['font', 'strip']);
    v.field(b, 'font', path, checkFont);
    v.field(b, 'strip', path, checkTokenList, {optional: true});
  },

  buttonList(b, path, v) {
    v.blockKeys(b, path, ['firstIndex', 'pageSize', 'pageTokenTemplate', 'pages', 'rowHeight', 'row', 'scroll']);
    v.field(b, 'firstIndex', path, checkInt(0));
    v.field(b, 'pageSize', path, checkInt(1));
    v.field(b, 'rowHeight', path, checkPositive);
    v.field(b, 'row', path, (vv, x, at) => {
      if (!vv.object(x, at, ['textures', 'label', 'icon'])) return false;
      vv.field(x, 'textures', at, checkStates);
      vv.field(x, 'label', at, checkLabel, {nullable: true});
      vv.field(x, 'icon', at, checkIcon, {nullable: true});
      return true;
    });
    v.field(b, 'scroll', path, checkScroll, {optional: true});
    const tplAt = join(path, 'pageTokenTemplate');
    if (b.pageTokenTemplate === undefined) {
      if (b.pages !== undefined) v.err(join(path, 'pages'), 'pages solo es válido junto con pageTokenTemplate');
      return;
    }
    const tplOk = checkToken(v, b.pageTokenTemplate, tplAt);
    const oneN = tplOk && b.pageTokenTemplate.split('{n}').length === 2;
    if (tplOk && !oneN) v.err(tplAt, 'debe contener {n} exactamente una vez');
    const pagesOk = v.field(b, 'pages', path, checkInt(1));
    if (oneN && pagesOk) {
      checkDisjointTokens(v, Array.from({length: b.pages}, (_, k) => ({token: pageToken(b.pageTokenTemplate, k + 1), path: tplAt})));
    }
  },

  cardGrid(b, path, v) {
    v.blockKeys(b, path, ['firstIndex', 'columns', 'rows', 'gap', 'card']);
    v.field(b, 'firstIndex', path, checkInt(0));
    v.field(b, 'columns', path, checkInt(1));
    v.field(b, 'rows', path, checkInt(1));
    v.field(b, 'gap', path, checkNumVec2);
    v.field(b, 'card', path, (vv, x, at) => {
      if (!vv.object(x, at, ['size', 'textures', 'label', 'icon'])) return false;
      vv.field(x, 'size', at, checkNumVec2);
      vv.field(x, 'textures', at, checkStates);
      vv.field(x, 'label', at, checkLabel, {nullable: true});
      vv.field(x, 'icon', at, checkIcon, {nullable: true});
      return true;
    });
  },

  tabs(b, path, v) {
    v.blockKeys(b, path, ['bar', 'tabs', 'panels']);
    v.field(b, 'bar', path, (vv, x, at) => {
      if (!vv.object(x, at, ['offset', 'size', 'tabSize'])) return false;
      vv.field(x, 'offset', at, checkVec2);
      vv.field(x, 'size', at, checkVec2);
      vv.field(x, 'tabSize', at, checkNumVec2);
      return true;
    });
    const tabIds = new Set();
    const tabsAt = join(path, 'tabs');
    if (v.field(b, 'tabs', path, (vv, x, at) => vv.array(x, at, {min: 1}))) {
      const seenIds = new Map();
      const check = checkStateButton([['id', checkTabId], ['token', checkToken]]);
      b.tabs.forEach((t, i) => {
        const at = `${tabsAt}[${i}]`;
        if (!check(v, t, at) || !isValidId(t.id)) return;
        if (seenIds.has(t.id)) v.err(join(at, 'id'), `id de pestaña repetido ${show(t.id)} (ya usado en ${seenIds.get(t.id)})`);
        else seenIds.set(t.id, join(at, 'id'));
        tabIds.add(t.id);
      });
      checkDisjointTokens(v, b.tabs.map((t, i) => ({token: t?.token, path: `${tabsAt}[${i}].token`})));
      checkUniqueIndices(v, b.tabs.map((t, i) => ({index: t?.buttonIndex, path: `${tabsAt}[${i}].buttonIndex`})));
    }
    v.field(b, 'panels', path, (vv, x, at) => {
      if (!vv.object(x, at)) return false;
      for (const [key, panel] of Object.entries(x)) {
        const p = join(at, key);
        if (!tabIds.has(key)) vv.err(p, `no existe ninguna pestaña con id ${show(key)}`);
        vv.block(panel, p);
      }
      return true;
    });
  },

  imageSlot(b, path, v) {
    v.blockKeys(b, path, ['texture', 'source', 'buttonIndex', 'keepRatio']);
    v.field(b, 'texture', path, checkTexture);
    v.field(b, 'keepRatio', path, checkBoolean, {optional: true});
    v.field(b, 'source', path, checkEnum(['fixed', 'button_icon']), {optional: true});
    if (b.source === 'button_icon') v.field(b, 'buttonIndex', path, checkInt(0));
    else if (b.buttonIndex !== undefined) v.err(join(path, 'buttonIndex'), 'buttonIndex solo es válido con source "button_icon"');
  },

  textBody(b, path, v) {
    v.blockKeys(b, path, ['font', 'scroll']);
    v.field(b, 'font', path, checkFont);
    v.field(b, 'scroll', path, checkScroll, {optional: true});
  },

  backBar(b, path, v) {
    v.blockKeys(b, path, ['buttons']);
    const at = join(path, 'buttons');
    if (!v.field(b, 'buttons', path, (vv, x, p) => vv.array(x, p, {min: 1}))) return;
    const check = checkStateButton([
      ['role', checkEnum(['back', 'close'])],
      ['size', checkVec2],
      ['offset', checkVec2],
      ['icon', checkIcon, {nullable: true}],
    ]);
    b.buttons.forEach((x, i) => check(v, x, `${at}[${i}]`));
    const roles = new Map();
    b.buttons.forEach((x, i) => {
      if (!isObj(x) || typeof x.role !== 'string') return;
      if (roles.has(x.role)) v.err(`${at}[${i}].role`, `rol repetido ${show(x.role)} (ya usado en ${roles.get(x.role)})`);
      else roles.set(x.role, `${at}[${i}].role`);
    });
    checkUniqueIndices(v, b.buttons.map((x, i) => ({index: x?.buttonIndex, path: `${at}[${i}].buttonIndex`})));
  },
};

Object.assign(BLOCK_VALIDATORS, CATALOG_VALIDATORS);

function checkTabId(v, x, path) {
  if (!isValidId(x)) { v.err(path, `id de pestaña inválido ${show(x)}: debe cumplir [a-z0-9_]{1,32}`); return false; }
  return true;
}

// ---- Animaciones --------------------------------------------------------------------------------

function checkAnimValue(v, x, path) {
  if (typeof x === 'string' && (x.includes('@') || x.includes('$'))) {
    v.err(path, `no puede contener '@' ni '$' (referencias o variables fuera del namespace): ${show(x)}`);
  } else if (Array.isArray(x)) {
    x.forEach((y, i) => checkAnimValue(v, y, `${path}[${i}]`));
  } else if (isObj(x)) {
    for (const [k, y] of Object.entries(x)) checkAnimValue(v, y, join(path, k));
  }
}

function validateAnimations(v, anims) {
  if (anims === undefined) return;
  if (!v.object(anims, 'animations')) return;
  for (const name of Object.keys(anims)) {
    if (isValidId(name)) v.animNames.add(name);
    else v.err(join('animations', name), `nombre de animación inválido ${show(name)}: debe cumplir [a-z0-9_]{1,32}`);
  }
  for (const [name, a] of Object.entries(anims)) {
    const at = join('animations', name);
    if (!v.object(a, at)) continue;
    v.field(a, 'anim_type', at, checkEnum(ANIM_TYPES));
    v.field(a, 'cycle', at, (vv, x, p) => (x === true ? true : (vv.err(p, 'cycle solo admite true'), false)), {optional: true});
    v.field(a, 'next', at, (vv, x, p) => {
      if (!vv.animNames.has(x)) { vv.err(p, `la animación ${show(x)} no existe en animations`); return false; }
      return true;
    }, {optional: true});
    for (const [k, x] of Object.entries(a)) {
      if (k.includes('@') || k.includes('$')) v.err(join(at, k), `nombre de campo inválido ${show(k)}`);
      else if (k !== 'next' && k !== 'cycle') checkAnimValue(v, x, join(at, k));
    }
  }
  // Ciclos por `next`: solo se aceptan si alguna de sus animaciones declara `cycle: true`.
  const next = (n) => (isObj(anims[n]) && v.animNames.has(anims[n].next) ? anims[n].next : undefined);
  const cycles = new Map();
  for (const start of v.animNames) {
    const seen = [];
    let n = start;
    while (n !== undefined && !seen.includes(n)) { seen.push(n); n = next(n); }
    if (n === undefined) continue;
    const members = seen.slice(seen.indexOf(n));
    cycles.set([...members].sort().join(','), members);
  }
  const inCycle = new Set();
  for (const members of cycles.values()) {
    members.forEach((m) => inCycle.add(m));
    if (members.some((m) => anims[m].cycle === true)) continue;
    const first = [...members].sort()[0];
    const k = members.indexOf(first);
    const loop = [...members.slice(k), ...members.slice(0, k), first].join(' → ');
    v.err(join('animations', first), `ciclo no declarado ${loop}; marque una de sus animaciones con "cycle": true`);
  }
  for (const name of v.animNames) {
    if (isObj(anims[name]) && anims[name].cycle === true && !inCycle.has(name)) {
      v.err(join(join('animations', name), 'cycle'), 'cycle: true en una animación que no forma parte de ningún ciclo');
    }
  }
}

// ---- Descripción completa -----------------------------------------------------------------------

/** Valida la descripción y devuelve una copia profunda; lanza UiSpecError con todos los errores. */
export function validateSpec(doc) {
  const v = new Validator();
  if (!isObj(doc)) {
    v.err('(raíz)', 'la descripción debe ser un objeto');
    throw new UiSpecError(v.errors);
  }
  v.only(doc, '', ['schemaVersion', 'namespace', 'addonId', 'interfaceId', 'tokens', 'animations', 'tree']);
  if (doc.schemaVersion !== SCHEMA_VERSION) v.err('schemaVersion', `schemaVersion debe ser ${SCHEMA_VERSION}; recibido ${show(doc.schemaVersion)}`);
  if (typeof doc.namespace !== 'string' || !NAMESPACE_PATTERN.test(doc.namespace)) {
    v.err('namespace', `namespace inválido ${show(doc.namespace)}: debe cumplir [a-z0-9_]{1,48}`);
  } else if (RESERVED_NAMESPACES.includes(doc.namespace)) {
    v.err('namespace', `namespace reservado ${show(doc.namespace)}: debe ser propio del consumidor`);
  }
  for (const key of ['addonId', 'interfaceId']) {
    if (!isValidId(doc[key])) v.err(key, `${key} inválido ${show(doc[key])}: debe cumplir [a-z0-9_]{1,32}`);
  }
  validateAnimations(v, doc.animations);
  validateTokens(v, doc.tokens);
  if (doc.tree === undefined) v.err('tree', 'campo obligatorio ausente');
  else {
    v.block(doc.tree, 'tree');
    checkIndexClaims(v, doc.tree);
  }
  if (v.errors.length > 0) throw new UiSpecError(v.errors);
  return structuredClone(doc);
}
