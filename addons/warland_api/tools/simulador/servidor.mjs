// Servidor local del simulador (solo 127.0.0.1). Sirve la página, los módulos y el enrutador regenerado en memoria.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import {generarImportMap} from './especificadores.js';
import {listarEscenarios, registroEfectivo} from './escenario.mjs';
import {loadRegistry} from '../router/registry.mjs';
import {buildServerForm, serializeServerForm} from '../router/generate.mjs';
import {REGISTRY_PATH, resolveRps, DEFAULT_EXTERNAL_ROOT} from '../router/cli.mjs';
import {cargarRecursosUi, rpsDelEscenario} from './render/recursos.mjs';
import {localizarCliente, leerTexturaVanilla} from './render/cliente_vanilla.mjs';
import {crearServicioAnimacion} from './animacion/servicio.mjs';
import {sinRutas} from './sin_rutas.mjs';

// Todo error que llega a la página pasa por aquí: sin rutas absolutas ni nombre de usuario.
const limpio = (e) => sinRutas(e && e.message ? e.message : String(e), {generico: true});

const TIPOS = {
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
};
const TIPOS_FUENTE = {'.ttf': 'font/ttf', '.otf': 'font/otf', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8'};
const TIPOS_RP = {'.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json; charset=utf-8'};
const MARCADOR_IMPORTMAP = '<!--IMPORTMAP-->';

function raicesPorDefecto() {
  return {sim: path.resolve('tools/simulador'), wlui: path.resolve('addon/behavior_packs/scripts')};
}

/** Resuelve `rel` (segmentos ya validados) bajo `raiz`; null si no existe, no es archivo o escapa por enlace simbólico. */
function bajoRaiz(raiz, segmentos, tipos = TIPOS) {
  if (typeof raiz !== 'string' || !raiz || !segmentos.length) return null;
  const tipo = tipos[path.extname(segmentos[segmentos.length - 1]).toLowerCase()];
  if (!tipo) return null;
  try {
    const raizReal = fs.realpathSync(raiz);
    const archivo = fs.realpathSync(path.join(raizReal, ...segmentos));
    if (!archivo.startsWith(raizReal + path.sep)) return null;
    if (!fs.statSync(archivo).isFile()) return null;
    return {archivo, tipo};
  } catch { return null; }
}

/**
 * Traduce una ruta de petición a un archivo servible o null. Rechaza `..`, `.`, segmentos vacíos, `\`,
 * NUL y escapes por enlace simbólico (comprobados contra la ruta real de la raíz).
 */
export function resolverRuta(urlPath, raices) {
  if (typeof urlPath !== 'string') return null;
  let ruta = urlPath.split(/[?#]/)[0];
  if (ruta === '/' || ruta === '/index.html') return bajoRaiz(raices.sim, ['web', 'index.html']);
  let decodificada;
  try { decodificada = decodeURIComponent(ruta); } catch { return null; }
  if (decodificada.includes('\0') || decodificada.includes('\\') || ruta.includes('\\') || !decodificada.startsWith('/')) return null;
  const segmentos = decodificada.slice(1).split('/');
  if (segmentos.length < 2) return null;
  if (segmentos.some((s) => s === '' || s === '.' || s === '..')) return null;
  const [prefijo, ...resto] = segmentos;
  if (prefijo === 'sim') {
    if (raices.escenarios && resto[0] === 'escenarios') return bajoRaiz(raices.escenarios, resto.slice(1));
    const fuente = resto.length >= 3 && resto[0] === 'web' && resto[1] === 'fuente';
    return bajoRaiz(raices.sim, resto, fuente ? {...TIPOS, ...TIPOS_FUENTE} : TIPOS);
  }
  if (prefijo === 'wlui') return bajoRaiz(raices.wlui, resto);
  if (prefijo === 'addon') return bajoRaiz(raices.addon, resto);
  return null;
}

/** Segmentos de una ruta de petición bajo `prefijo` con las mismas defensas que `resolverRuta`; null si no valen. */
function segmentosDe(urlPath, prefijo, minimo) {
  const ruta = String(urlPath).split(/[?#]/)[0];
  let decodificada;
  try { decodificada = decodeURIComponent(ruta); } catch { return null; }
  if (decodificada.includes('\0') || decodificada.includes('\\') || ruta.includes('\\') || !decodificada.startsWith(`/${prefijo}/`)) return null;
  const segmentos = decodificada.slice(prefijo.length + 2).split('/');
  if (segmentos.length < minimo || segmentos.some((s) => s === '' || s === '.' || s === '..')) return null;
  return segmentos;
}

/** `/rp/<addonId>/<ruta>` → archivo bajo el RP de ese consumidor, o null. */
export function resolverRp(urlPath, rps) {
  const segmentos = segmentosDe(urlPath, 'rp', 2);
  if (!segmentos) return null;
  const [addonId, ...resto] = segmentos;
  if (!Object.hasOwn(rps, addonId)) return null;
  return bajoRaiz(rps[addonId], resto, TIPOS_RP);
}

function responder(res, estado, tipo, cuerpo, extra = {}) {
  res.writeHead(estado, {'Content-Type': tipo, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...extra});
  res.end(cuerpo);
}
const json = (res, estado, obj) => responder(res, estado, 'application/json; charset=utf-8', JSON.stringify(obj));

/** Enrutador regenerado en cada petición, solo en memoria (nunca se escribe en disco). */
function generarRouter(opciones = {}, escenario) {
  const cwd = opciones.cwd ?? process.cwd();
  const registro = registroEfectivo({registro: loadRegistry(path.resolve(cwd, opciones.registro ?? REGISTRY_PATH)), escenario});
  const externalRoot = path.resolve(cwd, opciones.externalRoot ?? process.env.WARLAND_EXTERNAL_ROOT ?? DEFAULT_EXTERNAL_ROOT);
  const rps = resolveRps(registro, {cwd, externalRoot, overrides: {...(opciones.overrides ?? {}), ...(escenario?.rutas?.rp ?? {})}});
  const outRp = path.resolve(cwd, 'addon/resource_packs');
  const {serverForm} = buildServerForm(registro, rps, {outRp});
  const texto = serializeServerForm(serverForm).toString('utf8');
  return {json: texto, huella: crypto.createHash('sha256').update(texto).digest('hex')};
}

/**
 * Reglas de acceso comunes al servidor y al lanzador. Defensa contra DNS rebinding: solo se atiende a quien dice
 * llamarse 127.0.0.1 o localhost en el puerto enlazado; en `/api`, `/rp` y `/vanilla` un `Origin` presente debe ser el propio.
 * @returns {{estado: 403, motivo: string} | null}
 */
export function comprobarAcceso(req, puerto) {
  const hosts = [`127.0.0.1:${puerto}`, `localhost:${puerto}`];
  if (!hosts.includes(req.headers.host ?? '')) return {estado: 403, motivo: 'Host no permitido'};
  const origen = req.headers.origin;
  if (origen !== undefined && /^\/(api|rp|vanilla)\//.test(req.url ?? '') && !hosts.some((h) => origen === `http://${h}`)) {
    return {estado: 403, motivo: 'Origin no permitido'};
  }
  return null;
}

export async function crearServidor({escenario, puerto = 0, host = '127.0.0.1', raices = {}, router = {}, cliente, animacion} = {}) {
  if (host !== '127.0.0.1') throw new Error(`El simulador solo escucha en 127.0.0.1 (recibido ${JSON.stringify(host)})`);
  const addon = escenario && escenario.addon ? escenario.addon.scripts : undefined;
  const todas = {...raicesPorDefecto(), ...(addon ? {addon: path.resolve(addon)} : {}), ...raices};
  const importmap = JSON.stringify(generarImportMap('/sim/'));

  let puertoEnlazado;
  // /rp y /vanilla se piden por decenas: el registro (por mtime) y el cliente (por vida del servidor) no se reanalizan cada vez.
  let cacheRps;
  const rpsCacheados = () => {
    const st = fs.statSync(path.resolve(router.cwd ?? process.cwd(), router.registro ?? REGISTRY_PATH));
    const clave = `${st.size}:${st.mtimeMs}`;
    if (!cacheRps || cacheRps.clave !== clave) cacheRps = {clave, rps: rpsDelEscenario({escenario, router}).rps};
    return cacheRps.rps;
  };
  let clienteMemo = cliente;
  const clienteCacheado = () => {
    if (clienteMemo) return clienteMemo;
    const c = localizarCliente();
    if (c.disponible) clienteMemo = c;
    return c;
  };
  const servicioAnimacion = crearServicioAnimacion({animacion, router, escenario, clienteVanilla: clienteCacheado});
  const servidor = http.createServer(async (req, res) => {
    try {
      const denegado = comprobarAcceso(req, puertoEnlazado);
      if (denegado) return responder(res, denegado.estado, 'text/plain; charset=utf-8', `${denegado.motivo}\n`);
      const rutaPeticion = (req.url ?? '/').split(/[?#]/)[0];
      const esScriptPost = req.method === 'POST' && (rutaPeticion === '/api/animacion/script' || rutaPeticion === '/api/animacion/video' || rutaPeticion === '/api/animacion/video/cancelar');
      if (req.method !== 'GET' && !esScriptPost) { res.setHeader('Allow', rutaPeticion === '/api/animacion/video' ? 'GET, POST' : rutaPeticion === '/api/animacion/video/cancelar' ? 'POST' : 'GET'); return responder(res, 405, 'text/plain; charset=utf-8', 'Método no permitido\n'); }
      const ruta = (req.url ?? '/').split(/[?#]/)[0];
      if (await servicioAnimacion.manejar(ruta, new URL(req.url ?? '/', 'http://127.0.0.1'), req, res, responder)) return undefined;
      if (ruta === '/api/escenarios') return json(res, 200, listarEscenarios(todas.escenarios ? {dir: todas.escenarios} : {}));
      if (ruta === '/api/escenario') {
        return json(res, 200, {
          nombre: escenario.nombre, descripcion: escenario.descripcion, jugador: escenario.jugador,
          urlAddon: addon ? '/addon/' : undefined, urlWlui: '/wlui/',
        });
      }
      if (ruta === '/api/router') {
        try { return json(res, 200, generarRouter(router, escenario)); } catch (e) {
          return json(res, 500, {error: limpio(e)});
        }
      }
      if (ruta === '/api/ui') {
        try {
          // `registro` lleva rpPath absolutos: se queda en el servidor.
          const {registro: _registro, ...recursos} = cargarRecursosUi({escenario, router, cliente: clienteCacheado()});
          const cuerpo = JSON.stringify(recursos);
          if (/\bgzip\b/.test(String(req.headers['accept-encoding'] ?? ''))) {
            return responder(res, 200, 'application/json; charset=utf-8', zlib.gzipSync(cuerpo), {'Content-Encoding': 'gzip', Vary: 'Accept-Encoding'});
          }
          return responder(res, 200, 'application/json; charset=utf-8', cuerpo);
        } catch (e) {
          return json(res, 500, {error: limpio(e)});
        }
      }
      if (ruta.startsWith('/rp/')) {
        let r = null;
        try { r = resolverRp(req.url ?? '', rpsCacheados()); } catch { r = null; }
        if (!r) return responder(res, 404, 'text/plain; charset=utf-8', 'No encontrado\n');
        return responder(res, 200, r.tipo, fs.readFileSync(r.archivo));
      }
      if (ruta.startsWith('/vanilla/')) {
        const segmentos = segmentosDe(req.url ?? '', 'vanilla', 2);
        const c = clienteCacheado();
        const t = segmentos && c.disponible ? leerTexturaVanilla(c, segmentos.join('/').replace(/\.(png|jpg)$/i, '')) : undefined;
        if (!t) return responder(res, 404, 'text/plain; charset=utf-8', 'No encontrado\n');
        return responder(res, 200, t.tipo, t.bytes);
      }
      if (ruta === '/favicon.ico') { res.writeHead(204, {'Cache-Control': 'no-store'}); return res.end(); }
      const r = resolverRuta(req.url ?? '/', todas);
      if (!r) return responder(res, 404, 'text/plain; charset=utf-8', 'No encontrado\n');
      let datos = fs.readFileSync(r.archivo);
      if (ruta === '/' || ruta === '/index.html') {
        const html = datos.toString('utf8');
        const inyectado = `<script type="importmap">${importmap}</script>`;
        datos = html.includes(MARCADOR_IMPORTMAP) ? html.replace(MARCADOR_IMPORTMAP, inyectado) : html.replace('</head>', `${inyectado}</head>`);
      }
      return responder(res, 200, r.tipo, datos);
    } catch (e) {
      return responder(res, 500, 'text/plain; charset=utf-8', `Error interno: ${limpio(e)}\n`);
    }
  });

  await new Promise((resolve, reject) => {
    servidor.once('error', reject);
    servidor.listen(puerto, '127.0.0.1', resolve);
  });
  const dir = servidor.address();
  puertoEnlazado = dir.port;
  return {
    url: `http://127.0.0.1:${dir.port}`,
    direccion: dir.address,
    cerrar: () => new Promise((resolve) => { servicioAnimacion.cerrar(); servidor.closeAllConnections?.(); servidor.close(() => resolve()); }),
  };
}
