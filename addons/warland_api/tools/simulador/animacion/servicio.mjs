// Endpoints GET de recursos de animación del servidor del simulador. Solo sirven datos (lista de criaturas, paquetes JSON,
// texturas PNG, `.ogg` y escenarios): nada se dibuja aquí. Los recursos se resuelven siempre a través del `Conjunto`
// (`bytesTextura`, `bytesSonido`), nunca uniendo texto del cliente a una ruta; una textura o un sonido solo se entrega si
// figura en el paquete de esa criatura. Excepción: `sonido_ui` y `sonido_ui/archivo` (sonidos de los menús) sirven cualquier
// id de `sound_definitions` de los RP del escenario, pero solo archivos `.ogg`/`.wav` bajo `sounds/`; solo es seguro en loopback.
// Las fuentes del menú se abren una vez: un cambio de RP exige recargar el servidor.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import {abrirFuentes, abrirFuentesDeEscenario, listarCriaturas, mundoPorDefecto} from './fuentes_criaturas.mjs';
import {construirPaquete, conSonidos, conParticulas, bytesTextura, bytesSonido, resolverSonidoUi, ErrorCriatura} from './paquete.mjs';
import {listarEscenariosAnimacion, cargarEscenarioAnimacion, DIR_ESCENARIOS_ANIMACION} from './escenario_animacion.mjs';
import {sinRutas} from '../sin_rutas.mjs';
import {packsDelMundo, packsDelRegistro} from '../packs/mundo.mjs';
import {ejecutarBloque, ejecutarAnimacion, TAM_POR_DEFECTO} from './ejecutar.mjs';
import {generarVideo} from './video.mjs';
import {ErrorFfmpeg} from './ffmpeg.mjs';
import {errorCalidad, errorLuz} from './calidad.js';
import {PERFIL_JUEGO} from '../dibujo/perfil_juego.js';
import {ErrorEscenario} from './linea_tiempo.js';
import {posicionObservadaDe} from './marcas_a_eventos.js';
import {SUPUESTOS_POR_DEFECTO} from './supuestos.js';
import {avisoSonido} from './aviso_sonido.js';

const limpio = (t) => sinRutas(String(t), {generico: true});
const MAX_PAQUETES = 6;
const MAX_TEXTO = 300;
const MAX_NOMBRE = 100;
const MAX_CUERPO = 2048;
const MAX_CACHE_SCRIPT = 4;
const MAX_VIDEOS = 10;
const NOMBRE_VIDEO = /^[A-Za-z0-9_-]+\.mp4$/;
const CAMPOS_ESCENARIO = ['criatura', 'vista', 'supuestos', 'consultas', 'propiedades', 'variables', 'variante', 'observar', 'eventos', 'hastaTick', 'clientes', 'calidad', 'luz', 'fondo'];

/** Opciones por defecto: lo dado, o `WARLAND_SIM_ANIM_FUENTES` (JSON `{mundo?, packs?}`), o el mundo de pruebas / el registro. */
function opcionesDeFuentes(animacion, entorno) {
  let o = animacion;
  if (!o && entorno) { try { o = JSON.parse(entorno); } catch { o = undefined; } }
  o = o && typeof o === 'object' ? o : {};
  const packs = Array.isArray(o.packs) ? o.packs.filter((p) => typeof p === 'string') : [];
  let mundo = typeof o.mundo === 'string' ? o.mundo : undefined;
  let registro = o.registro;
  if (registro === undefined) {
    registro = false;
    if (!mundo && !packs.length) { mundo = mundoPorDefecto(); registro = !mundo; }
  }
  return {registro, mundo, packs, ...(o.cliente !== undefined ? {cliente: o.cliente} : {}), escenarios: typeof o.escenarios === 'string' ? o.escenarios : DIR_ESCENARIOS_ANIMACION,
    dirVideos: typeof o.dirVideos === 'string' ? o.dirVideos : path.join(os.tmpdir(), `warland-simulador-videos-${process.getuid?.() ?? 'u'}`)};
}

/** @returns {{manejar(ruta: string, url: URL, req, res, responder: Function): boolean}} `true` si la ruta era suya. */
/** `clienteVanilla`: función que da el cliente vanilla del servidor (el mismo de `/vanilla/`); `generador`: sustituto de `generarVideo` (solo pruebas). */
export function crearServicioAnimacion({animacion, router = {}, escenario, clienteVanilla, generador = generarVideo} = {}) {
  const op = opcionesDeFuentes(animacion, process.env.WARLAND_SIM_ANIM_FUENTES);
  let fuentes;
  let falloFuentes;
  const abrir = () => {
    if (fuentes || falloFuentes) return fuentes;
    try {
      fuentes = abrirFuentes({registro: op.registro, mundo: op.mundo, packs: op.packs, router, ...(op.cliente !== undefined ? {cliente: op.cliente} : {})});
    } catch (e) { falloFuentes = limpio(e && e.message ? e.message : e); }
    return fuentes;
  };
  let menu;
  let falloMenu;
  const abrirMenu = () => {
    if (menu || falloMenu) return menu;
    try {
      const c = clienteVanilla?.();
      menu = abrirFuentesDeEscenario({escenario, router, cliente: op.cliente !== undefined ? op.cliente : c?.disponible ? c : null});
    } catch (e) { falloMenu = limpio(e && e.message ? e.message : e); }
    return menu;
  };
  const paquetes = new Map();
  const paqueteDe = (id, pack, sonidos = [], particulas = null) => {
    const clave = `${id}\0${pack ?? ''}\0${sonidos.join('\u0001')}\0${particulas ? `p${particulas.join('\u0001')}` : ''}`;
    if (paquetes.has(clave)) return paquetes.get(clave);
    const base = construirPaquete(abrir(), id, {...(pack ? {pack} : {}), ...(particulas ? {particulas: true} : {})});
    const conS = sonidos.length ? conSonidos(abrir(), base, sonidos) : base;
    const p = particulas?.length ? conParticulas(abrir(), conS, particulas) : conS;
    if (paquetes.size >= MAX_PAQUETES) paquetes.delete(paquetes.keys().next().value);
    paquetes.set(clave, p);
    return p;
  };
  const param = (url, k) => {
    const v = url.searchParams.get(k);
    return typeof v === 'string' && v.length > 0 && v.length <= MAX_TEXTO && !v.includes('\0') ? v : undefined;
  };
  // Sonidos extra pedidos (los de los eventos del escenario): lista acotada; solo se resuelven por `sound_definitions`.
  const sonidosDe = (url) => (param(url, 'sonidos') ?? '').split(',').filter(Boolean).slice(0, 32).sort();
  // Ausente = cliente sin partículas (paquete de siempre); presente, aun vacío, pide las de clips y controladores más las listadas.
  const particulasDe = (url) => (!url.searchParams.has('particulas') ? null : (param(url, 'particulas') ?? '').split(',').filter(Boolean).slice(0, 32).sort());
  const json = (res, responder, estado, obj, req) => {
    const cuerpo = JSON.stringify(obj);
    if (estado === 200 && /\bgzip\b/.test(String(req?.headers?.['accept-encoding'] ?? ''))) {
      return responder(res, 200, 'application/json; charset=utf-8', zlib.gzipSync(cuerpo), {'Content-Encoding': 'gzip', Vary: 'Accept-Encoding'});
    }
    return responder(res, estado, 'application/json; charset=utf-8', cuerpo);
  };
  const fallo = (res, responder, e) => {
    const m = limpio(e && e.message ? e.message : e);
    return json(res, responder, e instanceof ErrorCriatura ? 404 : 500, {error: m});
  };

  function lista() {
    const f = abrir();
    if (!f) return {fuentes: [], grupos: [], avisos: [`no se pudieron abrir las fuentes de criaturas: ${falloFuentes}`]};
    const grupos = listarCriaturas(f);
    const avisos = f.avisos.map(limpio);
    if (!grupos.length) avisos.push('sin fuentes de criaturas: usa --mundo <dir>, --pack <dir> o el registro');
    return {fuentes: f.fuentes, grupos, avisos};
  }

  async function escenarios() {
    const avisos = [];
    const salida = [];
    const lista = origenesDisponibles();
    for (const nombre of listarEscenariosAnimacion({dir: op.escenarios})) {
      try {
        const e = await cargarEscenarioAnimacion(nombre, {dir: op.escenarios, fresco: true});
        const animacionE = Object.fromEntries(CAMPOS_ESCENARIO.filter((k) => e.animacion[k] !== undefined).map((k) => [k, e.animacion[k]]));
        const s = e.animacion.script;
        // Del bloque `script` solo salen datos sin rutas (qué jugadores se observan y cuántos ticks); el origen va como id del servidor.
        const conScript = s !== undefined ? {conScript: true, origen: origenDelEscenario(s, lista) ?? null, script: {observa: Array.isArray(s.observa) ? s.observa : [s.observa], ticks: s.ticks, posicion_observada: posicionObservadaDe(s)}} : {};
        salida.push({nombre: e.nombre, descripcion: e.descripcion ?? '', avisos: (e.avisos ?? []).map(limpio), animacion: animacionE, ...conScript});
      } catch (err) { avisos.push(limpio(`escenario ${nombre}: ${err.message}`)); }
    }
    return {escenarios: salida, origenes: lista.map(({id, nombre}) => ({id, nombre})), avisos};
  }

  // ---- scripts reales (SEGURIDAD) ----
  // El cliente solo nombra un escenario de la carpeta de escenarios y, como mucho, un id de la lista fija de orígenes del
  // servidor. Nunca se importa un archivo ni se une texto del cliente a una ruta, y nunca se pasa `confiarOrigen`.
  const aMismaRuta = (a, b) => { try { return fs.realpathSync(a) === fs.realpathSync(b); } catch { return path.resolve(a) === path.resolve(b); } };
  /** Orígenes que el servidor ya lista: `[{id, nombre, origen}]` (`origen` es interno y no sale por la red). */
  function origenesDisponibles() {
    const lista = [];
    op.packs.forEach((dir, i) => lista.push({id: `pack:${i}`, nombre: limpio(path.basename(dir)), origen: {pack: dir}, clase: 'pack', dir}));
    if (op.mundo) {
      try { for (const p of packsDelMundo(op.mundo).packs) lista.push({id: `mundo:${p.nombre}`, nombre: limpio(p.nombre), origen: {mundo: op.mundo, rp: p.nombre}, clase: 'mundo', rp: p.nombre}); } catch { /* sin mundo legible */ }
    }
    if (op.registro) {
      try { for (const p of packsDelRegistro({router})) lista.push({id: `addon:${p.nombre}`, nombre: limpio(p.nombre), origen: {addon: p.nombre}, clase: 'addon', addon: p.nombre}); } catch { /* sin registro */ }
    }
    return lista;
  }
  /** Id del origen del servidor equivalente al `script.origen` del escenario (comparación en el servidor), o `undefined`. */
  function origenDelEscenario(script, lista) {
    const o = script?.origen;
    if (!o || typeof o !== 'object') return undefined;
    if (typeof o.addon === 'string') return lista.find((x) => x.clase === 'addon' && x.addon === o.addon)?.id;
    if (typeof o.pack === 'string') return lista.find((x) => x.clase === 'pack' && aMismaRuta(x.dir, o.pack))?.id;
    if (typeof o.mundo === 'string' && op.mundo && aMismaRuta(op.mundo, o.mundo)) return lista.find((x) => x.clase === 'mundo' && x.rp === o.rp)?.id;
    return undefined;
  }

  const cacheScripts = new Map(); // `${escenario}\0${origen}` → {sello, resultado}
  let ocupado = false;
  let exportacion = null; // {control, progreso, escenario, calidad, inicio} de la exportación de vídeo en curso
  const cierre = new AbortController(); // al cerrar el servidor se corta la exportación en curso (y con ella su ffmpeg)
  const selloDe = (nombre) => { try { const st = fs.statSync(path.resolve(op.escenarios, `${nombre}.mjs`)); return `${st.size}:${Math.trunc(st.mtimeMs)}`; } catch { return undefined; } };

  const leerCuerpo = (req) => new Promise((resolve) => {
    const partes = [];
    let n = 0;
    let largo = false;
    req.on('data', (c) => { n += c.length; if (n > MAX_CUERPO) largo = true; else partes.push(c); });
    req.on('end', () => resolve(largo ? {largo: true} : {texto: Buffer.concat(partes).toString('utf8')}));
    req.on('error', () => resolve({largo: true}));
  });

  /** Origin propio, tipo, tamaño y JSON objeto; devuelve el cuerpo o responde y devuelve `undefined` (lo usan `leerPeticion` y `cancelar`). */
  async function leerCuerpoJson(req, aqui, textoObjeto = 'se esperaba un objeto {escenario, origen?}') {
    const origenHttp = req.headers.origin;
    if (typeof origenHttp !== 'string' || origenHttp !== `http://${req.headers.host}`) return aqui(403, {error: 'Origin obligatorio y propio'});
    if (!/^application\/json\s*(;|$)/i.test(String(req.headers['content-type'] ?? ''))) return aqui(415, {error: 'Content-Type debe ser application/json'});
    const {texto, largo} = await leerCuerpo(req);
    if (largo) return aqui(413, {error: 'cuerpo demasiado grande'});
    let cuerpo;
    try { cuerpo = JSON.parse(texto); } catch { return aqui(400, {error: 'JSON no válido'}); }
    if (cuerpo === null || typeof cuerpo !== 'object' || Array.isArray(cuerpo)) return aqui(400, {error: textoObjeto});
    return cuerpo;
  }

  /** Valida la petición (Origin, tipo, tamaño, JSON, escenario y origen por id) como `ejecutarScript`; devuelve `{cuerpo, nombre, lista, elegido}` (lo usan los dos POST) o responde y devuelve `undefined`. */
  async function leerPeticion(req, aqui) {
    const cuerpo = await leerCuerpoJson(req, aqui);
    if (!cuerpo) return undefined;
    const {escenario: nombre, origen: idOrigen} = cuerpo;
    if (typeof nombre !== 'string' || typeof idOrigen !== 'string' && idOrigen !== undefined) return aqui(400, {error: 'escenario (y origen) deben ser texto'});
    if (nombre.length > MAX_NOMBRE || !/^[A-Za-z0-9_-]+$/.test(nombre) || !listarEscenariosAnimacion({dir: op.escenarios}).includes(nombre)) return aqui(404, {error: 'escenario desconocido'});
    if (idOrigen !== undefined && (idOrigen.length > MAX_TEXTO || idOrigen.includes('\0'))) return aqui(404, {error: 'origen desconocido'});
    const lista = origenesDisponibles();
    let elegido;
    if (idOrigen !== undefined) {
      elegido = lista.find((x) => x.id === idOrigen);
      if (!elegido) return aqui(404, {error: 'origen desconocido'});
    }
    return {cuerpo, nombre, lista, elegido};
  }

  /** Nombre único `<escenario>_<calidad>_<AAAAMMDD-HHMMSS-mmm>[_n]` y borrado de los MP4 (y `.json`) más antiguos tras los últimos `MAX_VIDEOS`. */
  /** La carpeta de vídeos debe ser un directorio real (no enlace) del usuario actual; `crear` la crea con 0700 si falta. Devuelve `true` si es segura. */
  const carpetaSegura = (crear) => {
    try {
      if (crear) fs.mkdirSync(op.dirVideos, {recursive: true, mode: 0o700});
      const st = fs.lstatSync(op.dirVideos);
      return st.isDirectory() && (process.getuid === undefined || st.uid === process.getuid());
    } catch { return false; }
  };
  const ocupadoNombre = (f) => { try { fs.lstatSync(f); return true; } catch { return false; } }; // lstat: un enlace roto o plantado también cuenta como ocupado
  const nombreVideo = (nombre, calidad) => {
    const sello = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').replace('.', '-').replace('Z', '');
    const raiz = `${nombre}_${calidad}_${sello}`;
    let n = raiz;
    for (let i = 2; ocupadoNombre(path.join(op.dirVideos, `${n}.mp4`)); i++) n = `${raiz}_${i}`;
    return n;
  };
  const podarVideos = () => {
    const mtime = (f) => { try { return fs.statSync(path.join(op.dirVideos, f)).mtimeMs; } catch { return undefined; } }; // otro simulador pudo borrarlo
    const mp4 = fs.readdirSync(op.dirVideos).filter((f) => NOMBRE_VIDEO.test(f)).map((f) => ({f, t: mtime(f)})).filter((x) => x.t !== undefined).sort((a, b) => b.t - a.t || (a.f < b.f ? 1 : -1));
    for (const {f} of mp4.slice(MAX_VIDEOS)) for (const x of [f, f.replace(/\.mp4$/, '.json')]) fs.rmSync(path.join(op.dirVideos, x), {force: true});
  };

  /** POST /api/animacion/script: ejecuta el bloque `script` de un escenario de la lista y devuelve sus marcas. */
  async function ejecutarScript(req, res, responder) {
    const aqui = (estado, obj) => json(res, responder, estado, obj, req);
    const p = await leerPeticion(req, aqui);
    if (!p) return;
    const {nombre, lista, cuerpo: {forzar}} = p;
    let elegido = p.elegido;
    if (ocupado) return aqui(409, {error: 'Ya hay otra ejecución en curso (script o vídeo)'});
    ocupado = true;
    try {
      let e;
      try { e = await cargarEscenarioAnimacion(nombre, {dir: op.escenarios, fresco: true}); } catch (err) { return aqui(500, {error: limpio(err.message)}); }
      const a = e.animacion;
      if (a.script === undefined) return aqui(400, {error: 'el escenario no tiene bloque `script`'});
      elegido ??= lista.find((x) => x.id === origenDelEscenario(a.script, lista));
      if (!elegido) return aqui(400, {error: 'el origen del script del escenario no está entre los orígenes del servidor (ver `origenes` en /api/animacion/escenarios)'});
      const sello = selloDe(nombre);
      const clave = `${nombre}\0${elegido.id}`;
      const previo = cacheScripts.get(clave);
      if (previo && previo.sello === sello && forzar !== true) return aqui(200, {...previo.resultado, cache: true});
      const semilla = Number.isInteger(a.supuestos?.semilla_random) ? a.supuestos.semilla_random : SUPUESTOS_POR_DEFECTO.semilla_random;
      let r;
      try {
        // Solo `origen` (ya resuelto en el servidor); jamás `confiarOrigen`.
        r = await ejecutarBloque(a, {origen: elegido.origen, router, mundoPorDefecto: op.mundo ?? mundoPorDefecto}, semilla, `${nombre}.mjs`);
      } catch (err) {
        if (err instanceof ErrorEscenario) return aqui(400, {error: limpio(err.message)});
        throw err;
      }
      const resultado = {
        ticks: r.ticks, marcas: r.marcas, jugadores: r.jugadores, entidadObservada: r.entidadObservada,
        avisos: (r.avisos ?? []).map(limpio), errores: (r.errores ?? []).map(limpio), recortado: r.recortado === true, supuestos: (r.supuestos ?? []).map(limpio),
      };
      if (cacheScripts.size >= MAX_CACHE_SCRIPT) cacheScripts.delete(cacheScripts.keys().next().value);
      if (sello !== undefined) cacheScripts.set(clave, {sello, resultado});
      return aqui(200, {...resultado, cache: false});
    } finally { ocupado = false; }
  }


  /** POST /api/animacion/video: dibuja el escenario de la lista con la calidad pedida y lo codifica a MP4 en la carpeta de vídeos del servidor. */
  async function exportarVideo(req, res, responder) {
    const aqui = (estado, obj) => json(res, responder, estado, obj, req);
    const p = await leerPeticion(req, aqui);
    if (!p) return;
    const {nombre, lista, cuerpo: {calidad = 'basica', luz}} = p;
    if (errorCalidad(calidad)) return aqui(400, {error: `calidad: ${errorCalidad(calidad)}`});
    if (luz !== undefined && (typeof luz !== 'string' || errorLuz(luz))) return aqui(400, {error: "luz: se esperaba 'dia', 'noche' o 'cueva'"});
    if (ocupado) return aqui(409, {error: 'Ya hay otra ejecución en curso (script o vídeo)'});
    ocupado = true;
    const control = new AbortController();
    const estado = {control, progreso: {fase: 'simulacion', hechos: null, total: null}, escenario: nombre, calidad, inicio: Date.now()};
    exportacion = estado;
    // cancelada: cualquier error posterior responde 410 (la verdad es la respuesta del POST; un 200 logrado se conserva)
    const aquiV = (st, obj) => (st >= 400 && control.signal.aborted ? aqui(410, {error: 'exportación cancelada'}) : aqui(st, obj));
    try {
      if (!carpetaSegura(true)) return aquiV(503, {error: 'La carpeta de vídeos no es segura (debe ser un directorio propio, no un enlace); no se exporta'});
      let e;
      try { e = await cargarEscenarioAnimacion(nombre, {dir: op.escenarios, fresco: true}); } catch (err) { return aquiV(500, {error: limpio(err.message)}); }
      const a = e.animacion;
      // El origen del script, si lo hay, sale de la lista del servidor; nunca `confiarOrigen` ni rutas del escenario.
      const elegido = p.elegido ?? (a.script === undefined ? undefined : lista.find((x) => x.id === origenDelEscenario(a.script, lista)));
      if (a.script !== undefined && !elegido) return aquiV(400, {error: 'el origen del script del escenario no está entre los orígenes del servidor (ver `origenes` en /api/animacion/escenarios)'});
      if (!abrir()) return aquiV(500, {error: `no se pudieron abrir las fuentes de criaturas: ${falloFuentes}`});
      // generarVideo exige que la traza se simule a los fps del vídeo; se clona para no tocar el escenario cacheado
      const esc = {...e, animacion: {...a, supuestos: {...a.supuestos, fps: 30}}};
      const lado = calidad === 'juego' ? PERFIL_JUEGO.TAM_JUEGO : TAM_POR_DEFECTO;
      let traza;
      try {
        ({traza} = await ejecutarAnimacion({escenario: esc, fuentes: abrir(), png: false, tam: lado, calidad, ...(luz !== undefined ? {luz} : {}),
          entornoScript: elegido ? {origen: elegido.origen, router, mundoPorDefecto: op.mundo ?? mundoPorDefecto} : {}, conservarFotogramas: true}));
      } catch (err) {
        if (control.signal.aborted) return aquiV(410, {error: 'exportación cancelada'});
        if (err instanceof ErrorCriatura) return aquiV(422, {error: limpio(err.message)});
        if (err instanceof ErrorEscenario) return aquiV(400, {error: limpio(err.message)});
        throw err;
      }
      if (control.signal.aborted) return aquiV(410, {error: 'exportación cancelada'});
      if (traza.errores.length) return aquiV(422, {error: 'la animación tiene errores; no se genera el vídeo', errores: traza.errores.map(limpio)});
      const base = nombreVideo(nombre, calidad);
      let r;
      try {
        const cv = clienteVanilla ? clienteVanilla() : op.cliente;
        r = await generador({traza, escenario: esc, fuentes: traza.fuentes, paquete: traza.paquete, salida: path.join(op.dirVideos, `${base}.mp4`), fps: 30, tam: lado,
          calidad: {calidad, ...(luz !== undefined ? {luz} : {})}, signal: AbortSignal.any([cierre.signal, control.signal]), hilos: 2,
          alProgreso: ({fase, hechos, total}) => { estado.progreso = {fase, hechos, total}; },
          ...(cv !== undefined ? {clienteVanilla: cv} : {})}); // el cliente vanilla del servidor (el de /vanilla/), no el `cliente` observado de la traza
      } catch (err) {
        if (control.signal.aborted) return aquiV(410, {error: 'exportación cancelada'});
        if (err instanceof ErrorFfmpeg) return aquiV(/^ffmpeg no disponible/.test(err.message) ? 503 : 500, {error: limpio(err.message)});
        throw err;
      }
      try { podarVideos(); } catch { /* la poda es un extra: nunca estropea una exportación lograda */ }
      const v = r.meta.video;
      return aquiV(200, {archivo: path.basename(r.archivo), escenario: nombre, calidad, luz: r.meta.calidad.luz ?? null, duracion_s: v.duracion_s, tam: v.ancho, bytes: fs.statSync(r.archivo).size, avisos: r.meta.avisos.map(limpio), supuestos: r.meta.supuestos.map(limpio)});
    } finally { ocupado = false; exportacion = null; }
  }

  /** GET /api/animacion/video?archivo=<nombre>: sirve un MP4 que generó el servidor; el nombre debe cumplir el patrón y existir en la carpeta de vídeos. */
  function descargarVideo(url, req, res, responder) {
    const archivo = param(url, 'archivo');
    let st;
    if (archivo && NOMBRE_VIDEO.test(archivo) && carpetaSegura(false)) { try { st = fs.lstatSync(path.join(op.dirVideos, archivo)); } catch { /* no existe */ } } // lstat: un enlace no es un archivo
    if (!st?.isFile()) return json(res, responder, 404, {error: 'vídeo desconocido'}, req);
    res.writeHead(200, {'Content-Type': 'video/mp4', 'Content-Length': st.size, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff'});
    // shortcut: sin soporte de Range; añadirlo si el <video> no deja buscar en clips largos.
    const flujo = fs.createReadStream(path.join(op.dirVideos, archivo)).on('error', () => res.destroy());
    res.on('close', () => flujo.destroy());
    flujo.pipe(res);
  }

  return {
    cerrar() { cierre.abort(); },
    async manejar(ruta, url, req, res, responder) {
      if (!ruta.startsWith('/api/animacion/')) return false;
      const aqui = (estado, obj) => json(res, responder, estado, obj, req);
      try {
        if (ruta === '/api/animacion/script') {
          if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); aqui(405, {error: 'método no permitido'}); return true; }
          await ejecutarScript(req, res, responder);
          return true;
        }
        if (ruta === '/api/animacion/video') {
          if (req.method === 'GET') { descargarVideo(url, req, res, responder); return true; }
          if (req.method !== 'POST') { res.setHeader('Allow', 'GET, POST'); aqui(405, {error: 'método no permitido'}); return true; }
          await exportarVideo(req, res, responder);
          return true;
        }
        if (ruta === '/api/animacion/video/progreso') {
          if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); aqui(405, {error: 'método no permitido'}); return true; }
          const x = exportacion;
          aqui(200, {activo: x !== null, fase: x?.progreso.fase ?? null, hechos: x?.progreso.hechos ?? null, total: x?.progreso.total ?? null, escenario: x?.escenario ?? null, calidad: x?.calidad ?? null, desde_ms: x ? Date.now() - x.inicio : null});
          return true;
        }
        if (ruta === '/api/animacion/video/cancelar') {
          if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); aqui(405, {error: 'método no permitido'}); return true; }
          if (!await leerCuerpoJson(req, aqui, 'se esperaba un objeto JSON')) return true;
          if (!exportacion) { aqui(404, {error: 'no hay exportación de vídeo en curso'}); return true; }
          exportacion.control.abort();
          aqui(200, {cancelado: true});
          return true;
        }
        if (ruta === '/api/animacion/criaturas') { json(res, responder, 200, lista(), req); return true; }
        if (ruta === '/api/animacion/escenarios') { json(res, responder, 200, await escenarios(), req); return true; }
        const id = param(url, 'id');
        if (ruta === '/api/animacion/criatura') {
          if (!id) { aqui(404, {error: 'falta el id de la criatura'}); return true; }
          json(res, responder, 200, paqueteDe(id, param(url, 'pack'), sonidosDe(url), particulasDe(url)), req);
          return true;
        }
        if (ruta === '/api/animacion/textura') {
          const ruta_ = param(url, 'ruta');
          if (!id || !ruta_) { aqui(404, {error: 'faltan id o ruta'}); return true; }
          const p = paqueteDe(id, param(url, 'pack'), [], particulasDe(url));
          const del = (paq) => paq && paq.texturas && Object.hasOwn(paq.texturas, ruta_);
          if (!del(p) && !del(p.rig)) { aqui(404, {error: 'la textura no pertenece a la criatura'}); return true; }
          const t = bytesTextura(abrir(), ruta_);
          responder(res, 200, t.tipo, Buffer.from(t.bytes));
          return true;
        }
        if (ruta === '/api/animacion/sonido_ui' || ruta === '/api/animacion/sonido_ui/archivo') {
          const archivo = ruta.endsWith('/archivo');
          if (!id) { aqui(404, {error: 'falta el id del sonido'}); return true; }
          const n = url.searchParams.has('n') ? param(url, 'n') : '0';
          if (archivo && (n === undefined || !/^\d{1,4}$/.test(n))) { aqui(404, {error: 'faltan id o n válidos'}); return true; }
          const f = abrirMenu();
          if (!f) { aqui(500, {error: falloMenu}); return true; }
          const r = resolverSonidoUi(f, id);
          if (!archivo) { json(res, responder, 200, {...r, ...(r.motivo ? {aviso: avisoSonido(id, r.motivo)} : {})}, req); return true; }
          const a = r.archivos[Number(n)];
          if (!a?.reproducible) { aqui(404, {error: 'el sonido no tiene ese archivo reproducible'}); return true; }
          responder(res, 200, /\.wav$/i.test(a.nombre) ? 'audio/wav' : 'audio/ogg', Buffer.from(bytesSonido(f, id, Number(n))));
          return true;
        }
        if (ruta === '/api/animacion/sonido') {
          const sonido = param(url, 'sonido');
          const n = param(url, 'n') ?? '0';
          if (!id || !sonido || !/^\d{1,4}$/.test(n)) { aqui(404, {error: 'faltan id, sonido o n válidos'}); return true; }
          const p = paqueteDe(id, param(url, 'pack'), sonidosDe(url));
          const def = (Object.hasOwn(p.sonidos ?? {}, sonido) ? p.sonidos : Object.hasOwn(p.rig?.sonidos ?? {}, sonido) ? p.rig.sonidos : {})[sonido];
          if (!def || Number(n) >= def.archivos.length) { aqui(404, {error: 'el sonido no pertenece a la criatura'}); return true; }
          responder(res, 200, 'audio/ogg', Buffer.from(bytesSonido(abrir(), sonido, Number(n))));
          return true;
        }
        aqui(404, {error: 'recurso desconocido'});
      } catch (e) { fallo(res, responder, e); }
      return true;
    },
  };
}
