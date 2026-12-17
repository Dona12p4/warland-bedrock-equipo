// Comparación de una simulación con una grabación real: vídeo lado a lado y lámina de fotogramas emparejados. La
// comparación es visual (no mide parecido). Solo se escribe en `salida`; la grabación se lee en solo lectura. Todo lo que
// llega a un filtro de `ffmpeg` son números calculados aquí; ningún texto del usuario ni del pack entra en el grafo.
import fs from 'node:fs';
import path from 'node:path';
import {ejecutarFfmpeg, localizarFfmpeg, sondear} from './ffmpeg.mjs';
import {arranqueDeGrabacion, UMBRALES_ARRANQUE, VENTANA_DECODIFICACION_S} from './arranque_audio.mjs';
import {decodificarImagen} from '../packs/imagen.mjs';
import {pngDesdeRgba} from '../muestras/png.mjs';
import {sinRutas} from '../sin_rutas.mjs';

export class ErrorComparacion extends Error {
  constructor(mensaje, motivo) {
    super(sinRutas(mensaje, {generico: true}));
    this.name = 'ErrorComparacion';
    this.motivo = motivo;
  }
}

const SEPARACION = 4; // px entre celdas de la lámina
const FONDO_LAMINA = 32;
const COLUMNAS = 4;
const LADO_MAX_LAMINA = 360; // alto máximo de cada fotograma de la lámina (acota la memoria; se apunta en los supuestos)
const par = (n) => Math.max(2, 2 * Math.round(n / 2));
const redondear = (n, d = 4) => Number(n.toFixed(d));
const num = (n) => String(redondear(n, 6));

/** Ruta canónica aunque no exista: `realpath` del ancestro existente más cercano más el resto (resuelve enlaces simbólicos). */
export function rutaCanonica(ruta) {
  let actual = path.resolve(ruta);
  const resto = [];
  for (;;) {
    try { return path.join(fs.realpathSync(actual), ...resto); } catch { /* no existe: se sube un nivel */ }
    const padre = path.dirname(actual);
    if (padre === actual) return path.join(actual, ...resto);
    resto.unshift(path.basename(actual));
    actual = padre;
  }
}

/** Nombres de los archivos que escribe una comparación de nombre `nombre` (sin `.mp4`) junto al vídeo de la simulación. */
export function salidasDeComparacion(dir, nombre, nombreVideo) {
  // `nombreVideo` es el nombre exacto con que se escribirá el vídeo (puede ser `.MP4`); el resto se deriva de `nombre`
  return [...(nombreVideo ? [nombreVideo, `${nombreVideo.replace(/\.mp4$/i, '')}.json`] : []), `${nombre}.mp4`, `${nombre}.json`, `${nombre}_lado_a_lado.mp4`, `.${nombre}_lado_a_lado.parcial.mp4`, `${nombre}_lamina.png`, `${nombre}_comparacion.json`]
    .map((n) => path.join(dir, n));
}

/** Primera de `rutas` que es el mismo archivo (o solo difiere en mayúsculas) que `grabacion` (misma ruta real o mismo inodo), o `undefined`. */
export function choqueConGrabacion(grabacion, rutas) {
  const real = rutaCanonica(grabacion);
  let id;
  try { const st = fs.statSync(grabacion); id = `${st.dev}:${st.ino}`; } catch { /* sin inodo: solo se compara la ruta */ }
  for (const r of rutas) {
    const rc = rutaCanonica(r);
    if (rc === real || rc.toLowerCase() === real.toLowerCase()) return r; // también sin distinguir mayúsculas (sistemas de archivos que no las distinguen)
    if (id) { try { const st = fs.statSync(r); if (`${st.dev}:${st.ino}` === id) return r; } catch { /* no existe */ } }
  }
  return undefined;
}

/** Encuadre de la grabación (tras el recorte) para igualar el alto `H`: ancho par y, si pasa de 2H, bandas negras. */
function geometria(H, origenAncho, origenAlto) {
  const ancho = par((origenAncho * H) / origenAlto);
  if (ancho <= 2 * H) return {ancho, alto: H, bandas: false, escalaAncho: ancho, escalaAlto: H, y: 0};
  const ancho2 = par(2 * H);
  const alto0 = Math.min(H, par((origenAlto * ancho2) / origenAncho));
  // el redondeo a par puede dejar 1-2 px de diferencia: eso no son bandas, se estira ese margen (el aviso solo sale con bandas de verdad)
  const alto = H - alto0 <= 2 ? H : alto0;
  return {ancho: ancho2, alto: H, bandas: alto < H, escalaAncho: ancho2, escalaAlto: alto, y: Math.floor((H - alto) / 2)};
}

function filtroGrabacion(geo, recorte) {
  const f = [];
  if (recorte) f.push(`crop=${recorte[2]}:${recorte[3]}:${recorte[0]}:${recorte[1]}`); // el recorte es [x, y, w, h]; crop pide w:h:x:y
  f.push(`scale=${geo.escalaAncho}:${geo.escalaAlto}`);
  if (geo.bandas) f.push(`pad=${geo.ancho}:${geo.alto}:0:${geo.y}:black`);
  f.push('setsar=1');
  return f.join(',');
}

function validarRecorte(recorte, ancho, alto) {
  if (recorte === undefined || recorte === null) return undefined;
  if (!Array.isArray(recorte) || recorte.length !== 4 || !recorte.every((n) => Number.isFinite(n))) {
    throw new ErrorComparacion('el recorte debe ser [x, y, ancho, alto] con números', 'recorte_invalido');
  }
  const [x, y, w, h] = recorte.map((n) => Math.trunc(n));
  if (w <= 0 || h <= 0 || x < 0 || y < 0 || x + w > ancho || y + h > alto) {
    throw new ErrorComparacion(`el recorte [${x}, ${y}, ${w}, ${h}] cae fuera del encuadre de la grabación (${ancho}x${alto})`, 'recorte_invalido');
  }
  return [x, y, w, h];
}

const drawtextPorBinario = new Map(); // solo se guarda un sondeo que respondió: un fallo pasajero no condena al rótulo
async function tieneDrawtext(ffmpeg) {
  if (drawtextPorBinario.has(ffmpeg)) return drawtextPorBinario.get(ffmpeg);
  try {
    const r = await ejecutarFfmpeg(['-hide_banner', '-filters'], {ffmpeg, limite_ms: 120000});
    if (r.codigo !== 0) return false;
    const hay = /\sdrawtext\s/.test(r.stdout.toString('utf8'));
    drawtextPorBinario.set(ffmpeg, hay);
    return hay;
  } catch { return false; }
}

async function sondearVideo(ruta, info, que) {
  let d;
  try { d = await sondear(ruta, {ffmpeg: info.ffmpeg, ffprobe: info.ffprobe}); } catch (e) {
    throw new ErrorComparacion(`${que} no se pudo leer como vídeo (${e.message})`, 'no_es_video');
  }
  if (!(d.ancho > 0 && d.alto > 0 && d.duracion_s > 0)) throw new ErrorComparacion(`${que} no es un vídeo (sin imagen o sin duración)`, 'no_es_video');
  return d;
}

/** Arranque del primer sonido de la simulación según el JSON del vídeo (`t_s` con latencia + silencio propio del `.ogg`). */
function arranqueDeSimulacionJson(meta) {
  const lista = (meta?.audio?.sonidos ?? []).filter((s) => !s.omitido && Number.isFinite(s.t_s));
  if (!lista.length) return undefined;
  const s = lista.reduce((a, b) => (b.t_s < a.t_s ? b : a));
  return s.t_s + (Number(s.silencio_inicial_ms) || 0) / 1000;
}

async function frameBase(ffmpeg, ruta, t_s, vf, nombre) {
  const args = ['-v', 'error', '-ss', num(t_s), '-i', ruta, '-an'];
  if (vf) args.push('-vf', vf);
  args.push('-frames:v', '1', '-f', 'image2pipe', '-c:v', 'png', 'pipe:1');
  const r = await ejecutarFfmpeg(args, {ffmpeg, limite_ms: 60000});
  if (r.codigo !== 0 || !r.stdout.length) throw new ErrorComparacion(`no se pudo extraer un fotograma de ${nombre} en ${num(t_s)} s`, 'fotograma');
  return decodificarImagen(new Uint8Array(r.stdout), `${nombre}.png`);
}

function pegar(destino, anchoDestino, origen, x0, y0) {
  for (let y = 0; y < origen.alto; y++) {
    const de = y * origen.ancho * 4;
    destino.set(origen.rgba.subarray(de, de + origen.ancho * 4), ((y0 + y) * anchoDestino + x0) * 4);
  }
}

/**
 * Compara `videoSimulacion` ({archivo, json}: lo que devuelve `generarVideo`) con `grabacion`. Escribe en `salida`:
 * `<nombre>_lado_a_lado.mp4`, `<nombre>_lamina.png` y `<nombre>_comparacion.json`.
 */
export async function compararConGrabacion({videoSimulacion, grabacion, salida, nombre, desfase_s, recorte, laminas = 8, ffmpegInfo}) {
  if (!videoSimulacion?.archivo || !videoSimulacion?.json) throw new ErrorComparacion('falta el vídeo de la simulación (archivo y json)', 'entrada');
  if (typeof nombre !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(nombre)) throw new ErrorComparacion('el nombre de la comparación solo admite letras, números, "_", "-" y "."', 'entrada');
  if (!Number.isInteger(laminas) || laminas < 1 || laminas > 64) throw new ErrorComparacion('laminas debe ser un entero entre 1 y 64', 'entrada');
  const manual = desfase_s !== undefined && desfase_s !== null;
  if (manual && !Number.isFinite(desfase_s)) throw new ErrorComparacion('--desfase debe ser un número de segundos', 'entrada');
  const info = ffmpegInfo?.ffmpeg && ffmpegInfo?.ffprobe ? {...ffmpegInfo, disponible: true} : localizarFfmpeg();
  if (!info.ffmpeg || !info.ffprobe) throw new ErrorComparacion(`no se puede comparar: ${info.motivo}`, 'sin_ffmpeg');
  try { if (!fs.statSync(grabacion).isFile()) throw new Error('no es un archivo'); } catch { throw new ErrorComparacion('la grabación no existe o no es un archivo', 'no_es_video'); }

  // la grabación es solo lectura: nada de lo que se escribe puede ser ella (ni un enlace a ella)
  if (choqueConGrabacion(grabacion, [videoSimulacion.archivo, videoSimulacion.json, ...salidasDeComparacion(salida, nombre)])) {
    throw new ErrorComparacion('la grabación coincide con uno de los archivos que se escribirían: elige otra carpeta o otro nombre de salida', 'colision');
  }

  let metaSim;
  try { metaSim = JSON.parse(fs.readFileSync(videoSimulacion.json, 'utf8')); } catch { throw new ErrorComparacion('no se pudo leer el JSON del vídeo de la simulación', 'entrada'); }
  const sim = await sondearVideo(videoSimulacion.archivo, info, 'el vídeo de la simulación');
  const rec = await sondearVideo(grabacion, info, 'la grabación');
  const crop = validarRecorte(recorte, rec.ancho, rec.alto);

  const avisos = [];
  const supuestos = [];
  const arranque_simulacion_s = arranqueDeSimulacionJson(metaSim);
  let desfase;
  let origen;
  let arranque_grabacion_s;
  if (manual) {
    desfase = desfase_s;
    origen = 'manual';
  } else {
    const a = await arranqueDeGrabacion(grabacion, info);
    if (!a.claro) throw new ErrorComparacion(`no hay un arranque de sonido claro (${a.motivo}${a.ventana_s ? `; solo se miraron los primeros ${a.ventana_s} s de la grabación` : ''}); pasa --desfase <segundos>`, a.motivo);
    if (arranque_simulacion_s === undefined) throw new ErrorComparacion('no hay un arranque de sonido claro (la simulación no tiene sonidos); pasa --desfase <segundos>', 'sin_sonido_simulacion');
    arranque_grabacion_s = a.arranque_s;
    desfase = a.arranque_s - arranque_simulacion_s;
    origen = 'automatico';
  }
  desfase = redondear(desfase, 6);
  avisos.push(`desfase usado: ${num(desfase)} s (${origen}); es el instante de la grabación en que cae el t = 0 de la simulación`);

  const t0 = Math.max(0, -desfase);
  // La duración de la simulación sale de su JSON (exacta); la del contenedor MP4 suma el relleno del audio.
  const duracionSim = Number.isFinite(metaSim?.video?.duracion_s) && metaSim.video.duracion_s > 0 ? metaSim.video.duracion_s : sim.duracion_s;
  const t1 = Math.min(duracionSim, rec.duracion_s - desfase);
  if (!(t1 - t0 > 0.05)) throw new ErrorComparacion('la grabación y la simulación no se solapan con ese desfase', 'sin_solape');
  const dur = t1 - t0;

  const H = sim.alto;
  const geo = geometria(H, crop ? crop[2] : rec.ancho, crop ? crop[3] : rec.alto);
  if (geo.bandas) avisos.push('la grabación es mucho más ancha que la simulación: se escala para que quepa y se rellena con bandas negras');
  const vfRec = filtroGrabacion(geo, crop);
  const anchoTotal = sim.ancho + geo.ancho;

  supuestos.push(
    'la comparación es visual: no mide el parecido entre la simulación y la grabación',
    `el encuadre de la grabación no se asume igual al de la simulación: se escala sin deformar a la misma altura (${H} px)${crop ? ` tras recortar [${crop.join(', ')}]` : ''}`,
    'audio del vídeo lado a lado: la simulación en el canal izquierdo y la grabación en el derecho, a 48 kHz',
    `arranque de sonido por energía (ventana ${UMBRALES_ARRANQUE.ventana_ms} ms, ruido de los primeros ${UMBRALES_ARRANQUE.ruido_ms} ms, umbral ${UMBRALES_ARRANQUE.factor} × ruido con mínimo ${UMBRALES_ARRANQUE.minimo}, sostenido ${UMBRALES_ARRANQUE.sostenido_ms} ms); solo se decodifican los primeros ${VENTANA_DECODIFICACION_S} s de la grabación`,
    `la lámina reduce cada fotograma a un máximo de ${LADO_MAX_LAMINA} px de alto y separa las celdas ${SEPARACION} px`,
  );

  fs.mkdirSync(salida, {recursive: true});
  const nombres = {mp4: `${nombre}_lado_a_lado.mp4`, png: `${nombre}_lamina.png`, json: `${nombre}_comparacion.json`};
  const rutas = Object.fromEntries(Object.entries(nombres).map(([k, v]) => [k, path.join(salida, v)]));
  const parcial = path.join(salida, `.${nombre}_lado_a_lado.parcial.mp4`);

  // --- vídeo lado a lado ---
  const fps = sim.fps > 0 ? sim.fps : 30;
  const conAudioRec = rec.tieneAudio;
  const conAudioSim = sim.tieneAudio;
  const audio = [];
  const mono = 'aresample=48000,aformat=channel_layouts=stereo,pan=mono|c0=0.5*c0+0.5*c1,apad';
  audio.push(conAudioSim ? `[0:a]${mono}[sa]` : `anullsrc=r=48000:cl=mono,apad[sa]`);
  audio.push(conAudioRec ? `[1:a]${mono}[ra]` : `anullsrc=r=48000:cl=mono,apad[ra]`);
  audio.push('[sa][ra]join=inputs=2:channel_layout=stereo:map=0.0-FL|1.0-FR[a]');
  const drawtext = await tieneDrawtext(info.ffmpeg);
  if (!drawtext) avisos.push('sin drawtext: el vídeo no lleva rótulo de tiempo');
  const construir = (conRotulo) => {
    const v = [
      `[0:v]fps=${num(fps)},setpts=PTS-STARTPTS,setsar=1[sv]`,
      `[1:v]${vfRec},fps=${num(fps)},setpts=PTS-STARTPTS[rv]`,
      `[sv][rv]hstack=inputs=2:shortest=1${conRotulo ? '[h]' : '[v]'}`,
    ];
    if (conRotulo) v.push(`[h]drawtext=text='%{pts\\:flt\\:${num(t0)}} s':x=8:y=8:fontsize=${Math.max(10, Math.round(H / 16))}:fontcolor=white:box=1:boxcolor=black@0.6[v]`);
    return [...v, ...audio].join(';');
  };
  const lanzar = (conRotulo) => ejecutarFfmpeg([
    '-hide_banner', '-loglevel', 'error',
    '-ss', num(t0), '-t', num(dur), '-i', videoSimulacion.archivo,
    '-ss', num(t0 + desfase), '-t', num(dur), '-i', grabacion,
    '-filter_complex', construir(conRotulo), '-map', '[v]', '-map', '[a]',
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-ar', '48000', '-ac', '2',
    '-t', num(dur), '-movflags', '+faststart', '-y', parcial,
  ], {ffmpeg: info.ffmpeg, limite_ms: 300000});
  try {
    let r = await lanzar(drawtext);
    if (r.codigo !== 0 && drawtext) {
      avisos.push('sin drawtext: el vídeo no lleva rótulo de tiempo');
      r = await lanzar(false);
    }
    if (r.codigo !== 0) throw new ErrorComparacion(`ffmpeg no pudo generar el vídeo lado a lado: ${String(r.stderr).trim().split('\n').slice(-4).join(' | ')}`, 'ffmpeg');
  } catch (e) {
    fs.rmSync(parcial, {force: true});
    throw e;
  }

  // --- lámina ---
  const instantes = Array.from({length: laminas}, (_, i) => redondear(t0 + ((i + 0.5) * dur) / laminas, 6));
  const Hl = Math.min(H, LADO_MAX_LAMINA);
  const geoL = geometria(Hl, crop ? crop[2] : rec.ancho, crop ? crop[3] : rec.alto);
  const simAnchoL = par((sim.ancho * Hl) / H);
  const vfSim = Hl === H ? undefined : `scale=${simAnchoL}:${Hl}`;
  const vfRecL = filtroGrabacion(geoL, crop);
  const celdaAncho = Math.max(simAnchoL, geoL.ancho);
  const celdaAlto = 2 * Hl + SEPARACION;
  const filas = Math.ceil(laminas / COLUMNAS);
  const columnas = Math.min(COLUMNAS, laminas);
  const anchoL = columnas * celdaAncho + (columnas - 1) * SEPARACION;
  const altoL = filas * celdaAlto + (filas - 1) * SEPARACION;
  const lienzo = new Uint8Array(anchoL * altoL * 4);
  for (let i = 0; i < lienzo.length; i += 4) { lienzo[i] = lienzo[i + 1] = lienzo[i + 2] = FONDO_LAMINA; lienzo[i + 3] = 255; }
  // Un instante válido del tramo puede caer entre el último fotograma y el final del flujo: se acota al último fotograma.
  const ultimo = (dur_s, fps_) => Math.max(0, dur_s - 1 / (fps_ > 0 ? fps_ : 30));
  const ultimoSim = ultimo(duracionSim, sim.fps);
  const ultimoRec = ultimo(rec.duracion_s, rec.fps);
  let meta;
  try {
  for (let i = 0; i < instantes.length; i++) {
    const fs_ = await frameBase(info.ffmpeg, videoSimulacion.archivo, Math.min(instantes[i], ultimoSim), vfSim, 'simulacion');
    const fg_ = await frameBase(info.ffmpeg, grabacion, Math.min(instantes[i] + desfase, ultimoRec), vfRecL, 'grabacion');
    const x0 = (i % COLUMNAS) * (celdaAncho + SEPARACION);
    const y0 = Math.floor(i / COLUMNAS) * (celdaAlto + SEPARACION);
    pegar(lienzo, anchoL, fs_, x0, y0);
    pegar(lienzo, anchoL, fg_, x0, y0 + Hl + SEPARACION);
  }
  fs.writeFileSync(rutas.png, pngDesdeRgba(anchoL, altoL, lienzo));

  meta = {
    version: 1,
    desfase_s: desfase,
    origen_desfase: origen,
    ...(arranque_grabacion_s !== undefined ? {arranque_grabacion_s: redondear(arranque_grabacion_s, 6)} : {}),
    ...(arranque_simulacion_s !== undefined ? {arranque_simulacion_s: redondear(arranque_simulacion_s, 6)} : {}),
    ...(crop ? {recorte: crop} : {}),
    tramo_comun_s: [redondear(t0, 6), redondear(t1, 6)],
    fotogramas_lamina: {t_s_simulacion: instantes, t_s_grabacion: instantes.map((t) => redondear(t + desfase, 6))},
    encuadre: {
      grabacion_original: [rec.ancho, rec.alto],
      grabacion_escalada: [geo.ancho, geo.alto],
      bandas: geo.bandas,
      lado_a_lado: [anchoTotal, H],
      lamina: [anchoL, altoL],
    },
    archivos: nombres,
    avisos,
    supuestos,
  };
  fs.writeFileSync(rutas.json, `${JSON.stringify(meta, null, 2)}\n`);
  fs.renameSync(parcial, rutas.mp4);
  } catch (e) { // sin resultados a medias: se borra todo lo de esta comparación
    for (const r of [parcial, rutas.mp4, rutas.png, rutas.json]) fs.rmSync(r, {force: true});
    throw e;
  }
  return {lado_a_lado: rutas.mp4, lamina: rutas.png, json: rutas.json, meta};
}
