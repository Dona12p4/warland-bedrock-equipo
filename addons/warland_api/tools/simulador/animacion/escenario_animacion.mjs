// Escenarios de animación: archivos `.mjs` con `export default` (solo datos) en `escenarios_animacion/`.
// Viven aparte de `escenarios/` para que el catálogo de menús no los marque como error (no tienen `jugador` ni `abrir`).
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {MAX_TICKS, MAX_CLIENTES} from './linea_tiempo.js';
import {validarBloqueScript} from './bloque_script.mjs';
import {PERFIL_JUEGO} from '../dibujo/perfil_juego.js';

export const DIR_ESCENARIOS_ANIMACION = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'escenarios_animacion');
export const MAX_CAPTURAS = 40;

const CAMPOS = ['criatura', 'vista', 'supuestos', 'consultas', 'propiedades', 'variables', 'variante', 'observar', 'eventos', 'hastaTick', 'clientes', 'capturas', 'fuentes', 'script', 'calidad', 'luz', 'fondo'];
const esObjeto = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const texto = (x) => typeof x === 'string' && x.trim() !== '';
const escalar = (x) => ['number', 'string', 'boolean'].includes(typeof x) && (typeof x !== 'number' || Number.isFinite(x));

/** Mensaje de error de `calidad` (o undefined si es válida). */
export const errorCalidad = (c) => (c === 'basica' || c === 'juego' ? undefined : "se esperaba 'basica' o 'juego'");
/** Mensaje de error de `luz`: 'dia', 'noche', 'cueva' o un entero 0..15 (o undefined si es válida). */
export const errorLuz = (l) => ((typeof l === 'string' && Object.hasOwn(PERFIL_JUEGO.NIVELES, l)) || (Number.isInteger(l) && l >= 0 && l <= 15)
  ? undefined : "se esperaba 'dia', 'noche', 'cueva' o un entero entre 0 y 15");
/** Mensaje de error de `fondo`: 'cielo', 'transparente' o [r,g,b,a] con cada valor entre 0 y 255 (o undefined si es válido). */
export const errorFondo = (f) => (f === 'cielo' || f === 'transparente'
  || (Array.isArray(f) && f.length === 4 && f.every((n) => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 255))
  ? undefined : "se esperaba 'cielo', 'transparente' o [r, g, b, a] con valores entre 0 y 255");

/**
 * Valida la forma del escenario y lanza `Error` con el campo y el archivo. Devuelve los avisos (campos desconocidos).
 * El contenido de `supuestos`, `eventos` y `clientes` lo valida el motor (con los mismos mensajes que verá la traza).
 */
export function validarEscenarioAnimacion(obj, origen = 'escenario') {
  const mal = (m) => { throw new Error(`${origen}: ${m}`); };
  if (!esObjeto(obj)) mal('se esperaba un objeto');
  if (!texto(obj.nombre) || !/^[A-Za-z0-9_-]+$/.test(obj.nombre)) mal("nombre: se esperaba un texto con letras, cifras, '_' o '-'");
  if (obj.descripcion !== undefined && typeof obj.descripcion !== 'string') mal('descripcion: se esperaba un texto');
  const a = obj.animacion;
  if (!esObjeto(a)) mal('animacion: se esperaba un objeto');
  const avisos = [];
  for (const k of Object.keys(a)) if (!CAMPOS.includes(k)) avisos.push(`${origen}: campo desconocido en animacion: ${k} (se ignora)`);
  if (!esObjeto(a.criatura) || !texto(a.criatura.id)) mal('animacion.criatura.id: se esperaba un texto');
  if (a.criatura.pack !== undefined && !texto(a.criatura.pack)) mal('animacion.criatura.pack: se esperaba un texto');
  if (a.vista !== undefined && a.vista !== 'tercera' && a.vista !== 'primera' && a.vista !== 'mano') mal("animacion.vista: 'tercera', 'primera' o 'mano'");
  for (const campo of ['supuestos', 'consultas', 'propiedades', 'variables']) {
    if (a[campo] !== undefined && !esObjeto(a[campo])) mal(`animacion.${campo}: se esperaba un objeto`);
  }
  for (const campo of ['consultas', 'propiedades', 'variables']) {
    for (const [k, v] of Object.entries(a[campo] ?? {})) if (!escalar(v)) mal(`animacion.${campo}.${k}: se esperaba un número, texto o booleano`);
  }
  for (const [campo, error] of [['calidad', errorCalidad], ['luz', errorLuz], ['fondo', errorFondo]]) {
    const m = a[campo] !== undefined ? error(a[campo]) : undefined;
    if (m) mal(`animacion.${campo}: ${m} (recibido ${JSON.stringify(a[campo])})`);
  }
  if (a.variante !== undefined && !Number.isInteger(a.variante)) mal('animacion.variante: se esperaba un entero');
  if (a.script !== undefined) {
    avisos.push(...validarBloqueScript(a.script, `${origen}: animacion`));
  }
  // Con `script`, `hastaTick` es opcional y vale `script.ticks`.
  if (a.script === undefined || a.hastaTick !== undefined) {
    if (!Number.isInteger(a.hastaTick) || a.hastaTick < 1 || a.hastaTick > MAX_TICKS) mal(`animacion.hastaTick: se esperaba un entero entre 1 y ${MAX_TICKS} (recibido ${JSON.stringify(a.hastaTick)})`);
  }
  const hasta = a.hastaTick ?? a.script?.ticks;
  if (a.observar !== undefined && (!Array.isArray(a.observar) || a.observar.length > 50 || a.observar.some((x) => typeof x !== 'string'))) mal('animacion.observar: se esperaba una lista de hasta 50 expresiones');
  if (a.eventos !== undefined && !Array.isArray(a.eventos)) mal('animacion.eventos: se esperaba una lista');
  if (a.clientes !== undefined && (!Array.isArray(a.clientes) || a.clientes.length < 1 || a.clientes.length > MAX_CLIENTES)) mal(`animacion.clientes: se esperaba una lista de 1 a ${MAX_CLIENTES}`);
  if (a.capturas !== undefined) {
    if (!Array.isArray(a.capturas) || a.capturas.length > MAX_CAPTURAS) mal(`animacion.capturas: se esperaba una lista de hasta ${MAX_CAPTURAS}`);
    a.capturas.forEach((c, i) => {
      if (!esObjeto(c)) mal(`animacion.capturas[${i}]: se esperaba un objeto`);
      const tiene = [c.tick, c.t_s].filter((x) => x !== undefined).length;
      if (tiene !== 1) mal(`animacion.capturas[${i}]: se esperaba exactamente uno de 'tick' o 't_s'`);
      if (c.tick !== undefined && (!Number.isInteger(c.tick) || c.tick < 0 || c.tick > hasta)) mal(`animacion.capturas[${i}].tick: se esperaba un entero entre 0 y hastaTick`);
      if (c.t_s !== undefined && (typeof c.t_s !== 'number' || !Number.isFinite(c.t_s) || c.t_s < 0 || c.t_s > hasta / 20)) mal(`animacion.capturas[${i}].t_s: se esperaba un número entre 0 y hastaTick/20`);
      if (c.cliente !== undefined && !texto(c.cliente)) mal(`animacion.capturas[${i}].cliente: se esperaba un texto`);
    });
  }
  if (a.fuentes !== undefined) {
    if (!esObjeto(a.fuentes)) mal('animacion.fuentes: se esperaba un objeto');
    if (a.fuentes.mundo !== undefined && !texto(a.fuentes.mundo)) mal('animacion.fuentes.mundo: se esperaba un texto');
    if (a.fuentes.packs !== undefined && (!Array.isArray(a.fuentes.packs) || a.fuentes.packs.some((p) => !texto(p)))) mal('animacion.fuentes.packs: se esperaba una lista de textos');
  }
  return avisos;
}

/** Solo datos: sin funciones, símbolos, accesores ni objetos con prototipo propio; profundidad y tamaño acotados. Lanza `Error`. */
export function comprobarSoloDatos(valor, origen = 'escenario') {
  let nodos = 0;
  const rec = (v, ruta, prof) => {
    if (++nodos > 200000) throw new Error(`${origen}: el escenario es demasiado grande`);
    if (prof > 40) throw new Error(`${origen}: ${ruta}: demasiado anidado`);
    if (v === null || v === undefined || ['string', 'boolean'].includes(typeof v)) return;
    if (typeof v === 'number') { if (!Number.isFinite(v)) throw new Error(`${origen}: ${ruta}: número no finito`); return; }
    if (Array.isArray(v)) { v.forEach((x, i) => rec(x, `${ruta}[${i}]`, prof + 1)); return; }
    if (typeof v === 'object') {
      const proto = Object.getPrototypeOf(v);
      if (proto !== Object.prototype && proto !== null) throw new Error(`${origen}: ${ruta}: se esperaban solo datos (objeto no plano)`);
      for (const [k, d] of Object.entries(Object.getOwnPropertyDescriptors(v))) {
        if (d.get || d.set) throw new Error(`${origen}: ${ruta}.${k}: se esperaban solo datos (accesor)`);
        rec(d.value, `${ruta}.${k}`, prof + 1);
      }
      return;
    }
    throw new Error(`${origen}: ${ruta}: se esperaban solo datos (${typeof v})`);
  };
  rec(valor, 'escenario', 0);
}

/** Importa un archivo de escenario y comprueba: un solo `export default`, solo datos y forma válida. */
async function importarEscenario(archivo, etiqueta, {fresco = false} = {}) {
  let mod;
  let url = pathToFileURL(archivo).href;
  // `fresco`: el servidor relee el archivo si cambió (la caché de módulos de Node no lo haría); la versión va en la URL.
  if (fresco) { try { const st = fs.statSync(archivo); url += `?v=${st.size}-${Math.trunc(st.mtimeMs)}`; } catch { /* import lo dirá */ } }
  try { mod = await import(url); } catch (e) { throw new Error(`${etiqueta}: no se pudo cargar: ${e && e.message ? e.message : e}`); }
  const claves = Object.keys(mod);
  if (claves.length !== 1 || claves[0] !== 'default') throw new Error(`${etiqueta}: se esperaba un único \`export default\` (exporta: ${claves.join(', ') || 'nada'})`);
  const escenario = mod.default;
  comprobarSoloDatos(escenario, etiqueta);
  const avisos = validarEscenarioAnimacion(escenario, etiqueta);
  Object.defineProperty(escenario, 'avisos', {value: avisos, enumerable: false, configurable: true, writable: true});
  return escenario;
}

/** Carga un escenario por ruta de archivo (`.mjs`); los mensajes llevan solo el nombre del archivo. */
export async function cargarEscenarioDeArchivo(ruta) {
  const archivo = path.resolve(String(ruta));
  const etiqueta = path.basename(archivo);
  let st;
  try { st = fs.statSync(archivo); } catch { throw new Error(`Escenario de animación "${etiqueta}" no existe`); }
  if (!st.isFile() || !/\.m?js$/.test(archivo)) throw new Error(`Escenario de animación "${etiqueta}": se esperaba un archivo .mjs`);
  return importarEscenario(archivo, etiqueta);
}

export function listarEscenariosAnimacion({dir = DIR_ESCENARIOS_ANIMACION} = {}) {
  let archivos;
  try { archivos = fs.readdirSync(dir); } catch { return []; }
  return archivos.filter((f) => f.endsWith('.mjs') && !f.startsWith('_')).map((f) => f.slice(0, -4)).sort();
}

/** @returns {Promise<{nombre, descripcion?, animacion: object}>}; los avisos de validación quedan en `escenario.avisos` (no enumerable). */
export async function cargarEscenarioAnimacion(nombre, {dir = DIR_ESCENARIOS_ANIMACION, fresco = false} = {}) {
  const disponibles = listarEscenariosAnimacion({dir});
  if (typeof nombre !== 'string' || !/^[A-Za-z0-9_-]+$/.test(nombre) || !disponibles.includes(nombre)) {
    throw new Error(`Escenario de animación "${nombre}" no existe. Disponibles: ${disponibles.length ? disponibles.join(', ') : '(ninguno)'}`);
  }
  const archivo = path.resolve(dir, `${nombre}.mjs`);
  return importarEscenario(archivo, `${nombre}.mjs`, {fresco});
}

/** Valores por defecto de las propiedades del paquete (la criatura «sin escenario»). */
export function propiedadesPorDefecto(paquete) {
  const out = {};
  const p = paquete?.descripcion?.propiedades;
  if (esObjeto(p)) for (const [k, d] of Object.entries(p)) if (esObjeto(d) && d.defecto !== undefined) out[k] = d.defecto;
  return out;
}

/** Escenario implícito: propiedades por defecto del BP/paquete, variante 0, reposo 40 ticks y capturas en el primero y el último. */
export function escenarioImplicito(paquete) {
  return {
    criatura: {id: paquete.id, pack: paquete.pack},
    propiedades: propiedadesPorDefecto(paquete),
    variante: 0,
    eventos: [],
    hastaTick: 40,
    capturas: [{tick: 0}, {tick: 40}],
  };
}
