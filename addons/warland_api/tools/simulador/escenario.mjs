// Carga y validación de escenarios (solo Node: valida rutas en disco).
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {registrarCamposIgnorados} from './arranque.js';
import {PRESETS} from './render/pantalla.js';
import {validateRegistry} from '../router/registry.mjs';
import {ID_PATTERN} from '../common/ids.mjs';

const DIR_POR_DEFECTO = path.resolve('tools/simulador/escenarios');

function esDirectorio(p) {
  try { return fs.statSync(p).isDirectory(); } catch { return false; }
}

/** Lanza Error con el campo y el archivo si el escenario no es válido; registra avisos de campos ignorados. */
export function validarEscenario(obj, origen) {
  const donde = origen ? ` (${origen})` : '';
  const nombre = obj && typeof obj.nombre === 'string' && obj.nombre ? obj.nombre : undefined;
  const pref = `Escenario ${nombre ?? '(sin nombre)'}${donde}`;
  if (!obj || typeof obj !== 'object') throw new Error(`${pref}: el escenario debe ser un objeto`);
  if (!nombre) throw new Error(`${pref}: nombre es obligatorio (texto)`);
  if (!obj.jugador || typeof obj.jugador !== 'object') throw new Error(`${pref}: jugador es obligatorio ({id, name, dimension})`);
  if (typeof obj.jugador.id !== 'string' || !obj.jugador.id) throw new Error(`${pref}: jugador.id es obligatorio (texto)`);
  if (typeof obj.abrir !== 'function') throw new Error(`${pref}: abrir es obligatorio (función)`);
  if (obj.arranque !== undefined && typeof obj.arranque !== 'function') throw new Error(`${pref}: arranque debe ser una función`);
  if (obj.addon !== undefined) {
    if (obj.addon === null || typeof obj.addon !== 'object') throw new Error(`${pref}: addon debe ser un objeto {scripts, rp?}`);
    const {scripts, rp} = obj.addon;
    if (typeof scripts !== 'string' || !scripts) throw new Error(`${pref}: addon.scripts es obligatorio cuando hay addon (texto)`);
    if (!esDirectorio(scripts)) {
      throw new Error(`${pref}: addon.scripts no existe: ${scripts}. Compila el addon (p. ej. su build.py) antes de simular.`);
    }
    if (rp !== undefined) {
      if (typeof rp !== 'string' || !rp) throw new Error(`${pref}: addon.rp debe ser una ruta (texto)`);
      if (!esDirectorio(rp)) throw new Error(`${pref}: addon.rp no existe: ${rp}. Compila el addon (p. ej. su build.py) antes de simular.`);
    }
  }
  validarInterfaces(obj, pref);
  validarPantallaYRutas(obj, pref);
  registrarCamposIgnorados(obj);
}

const esObjeto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

function validarInterfaces(obj, pref) {
  if (obj.interfaces === undefined) return;
  const ok = Array.isArray(obj.interfaces) && obj.interfaces.every((i) => {
    if (typeof i !== 'string') return false;
    const partes = i.split('/');
    return partes.length === 2 && partes.every((p) => ID_PATTERN.test(p));
  });
  if (!ok) throw new Error(`${pref}: interfaces debe ser una lista de '<addonId>/<interfaceId>' (ids en minúsculas, dígitos y _): ${JSON.stringify(obj.interfaces)}`);
}

function validarPantallaYRutas(obj, pref) {
  if (obj.pantalla !== undefined) {
    const p = obj.pantalla;
    if (!esObjeto(p)) throw new Error(`${pref}: pantalla debe ser un objeto {preset?, escalaGui?}`);
    if (p.preset !== undefined && !(typeof p.preset === 'string' && Object.hasOwn(PRESETS, p.preset))) {
      throw new Error(`${pref}: pantalla.preset desconocido: ${JSON.stringify(p.preset)} (disponibles: ${Object.keys(PRESETS).join(', ')})`);
    }
    if (p.escalaGui !== undefined && !(Number.isInteger(p.escalaGui) && p.escalaGui >= 1 && p.escalaGui <= 4)) {
      throw new Error(`${pref}: pantalla.escalaGui no válida: ${JSON.stringify(p.escalaGui)} (entero de 1 a 4)`);
    }
  }
  if (obj.rutas !== undefined) {
    const r = obj.rutas;
    if (!esObjeto(r)) throw new Error(`${pref}: rutas debe ser un objeto {consumidores?, rp?}`);
    if (r.consumidores !== undefined && !(Array.isArray(r.consumidores) && r.consumidores.every(esObjeto))) {
      throw new Error(`${pref}: rutas.consumidores debe ser una lista de consumidores (como en registro/consumidores.json)`);
    }
    if (r.rp !== undefined && !(esObjeto(r.rp) && Object.values(r.rp).every((v) => typeof v === 'string' && v))) {
      throw new Error(`${pref}: rutas.rp debe ser un objeto addonId → ruta (texto)`);
    }
  }
}

/** `registro` con los consumidores de `escenario.rutas.consumidores` añadidos al final, validado. */
export function registroEfectivo({registro, escenario}) {
  const extra = (escenario && escenario.rutas && escenario.rutas.consumidores) || [];
  if (!extra.length) return registro;
  try {
    return validateRegistry({...registro, consumers: [...registro.consumers, ...extra]});
  } catch (e) {
    throw new Error(`Escenario ${(escenario && escenario.nombre) || '(sin nombre)'}: rutas.consumidores: ${e.message}`);
  }
}

export function listarEscenarios({dir = DIR_POR_DEFECTO} = {}) {
  let archivos;
  try { archivos = fs.readdirSync(dir); } catch { return []; }
  return archivos.filter((f) => f.endsWith('.mjs') && !f.startsWith('_')).map((f) => f.slice(0, -4)).sort();
}

export async function cargarEscenario(nombre, {dir = DIR_POR_DEFECTO} = {}) {
  const disponibles = listarEscenarios({dir});
  const ok = typeof nombre === 'string' && /^[A-Za-z0-9_-]+$/.test(nombre) && disponibles.includes(nombre);
  if (!ok) {
    throw new Error(`Escenario "${nombre}" no existe en ${dir}. Disponibles: ${disponibles.length ? disponibles.join(', ') : '(ninguno)'}`);
  }
  const archivo = path.resolve(dir, `${nombre}.mjs`);
  const mod = await import(pathToFileURL(archivo).href);
  const escenario = mod.default;
  validarEscenario(escenario, archivo);
  return escenario;
}

/** Entorno de ejecución en Node para `ejecutarEscenario` (rutas resueltas contra cwd). */
export function crearEntornoNode(escenario, {raiz = process.cwd()} = {}) {
  const dir = (p) => `${pathToFileURL(path.resolve(raiz, p)).href}`;
  return {
    importar: (url) => import(url),
    urlWlui: dir('addon/behavior_packs/scripts'),
    urlSim: dir('tools/simulador'),
    urlAddon: escenario && escenario.addon ? pathToFileURL(path.resolve(escenario.addon.scripts)).href : undefined,
  };
}
