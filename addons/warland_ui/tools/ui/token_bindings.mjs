// Protocolo de tokens, lado generador: expresiones de binding que reconocen los marcadores que
// construye sdk/tokens.ts. Espejo de sus formatos (las pruebas de ida y vuelta lo fijan):
//   flag '[clave:valor]', rol '[wl:<rol>]', canal '§<c>§r', bit '§<k>'.
//
// Todas las condiciones salen de renderCond (tools/router/condition.mjs), el único constructor de
// expresiones de visibilidad, con la semántica «contiene» del puente; solo se cambia la fuente
// (#title_text, #form_button_text, #form_text) para que sean evaluables con parseCondition/evalCond tras
// sustituirla por #title_text. Nunca hay igualdad de texto.
import {renderCond} from '../router/condition.mjs';
import {isValidId} from '../common/ids.mjs';
import {subtract} from './blocks.mjs';

export const ROLE_KEY = 'wl';
export const PROGRESS_KEY = 'pg';
export const ACHIEVEMENT_KEY = 'ach';
export const ACHIEVEMENT_STATES = ['locked', 'unlocked', 'new'];
export const SOURCES = ['#title_text', '#form_button_text', '#form_text'];
export const CHANNEL_PATTERN = /^[0-9a-f]$/;
/** Claves de bit: un carácter [0-9a-z] sin 'r' (que cierra canales y reinicia el formato). */
export const BIT_KEY_PATTERN = /^[0-9a-qs-z]$/;

const fail = (msg) => { throw new Error(`token inválido: ${msg}`); };
const checkId = (what, v) => (isValidId(v) ? v : fail(`${what} ${JSON.stringify(v)} no cumple [a-z0-9_]{1,32}`));

export const flagToken = (key, value) => `[${checkId('clave', key)}:${checkId('valor', value)}]`;
export const roleToken = (role) => flagToken(ROLE_KEY, role);
export const slotToken = (c) => (typeof c === 'string' && CHANNEL_PATTERN.test(c) ? `§${c}§r` : fail(`canal ${JSON.stringify(c)}`));
export const bitToken = (k) => (typeof k === 'string' && BIT_KEY_PATTERN.test(k) ? `§${k}` : fail(`clave de bit ${JSON.stringify(k)}`));

/**
 * "(not ((src - 'T') = src))": verdadero si la propiedad `source` contiene `text`. `source` es una
 * propiedad del control (#title_text, #form_button_text, #form_text o una sobrescrita como #texture).
 */
export function containsExpr(source, text) {
  if (typeof source !== 'string' || !/^#[a-z_]+$/.test(source)) fail(`fuente ${JSON.stringify(source)}`);
  if (typeof text !== 'string' || text.includes('#')) fail(`texto ${JSON.stringify(text)}`);
  return renderCond({op: 'contains', text}).split('#title_text').join(source);
}

const checkSource = (s) => (SOURCES.includes(s) ? s : fail(`fuente ${JSON.stringify(s)}; debe ser ${SOURCES.join(', ')}`));

export const flagExpr = (source, key, value) => containsExpr(checkSource(source), flagToken(key, value));
export const roleExpr = (source, role) => containsExpr(checkSource(source), roleToken(role));
export const slotExpr = (source, channel) => containsExpr(checkSource(source), slotToken(channel));
export const bitExpr = (source, key) => containsExpr(checkSource(source), bitToken(key));

/** "(src - 't1' - 't2')": el texto visible sin los marcadores (el motor elimina todas las apariciones). */
export function stripExpr(source, tokens) {
  checkSource(source);
  if (!Array.isArray(tokens) || tokens.length === 0) fail('stripExpr necesita al menos un token');
  for (const t of tokens) if (typeof t !== 'string' || t.length === 0 || t.includes("'")) fail(`texto a restar ${JSON.stringify(t)}`);
  return subtract(source, tokens);
}

// ---- Marcadores declarados por una descripción ---------------------------------------------------

const range = (n) => Array.from({length: n}, (_, i) => i);
const progressTokens = (b) => range(b.steps + 1).map((k) => `[${b.key ?? PROGRESS_KEY}:${k}]`);
const achievementTokens = (b) => b.states.map((s) => `[${b.key ?? ACHIEVEMENT_KEY}:${s}]`);
const roles = (list) => list.map((x) => roleToken(x.role));
const flagValues = (spec, key) => spec.tokens?.flags?.[key] ?? [];

/**
 * Marcadores que reconoce una pieza (ella misma, sin hijos). Usado por declaredTokens, por las etiquetas
 * que los restan y por el validador (un visibleWhen… no puede duplicar uno de ellos).
 */
export function pieceTokens(b, spec) {
  const flags = (key) => flagValues(spec, key).map((v) => `[${key}:${v}]`);
  switch (b.type) {
    case 'homeBook':
      return [...flags(b.tabFlag), ...roles(b.actions ?? []), ...[...(b.tiles?.channels ?? '')].map((c) => `§${c}§r`)];
    case 'detailCard':
      return roles(b.answers);
    case 'referenceText':
      return [roleToken(b.wordRole), ...[...b.xKeys, ...b.yKeys, ...b.widthKeys, ...b.heightKeys].map((k) => `§${k}`)];
    case 'illustratedCells':
      return b.cells.flatMap((c) => [roleToken(c.role), roleToken(`${c.role}_static`)]);
    case 'recipeDiagram':
      return [...flags(b.layerFlag), ...roles(b.slots)];
    case 'shopGrid':
      return [...flags(b.categoryFlag), ...flags(b.offers.availabilityFlag), roleToken('price'), roleToken(b.exit.role)];
    case 'confirmPurchase':
      return [roleToken('confirm'), roleToken('cancel'), ...(b.price ? [roleToken('price')] : [])];
    case 'slotGrid':
      return roles(b.actions ?? []);
    case 'welcomeNotice':
      return roles(b.choices);
    case 'progressBar':
      return progressTokens(b);
    case 'achievementBadge':
      return achievementTokens(b);
    default:
      return [];
  }
}

function* walk(b) {
  if (b === null || typeof b !== 'object') return;
  yield b;
  for (const c of Array.isArray(b.children) ? b.children : []) yield* walk(c);
  for (const c of b.panels && typeof b.panels === 'object' ? Object.values(b.panels) : []) yield* walk(c);
}

const uniq = (xs) => [...new Set(xs)];

/** Todos los marcadores posibles de una descripción ya validada, sin repetir, en orden estable. */
export function declaredTokens(spec) {
  const flags = Object.entries(spec.tokens?.flags ?? {}).flatMap(([k, vs]) => vs.map((v) => `[${k}:${v}]`));
  return uniq([...flags, ...[...walk(spec.tree)].flatMap((b) => pieceTokens(b, spec))]);
}

/**
 * Marcadores que pueden viajar en el TÍTULO (los flags enumerados y los pasos de las barras con fuente
 * título; la SDK solo pone flags en el título): las cabeceras los restan para mostrar el texto limpio.
 */
export function titleTokens(spec) {
  const flags = Object.entries(spec.tokens?.flags ?? {}).flatMap(([k, vs]) => vs.map((v) => `[${k}:${v}]`));
  const bars = [...walk(spec.tree)].filter((b) => b.type === 'progressBar' && b.source?.from === 'title').flatMap(progressTokens);
  return uniq([...flags, ...bars]);
}
