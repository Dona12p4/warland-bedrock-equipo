// Packs de un mundo, del registro efectivo y behavior pack asociado. Solo lectura.
import fs from 'node:fs';
import path from 'node:path';
import {parsearJsonBedrock} from './json_bedrock.js';
import {sinRutas} from '../sin_rutas.mjs';
import {rpsDelEscenario} from '../render/recursos.mjs';

export const SUPUESTO_ORDEN_MUNDO = 'orden de packs: el primero de world_resource_packs.json tiene la prioridad más alta';

function leerManifiesto(dir) {
  try { return parsearJsonBedrock(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'), 'manifest.json'); } catch { return undefined; }
}

/** Subdirectorios de `dir`, incluidos los enlaces simbólicos a directorios (un enlace roto no es un directorio: se anota en `rotos`, sin lanzar). */
function subdirs(dir, rotos) {
  try {
    return fs.readdirSync(dir, {withFileTypes: true}).filter((e) => {
      if (e.isDirectory()) return true;
      if (!e.isSymbolicLink()) return false;
      try { return fs.statSync(path.join(dir, e.name)).isDirectory(); } catch { rotos?.push(`${path.basename(dir)}/${e.name}`); return false; }
    }).map((e) => path.join(dir, e.name)).sort();
  } catch { return []; }
}

const real = (p) => { try { return fs.realpathSync(p); } catch { return path.resolve(p); } };

const mismaVersion = (a, b) => Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => x === b[i]);

/** Packs de recursos activos de un mundo, en el orden de `world_resource_packs.json`. */
export function packsDelMundo(dirMundo) {
  const avisos = [];
  const archivo = path.join(dirMundo, 'world_resource_packs.json');
  let lista;
  try { lista = parsearJsonBedrock(fs.readFileSync(archivo, 'utf8'), 'world_resource_packs.json'); } catch (e) {
    if (e && e.code === 'ENOENT') return {packs: [], avisos};
    return {packs: [], avisos: [sinRutas(`world_resource_packs.json: ${e.message}`, {generico: true})]};
  }
  if (!Array.isArray(lista)) return {packs: [], avisos: ['world_resource_packs.json: se esperaba una lista']};
  const servidor = path.dirname(path.dirname(dirMundo));
  const rotos = [];
  const candidatos = [path.join(dirMundo, 'resource_packs'), path.join(servidor, 'resource_packs'), path.join(servidor, 'development_resource_packs')]
    .flatMap((d) => subdirs(d, rotos))
    .map((dir) => ({dir, m: leerManifiesto(dir)}))
    .filter((c) => c.m && c.m.header && typeof c.m.header.uuid === 'string');
  for (const r of [...new Set(rotos)]) avisos.push(`enlace roto en los packs de recursos: ${r} (apunta a un directorio que no existe)`);
  const packs = [];
  for (const e of lista) {
    const uuid = e && typeof e.pack_id === 'string' ? e.pack_id.toLowerCase() : undefined;
    if (!uuid) { avisos.push('world_resource_packs.json: entrada sin pack_id'); continue; }
    const deUuid = candidatos.filter((c) => c.m.header.uuid.toLowerCase() === uuid);
    const exacto = deUuid.find((c) => mismaVersion(c.m.header.version, e.version));
    const elegido = exacto ?? deUuid[0];
    if (!elegido) { avisos.push(`pack ${e.pack_id}: no encontrado en el mundo ni en el servidor`); continue; }
    if (!exacto) {
      avisos.push(`pack ${e.pack_id}: versión ${JSON.stringify(e.version)} no encontrada; se usa ${JSON.stringify(elegido.m.header.version)}`);
    }
    const h = elegido.m.header;
    packs.push({dir: elegido.dir, uuid: h.uuid, version: h.version, nombre: typeof h.name === 'string' && h.name ? h.name : path.basename(elegido.dir)});
  }
  return {packs, avisos};
}

/** RP del registro efectivo (con los overrides de `WARLAND_SIM_RP_OVERRIDES`, que `rpsDelEscenario` ya aplica). */
export function packsDelRegistro({router = {}} = {}) {
  const {rps} = rpsDelEscenario({escenario: undefined, router});
  return Object.entries(rps).filter(([, dir]) => dir).map(([addonId, dir]) => ({dir, nombre: addonId}));
}

/** BP hermano de un RP: directorio (hermano o hijo inmediato de un hermano) cuyo manifiesto depende del `uuidRp`. */
export function bpDelPack(dirRp, uuidRp, {dirMundo} = {}) {
  const raiz = path.resolve(dirRp);
  let uuid = uuidRp;
  if (!uuid) {
    const m = leerManifiesto(raiz);
    uuid = m && m.header && m.header.uuid;
  }
  if (typeof uuid !== 'string') return undefined;
  const buscado = uuid.toLowerCase();
  const realRaiz = real(raiz);
  const hermanos = subdirs(path.dirname(raiz)).filter((d) => real(d) !== realRaiz);
  for (const d of hermanos.flatMap((h) => [h, ...subdirs(h)])) {
    const m = leerManifiesto(d);
    if (!m || !Array.isArray(m.dependencies)) continue;
    if (Array.isArray(m.modules) && m.modules.some((x) => x && x.type === 'resources')) continue;
    if (m.dependencies.some((x) => x && typeof x.uuid === 'string' && x.uuid.toLowerCase() === buscado)) return d;
  }
  return dirMundo ? bpDelMundo(dirMundo, buscado) : undefined;
}

const dependeDe = (m, uuid) => Boolean(m) && Array.isArray(m.dependencies)
  && !(Array.isArray(m.modules) && m.modules.some((x) => x && x.type === 'resources'))
  && m.dependencies.some((x) => x && typeof x.uuid === 'string' && x.uuid.toLowerCase() === uuid);

/** BP de un mundo que depende del RP `uuid`: primero los de `world_behavior_packs.json` (en su orden), luego el resto de los behavior packs del mundo y del servidor. */
function bpDelMundo(dirMundo, uuid) {
  const servidor = path.dirname(path.dirname(dirMundo));
  const candidatos = [path.join(dirMundo, 'behavior_packs'), path.join(servidor, 'behavior_packs'), path.join(servidor, 'development_behavior_packs')]
    .flatMap((d) => subdirs(d))
    .map((dir) => ({dir, m: leerManifiesto(dir)}))
    .filter((c) => c.m && c.m.header && typeof c.m.header.uuid === 'string');
  let orden = [];
  try {
    const l = parsearJsonBedrock(fs.readFileSync(path.join(dirMundo, 'world_behavior_packs.json'), 'utf8'), 'world_behavior_packs.json');
    if (Array.isArray(l)) orden = l.map((e) => (e && typeof e.pack_id === 'string' ? e.pack_id.toLowerCase() : undefined)).filter(Boolean);
  } catch { /* sin lista de BP del mundo */ }
  const rango = (c) => { const i = orden.indexOf(c.m.header.uuid.toLowerCase()); return i < 0 ? orden.length : i; };
  const elegido = candidatos.filter((c) => dependeDe(c.m, uuid)).sort((a, b) => rango(a) - rango(b))[0];
  return elegido && elegido.dir;
}
