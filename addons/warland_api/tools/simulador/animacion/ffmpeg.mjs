// Envoltura del `ffmpeg`/`ffprobe` del sistema (sin dependencias npm). Todo se lanza sin shell y con los argumentos en
// un array; los mensajes de error no llevan rutas absolutas.
import {spawn, spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {sinRutas} from '../sin_rutas.mjs';

export class ErrorFfmpeg extends Error {
  constructor(mensaje) {
    super(sinRutas(mensaje, {generico: true}));
    this.name = 'ErrorFfmpeg';
  }
}

const MAX_STDERR = 64 * 1024;
const MAX_STDOUT = 512 * 1024 * 1024;
const COLA_ERROR = 600;
const INTENTOS_SONDEO = 4;

function ejecutableEn(dirs, nombre) {
  for (const d of dirs) {
    if (!d) continue;
    const ruta = path.join(d, nombre);
    try {
      if (fs.statSync(ruta).isFile()) { fs.accessSync(ruta, fs.constants.X_OK); return ruta; }
    } catch { /* no está en este directorio */ }
  }
  return undefined;
}

/** Cola del stderr de ffmpeg, en una sola línea y sin rutas. */
function colaDe(stderr) {
  const t = String(stderr).trim().split('\n').slice(-6).join(' | ');
  return t.length > COLA_ERROR ? `…${t.slice(-COLA_ERROR)}` : t;
}

/**
 * Busca `ffmpeg` y `ffprobe` (en `PATH`, o el binario de `WARLAND_FFMPEG`) y comprueba que existan los codificadores
 * `libx264` y `aac`.
 * @returns {{disponible: true, ffmpeg: string, ffprobe: string, version: string, codificadores: Set<string>} | {disponible: false, motivo: string, transitorio?: true}}
 */
export function localizarFfmpeg({env = process.env} = {}) {
  const exe = process.platform === 'win32' ? '.exe' : '';
  const dirs = String(env.PATH ?? '').split(path.delimiter);
  let ffmpeg;
  if (env.WARLAND_FFMPEG) {
    try { if (fs.statSync(env.WARLAND_FFMPEG).isFile()) { fs.accessSync(env.WARLAND_FFMPEG, fs.constants.X_OK); ffmpeg = env.WARLAND_FFMPEG; } } catch { /* se informa abajo */ }
    if (!ffmpeg) return {disponible: false, motivo: 'WARLAND_FFMPEG no apunta a un ffmpeg ejecutable'};
  } else {
    ffmpeg = ejecutableEn(dirs, `ffmpeg${exe}`);
    if (!ffmpeg) return {disponible: false, motivo: 'ffmpeg no está en el PATH (instálalo o fija WARLAND_FFMPEG)'};
  }
  const ffprobe = ejecutableEn([path.dirname(ffmpeg), ...dirs], `ffprobe${exe}`);
  if (!ffprobe) return {disponible: false, motivo: 'ffmpeg está, pero falta ffprobe junto a él o en el PATH'};
  // Los dos sondeos pueden fallar de forma pasajera con la máquina cargada (EAGAIN, falta de memoria, tiempo agotado):
  // se reintentan antes de dar `ffmpeg` por ausente, y el motivo dice qué falló.
  let v;
  let lista = '';
  let fallo = '';
  for (let intento = 0; intento < INTENTOS_SONDEO; intento++) {
    if (intento > 0) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 300 * intento);
    v = spawnSync(ffmpeg, ['-hide_banner', '-version'], {encoding: 'utf8', timeout: 30000});
    if (v.error || v.status !== 0) { fallo = `ffmpeg no se pudo ejecutar (${v.error?.code ?? `estado ${v.status}`})`; continue; }
    const e = spawnSync(ffmpeg, ['-hide_banner', '-encoders'], {encoding: 'utf8', timeout: 30000, maxBuffer: 16 * 1024 * 1024});
    if (e.error || e.status !== 0) { fallo = `ffmpeg no pudo listar sus codificadores (${e.error?.code ?? `estado ${e.status}`})`; continue; }
    lista = String(e.stdout);
    fallo = '';
    break;
  }
  if (fallo) return {disponible: false, motivo: fallo, transitorio: true}; // existe pero no respondió: no es lo mismo que ausente
  const codificadores = new Set([...lista.matchAll(/^\s*[VAS][.\w]{5}\s+(\S+)/gm)].map((m) => m[1]));
  for (const c of ['libx264', 'aac']) {
    if (!codificadores.has(c)) return {disponible: false, motivo: `a este ffmpeg le falta el codificador ${c}`};
  }
  const version = (/version\s+(\S+)/.exec(String(v.stdout)) ?? [])[1] ?? 'desconocida';
  return {disponible: true, ffmpeg, ffprobe, version, codificadores};
}

const memoLocalizar = new Map(); // `${WARLAND_FFMPEG}\0${PATH}` → resultado disponible
/** Como `localizarFfmpeg`, pero solo recuerda los aciertos (un fallo siempre vuelve a sondear). Evita 2 `spawnSync` por exportación. */
export function localizarFfmpegMemo(env = process.env) {
  const clave = `${env.WARLAND_FFMPEG ?? ''}\0${env.PATH ?? ''}`;
  const previo = memoLocalizar.get(clave);
  if (previo) return previo;
  const info = localizarFfmpeg({env});
  if (info.disponible) memoLocalizar.set(clave, info);
  return info;
}

let cache;
function binarios(opciones = {}) {
  if (opciones.ffmpeg && opciones.ffprobe) return opciones;
  const info = cache?.disponible ? cache : localizarFfmpeg(); // un fallo nunca se guarda: la siguiente llamada vuelve a sondear
  if (!info.disponible) throw new ErrorFfmpeg(info.motivo);
  cache = info;
  return {ffmpeg: opciones.ffmpeg ?? info.ffmpeg, ffprobe: opciones.ffprobe ?? info.ffprobe};
}

/**
 * Ejecuta `ffmpeg` con `args` (array; sin shell). `entrada` se escribe en `stdin`. `ffmpeg` (opción) fija el binario.
 * @returns {Promise<{codigo: number, stdout: Buffer, stderr: string}>}
 */
export function ejecutarFfmpeg(args, {entrada, limite_ms = 120000, ffmpeg, maxStdout} = {}) {
  return ejecutar(ffmpeg ?? binarios().ffmpeg, args, {entrada, limite_ms, maxStdout});
}

function ejecutar(binario, args, {entrada, limite_ms, maxStdout = MAX_STDOUT}) {
  if (!Array.isArray(args)) throw new ErrorFfmpeg('los argumentos de ffmpeg deben ser un array');
  return new Promise((resolver, rechazar) => {
    const hijo = spawn(binario, args.map(String), {stdio: [entrada ? 'pipe' : 'ignore', 'pipe', 'pipe'], shell: false});
    const trozos = [];
    let tam = 0;
    let stderr = '';
    let terminado = false;
    const fin = (f) => { if (!terminado) { terminado = true; clearTimeout(reloj); f(); } };
    const reloj = setTimeout(() => { hijo.kill('SIGKILL'); fin(() => rechazar(new ErrorFfmpeg(`ffmpeg superó el límite de ${limite_ms} ms`))); }, limite_ms);
    hijo.on('error', (e) => fin(() => rechazar(new ErrorFfmpeg(`no se pudo lanzar ffmpeg (${e.code ?? e.message})`))));
    hijo.stdout.on('data', (d) => {
      tam += d.length;
      if (tam > maxStdout) { hijo.kill('SIGKILL'); fin(() => rechazar(new ErrorFfmpeg('la salida de ffmpeg es demasiado grande'))); return; }
      trozos.push(d);
    });
    hijo.stderr.on('data', (d) => { if (stderr.length < MAX_STDERR) stderr += d.toString('utf8'); });
    if (entrada) {
      hijo.stdin.on('error', () => { /* EPIPE: ffmpeg terminó antes de leer todo; el código de salida lo dirá */ });
      hijo.stdin.end(entrada);
    }
    hijo.on('close', (codigo) => fin(() => resolver({codigo: codigo ?? -1, stdout: Buffer.concat(trozos), stderr})));
  });
}

/**
 * Abre un codificador MP4: los fotogramas RGBA entran por `stdin` con contrapresión; el audio sale del `filtro`
 * (`filter_complex`, que debe producir `[a]`) con las `entradasAudio` (`-i` 1..N). `salida` se borra si algo falla.
 * @returns {{escribir(rgba: Uint8Array): Promise<void>, cerrar(): Promise<{codigo: number, stderr: string}>, abortar(): void}}
 */
export function abrirCodificador({ffmpeg, ancho, alto, fps, entradasAudio = [], filtro, duracion_s, salida, hilos}) {
  const bin = ffmpeg ?? binarios().ffmpeg;
  for (const [n, v] of [['ancho', ancho], ['alto', alto], ['fps', fps], ['duracion_s', duracion_s]]) {
    if (!Number.isFinite(v) || v <= 0) throw new ErrorFfmpeg(`parámetro de vídeo no válido: ${n}`);
  }
  const args = ['-hide_banner', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${ancho}x${alto}`, '-r', String(fps), '-i', 'pipe:0'];
  for (const e of entradasAudio) args.push('-i', e.ruta);
  args.push('-filter_complex', filtro, '-map', '0:v', '-map', '[a]', ...(hilos ? ['-threads', String(hilos)] : []), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-ar', '48000', '-ac', '2',
    '-t', String(duracion_s), '-movflags', '+faststart', '-y', salida);
  const hijo = spawn(bin, args, {stdio: ['pipe', 'ignore', 'pipe'], shell: false});
  const tamFotograma = ancho * alto * 4;
  let stderr = '';
  let fallo = null;
  let cerrado = false;
  let codigoSalida = null;
  let abortado = false;
  const alCerrar = [];
  const borrar = () => { try { fs.rmSync(salida, {force: true}); } catch { /* ya no está */ } };
  const falla = (msg) => { fallo ??= new ErrorFfmpeg(msg); };
  hijo.stderr.on('data', (d) => { if (stderr.length < MAX_STDERR) stderr += d.toString('utf8'); });
  hijo.stdin.on('error', () => falla(`ffmpeg dejó de aceptar fotogramas: ${colaDe(stderr)}`));
  hijo.on('error', (e) => { falla(`no se pudo lanzar ffmpeg (${e.code ?? e.message})`); cerrado = true; for (const f of alCerrar.splice(0)) f(); });
  hijo.on('close', (c) => {
    codigoSalida = c ?? -1;
    cerrado = true;
    if (!abortado && codigoSalida !== 0) falla(`ffmpeg terminó con código ${codigoSalida}: ${colaDe(stderr)}`);
    if (fallo || (!abortado && codigoSalida !== 0)) borrar(); // nunca queda un MP4 a medias aunque nadie llame a cerrar()/abortar()
    for (const f of alCerrar.splice(0)) f();
  });
  const cerrada = () => (cerrado ? Promise.resolve() : new Promise((r) => alCerrar.push(r)));

  return {
    async escribir(rgba) {
      if (fallo) { borrar(); throw fallo; }
      if (cerrado) { falla('ffmpeg terminó antes de recibir todos los fotogramas'); borrar(); throw fallo; }
      if (!rgba || rgba.length !== tamFotograma) throw new ErrorFfmpeg(`el fotograma debe tener ${tamFotograma} bytes`);
      const buf = Buffer.from(rgba.buffer, rgba.byteOffset, rgba.byteLength);
      if (hijo.stdin.write(buf)) return;
      await new Promise((resolver) => {
        const listo = () => {
          hijo.stdin.off('drain', listo);
          hijo.stdin.off('error', listo);
          const i = alCerrar.indexOf(listo);
          if (i >= 0) alCerrar.splice(i, 1);
          resolver();
        };
        hijo.stdin.once('drain', listo);
        hijo.stdin.once('error', listo);
        alCerrar.push(listo);
      });
      if (fallo || (cerrado && codigoSalida !== 0)) { falla('ffmpeg terminó antes de recibir todos los fotogramas'); borrar(); throw fallo; }
    },
    async cerrar() {
      if (!cerrado && !hijo.stdin.destroyed) hijo.stdin.end();
      await cerrada();
      if (fallo) { borrar(); throw fallo; }
      return {codigo: codigoSalida, stderr: sinRutas(stderr, {generico: true})};
    },
    abortar() {
      abortado = true;
      falla('codificación cancelada');
      try { hijo.stdin.destroy(); } catch { /* ya cerrado */ }
      if (!cerrado) hijo.kill('SIGKILL');
      cerrada().then(borrar);
      borrar();
    },
  };
}

const fraccion = (t) => {
  const m = /^(\d+)\/(\d+)$/.exec(String(t ?? ''));
  return m && Number(m[2]) > 0 ? Number(m[1]) / Number(m[2]) : Number(t);
};

/** Datos de un medio con `ffprobe`. */
export async function sondear(ruta, opciones = {}) {
  const {ffprobe} = binarios(opciones);
  const r = await ejecutar(ffprobe, ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', '--', ruta], {limite_ms: 120000});
  if (r.codigo !== 0) throw new ErrorFfmpeg(`ffprobe no pudo leer el medio: ${colaDe(r.stderr)}`);
  let j;
  try { j = JSON.parse(r.stdout.toString('utf8')); } catch { throw new ErrorFfmpeg('ffprobe devolvió una respuesta ilegible'); }
  const flujos = Array.isArray(j.streams) ? j.streams : [];
  const v = flujos.find((s) => s.codec_type === 'video');
  const a = flujos.find((s) => s.codec_type === 'audio');
  const fps = v ? fraccion(v.avg_frame_rate) || fraccion(v.r_frame_rate) : 0;
  const duracion_s = Number(j.format?.duration ?? v?.duration ?? a?.duration ?? 0); // sin imagen, la del audio
  const salida = {
    duracion_s: Number.isFinite(duracion_s) ? duracion_s : 0,
    fps: Number.isFinite(fps) ? fps : 0,
    ancho: Number(v?.width ?? 0),
    alto: Number(v?.height ?? 0),
    fotogramas: Number(v?.nb_frames) || (v ? Math.round(duracion_s * fps) : 0),
    tieneAudio: Boolean(a),
  };
  if (a) salida.audio = {canales: Number(a.channels), tasa: Number(a.sample_rate)};
  return salida;
}

/** Techo de la salida de una decodificación de audio (la ventana de 120 s a 16 kHz mono f32 son unos 8 MB). */
const MAX_DECODIFICACION = 64 * 1024 * 1024;

/**
 * Decodifica la pista de audio a muestras `f32le` (mono por defecto); `canal` elige uno de los canales de origen;
 * `duracion_max_s` decodifica solo los primeros segundos (acota la memoria con grabaciones largas); `maxBytes` es el
 * techo de la salida (por defecto 64 MB).
 */
export async function decodificarAudio(ruta, {canales = 1, tasa = 16000, canal, ffmpeg, duracion_max_s, maxBytes = MAX_DECODIFICACION} = {}) {
  const args = ['-v', 'error'];
  if (duracion_max_s !== undefined) {
    if (!Number.isFinite(duracion_max_s) || duracion_max_s <= 0) throw new ErrorFfmpeg('duracion_max_s debe ser un número de segundos mayor que 0');
    args.push('-t', String(duracion_max_s)); // antes de -i: limita la lectura, no solo la salida
  }
  args.push('-i', ruta, '-vn');
  if (canal !== undefined) args.push('-af', `pan=${canales === 1 ? 'mono' : `${canales}c`}|${Array.from({length: canales}, (_, i) => `c${i}=c${Math.trunc(Number(canal))}`).join('|')}`);
  args.push('-ac', String(canales), '-ar', String(tasa), '-f', 'f32le', 'pipe:1');
  const r = await ejecutarFfmpeg(args, {ffmpeg, limite_ms: 120000, maxStdout: maxBytes});
  if (r.codigo !== 0) throw new ErrorFfmpeg(`no se pudo decodificar el audio: ${colaDe(r.stderr)}`);
  const n = r.stdout.length - (r.stdout.length % 4);
  if (r.stdout.byteOffset % 4 === 0) return new Float32Array(r.stdout.buffer, r.stdout.byteOffset, n / 4); // sin copiar
  const copia = new Uint8Array(n);
  copia.set(r.stdout.subarray(0, n));
  return new Float32Array(copia.buffer);
}
