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

/**
 * Quita rutas absolutas de un mensaje (URL `file://`, raíz externa, raíz del proyecto, directorio de trabajo y home).
 * Con `generico`, cualquier otra ruta absoluta que quede se sustituye por `<ruta>/<último segmento>`.
 */
export function sinRutas(mensaje, {generico = false} = {}) {
  let m = String(mensaje).replace(/file:\/\/[^\s'"`()<>]*/g, '<archivo>');
  const sustituciones = [[rutaExterna(''), '<raíz externa>'], [RAIZ, '.'], [process.cwd(), '.'], [os.homedir(), '~']];
  for (const [ruta, marca] of sustituciones) {
    const r = ruta.replace(/[\\/]+$/, '');
    if (r.length > 1) m = m.split(r).join(marca);
  }
  // Una ruta sigue a una marca (`<raíz externa>/x/y`) o ya está sustituida: no se toca. Los directorios pueden llevar
  // espacios internos ("Mis packs/..."); el último segmento no (no hay forma de saber dónde acaba la ruta en el texto).
  const SEG = '[\\w.@+-]+';
  if (generico) m = m.replace(new RegExp(`(?<![\\w<>~.\\-)/])\\/(?:${SEG}(?: ${SEG})*\\/)*${SEG}`, 'g'), (p) => `<ruta>/${p.slice(p.lastIndexOf('/') + 1)}`);
  return m;
}
