// Limpieza común de rutas absolutas en mensajes (catálogo, lanzador y revisor). Solo Node.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {rutaExterna} from './rutas.mjs';

const RAIZ = (() => {
  let d = path.dirname(fileURLToPath(import.meta.url));
  while (!fs.existsSync(path.join(d, 'package.json')) && path.dirname(d) !== d) d = path.dirname(d);
  return d;
})();

// El home puede ser un enlace (`/home/x` -> `/var/home/x`): los mensajes del sistema traen la ruta resuelta.
const realHome = () => { try { return fs.realpathSync(os.homedir()); } catch { return os.homedir(); } };

/**
 * Quita rutas absolutas de un mensaje (URL `file://`, raíz externa, raíz del proyecto, directorio de trabajo y home).
 * Con `generico`, cualquier otra ruta absoluta que quede se sustituye por `<ruta>/<último segmento>`.
 */
export function sinRutas(mensaje, {generico = false} = {}) {
  let m = String(mensaje).replace(/file:\/\/[^\s'"`()<>]*/g, '<archivo>');
  const sustituciones = [[rutaExterna(''), '<raíz externa>'], [RAIZ, '.'], [process.cwd(), '.'], [os.homedir(), '~'], [realHome(), '~']];
  // Solo en el límite de un segmento (`/home/ana` no toca `/home/anabel`) y la ruta más larga primero.
  for (const [ruta, marca] of sustituciones.map(([r, x]) => [r.replace(/[\\/]+$/, ''), x]).sort((a, b) => b[0].length - a[0].length)) {
    if (ruta.length > 1) m = m.replace(new RegExp(`${ruta.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=[\\\\/]|$|[^\\p{L}\\p{N}_.@+-])`, 'gu'), () => marca);
  }
  // Los mensajes del proceso hijo pueden usar otra unidad o una carpeta compartida.
  // La marca de una raíz conocida ya la sustituyó el bucle anterior.
  if (generico) {
    m = m.replace(/(?<![\p{L}\p{N}_.~-])(?:[A-Za-z]:[\\/]|\\\\|~\\)(?:[^\\/:*?"'<>|\r\n]+[\\/])*([^\\/:*?"'<>|\s,;)]*)/gu, '<ruta>/$1');
  }
  // Una ruta sigue a una marca (`<raíz externa>/x/y`) o ya está sustituida: no se toca. Los directorios pueden llevar
  // espacios internos ("Mis packs/..."); el último segmento no (no hay forma de saber dónde acaba la ruta en el texto).
  const SEG = '[\\p{L}\\p{N}_.@+-]+';
  // Los nombres bajo el home (`~/Diseño/a.json`) también delatan al usuario: en modo genérico solo queda el último segmento.
  if (generico) m = m.replace(new RegExp(`(?<![\\p{L}\\p{N}_.])~\\/(?:${SEG}(?: ${SEG})*\\/)*${SEG}`, 'gu'), (p) => `<ruta>/${p.slice(p.lastIndexOf('/') + 1)}`);
  if (generico) m = m.replace(new RegExp(`(?<![\\p{L}\\p{N}_<>~.\\-)/])\\/(?:${SEG}(?: ${SEG})*\\/)*${SEG}`, 'gu'), (p) => `<ruta>/${p.slice(p.lastIndexOf('/') + 1)}`);
  return m;
}
