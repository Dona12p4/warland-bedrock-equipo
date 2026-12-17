// Del `origen` de un bloque `script` al directorio de scripts del BP y su módulo de entrada. Solo lectura.
import fs from 'node:fs';
import path from 'node:path';
import {parsearJsonBedrock} from '../packs/json_bedrock.js';
import {packsDelMundo, packsDelRegistro, bpDelPack} from '../packs/mundo.mjs';
import {sinRutas} from '../sin_rutas.mjs';

const PISTA = 'compila el addon antes de simular';

function manifiesto(dir) {
  try { return parsearJsonBedrock(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'), 'manifest.json'); } catch { return undefined; }
}
const esDir = (d) => { try { return fs.statSync(d).isDirectory(); } catch { return false; } };
const esArchivo = (f) => { try { return fs.statSync(f).isFile(); } catch { return false; } };
const limpio = (t) => sinRutas(t, {generico: true});

function bpDe(origen, {router, mundoPorDefecto}, avisos) {
  if (typeof origen?.pack === 'string') {
    const dir = path.resolve(origen.pack);
    if (!esDir(dir)) throw new Error('origen.pack: el directorio no existe');
    const m = manifiesto(dir);
    if (m?.modules?.some((x) => x?.type === 'script')) return dir;
    if (m?.modules?.some((x) => x?.type === 'resources')) {
      const bp = bpDelPack(dir, m.header?.uuid);
      if (!bp) throw new Error('origen.pack: es un RP sin BP asociado (ningún BP hermano depende de él)');
      return bp;
    }
    throw new Error('origen.pack: falta el manifiesto o no declara módulo `script` ni `resources`: ' + PISTA);
  }
  if (typeof origen?.mundo === 'string') {
    const dirMundo = path.resolve(origen.mundo);
    if (!esDir(dirMundo)) throw new Error('origen.mundo: el directorio no existe');
    const {packs, avisos: a} = packsDelMundo(dirMundo);
    avisos.push(...a);
    const rp = packs.find((p) => p.nombre === origen.rp || path.basename(p.dir) === origen.rp || p.uuid === origen.rp);
    if (!rp) throw new Error(`origen.rp: "${origen.rp}" no está entre los packs del mundo (${packs.map((p) => p.nombre).join(', ') || 'ninguno'})`);
    const bp = bpDelPack(rp.dir, rp.uuid, {dirMundo});
    if (!bp) throw new Error(`origen.rp: el RP "${origen.rp}" no tiene BP asociado`);
    return bp;
  }
  if (typeof origen?.addon === 'string') {
    const rp = packsDelRegistro({router}).find((p) => p.nombre === origen.addon);
    if (!rp) throw new Error(`origen.addon: "${origen.addon}" no está en el registro de Warland API`);
    const dirMundo = typeof mundoPorDefecto === 'function' ? mundoPorDefecto() : mundoPorDefecto;
    const bp = bpDelPack(rp.dir, undefined, dirMundo ? {dirMundo} : {});
    if (!bp) throw new Error(`origen.addon: el addon "${origen.addon}" no tiene BP asociado`);
    return bp;
  }
  throw new Error('origen: debe ser {pack}, {mundo, rp} o {addon}');
}

/** `{dirScripts, entrada, dirEntidades?, avisos}`; lanza `Error` (sin rutas absolutas) si no hay JavaScript compilado. */
export function resolverScripts(origen, {router = {}, mundoPorDefecto, entrada} = {}) {
  const avisos = [];
  let bp;
  try { bp = bpDe(origen, {router, mundoPorDefecto}, avisos); } catch (e) { throw new Error(limpio(e.message)); }
  const m = manifiesto(bp);
  const mod = m?.modules?.find((x) => x?.type === 'script');
  if (!mod) throw new Error(`el BP no declara un módulo de tipo \`script\` en su manifiesto: ${PISTA}`);
  const entry = typeof mod.entry === 'string' ? mod.entry.replace(/\\/g, '/') : '';
  if (!entry || entry.split('/').includes('..') || path.isAbsolute(entry) || !/\.m?js$/.test(entry)) {
    throw new Error(`el módulo \`script\` del BP no apunta a un archivo JavaScript (entry "${limpio(entry)}"): ${PISTA}`);
  }
  const partes = entry.split('/');
  const raiz = partes.length > 1 ? partes[0] : '';
  const dirScripts = raiz ? path.join(bp, raiz) : bp;
  const rel = partes.slice(raiz ? 1 : 0).join('/');
  if (!esArchivo(path.join(bp, entry))) throw new Error(`falta el archivo de entrada ${entry} (¿solo hay .ts?): ${PISTA}`);
  const dirEntidades = path.join(bp, 'entities');
  return {dirScripts, entrada: entrada ?? rel, ...(esDir(dirEntidades) ? {dirEntidades} : {}), avisos};
}
