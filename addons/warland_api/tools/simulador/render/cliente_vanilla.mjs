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

/** Caché de brarchive abiertos, acotada por bytes totales (los más antiguos se sueltan): `leerBrarchive` devuelve vistas, así que cada entrada fija su archivo entero. */
const LIMITE_BYTES_CACHE = 48 * 1024 * 1024;
const cacheArchivos = new Map(); // ruta → {clave, valor?, error?, bytes}
const cacheNombres = new Map(); // ruta → {clave, nombres}: listar no necesita retener el archivo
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

/** Lee un brarchive con caché acotada por (ruta, size, mtimeMs); devuelve {entradas, indice (minúsculas → nombre)}. Un archivo corrupto también se cachea (lanza siempre el mismo error). */
function abrirArchivo(ruta) {
  let st;
  try { st = fs.statSync(ruta); } catch { return undefined; }
  if (!st.isFile()) return undefined;
  const clave = `${st.size}:${st.mtimeMs}`;
  const previo = cacheArchivos.get(ruta);
  if (previo && previo.clave === clave) {
    cacheArchivos.delete(ruta); // reinsertar = más reciente
    cacheArchivos.set(ruta, previo);
    if (previo.error) throw previo.error;
    return previo.valor;
  }
  if (previo) cacheArchivos.delete(ruta);
  let entradas;
  try { entradas = leerBrarchive(fs.readFileSync(ruta)); } catch (e) {
    cacheArchivos.set(ruta, {clave, error: e, bytes: 0});
    fallosArchivos.set(ruta, e && e.message ? e.message : String(e));
    throw e;
  }
  fallosArchivos.delete(ruta);
  const indice = new Map();
  for (const n of entradas.keys()) indice.set(n.toLowerCase(), n);
  const valor = {entradas, indice};
  cacheArchivos.set(ruta, {clave, valor, bytes: st.size});
  let total = 0;
  for (const v of cacheArchivos.values()) total += v.bytes;
  for (const [k, v] of cacheArchivos) {
    if (total <= LIMITE_BYTES_CACHE || cacheArchivos.size <= 1) break;
    cacheArchivos.delete(k);
    total -= v.bytes;
  }
  return valor;
}

/** Nombres de las entradas de un brarchive; solo se guarda la lista (el archivo sigue la política de la caché acotada). */
function nombresDeArchivo(ruta) {
  let st;
  try { st = fs.statSync(ruta); } catch { return undefined; }
  if (!st.isFile()) return undefined;
  const clave = `${st.size}:${st.mtimeMs}`;
  const previo = cacheNombres.get(ruta);
  if (previo && previo.clave === clave) return previo.nombres;
  let a;
  try { a = abrirArchivo(ruta); } catch { return undefined; }
  if (!a) return undefined;
  const nombres = [...a.entradas.keys()];
  cacheNombres.set(ruta, {clave, nombres});
  return nombres;
}

export function cargarUiVanilla(cliente) {
  const documentos = [];
  const nombres = [];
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
      nombres.push(nombre);
    }
  }
  return {version: cliente.version, documentos, nombres, variablesGlobales, avisos};
}

const TIPOS = {png: 'image/png', jpg: 'image/jpeg'};

/** Normaliza una ruta relativa (barras, sin `/` inicial ni final); undefined si sale del pack (`..`) o queda vacía. */
function normalizarRel(rel) {
  const limpia = String(rel).replace(/\\/g, '/').replace(/^\/+/, '').replace(/\/+$/, '');
  if (!limpia || limpia.includes('\0') || limpia.split('/').includes('..')) return undefined;
  return limpia;
}

function raicesDe(cliente) {
  const vistas = new Set();
  const salida = [];
  for (const r of [cliente.dirVanilla, cliente.dirVanillaBase].filter(Boolean)) {
    let real = r;
    try { real = fs.realpathSync(r); } catch { /* se usa tal cual */ }
    if (vistas.has(real)) continue; // misma carpeta dos veces: no se abre dos veces
    vistas.add(real);
    salida.push(r);
  }
  return salida;
}

/** Lee `<dir>/<base>` (base ya en minúsculas) en una raíz: entrada del brarchive de `dir` sin distinguir mayúsculas, o archivo suelto. */
function leerEnRaiz(raiz, dir, base, soloExiste = false) {
  let a;
  try { a = abrirArchivo(path.join(raiz, '__brarchive', `${dir}.brarchive`)); } catch { a = undefined; }
  if (a) {
    const nombre = a.indice.get(base);
    // Una entrada vacía (0 bytes) cuenta como ausente: se prueba el archivo suelto.
    const bytes = nombre ? a.entradas.get(nombre) : undefined;
    if (nombre && bytes && bytes.length > 0) return {bytes: soloExiste ? undefined : bytes, origen: 'brarchive', archivo: a};
  }
  const suelto = buscarSueltoBytes(raiz, dir, base, soloExiste);
  return suelto ? {bytes: suelto, origen: 'suelto'} : undefined;
}

/** Archivo suelto de `<raiz>/<dir>`; su ruta real debe quedar bajo la raíz (un enlace hacia fuera no se lee). */
function buscarSueltoBytes(raiz, dir0, base, soloExiste = false) {
  const dir = path.join(raiz, dir0);
  let nombres;
  try { nombres = fs.readdirSync(dir); } catch { return undefined; }
  const n = nombres.find((x) => x.toLowerCase() === base);
  if (!n) return undefined;
  const f = path.join(dir, n);
  try {
    if (!fs.realpathSync(f).startsWith(fs.realpathSync(raiz) + path.sep)) return undefined;
    return fs.statSync(f).isFile() ? (soloExiste ? true : fs.readFileSync(f)) : undefined;
  } catch { return undefined; }
}

function partirRel(rel) {
  const i = rel.lastIndexOf('/');
  return {dir: i < 0 ? '' : rel.slice(0, i), base: rel.slice(i + 1).toLowerCase()};
}

// Se conservan las raíces habituales. Solo se consultan imágenes de
// vanilla_X.Y.Z si faltan, sin mezclar sus fuentes o definiciones de UI.
// El cliente apunta a una instalación fija durante la simulación.
const indicesVersion = new WeakMap();

function capasDe(cliente) {
  if (indicesVersion.has(cliente)) return indicesVersion.get(cliente);
  const estado = {raices: [], directorios: new Map()};
  indicesVersion.set(cliente, estado);
  if (!cliente.dirVersion || !cliente.dirVanilla) return estado;
  const rp = path.join(cliente.dirVersion, 'data/resource_packs');
  if (path.resolve(cliente.dirVanilla) !== path.resolve(rp, 'vanilla')) return estado;
  estado.raices = soloDirs(rp)
    .filter((e) => e.isDirectory() && /^vanilla_\d+\.\d+\.\d+$/.test(e.name))
    .map((e) => e.name)
    .sort((a, b) => comparar(b.slice(8), a.slice(8)))
    .map((nombre) => path.join(rp, nombre));
  return estado;
}

// Leer los nombres por carpeta bajo demanda. Pedir un objeto no debería
// descomprimir todos los archivos de entidades, bloques o entorno.
function imagenesDe(cliente, dir) {
  const {raices, directorios} = capasDe(cliente);
  if (directorios.has(dir)) return directorios.get(dir);
  const indice = new Map();
  for (const raiz of raices) {
    const nombres = nombresDeArchivo(path.join(raiz, '__brarchive', dir + '.brarchive')) ?? [];
    const sueltos = soloDirs(path.join(raiz, dir)).filter((e) => e.isFile()).map((e) => e.name);
    for (const nombre of [...nombres, ...sueltos]) {
      if (!/\.(png|jpg)$/i.test(nombre)) continue;
      const clave = nombre.toLowerCase();
      if (!indice.has(clave)) indice.set(clave, new Set());
      indice.get(clave).add(raiz);
    }
  }
  directorios.set(dir, indice);
  return indice;
}

function* raicesPara(cliente, dir, base, textura = false) {
  yield* raicesDe(cliente);
  if (dir !== 'textures' && !dir.startsWith('textures/')) return;
  if (!textura && !/\.(png|jpg)$/.test(base)) return;
  const indice = imagenesDe(cliente, dir);
  if (!textura) {
    yield* indice.get(base) ?? [];
    return;
  }
  const png = indice.get(base + '.png'), jpg = indice.get(base + '.jpg');
  if (!png || !jpg) {
    yield* png ?? jpg ?? [];
    return;
  }
  for (const raiz of capasDe(cliente).raices) if (png.has(raiz) || jpg.has(raiz)) yield raiz;
}

/** Bytes de un archivo del cliente vanilla, solo lectura y sin copiar (vista sobre el brarchive; no modificar) (`rel` con `/`): `dirVanilla`, luego `dirVanillaBase` y, para imágenes ausentes, carpetas versionadas; brarchive sin distinguir mayúsculas o suelto. Nunca `*.bol-orig`; rechaza `..`. */
export function leerArchivoVanilla(cliente, rel) {
  const limpia = typeof rel === 'string' ? normalizarRel(rel) : undefined;
  if (!limpia || !cliente) return undefined;
  const {dir, base} = partirRel(limpia);
  for (const raiz of raicesPara(cliente, dir, base)) {
    const r = leerEnRaiz(raiz, dir, base);
    if (r) return r.bytes;
  }
  return undefined;
}

/** ¿Existe `rel` en el cliente? Sin leer el contenido. */
export function existeArchivoVanilla(cliente, rel) {
  const limpia = typeof rel === 'string' ? normalizarRel(rel) : undefined;
  if (!limpia || !cliente) return false;
  const {dir, base} = partirRel(limpia);
  for (const raiz of raicesPara(cliente, dir, base)) {
    if (leerEnRaiz(raiz, dir, base, true)) return true;
  }
  return false;
}

function soloDirs(ruta) {
  try { return fs.readdirSync(ruta, {withFileTypes: true}); } catch { return []; }
}

/** Rutas (relativas a la raíz del pack, con `/`) de todo lo que hay bajo `dirRel` en el cliente: brarchive de `dirRel`, brarchive hijos y archivos sueltos, recursivo; ordenadas y sin duplicados. */
export function listarVanilla(cliente, dirRel) {
  const raiz0 = typeof dirRel === 'string' ? normalizarRel(dirRel) : undefined;
  if (!raiz0 || !cliente) return [];
  const salida = listarRaices(raicesDe(cliente), raiz0);
  if (raiz0 !== 'textures' && !raiz0.startsWith('textures/')) return salida;
  const vistas = new Set(salida.map((ruta) => ruta.toLowerCase()));
  for (const ruta of listarRaices(capasDe(cliente).raices, raiz0)) {
    const clave = ruta.toLowerCase();
    if (!/\.(png|jpg)$/i.test(ruta) || vistas.has(clave)) continue;
    vistas.add(clave);
    salida.push(ruta);
  }
  return salida.sort();
}

function listarRaices(raices, raiz0) {
  const salida = new Set();
  for (const raiz of raices) {
    const vistos = new Set();
    const andar = (rel) => {
      if (vistos.has(rel)) return;
      vistos.add(rel);
      const nombres = nombresDeArchivo(path.join(raiz, '__brarchive', `${rel}.brarchive`));
      if (nombres) for (const n of nombres) salida.add(`${rel}/${n}`);
      for (const e of soloDirs(path.join(raiz, '__brarchive', rel))) {
        if (e.isDirectory()) andar(`${rel}/${e.name}`);
        else if (e.isFile() && e.name.endsWith('.brarchive')) andar(`${rel}/${e.name.slice(0, -'.brarchive'.length)}`);
      }
      for (const e of soloDirs(path.join(raiz, rel))) {
        if (e.isDirectory()) andar(`${rel}/${e.name}`);
        else if (e.isFile()) salida.add(`${rel}/${e.name}`);
      }
    };
    andar(raiz0);
  }
  return [...salida].sort();
}

export function leerTexturaVanilla(cliente, ruta) {
  const limpia = String(ruta).replace(/\\/g, '/').replace(/^\/+/, '');
  const {dir, base} = partirRel(limpia);
  if (!base || limpia.split('/').includes('..')) return undefined;
  for (const raiz of raicesPara(cliente, dir, base, true)) {
    for (const ext of ['png', 'jpg']) {
      const r = leerEnRaiz(raiz, dir, `${base}.${ext}`);
      if (!r) continue;
      const res = {bytes: Buffer.from(r.bytes), tipo: TIPOS[ext]};
      if (r.origen === 'brarchive') {
        const nombre = r.archivo.indice.get(`${base}.json`);
        if (nombre) {
          try { res.nineslice = JSON.parse(new TextDecoder().decode(r.archivo.entradas.get(nombre))); } catch { /* metadato roto */ }
        }
      }
      return res;
    }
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
