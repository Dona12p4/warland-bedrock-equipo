// Cliente vanilla de Bedrock (Bedrock on Linux): localizarlo y leer su JSON UI y texturas en memoria.
// Solo lectura: nada se copia ni se escribe. Nunca se usan archivos *.bol-orig.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {leerBrarchive} from './brarchive.js';
import {medirImagen} from './imagen.js';
import {leerAnchosTtf} from './ttf.js';

export const RAIZ_BOL = path.join(os.homedir(), '.var/app/io.github.wyze3306.BedrockOnLinux/data/bedrock-on-linux/games/release');
const VERSION = /^\d+(\.\d+){2,3}$/;

function comparar(a, b) {
  const x = a.split('.').map(Number);
  const y = b.split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] ?? 0) - (y[i] ?? 0);
    if (d) return d;
  }
  return 0;
}

export function localizarCliente({env = process.env, raiz = RAIZ_BOL} = {}) {
  let dirVersion;
  if (env.WARLAND_BEDROCK_VERSION_DIR) {
    dirVersion = path.resolve(env.WARLAND_BEDROCK_VERSION_DIR);
    if (!fs.existsSync(dirVersion)) return {disponible: false, motivo: `WARLAND_BEDROCK_VERSION_DIR no existe: ${dirVersion}`};
  } else {
    let nombres = [];
    try {
      nombres = fs.readdirSync(raiz, {withFileTypes: true}).filter((e) => e.isDirectory() && VERSION.test(e.name)).map((e) => e.name);
    } catch { /* sin raíz */ }
    if (!nombres.length) return {disponible: false, motivo: `cliente vanilla no instalado en ${raiz}`};
    nombres.sort(comparar);
    dirVersion = path.join(raiz, nombres[nombres.length - 1]);
  }
  const rp = path.join(dirVersion, 'data/resource_packs');
  const dirVanillaBase = path.join(rp, 'vanilla_base');
  const dirVanilla = path.join(rp, 'vanilla');
  const archivos = [dirVanillaBase, dirVanilla].map((d) => path.join(d, '__brarchive/ui.brarchive')).filter((f) => fs.existsSync(f));
  if (!archivos.length) return {disponible: false, motivo: `sin ui.brarchive en ${rp}`};
  return {disponible: true, version: path.basename(dirVersion), dirVersion, dirVanilla, dirVanillaBase, archivos};
}

const cacheArchivos = new Map();
/** Archivos corruptos ya vistos: ruta → mensaje (una sola vez por archivo y estado). */
const fallosArchivos = new Map();

/** Avisos de los brarchive de texturas que no se pudieron leer (rutas relativas a la versión del cliente). */
export function avisosArchivosVanilla(cliente) {
  const base = cliente && cliente.dirVersion;
  const salida = [];
  const yaDados = new Set(cliente && cliente.archivos); // los ui.brarchive ya salen en los avisos de cargarUiVanilla
  for (const [ruta, mensaje] of fallosArchivos) {
    if (yaDados.has(ruta)) continue;
    if (base && ruta.startsWith(base + path.sep)) salida.push(`brarchive vanilla ilegible ${path.relative(base, ruta)}: ${mensaje}`);
  }
  return salida;
}

/** Lee un brarchive con caché por (ruta, size, mtimeMs); devuelve {entradas, indice (minúsculas → nombre)}. Un archivo corrupto también se cachea (lanza siempre el mismo error). */
function abrirArchivo(ruta) {
  let st;
  try { st = fs.statSync(ruta); } catch { return undefined; }
  if (!st.isFile()) return undefined;
  const clave = `${st.size}:${st.mtimeMs}`;
  const previo = cacheArchivos.get(ruta);
  if (previo && previo.clave === clave) {
    if (previo.error) throw previo.error;
    return previo.valor;
  }
  let entradas;
  try { entradas = leerBrarchive(new Uint8Array(fs.readFileSync(ruta))); } catch (e) {
    cacheArchivos.set(ruta, {clave, error: e});
    fallosArchivos.set(ruta, e && e.message ? e.message : String(e));
    throw e;
  }
  fallosArchivos.delete(ruta);
  const indice = new Map();
  for (const n of entradas.keys()) indice.set(n.toLowerCase(), n);
  const valor = {entradas, indice};
  cacheArchivos.set(ruta, {clave, valor});
  return valor;
}

export function cargarUiVanilla(cliente) {
  const documentos = [];
  const avisos = [];
  let variablesGlobales = {};
  const decodificador = new TextDecoder();
  for (const archivo of cliente.archivos) {
    let a;
    try { a = abrirArchivo(archivo); } catch (e) { avisos.push(`${path.relative(cliente.dirVersion ?? '', archivo) || archivo}: ${e.message}`); continue; }
    if (!a) continue;
    for (const [nombre, bytes] of a.entradas) {
      if (!nombre.endsWith('.json') || nombre === '_ui_defs.json') continue;
      let json;
      try { json = JSON.parse(decodificador.decode(bytes)); } catch (e) { avisos.push(`${nombre}: JSON inválido (${e.message})`); continue; }
      if (nombre === '_global_variables.json') { variablesGlobales = {...variablesGlobales, ...json}; continue; }
      documentos.push(json);
    }
  }
  return {version: cliente.version, documentos, variablesGlobales, avisos};
}

const TIPOS = {png: 'image/png', jpg: 'image/jpeg'};

export function leerTexturaVanilla(cliente, ruta) {
  const limpia = String(ruta).replace(/\\/g, '/').replace(/^\/+/, '');
  const i = limpia.lastIndexOf('/');
  const dir = i < 0 ? '' : limpia.slice(0, i);
  const base = limpia.slice(i + 1).toLowerCase();
  if (!base || limpia.split('/').includes('..')) return undefined;
  for (const raiz of [cliente.dirVanilla, cliente.dirVanillaBase]) {
    if (!raiz) continue;
    let a;
    try { a = abrirArchivo(path.join(raiz, '__brarchive', `${dir}.brarchive`)); } catch { a = undefined; }
    if (a) {
      for (const ext of ['png', 'jpg']) {
        const nombre = a.indice.get(`${base}.${ext}`);
        if (!nombre) continue;
        const res = {bytes: Buffer.from(a.entradas.get(nombre)), tipo: TIPOS[ext]};
        const json = a.indice.get(`${base}.json`);
        if (json) {
          try { res.nineslice = JSON.parse(new TextDecoder().decode(a.entradas.get(json))); } catch { /* metadato roto */ }
        }
        return res;
      }
    }
    const suelto = buscarSuelto(path.join(raiz, dir), base);
    if (suelto) return suelto;
  }
  return undefined;
}

function buscarSuelto(dir, base) {
  let nombres;
  try { nombres = fs.readdirSync(dir); } catch { return undefined; }
  for (const ext of ['png', 'jpg']) {
    const n = nombres.find((x) => x.toLowerCase() === `${base}.${ext}`);
    if (n) return {bytes: fs.readFileSync(path.join(dir, n)), tipo: TIPOS[ext]};
  }
  return undefined;
}

export function indiceTexturasVanilla(cliente, rutas) {
  const salida = {};
  for (const ruta of rutas) {
    const t = leerTexturaVanilla(cliente, ruta);
    const m = t && medirImagen(new Uint8Array(t.bytes));
    if (m) salida[ruta] = t.nineslice ? {...m, nineslice: t.nineslice} : m;
  }
  return salida;
}

// Rangos de código cuyo avance se envía a la página (latín, puntuación general, símbolos de moneda y algunos más).
const RANGOS_ANCHOS = [[0x20, 0x24f], [0x2010, 0x2044], [0x20a0, 0x20bf], [0x2122, 0x2122], [0x2190, 0x2193]];
const EM_UI = 10; // 1 em de la fuente = 10 unidades de UI (altura de línea base)

function tablaAnchos(bytes) {
  const f = leerAnchosTtf(bytes);
  const porCaracter = {};
  for (const [a, b] of RANGOS_ANCHOS) {
    for (let c = a; c <= b; c++) {
      const av = f.avance(c);
      if (av !== undefined) porCaracter[String.fromCodePoint(c)] = Math.round(av / f.unidadesEm * EM_UI * 1000) / 1000;
    }
  }
  return {avance: {defecto: porCaracter.n ?? 6, porCaracter}};
}

function leerFuente(rutas) {
  for (const r of rutas) {
    try { return tablaAnchos(new Uint8Array(fs.readFileSync(r))); } catch { /* sin esta fuente */ }
  }
  return undefined;
}

/**
 * Anchos de avance, en unidades de UI con altura de línea 10, de las fuentes del cliente local. Solo lectura y en memoria.
 * `{avance, minecraftTen?: {avance}}`: `avance` es la fuente por defecto de la interfaz (`data/fonts/Mojangles.ttf`; para
 * controles sin `font_type` o con `default`) y `minecraftTen` la de los títulos (`font_type: "MinecraftTen"`, `font/minecraft-ten.ttf`).
 * undefined si no hay cliente o no se puede leer la fuente por defecto.
 */
export function leerAnchosFuenteVanilla(cliente) {
  if (!cliente || !cliente.disponible) return undefined;
  const base = leerFuente([cliente.dirVersion && path.join(cliente.dirVersion, 'data/fonts/Mojangles.ttf')].filter(Boolean));
  if (!base) return undefined;
  const ten = leerFuente([cliente.dirVanilla, cliente.dirVanillaBase].filter(Boolean).map((d) => path.join(d, 'font', 'minecraft-ten.ttf')));
  return ten ? {...base, minecraftTen: ten} : base;
}
