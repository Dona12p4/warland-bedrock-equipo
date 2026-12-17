// Hash de un árbol de archivos (ruta relativa + tamaño + mtime) para probar "no escribe nada".
// Ignora lo que un servidor Bedrock en marcha escribe legítimamente en su mundo (db/, level.dat,
// level.dat_old, levelname.txt); packs y todo lo demás sí entran en el hash.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const ARCHIVOS_DE_MUNDO = new Set(['level.dat', 'level.dat_old', 'levelname.txt']);

/** ¿Es `entrada` (dentro de `dirPadre`) algo que un servidor en marcha reescribe? Solo junto a un mundo (level.dat o db/). */
export function escribeElServidor(dirPadre, entrada) {
  const hayMundo = fs.existsSync(path.join(dirPadre, 'level.dat')) || fs.existsSync(path.join(dirPadre, 'db'));
  if (!hayMundo) return false;
  if (ARCHIVOS_DE_MUNDO.has(entrada.name)) return true;
  return entrada.isDirectory() && entrada.name === 'db';
}

/** ¿`e` (dentro de `d`) es un directorio o un enlace a un directorio? Un enlace roto no lo es. */
function esDirectorio(d, e) {
  if (e.isDirectory()) return true;
  if (!e.isSymbolicLink()) return false;
  try { return fs.statSync(path.join(d, e.name)).isDirectory(); } catch { return false; }
}

/** Sigue los enlaces a directorios (con un conjunto de rutas reales ya visitadas, contra ciclos); el contenido del destino entra en el hash. */
export function hashArbol(dir, {ignorar = [], ausenteVale = false} = {}) {
  const h = crypto.createHash('sha256');
  const visitados = new Set();
  const andar = (d, rel) => {
    const real = fs.realpathSync(d);
    if (visitados.has(real)) return;
    visitados.add(real);
    for (const e of fs.readdirSync(d, {withFileTypes: true}).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))) {
      if (ignorar.includes(e.name) || escribeElServidor(d, e)) continue;
      const p = path.join(d, e.name);
      const r = path.join(rel, e.name);
      if (esDirectorio(d, e)) andar(p, r);
      else {
        let st;
        try { st = fs.statSync(p); } catch { h.update(`${r}\0enlace roto\n`); continue; }
        h.update(`${r}\0${st.size}\0${st.mtimeMs}\n`);
      }
    }
  };
  if (fs.existsSync(dir) || !ausenteVale) andar(dir, ''); // sin `ausenteVale`, un directorio ausente lanza ENOENT
  return h.digest('hex');
}

/** Hash de una lista de rutas (archivos o directorios; las ausentes cuentan como vacías), para probar "no escribe" solo sobre lo que el test lee. */
export function hashRutas(rutas) {
  const h = crypto.createHash('sha256');
  for (const r of [...rutas].sort()) {
    if (!fs.existsSync(r)) { h.update(`${r}\0ausente\n`); continue; }
    if (fs.statSync(r).isDirectory()) h.update(`${r}\0${hashArbol(r)}\n`);
    else { const st = fs.statSync(r); h.update(`${r}\0${st.size}\0${st.mtimeMs}\n`); }
  }
  return h.digest('hex');
}

/**
 * Lo que `abrirFuentes({mundo})` lee de un servidor Bedrock: los packs del mundo (`resource_packs`, `behavior_packs`,
 * `world_*_packs.json`) y los packs del servidor (`resource_packs`, `behavior_packs`, `development_*`). No incluye
 * logs, `db/` ni `level.dat*`, que un servidor en marcha reescribe.
 */
export function rutasDePacksDeServidor(servidor, mundo) {
  const dentro = (dir, filtro) => (fs.existsSync(dir) ? fs.readdirSync(dir).filter(filtro).map((n) => path.join(dir, n)) : []);
  return [
    ...dentro(mundo, (n) => n === 'resource_packs' || n === 'behavior_packs' || /^world_.*_packs\.json$/.test(n)),
    ...dentro(servidor, (n) => n === 'resource_packs' || n === 'behavior_packs' || n.startsWith('development_')),
  ];
}
