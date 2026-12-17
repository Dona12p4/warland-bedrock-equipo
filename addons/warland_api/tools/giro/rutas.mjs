// Rutas de salida seguras del generador de giro. La ventana entre validar y escribir (TOCTOU) se acepta: herramienta local de desarrollo.
import fs from 'node:fs';
import path from 'node:path';
import { INSTALLED_REL } from '../drift.mjs';

const dentro = (base, p) => p === base || p.startsWith(base + path.sep);
// Real-path que sigue symlinks (también colgantes) sin normalizar '..' del destino: cola de segmentos crudos.
function real(p) {
  const { root } = path.parse(p);
  let actual = root, saltos = 0;
  const cola = path.relative(root, p).split(path.sep).filter(Boolean);
  while (cola.length) {
    const seg = cola.shift();
    if (seg === '.') continue;
    if (seg === '..') { actual = path.dirname(actual); continue; }
    const sig = path.join(actual, seg);
    let st;
    try { st = fs.lstatSync(sig); } catch { actual = sig; continue; }
    if (!st.isSymbolicLink()) { actual = sig; continue; }
    if (++saltos > 40) throw new Error('demasiados enlaces simbólicos');
    const destino = fs.readlinkSync(sig);
    if (path.isAbsolute(destino)) actual = path.parse(destino).root;
    cola.unshift(...destino.split(path.sep).filter(x => x !== ''));
  }
  return actual;
}

export function resolverSalida(raiz, rutaRel, id, { fija = false } = {}) {
  if (typeof id !== 'string' || id === '' || /[\\/]/.test(id) || id.includes('..')) throw new Error(`id inválido: "${id}" (vacío, con separador o '..')`);
  if (typeof rutaRel !== 'string' || path.isAbsolute(rutaRel) || rutaRel.split(/[\\/]/).includes('..')) throw new Error(`ruta de salida inválida: "${rutaRel}" (absoluta o con '..')`);
  const base = path.resolve(raiz);
  const dir = path.resolve(base, rutaRel);
  if (!dentro(base, dir)) throw new Error(`la salida cae fuera de la raíz: ${rutaRel}`);
  const realBase = real(base);
  const instalados = [path.join(base, INSTALLED_REL), path.join(realBase, INSTALLED_REL), real(path.join(base, INSTALLED_REL))];
  const salidas = { png: path.join(dir, `${id}.png`), fija: fija ? path.join(dir, `fija_${id}.png`) : null, fragmento: path.join(dir, `${id}.giro.json`) };
  for (const f of [dir, ...Object.values(salidas).filter(Boolean)]) {
    let st = null;
    try { st = fs.lstatSync(f); } catch { /* aún no existe */ }
    if (f !== dir && st?.isSymbolicLink()) throw new Error(`el archivo de salida es un enlace simbólico: ${path.relative(base, f)}`);
    const r = real(f);
    if (!dentro(realBase, r)) throw new Error(`la salida sale de la raíz por un enlace simbólico: ${rutaRel}`);
    if ([f, r].some(x => instalados.some(i => dentro(i, x)))) throw new Error(`la salida cae en un pack instalado (${INSTALLED_REL}): ${rutaRel}`);
  }
  return salidas;
}
