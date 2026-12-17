// Validadores de las piezas del catálogo del libro principal (Task 9b) y de la sección `tokens`.
//
// Mismas reglas que 9a: ningún valor visual por defecto (campo de estilo ausente = error), un Style
// necesita textura (el color es tinte), errores agregados con path. Estructura tomada del análisis de
// Cajero (catalogo_piezas_cajero.md), nunca su aspecto.
//
// Ciclo de módulos: schema.mjs importa este archivo y este importa de schema.mjs. Para que funcione
// sea cual sea el primero en cargarse, aquí no se evalúa nada de schema.mjs al nivel superior: los
// validadores son declaraciones de función (se elevan) y solo usan los comprobadores al validar.
import {
  join, isObj, checkStyle, checkStates, checkFont, checkLabel, checkIcon, checkScroll, checkVec2, checkNumVec2,
  checkInt, checkPositive, checkEnum, checkBoolean, checkToken, checkStateButton,
} from './schema.mjs';
import {isValidId} from '../common/ids.mjs';
import {pieceTokens, ROLE_KEY, ACHIEVEMENT_STATES, CHANNEL_PATTERN, BIT_KEY_PATTERN} from './token_bindings.mjs';

const show = (x) => JSON.stringify(x);
const MAX_STEPS = 100;
const MAX_BIT_KEYS = 16;
const PREFIX = /^textures\/[A-Za-z0-9_\-./]+$/;

/** Validadores por tipo, en el orden del catálogo (CATALOG_BLOCK_TYPES sale de sus claves). */
export function catalogValidators() {
  return {
    homeBook: guarded(validateHomeBook),
    detailCard: guarded(validateDetailCard),
    referenceText: guarded(validateReferenceText),
    illustratedCells: guarded(validateIllustratedCells),
    recipeDiagram: guarded(validateRecipeDiagram),
    shopGrid: guarded(validateShopGrid),
    confirmPurchase: guarded(validateConfirmPurchase),
    slotGrid: guarded(validateSlotGrid),
    welcomeNotice: guarded(validateWelcomeNotice),
    progressBar: guarded(validateProgressBar),
    achievementBadge: guarded(validateAchievementBadge),
  };
}
export const CATALOG_BLOCK_TYPES = Object.keys(catalogValidators());

/**
 * Tras validar la pieza (y solo si no tuvo errores): un visibleWhenTitleHas/Lacks no puede ser igual a
 * un marcador que la propia pieza ya reconoce; ese binding lo pone la pieza y duplicarlo a mano
 * saltaría la enumeración cerrada de valores.
 */
function guarded(validate) {
  return (b, path, v) => {
    const before = v.errors.length;
    validate(b, path, v);
    if (v.errors.length !== before) return;
    const own = pieceTokens(b, {tokens: {flags: Object.fromEntries(v.flags ?? [])}});
    for (const key of ['visibleWhenTitleHas', 'visibleWhenTitleLacks']) {
      const t = b[key];
      if (typeof t !== 'string') continue;
      const hit = own.find((o) => o === t);
      if (hit !== undefined) v.err(join(path, key), `duplica el token ${show(hit)} que la propia pieza ya enlaza; use un token de pantalla propio`);
    }
  };
}

// ---- Comprobadores comunes ----------------------------------------------------------------------

function checkId(v, x, path) {
  if (!isValidId(x)) { v.err(path, `id inválido ${show(x)}: debe cumplir [a-z0-9_]{1,32}`); return false; }
  return true;
}

function checkHit(v, x, path) {
  if (!v.object(x, path, ['offset', 'size'])) return false;
  return [v.field(x, 'offset', path, checkVec2), v.field(x, 'size', path, checkVec2)].every(Boolean);
}

/** Texto del creador con fuente y caja. */
function checkBox(v, x, path) {
  if (!v.object(x, path, ['font', 'offset', 'size'])) return false;
  return [v.field(x, 'font', path, checkFont), v.field(x, 'offset', path, checkVec2), v.field(x, 'size', path, checkVec2)].every(Boolean);
}

/** Imagen colocada: Style + tamaño + desplazamiento. */
function checkPlaced(v, x, path) {
  if (!v.object(x, path, ['style', 'size', 'offset'])) return false;
  return [v.field(x, 'style', path, checkStyle), v.field(x, 'size', path, checkVec2), v.field(x, 'offset', path, checkVec2)].every(Boolean);
}

/** Texto literal del creador (no puede parecer un binding, una variable ni una referencia). */
function checkText(v, x, path) {
  if (typeof x !== 'string' || x.length === 0) { v.err(path, 'debe ser un texto no vacío'); return false; }
  if (/^[#$]/.test(x) || x.includes('@')) { v.err(path, `texto inválido ${show(x)}: no puede empezar por '#' o '$' ni contener '@'`); return false; }
  return true;
}

function checkNonNegative(v, x, path) {
  if (typeof x !== 'number' || !Number.isFinite(x) || x < 0) { v.err(path, 'debe ser un número ≥ 0'); return false; }
  return true;
}

function checkButtonRef(v, x, path) {
  if (!v.object(x, path, ['buttonIndex'])) return false;
  return v.field(x, 'buttonIndex', path, checkInt(0));
}

/** Botón del catálogo: buttonIndex, hit {offset,size}, textures (estados), label|null, icon|null y extras. */
const btn = (extra = []) => checkStateButton([['hit', checkHit], ['icon', checkIcon, {nullable: true}], ...extra]);
const roleBtn = (roleCheck = checkId) => btn([['role', roleCheck]]);

function checkFlagKey(v, x, path) {
  if (!isValidId(x)) { v.err(path, `clave de flag inválida ${show(x)}`); return false; }
  if (!v.flags?.has(x)) { v.err(path, `el flag ${show(x)} no está declarado en tokens.flags`); return false; }
  return true;
}

function checkFlagValue(v, key, x, path) {
  if (!isValidId(x)) { v.err(path, `valor inválido ${show(x)}: debe cumplir [a-z0-9_]{1,32}`); return false; }
  const values = v.flags?.get(key);
  if (values && !values.includes(x)) { v.err(path, `el valor ${show(x)} no está en tokens.flags.${key} (${values.join(', ')})`); return false; }
  return true;
}

/** Lista de objetos con `role` únicos. */
function uniqueRoles(v, list, path) {
  const seen = new Map();
  list.forEach((x, i) => {
    if (!isObj(x) || typeof x.role !== 'string') return;
    const at = `${path}[${i}].role`;
    if (seen.has(x.role)) v.err(at, `rol repetido ${show(x.role)} (ya usado en ${seen.get(x.role)})`);
    else seen.set(x.role, at);
  });
}

const listField = (v, b, key, path, {min = 1, optional = false} = {}) =>
  v.field(b, key, path, (vv, x, at) => vv.array(x, at, {min}), {optional}) && Array.isArray(b[key]);

/** Clave propia de progressBar/achievementBadge: ID, no reservada y distinta de las de tokens.flags. */
function checkOwnKey(v, x, path) {
  if (!isValidId(x)) { v.err(path, `clave inválida ${show(x)}`); return false; }
  if (x === ROLE_KEY) { v.err(path, `la clave ${show(ROLE_KEY)} está reservada para roles`); return false; }
  if (v.flags?.has(x)) { v.err(path, `la clave ${show(x)} choca con una clave de tokens.flags`); return false; }
  return true;
}

function checkBitKeys(v, x, path) {
  if (typeof x !== 'string' || x.length === 0 || x.length > MAX_BIT_KEYS) { v.err(path, `debe ser un texto de 1 a ${MAX_BIT_KEYS} claves de un carácter`); return false; }
  for (const c of x) {
    if (!BIT_KEY_PATTERN.test(c)) { v.err(path, `clave de bit inválida ${show(c)}: caracteres [0-9a-z] sin 'r' (r cierra canales)`); return false; }
  }
  if (new Set(x).size !== x.length) { v.err(path, `clave de bit repetida en ${show(x)}`); return false; }
  return true;
}

// ---- Validadores por pieza ----------------------------------------------------------------------

function validateHomeBook(b, path, v) {
  v.blockKeys(b, path, ['frame', 'tabFlag', 'tabs', 'actions', 'tiles']);
  v.field(b, 'frame', path, checkStyle);
  const flagOk = v.field(b, 'tabFlag', path, checkFlagKey);
  const tabsAt = join(path, 'tabs');
  if (listField(v, b, 'tabs', path)) {
    const check = btn([['value', checkId], ['selectedStyle', checkStyle]]);
    const seen = new Map();
    b.tabs.forEach((t, i) => {
      const at = `${tabsAt}[${i}]`;
      if (!check(v, t, at) || !isValidId(t.value)) return;
      if (flagOk) checkFlagValue(v, b.tabFlag, t.value, join(at, 'value'));
      if (seen.has(t.value)) v.err(join(at, 'value'), `valor de pestaña repetido ${show(t.value)} (ya usado en ${seen.get(t.value)})`);
      else seen.set(t.value, join(at, 'value'));
    });
  }
  if (listField(v, b, 'actions', path, {min: 0})) {
    const check = roleBtn();
    b.actions.forEach((a, i) => check(v, a, `${join(path, 'actions')}[${i}]`));
    uniqueRoles(v, b.actions, join(path, 'actions'));
  }
  v.field(b, 'tiles', path, (vv, x, at) => {
    if (!vv.object(x, at, ['channels', 'firstIndex', 'columns', 'offset', 'tileSize', 'gap', 'background', 'captions', 'caption', 'value'])) return false;
    const chOk = vv.field(x, 'channels', at, (w, c, p) => {
      if (typeof c !== 'string' || c.length === 0 || ![...c].every((ch) => CHANNEL_PATTERN.test(ch))) { w.err(p, `canales inválidos ${show(c)}: caracteres de [0-9a-f]`); return false; }
      if (new Set(c).size !== c.length) { w.err(p, `canal repetido en ${show(c)}`); return false; }
      return true;
    });
    vv.field(x, 'firstIndex', at, checkInt(0));
    vv.field(x, 'columns', at, checkInt(1));
    vv.field(x, 'offset', at, checkNumVec2);
    vv.field(x, 'tileSize', at, checkNumVec2);
    vv.field(x, 'gap', at, checkNumVec2);
    vv.field(x, 'background', at, checkStyle);
    vv.field(x, 'caption', at, checkBox);
    vv.field(x, 'value', at, checkBox);
    if (vv.field(x, 'captions', at, (w, c, p) => w.array(c, p, {min: 1})) && Array.isArray(x.captions)) {
      x.captions.forEach((c, i) => checkText(vv, c, `${join(at, 'captions')}[${i}]`));
      if (chOk && x.captions.length !== x.channels.length) vv.err(join(at, 'captions'), `debe haber una leyenda por canal (${x.channels.length})`);
    }
    return true;
  }, {optional: true});
}

/** Respuestas por rol compartidas con confirmPurchase (misma técnica de confirmación). */
function validateDetailCard(b, path, v) {
  v.blockKeys(b, path, ['heading', 'description', 'answers', 'flipbook']);
  v.field(b, 'heading', path, checkBox);
  v.field(b, 'description', path, checkBox);
  const at = join(path, 'answers');
  if (listField(v, b, 'answers', path)) {
    const check = roleBtn(checkEnum(['back', 'cancel', 'confirm']));
    const ok = b.answers.map((a, i) => check(v, a, `${at}[${i}]`)).every(Boolean);
    uniqueRoles(v, b.answers, at);
    const roles = b.answers.map((a) => a?.role).sort().join(',');
    if (ok && roles !== 'back' && roles !== 'cancel,confirm') v.err(at, 'las respuestas válidas son [back] o [cancel, confirm]');
  }
  v.field(b, 'flipbook', path, (vv, x, p) => {
    if (!vv.object(x, p, ['texturePrefix', 'source', 'frames', 'frameStep', 'fps', 'size', 'offset', 'uvSize', 'loop', 'keepRatio'])) return false;
    vv.field(x, 'texturePrefix', p, (w, t, q) => {
      if (!checkToken(w, t, q)) return false;
      if (!PREFIX.test(t) || t.split('/').some((s) => s === '.' || s === '..')) { w.err(q, `prefijo inválido ${show(t)}: debe empezar por "textures/" y usar solo [A-Za-z0-9_-./]`); return false; }
      return true;
    });
    vv.field(x, 'source', p, checkButtonRef);
    vv.field(x, 'frames', p, checkInt(1));
    vv.field(x, 'frameStep', p, checkPositive);
    vv.field(x, 'fps', p, checkPositive);
    vv.field(x, 'size', p, checkVec2);
    vv.field(x, 'offset', p, checkVec2);
    vv.field(x, 'uvSize', p, checkNumVec2);
    vv.field(x, 'loop', p, checkBoolean);
    vv.field(x, 'keepRatio', p, checkBoolean, {optional: true});
    return true;
  }, {optional: true});
}

function validateReferenceText(b, path, v) {
  v.blockKeys(b, path, ['heading', 'wordRole', 'xKeys', 'yKeys', 'widthKeys', 'heightKeys', 'art', 'body', 'link']);
  v.field(b, 'heading', path, checkBox);
  v.field(b, 'wordRole', path, checkId);
  const owners = new Map();
  for (const key of ['xKeys', 'yKeys', 'widthKeys']) {
    if (!v.field(b, key, path, checkBitKeys)) continue;
    for (const c of b[key]) {
      if (owners.has(c)) { v.err(join(path, key), `comparte la clave ${show(c)} con ${owners.get(c)}: las claves de x, y y anchura deben ser disjuntas`); break; }
    }
    for (const c of b[key]) if (!owners.has(c)) owners.set(c, key);
  }
  v.field(b, 'heightKeys', path, checkBitKeys);
  v.field(b, 'art', path, (vv, x, p) => {
    if (!vv.object(x, p, ['size', 'offset', 'source'])) return false;
    return [vv.field(x, 'size', p, checkVec2), vv.field(x, 'offset', p, checkVec2), vv.field(x, 'source', p, checkButtonRef)].every(Boolean);
  }, {optional: true});
  v.field(b, 'body', path, (vv, x, p) => {
    if (!vv.object(x, p, ['offset', 'size', 'font', 'lineHeight', 'scroll'])) return false;
    return [
      vv.field(x, 'offset', p, checkVec2), vv.field(x, 'size', p, checkVec2), vv.field(x, 'font', p, checkFont),
      vv.field(x, 'lineHeight', p, checkPositive), vv.field(x, 'scroll', p, checkScroll),
    ].every(Boolean);
  });
  v.field(b, 'link', path, (vv, x, p) => {
    if (!vv.object(x, p, ['style', 'height'])) return false;
    return [vv.field(x, 'style', p, checkStyle), vv.field(x, 'height', p, checkPositive)].every(Boolean);
  });
}

function checkRegion(v, x, path) {
  if (!v.object(x, path, ['firstIndex'])) return false;
  return v.field(x, 'firstIndex', path, checkInt(0));
}

function validateIllustratedCells(b, path, v) {
  v.blockKeys(b, path, ['art', 'region', 'cells']);
  v.field(b, 'art', path, checkPlaced);
  v.field(b, 'region', path, checkRegion);
  const at = join(path, 'cells');
  if (!listField(v, b, 'cells', path)) return;
  b.cells.forEach((c, i) => {
    const p = `${at}[${i}]`;
    if (!v.object(c, p, ['role', 'offset', 'size', 'interactive', 'staticStyle', 'icon'])) return;
    v.field(c, 'role', p, (vv, x, q) => {
      if (!checkId(vv, x, q)) return false;
      if (x.endsWith('_static')) { vv.err(q, `el sufijo "_static" está reservado para la celda fija de cada rol: ${show(x)}`); return false; }
      if (x.length > 25) { vv.err(q, `rol demasiado largo ${show(x)}: máximo 25 caracteres (se le añade "_static")`); return false; }
      return true;
    });
    v.field(c, 'offset', p, checkVec2);
    v.field(c, 'size', p, checkVec2);
    v.field(c, 'interactive', p, checkStates);
    v.field(c, 'staticStyle', p, checkStyle);
    v.field(c, 'icon', p, checkIcon, {nullable: true});
  });
  uniqueRoles(v, b.cells, at);
}

function validateRecipeDiagram(b, path, v) {
  v.blockKeys(b, path, ['layerFlag', 'layers', 'region', 'slots']);
  const flagOk = v.field(b, 'layerFlag', path, checkFlagKey);
  v.field(b, 'region', path, checkRegion);
  const layersAt = join(path, 'layers');
  if (listField(v, b, 'layers', path)) {
    const ids = new Map();
    b.layers.forEach((l, i) => {
      const p = `${layersAt}[${i}]`;
      if (!v.object(l, p, ['id', 'background'])) return;
      v.field(l, 'background', p, checkStyle);
      if (!v.field(l, 'id', p, checkId)) return;
      if (flagOk) checkFlagValue(v, b.layerFlag, l.id, join(p, 'id'));
      if (ids.has(l.id)) v.err(join(p, 'id'), `capa repetida ${show(l.id)}`);
      else ids.set(l.id, p);
    });
    if (flagOk) {
      const missing = v.flags.get(b.layerFlag).filter((x) => !ids.has(x));
      if (missing.length > 0) v.err(layersAt, `faltan capas para los valores de tokens.flags.${b.layerFlag}: ${missing.join(', ')}`);
    }
  }
  const slotsAt = join(path, 'slots');
  if (!listField(v, b, 'slots', path)) return;
  b.slots.forEach((s, i) => {
    const p = `${slotsAt}[${i}]`;
    if (!v.object(s, p, ['role', 'kind', 'offset', 'size', 'icon', 'states'])) return;
    v.field(s, 'role', p, checkId);
    v.field(s, 'kind', p, checkEnum(['ingredient', 'result']));
    v.field(s, 'offset', p, checkVec2);
    v.field(s, 'size', p, checkVec2);
    v.field(s, 'icon', p, checkIcon);
    v.field(s, 'states', p, checkStates, {optional: true});
  });
  uniqueRoles(v, b.slots, slotsAt);
  const kinds = b.slots.map((s) => s?.kind);
  if (kinds.filter((k) => k === 'result').length !== 1) v.err(slotsAt, 'debe haber exactamente un result');
  if (!kinds.includes('ingredient')) v.err(slotsAt, 'debe haber al menos un ingredient');
}

function validateShopGrid(b, path, v) {
  v.blockKeys(b, path, ['categoryFlag', 'categories', 'balance', 'offers', 'offersOffset', 'rowSize', 'rowGap', 'item', 'price', 'availability', 'exit']);
  const catOk = v.field(b, 'categoryFlag', path, checkFlagKey);
  const catAt = join(path, 'categories');
  if (listField(v, b, 'categories', path)) {
    const seen = new Set();
    b.categories.forEach((c, i) => {
      const p = `${catAt}[${i}]`;
      if (!v.object(c, p, ['value', 'style', 'icon'])) return;
      v.field(c, 'style', p, checkStyle);
      v.field(c, 'icon', p, checkIcon);
      if (!v.field(c, 'value', p, checkId)) return;
      if (catOk) checkFlagValue(v, b.categoryFlag, c.value, join(p, 'value'));
      if (seen.has(c.value)) v.err(join(p, 'value'), `categoría repetida ${show(c.value)}`);
      seen.add(c.value);
    });
  }
  v.field(b, 'balance', path, checkBox);
  let avKey;
  v.field(b, 'offers', path, (vv, x, p) => {
    if (!vv.object(x, p, ['firstIndex', 'count', 'availabilityFlag'])) return false;
    vv.field(x, 'firstIndex', p, checkInt(0));
    vv.field(x, 'count', p, checkInt(1));
    if (vv.field(x, 'availabilityFlag', p, checkFlagKey)) avKey = x.availabilityFlag;
    return true;
  });
  v.field(b, 'offersOffset', path, checkNumVec2);
  v.field(b, 'rowSize', path, checkNumVec2);
  v.field(b, 'rowGap', path, checkNonNegative);
  v.field(b, 'item', path, (vv, x, p) => {
    if (!vv.object(x, p, ['hit', 'textures', 'label', 'icon'])) return false;
    return [
      vv.field(x, 'hit', p, checkHit), vv.field(x, 'textures', p, checkStates),
      vv.field(x, 'label', p, checkLabel, {nullable: true}), vv.field(x, 'icon', p, checkIcon, {nullable: true}),
    ].every(Boolean);
  });
  v.field(b, 'price', path, checkBox);
  v.field(b, 'availability', path, (vv, x, p) => {
    if (!vv.object(x, p)) return false;
    for (const [key, a] of Object.entries(x)) {
      const q = join(p, key);
      if (avKey !== undefined && !vv.flags.get(avKey).includes(key)) vv.err(q, `el valor ${show(key)} no está en tokens.flags.${avKey}`);
      if (!vv.object(a, q, ['style', 'text'])) continue;
      vv.field(a, 'style', q, checkStyle);
      vv.field(a, 'text', q, checkBox, {optional: true});
    }
    if (avKey !== undefined) {
      const missing = vv.flags.get(avKey).filter((k) => !Object.hasOwn(x, k));
      if (missing.length > 0) vv.err(p, `falta la disponibilidad de: ${missing.join(', ')} (una entrada por valor de tokens.flags.${avKey})`);
    }
    return true;
  });
  v.field(b, 'exit', path, (vv, x, p) => {
    if (!vv.object(x, p, ['role', 'buttonIndex', 'hit', 'textures', 'label', 'icon'])) return false;
    return [
      vv.field(x, 'role', p, checkId), vv.field(x, 'buttonIndex', p, checkInt(0), {optional: true}),
      vv.field(x, 'hit', p, checkHit), vv.field(x, 'textures', p, checkStates),
      vv.field(x, 'label', p, checkLabel, {nullable: true}), vv.field(x, 'icon', p, checkIcon, {nullable: true}),
    ].every(Boolean);
  });
}

function validateConfirmPurchase(b, path, v) {
  v.blockKeys(b, path, ['heading', 'quote', 'confirm', 'cancel', 'price']);
  v.field(b, 'heading', path, checkBox);
  v.field(b, 'quote', path, checkBox);
  v.field(b, 'confirm', path, btn());
  v.field(b, 'cancel', path, btn());
  v.field(b, 'price', path, (vv, x, p) => {
    if (!vv.object(x, p, ['buttonIndex', 'font', 'offset', 'size'])) return false;
    return [vv.field(x, 'buttonIndex', p, checkInt(0)), vv.field(x, 'font', p, checkFont), vv.field(x, 'offset', p, checkVec2), vv.field(x, 'size', p, checkVec2)].every(Boolean);
  }, {optional: true});
}

function validateSlotGrid(b, path, v) {
  v.blockKeys(b, path, ['firstIndex', 'count', 'columns', 'cell', 'actions']);
  v.field(b, 'firstIndex', path, checkInt(0));
  v.field(b, 'count', path, checkInt(1));
  v.field(b, 'columns', path, checkInt(1));
  v.field(b, 'cell', path, (vv, x, p) => {
    if (!vv.object(x, p, ['size', 'gap', 'background', 'icon', 'count', 'states'])) return false;
    return [
      vv.field(x, 'size', p, checkNumVec2), vv.field(x, 'gap', p, checkNumVec2), vv.field(x, 'background', p, checkStyle),
      vv.field(x, 'icon', p, checkIcon), vv.field(x, 'count', p, checkBox), vv.field(x, 'states', p, checkStates, {optional: true}),
    ].every(Boolean);
  });
  if (listField(v, b, 'actions', path, {min: 1, optional: true})) {
    const check = roleBtn();
    b.actions.forEach((a, i) => check(v, a, `${join(path, 'actions')}[${i}]`));
    uniqueRoles(v, b.actions, join(path, 'actions'));
  }
}

function validateWelcomeNotice(b, path, v) {
  v.blockKeys(b, path, ['background', 'image', 'lines', 'choices']);
  v.field(b, 'background', path, checkStyle);
  v.field(b, 'image', path, checkPlaced, {optional: true});
  if (listField(v, b, 'lines', path)) {
    b.lines.forEach((l, i) => {
      const p = `${join(path, 'lines')}[${i}]`;
      if (!v.object(l, p, ['text', 'font', 'offset', 'size'])) return;
      v.field(l, 'text', p, checkText);
      v.field(l, 'font', p, checkFont);
      v.field(l, 'offset', p, checkVec2);
      v.field(l, 'size', p, checkVec2);
    });
  }
  const at = join(path, 'choices');
  if (!v.field(b, 'choices', path, (vv, x, p) => vv.array(x, p)) || !Array.isArray(b.choices)) return;
  if (b.choices.length < 1 || b.choices.length > 4) v.err(at, `debe haber entre 1 y 4 elecciones; hay ${b.choices.length}`);
  const check = roleBtn();
  b.choices.forEach((c, i) => check(v, c, `${at}[${i}]`));
  uniqueRoles(v, b.choices, at);
}

function validateProgressBar(b, path, v) {
  v.blockKeys(b, path, ['key', 'steps', 'source', 'label', 'track', 'fill', 'fillInset', 'labelFont', 'labelOffset']);
  const sizeOk = checkNumVec2(v, b.size, join(path, 'size'));
  v.field(b, 'key', path, checkOwnKey, {optional: true});
  v.field(b, 'steps', path, (vv, x, p) => {
    if (!Number.isInteger(x) || x < 1 || x > MAX_STEPS) { vv.err(p, `steps debe ser un entero entre 1 y ${MAX_STEPS}`); return false; }
    return true;
  });
  v.field(b, 'source', path, (vv, x, p) => {
    if (!vv.object(x, p, ['from', 'buttonIndex'])) return false;
    if (!vv.field(x, 'from', p, checkEnum(['title', 'button']))) return false;
    if (x.from === 'button') return vv.field(x, 'buttonIndex', p, checkInt(0));
    if (x.buttonIndex !== undefined) { vv.err(join(p, 'buttonIndex'), 'buttonIndex solo es válido con from "button"'); return false; }
    return true;
  });
  v.field(b, 'track', path, checkStyle);
  v.field(b, 'fill', path, checkStyle);
  v.field(b, 'fillInset', path, (vv, x, p) => {
    if (!checkNumVec2(vv, x, p)) return false;
    if (sizeOk && (2 * x[0] >= b.size[0] || 2 * x[1] >= b.size[1])) { vv.err(p, `el margen ${show(x)} no deja hueco para el relleno en ${show(b.size)}`); return false; }
    return true;
  }, {optional: true});
  const hasLabel = b.label !== undefined;
  v.field(b, 'label', path, (vv, x, p) => vv.object(x, p, ['from']) && vv.field(x, 'from', p, checkEnum(['text'])), {optional: true});
  if (hasLabel) {
    v.field(b, 'labelFont', path, checkFont);
    v.field(b, 'labelOffset', path, checkVec2);
  } else {
    for (const k of ['labelFont', 'labelOffset']) if (b[k] !== undefined) v.err(join(path, k), `${k} solo con label`);
  }
}

function validateAchievementBadge(b, path, v) {
  v.blockKeys(b, path, ['key', 'buttonIndex', 'states', 'interactive', 'styles', 'icon', 'lockedIcon', 'caption', 'newMark']);
  v.field(b, 'key', path, checkOwnKey, {optional: true});
  v.field(b, 'buttonIndex', path, checkInt(0));
  v.field(b, 'interactive', path, checkBoolean, {optional: true});
  const statesOk = v.field(b, 'states', path, (vv, x, p) => {
    if (!vv.array(x, p, {min: 2})) return false;
    if (!x.every((s) => ACHIEVEMENT_STATES.includes(s)) || new Set(x).size !== x.length || !x.includes('locked') || !x.includes('unlocked')) {
      vv.err(p, `estados inválidos ${show(x)}: deben ser ["locked","unlocked"] o ["locked","unlocked","new"]`);
      return false;
    }
    return true;
  });
  const states = statesOk ? b.states : [];
  v.field(b, 'styles', path, (vv, x, p) => {
    if (!vv.object(x, p)) return false;
    for (const k of Object.keys(x)) if (!states.includes(k)) vv.err(join(p, k), `estilo para un estado no declarado ${show(k)}`);
    return states.map((s) => vv.field(x, s, p, checkStyle)).every(Boolean);
  });
  v.field(b, 'icon', path, (vv, x, p) => {
    if (!vv.object(x, p, ['size', 'offset', 'source'])) return false;
    return [vv.field(x, 'size', p, checkVec2), vv.field(x, 'offset', p, checkVec2), vv.field(x, 'source', p, checkEnum(['button_icon']))].every(Boolean);
  }, {optional: true});
  v.field(b, 'lockedIcon', path, checkPlaced, {optional: true});
  v.field(b, 'caption', path, checkBox, {optional: true});
  if (v.field(b, 'newMark', path, checkPlaced, {optional: true}) && b.newMark !== undefined && statesOk && !states.includes('new')) {
    v.err(join(path, 'newMark'), 'newMark solo con el estado "new" declarado');
  }
}

// ---- Sección tokens -----------------------------------------------------------------------------

/** Valida `tokens` y deja en v.flags (Map clave → valores) la enumeración válida. */
export function validateTokens(v, tokens) {
  v.flags = new Map();
  if (tokens === undefined) return;
  if (!v.object(tokens, 'tokens', ['flags'])) return;
  v.field(tokens, 'flags', 'tokens', (vv, flags, p) => {
    if (!vv.object(flags, p)) return false;
    for (const [key, values] of Object.entries(flags)) {
      const q = join(p, key);
      if (!isValidId(key)) { vv.err(q, `clave de flag inválida ${show(key)}: debe cumplir [a-z0-9_]{1,32}`); continue; }
      if (key === ROLE_KEY) { vv.err(q, `la clave ${show(ROLE_KEY)} está reservada para roles`); continue; }
      if (!vv.array(values, q, {min: 1})) continue;
      const ok = [];
      values.forEach((x, i) => {
        if (!isValidId(x)) vv.err(`${q}[${i}]`, `valor inválido ${show(x)}: debe cumplir [a-z0-9_]{1,32}`);
        else if (ok.includes(x)) vv.err(`${q}[${i}]`, `valor repetido ${show(x)}`);
        else ok.push(x);
      });
      vv.flags.set(key, ok);
    }
    return true;
  }, {optional: true});
}

// ---- Índices de botón entre piezas ----------------------------------------------------------------

const ints = (first, n) => (Number.isInteger(first) && Number.isInteger(n) && n > 0 ? Array.from({length: n}, (_, k) => first + k) : []);
const one = (x, path) => (Number.isInteger(x) ? [{index: x, path}] : []);
const many = (list, key, path) => (Array.isArray(list) ? list.flatMap((x, i) => one(x?.[key], `${path}[${i}].${key}`)) : []);
const span = (first, n, path) => ints(first, n).map((index) => ({index, path}));

/** Índices de botón que ocupa una pieza (no los que solo lee, como flipbook.source o imageSlot). */
function claimsOf(b, path) {
  const p = (k) => join(path, k);
  switch (b.type) {
    case 'buttonList': return span(b.firstIndex, (Number.isInteger(b.pages) ? b.pages : 1) * b.pageSize, p('firstIndex'));
    case 'cardGrid': return span(b.firstIndex, b.columns * b.rows, p('firstIndex'));
    case 'tabs': return many(b.tabs, 'buttonIndex', p('tabs'));
    case 'backBar': return many(b.buttons, 'buttonIndex', p('buttons'));
    case 'homeBook': return [...many(b.tabs, 'buttonIndex', p('tabs')), ...many(b.actions, 'buttonIndex', p('actions')),
      ...span(b.tiles?.firstIndex, typeof b.tiles?.channels === 'string' ? b.tiles.channels.length : 0, `${p('tiles')}.firstIndex`)];
    case 'detailCard': return many(b.answers, 'buttonIndex', p('answers'));
    case 'referenceText': return one(b.art?.source?.buttonIndex, `${p('art')}.source.buttonIndex`);
    case 'illustratedCells': return span(b.region?.firstIndex, Array.isArray(b.cells) ? b.cells.length : 0, `${p('region')}.firstIndex`);
    case 'recipeDiagram': return span(b.region?.firstIndex, Array.isArray(b.slots) ? b.slots.length : 0, `${p('region')}.firstIndex`);
    case 'shopGrid': {
      const first = b.offers?.firstIndex;
      const count = b.offers?.count;
      const offers = span(first, 3 * count, `${p('offers')}.firstIndex`);
      const exit = b.exit?.buttonIndex !== undefined ? one(b.exit.buttonIndex, `${p('exit')}.buttonIndex`)
        : Number.isInteger(first) && Number.isInteger(count) ? [{index: first + 3 * count, path: p('exit')}] : [];
      return [...offers, ...exit];
    }
    case 'confirmPurchase': return [...one(b.confirm?.buttonIndex, `${p('confirm')}.buttonIndex`), ...one(b.cancel?.buttonIndex, `${p('cancel')}.buttonIndex`),
      ...one(b.price?.buttonIndex, `${p('price')}.buttonIndex`)];
    case 'slotGrid': return [...span(b.firstIndex, b.count, p('firstIndex')), ...many(b.actions, 'buttonIndex', p('actions'))];
    case 'welcomeNotice': return many(b.choices, 'buttonIndex', p('choices'));
    case 'progressBar': return b.source?.from === 'button' ? one(b.source.buttonIndex, `${p('source')}.buttonIndex`) : [];
    case 'achievementBadge': return one(b.buttonIndex, p('buttonIndex'));
    default: return [];
  }
}

/**
 * Dos controles visibles a la vez no pueden leer el mismo índice de botón. Se comparan todas las
 * piezas del árbol (las de 9a entre sí conservan su regla de 9a: solo dentro de la pieza) y se eximen
 * los pares que nunca se ven juntos:
 *   - paneles distintos de una misma pieza `tabs` (9a);
 *   - pantallas con visibleWhenTitleHas de un mismo flag declarado y valores distintos (la SDK pone un
 *     solo valor por clave en el título: titleWithTokens rechaza claves repetidas).
 */
export function checkIndexClaims(v, tree) {
  const catalog = new Set(CATALOG_BLOCK_TYPES);
  const byIndex = new Map();
  const flagOf = (t) => {
    const m = /^\[([a-z0-9_]{1,32}):([a-z0-9_]{1,32})\]$/.exec(t);
    return m && v.flags.get(m[1])?.includes(m[2]) ? [m[1], m[2]] : undefined;
  };
  const exempt = (a, b) => {
    for (const [tabsPath, key] of a.tabs) if (b.tabs.has(tabsPath) && b.tabs.get(tabsPath) !== key) return true;
    for (const [k, x] of a.flags) if (b.flags.has(k) && b.flags.get(k) !== x) return true;
    return false;
  };
  const walk = (b, path, scope) => {
    if (!isObj(b) || typeof b.type !== 'string') return;
    const flags = new Map(scope.flags);
    const f = typeof b.visibleWhenTitleHas === 'string' ? flagOf(b.visibleWhenTitleHas) : undefined;
    if (f) flags.set(f[0], f[1]);
    const here = {tabs: scope.tabs, flags};
    for (const c of claimsOf(b, path)) {
      const claim = {...c, ...here, catalog: catalog.has(b.type)};
      const prev = byIndex.get(c.index) ?? [];
      const clash = prev.find((o) => (o.catalog || claim.catalog) && !exempt(o, claim));
      if (clash) v.err(c.path, `buttonIndex ${c.index} ya usado en ${clash.path}: dos controles visibles a la vez leerían el mismo botón`);
      prev.push(claim);
      byIndex.set(c.index, prev);
    }
    if (Array.isArray(b.children)) b.children.forEach((c, i) => walk(c, `${join(path, 'children')}[${i}]`, here));
    if (b.type === 'tabs' && isObj(b.panels)) {
      for (const [key, panel] of Object.entries(b.panels)) walk(panel, join(join(path, 'panels'), key), {tabs: new Map([...here.tabs, [path, key]]), flags});
    }
  };
  walk(tree, 'tree', {tabs: new Map(), flags: new Map()});
}

