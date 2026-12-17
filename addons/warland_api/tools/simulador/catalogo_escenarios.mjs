// Catálogo de escenarios: qué hay, qué interfaces cubre cada uno y qué interfaces del registro real quedan sin escenario.
// Solo Node. Cada módulo se importa con `?v=<mtimeMs>`: un archivo editado se relee, pero el proceso que importa
// conserva en memoria cada versión ya importada (no hay forma de descargar un módulo ESM).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL, fileURLToPath} from 'node:url';
import {listarEscenarios, validarEscenario} from './escenario.mjs';
import {loadRegistry} from '../router/registry.mjs';
import {REGISTRY_PATH} from '../router/cli.mjs';
import {rutaExterna} from './rutas.mjs';
import {sinRutas} from './sin_rutas.mjs';

// Resuelto desde la ubicación del módulo, no desde `process.cwd()`: el lanzador puede arrancar desde otro directorio.
// Sube hasta el primer directorio con `package.json` (también si el módulo corre desde una copia compilada, como `.test/`).
const RAIZ = (() => {
  let d = path.dirname(fileURLToPath(import.meta.url));
  while (!fs.existsSync(path.join(d, 'package.json')) && path.dirname(d) !== d) d = path.dirname(d);
  return d;
})();
const DIR_POR_DEFECTO = path.join(RAIZ, 'tools/simulador/escenarios');

export {sinRutas};

function interfacesDe(escenario) {
  const salida = [];
  if (escenario && Array.isArray(escenario.interfaces)) salida.push(...escenario.interfaces.filter((i) => typeof i === 'string'));
  const consumidores = escenario && escenario.rutas && Array.isArray(escenario.rutas.consumidores) ? escenario.rutas.consumidores : [];
  for (const c of consumidores) {
    if (!c || typeof c !== 'object' || typeof c.addonId !== 'string' || !Array.isArray(c.interfaces)) continue;
    for (const i of c.interfaces) if (i && typeof i.interfaceId === 'string') salida.push(`${c.addonId}/${i.interfaceId}`);
  }
  return [...new Set(salida)];
}

/** @returns {Promise<Array<{nombre: string, descripcion?: string, interfaces: string[], error?: string}>>} */
export async function describirEscenarios({dir = DIR_POR_DEFECTO} = {}) {
  const resultado = [];
  for (const nombre of listarEscenarios({dir})) {
    const archivo = path.resolve(dir, `${nombre}.mjs`);
    let escenario;
    try {
      const url = `${pathToFileURL(archivo).href}?v=${fs.statSync(archivo).mtimeMs}`;
      escenario = (await import(url)).default;
    } catch (e) {
      resultado.push({nombre, interfaces: [], error: sinRutas(e && e.message ? e.message : e, {generico: true})});
      continue;
    }
    const entrada = {nombre, interfaces: interfacesDe(escenario)};
    if (escenario && typeof escenario.descripcion === 'string') entrada.descripcion = escenario.descripcion;
    try {
      validarEscenario(escenario, `${nombre}.mjs`);
    } catch (e) {
      entrada.error = sinRutas(e.message, {generico: true});
    }
    resultado.push(entrada);
  }
  return resultado;
}

/** @returns {Promise<{escenarios: object[], sinEscenario: Array<{addonId: string, interfaceId: string}>}>} */
export async function catalogo({dir, registro} = {}) {
  const escenarios = await describirEscenarios(dir ? {dir} : {});
  const reg = registro ?? loadRegistry(path.join(RAIZ, REGISTRY_PATH));
  const cubiertas = new Set(escenarios.flatMap((e) => e.interfaces));
  const sinEscenario = [];
  for (const c of reg.consumers) {
    for (const i of c.interfaces) if (!cubiertas.has(`${c.addonId}/${i.interfaceId}`)) sinEscenario.push({addonId: c.addonId, interfaceId: i.interfaceId});
  }
  sinEscenario.sort((a, b) => a.addonId.localeCompare(b.addonId) || a.interfaceId.localeCompare(b.interfaceId));
  return {escenarios, sinEscenario};
}
