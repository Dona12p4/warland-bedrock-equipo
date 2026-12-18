// Formato v1 de los recorridos grabados: validación, parseo y serialización. Isomorfo (sin node:* ni DOM).
import {PRESETS} from '../render/pantalla.js';

export const VERSION = 1;
export const MAX_PASOS = 5000;
export const MAX_BYTES = 1048576;
export const MAX_TICK = 72000;

const PAR = 'par';
// Campos propios por tipo, en el orden de serialización. `tipo` y `tick` van antes y `ms?` después.
const CAMPOS = {
  clic: {x: 'num', y: 'num', objetivo: 'objetivo'},
  rueda: {x: 'num', y: 'num', muescas: 'muescas', scroll: 'scroll'},
  arrastrar: {desde: PAR, hasta: PAR, via: PAR, scroll: 'scrollNull'},
  tecla: {nombre: 'nombre', scroll: 'scroll'},
  pulsar: {indice: 'indice'},
  cerrar: {},
};

const esObjeto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const fin = (v) => typeof v === 'number' && Number.isFinite(v);
const tieneClave = (o, k) => Object.hasOwn(o, k);

/** Devuelve null si el valor es válido o el mensaje de error del campo `c`. */
function errorCampo(clase, c, v) {
  switch (clase) {
    case 'num': return fin(v) ? null : `"${c}" debe ser un número finito`;
    case PAR: return Array.isArray(v) && v.length === 2 && v.every(fin) ? null : `"${c}" debe ser un par [x, y]`;
    case 'muescas': return fin(v) && v !== 0 ? null : '"muescas" debe ser un número finito distinto de 0';
    case 'indice': return Number.isInteger(v) && v >= 0 ? null : '"indice" debe ser un entero >= 0';
    case 'nombre': return typeof v === 'string' && v.length >= 1 && v.length <= 32 ? null : '"nombre" debe tener de 1 a 32 caracteres';
    case 'scroll': case 'scrollNull':
      if (v === null && clase === 'scrollNull') return null;
      return typeof v === 'string' && v.length >= 1 && v.length <= 512 ? null : '"scroll" debe ser una cadena de 1 a 512 caracteres';
    case 'objetivo':
      if (v === null) return null;
      return esObjeto(v) && Object.keys(v).length === 1 && tieneClave(v, 'indice') && Number.isInteger(v.indice) && v.indice >= 0
        ? null : '"objetivo" debe ser null o {indice}';
    default: return 'recorrido inválido';
  }
}

const copiar = (clase, v) => (clase === PAR ? [...v] : clase === 'objetivo' && v !== null ? {indice: v.indice} : v);

/** Valida un paso y devuelve {paso} o {error}. `previo` es el tick del paso anterior. */
function validarPaso(p, n, previo) {
  const pre = `paso ${n}: `;
  if (!esObjeto(p)) return {error: `${pre}tipo desconocido: ${JSON.stringify(String(p))}`};
  if (typeof p.tipo !== 'string' || !tieneClave(CAMPOS, p.tipo)) return {error: `${pre}tipo desconocido: ${JSON.stringify(String(p.tipo))}`};
  const campos = CAMPOS[p.tipo];
  const esperadas = ['tipo', 'tick', ...Object.keys(campos)];
  for (const c of esperadas) if (!tieneClave(p, c)) return {error: `${pre}falta el campo "${c}"`};
  for (const c of Object.keys(p)) if (!esperadas.includes(c) && c !== 'ms') return {error: `${pre}campo sobrante "${c}"`};
  if (!Number.isInteger(p.tick) || p.tick < 0 || p.tick > MAX_TICK) return {error: `${pre}"tick" fuera de rango (0-${MAX_TICK})`};
  if (p.tick < previo) return {error: `${pre}"tick" decrece (${p.tick} < ${previo})`};
  const salida = {tipo: p.tipo, tick: p.tick};
  for (const [c, clase] of Object.entries(campos)) {
    const e = errorCampo(clase, c, p[c]);
    if (e) return {error: pre + e};
    salida[c] = copiar(clase, p[c]);
  }
  if (tieneClave(p, 'ms')) {
    if (!fin(p.ms) || p.ms < 0) return {error: `${pre}"ms" debe ser un número finito >= 0`};
    salida.ms = p.ms;
  }
  return {paso: salida};
}

/** Copia con las claves en el orden fijo del contrato, sea cual sea el orden de inserción (no valida). */
function canonico(r) {
  const pasos = (r.pasos ?? []).map((p) => {
    const o = {};
    for (const c of ['tipo', 'tick', ...Object.keys(CAMPOS[p.tipo] ?? {}), 'ms']) if (p[c] !== undefined) o[c] = p[c];
    return o;
  });
  return {version: r.version, escenario: r.escenario, pantalla: {preset: r.pantalla?.preset, escalaGui: r.pantalla?.escalaGui}, pasos};
}

/** Cadena canónica del recorrido (claves en orden fijo, sangría 2, `\n` final). */
export function serializarRecorrido(r) {
  return `${JSON.stringify(canonico(r), null, 2)}\n`;
}

/** Tamaño exacto en bytes UTF-8 de `serializarRecorrido(r)`. */
export function bytesRecorrido(r) {
  return new TextEncoder().encode(serializarRecorrido(r)).length;
}

const RAIZ = ['version', 'escenario', 'pantalla', 'pasos'];

/** Valida un objeto. No muta la entrada: `recorrido` es una copia con las claves en orden canónico. */
export function validarRecorrido(o) {
  const mal = (error) => ({ok: false, error});
  if (!esObjeto(o)) return mal('recorrido inválido');
  const claves = Object.keys(o);
  if (claves.length !== RAIZ.length || !RAIZ.every((c) => tieneClave(o, c))) return mal('recorrido inválido');
  if (o.version !== VERSION) return mal(`versión de recorrido no soportada: ${typeof o.version === 'string' ? JSON.stringify(o.version) : String(o.version)}`);
  if (typeof o.escenario !== 'string' || o.escenario.length < 1 || o.escenario.length > 128 || !/^[A-Za-z0-9_-]+$/.test(o.escenario)) return mal('escenario inválido');
  const pa = o.pantalla;
  if (!esObjeto(pa) || Object.keys(pa).length !== 2 || !tieneClave(pa, 'preset') || !tieneClave(pa, 'escalaGui')
    || typeof pa.preset !== 'string' || !tieneClave(PRESETS, pa.preset)
    || !Number.isInteger(pa.escalaGui) || pa.escalaGui < 1 || pa.escalaGui > 4) return mal('pantalla inválida');
  if (!Array.isArray(o.pasos)) return mal('"pasos" debe ser un array');
  if (o.pasos.length > MAX_PASOS) return mal(`el recorrido supera ${MAX_PASOS} pasos`);
  const pasos = [];
  let previo = 0;
  for (let n = 0; n < o.pasos.length; n++) {
    const r = validarPaso(o.pasos[n], n, previo);
    if (r.error) return mal(r.error);
    pasos.push(r.paso);
    previo = r.paso.tick;
  }
  const recorrido = {version: VERSION, escenario: o.escenario, pantalla: {preset: pa.preset, escalaGui: pa.escalaGui}, pasos};
  // Tamaño sobre la forma canónica con sangría (lo que descarga la grabadora). Un paso sin `tipo` da "tipo desconocido" (decisión del coordinador).
  if (bytesRecorrido(recorrido) > MAX_BYTES) return mal('el archivo supera 1 MiB');
  return {ok: true, recorrido};
}

/** Parsea y valida un texto; el tamaño en bytes UTF-8 se mira antes de `JSON.parse`. */
export function parsearRecorrido(texto) {
  if (new TextEncoder().encode(String(texto)).length > MAX_BYTES) return {ok: false, error: 'el archivo supera 1 MiB'};
  let o;
  try { o = JSON.parse(texto); } catch { return {ok: false, error: 'JSON inválido'}; }
  return validarRecorrido(o);
}
