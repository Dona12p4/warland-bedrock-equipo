// Utilidades de Node para --perfil en recorrido y regresion (el perfilador compartido con la página vive en perfilador.js).
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {parsearRepeticiones} from './perfilador.js';
import {sinRutas} from '../sin_rutas.mjs';

export const entornoPerfil = ({hermetico, vanilla, preset}) => ({node: process.version, plataforma: process.platform, hermetico, vanilla, pantalla: {preset}});

// Ruta resuelta aunque no exista: realpath del ancestro existente más profundo + los segmentos que faltan.
function resuelta(p) {
  let r = path.resolve(p); const resto = [];
  for (;;) {
    try { r = fs.realpathSync(r); break; } catch { const up = path.dirname(r); if (up === r) break; resto.unshift(path.basename(r)); r = up; }
  }
  return path.join(r, ...resto);
}

/** Valida las opciones de perfilado antes de ejecutar nada; devuelve N (repeticiones) o lanza. */
export function validarOpcionesPerfil({perfil, repeticiones, aprobar = false, entrada}) {
  if (perfil === undefined) {
    if (repeticiones !== undefined) throw new Error('--repeticiones necesita --perfil');
    return 1;
  }
  if (aprobar) throw new Error('--aprobar no se combina con --perfil');
  if (fs.lstatSync(perfil, {throwIfNoEntry: false})?.isSymbolicLink()) {
    try { fs.realpathSync(perfil); } catch { throw new Error('--perfil no puede ser un enlace roto'); }
  }
  const destinos = [path.resolve(perfil), resuelta(perfil)];
  if (destinos.some((d) => d.split(path.sep).includes('bueno'))) throw new Error('--perfil no puede escribir bajo bueno/');
  if (entrada !== undefined && destinos.some((d) => d === path.resolve(entrada) || d === resuelta(entrada))) throw new Error('--perfil no puede ser el archivo del recorrido');
  return parsearRepeticiones(repeticiones);
}

/** Relanza `node args` y devuelve {valor} (última línea no vacía de stdout como JSON) o {fallo} sin rutas. */
export function relanzar(args, opciones = {}) {
  const r = spawnSync(process.execPath, args, {encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 120000, ...opciones});
  const limpio = (m) => sinRutas(m, {generico: true});
  if (r.error) return {fallo: limpio(r.error.message)};
  if (r.status !== 0) return {fallo: limpio(`salida ${r.status}${r.stderr?.trim() ? `: ${r.stderr.trim().split('\n').pop()}` : ''}`)};
  const ultima = r.stdout.split('\n').filter((l) => l.trim()).pop();
  let valor;
  try { valor = JSON.parse(ultima); } catch { return {fallo: 'salida inválida'}; }
  if (!valor || typeof valor !== 'object' || !valor.traza || !valor.perfil?.ejecucion) return {fallo: 'salida inválida'};
  return {valor};
}
