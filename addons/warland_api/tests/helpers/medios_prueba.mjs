// Medios sintéticos para las pruebas de vídeo (se generan con el `ffmpeg` del sistema; nada de Mojang ni de addons).
import {spawnSync} from 'node:child_process';
import path from 'node:path';
import {localizarFfmpeg} from '../../tools/simulador/animacion/ffmpeg.mjs';

let info;

/**
 * El sondeo único de `ffmpeg` para todas las pruebas: se hace una vez por proceso y, si falló de forma pasajera (la
 * máquina cargada), se repite una vez antes de darlo por válido. Un `ffmpeg` ausente es un resultado legítimo (las pruebas
 * se omiten con AVISO); un `ffmpeg` que existe pero no respondió es un error ruidoso, nunca una omisión silenciosa.
 * @returns {ReturnType<typeof localizarFfmpeg>}
 */
export function infoFfmpeg() {
  if (info?.disponible) return info;
  info = localizarFfmpeg();
  if (!info.disponible && info.transitorio) info = localizarFfmpeg();
  return info;
}

export function hayFfmpeg() {
  return infoFfmpeg().disponible;
}

/** Motivo para omitir las pruebas que necesitan `ffmpeg` (con `libvorbis`), o `false` si se pueden ejecutar. */
export function omitirSinFfmpeg() {
  const i = infoFfmpeg();
  if (!i.disponible && i.transitorio) throw new Error(`ffmpeg existe pero no respondió al sondeo tras reintentarlo: ${i.motivo}`);
  let motivo = false;
  if (!i.disponible) motivo = `ffmpeg no disponible (${i.motivo})`;
  else if (!i.codificadores.has('libvorbis')) motivo = 'a ffmpeg le falta libvorbis';
  if (motivo) console.warn(`AVISO: se omiten las pruebas que necesitan ffmpeg: ${motivo}`);
  return motivo;
}

/** `ffmpeg`/`ffprobe` ya sondeados para las pruebas que no se omiten; falla con el motivo si no están. */
export function binariosPrueba() {
  const i = infoFfmpeg();
  if (!i.disponible) throw new Error(`ffmpeg de prueba no disponible: ${i.motivo}`);
  return i;
}

function correr(args) {
  const i = binariosPrueba();
  const r = spawnSync(i.ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', '-threads', '1', ...args], {encoding: 'utf8', timeout: 120000});
  if (r.error) throw new Error(`ffmpeg de prueba no se pudo ejecutar: ${r.error.code ?? r.error.message}`);
  if (r.status !== 0) throw new Error(`ffmpeg de prueba falló: ${String(r.stderr).slice(-300)}`);
}

/** `.ogg` de un pitido (con `silencio_inicial_s` de silencio antes). Devuelve su ruta. */
export function crearOggPitido({dir, nombre, frecuencia = 880, duracion_s = 0.3, silencio_inicial_s = 0}) {
  const ruta = path.join(dir, /\.ogg$/i.test(nombre) ? nombre : `${nombre}.ogg`);
  const args = ['-f', 'lavfi', '-i', `sine=frequency=${frecuencia}:duration=${duracion_s}:sample_rate=22050`];
  if (silencio_inicial_s > 0) args.push('-af', `adelay=${Math.round(silencio_inicial_s * 1000)}:all=1`);
  correr([...args, '-ac', '1', '-c:a', 'libvorbis', ruta]);
  return ruta;
}

/** MP4 de `testsrc` con un pitido en `pitido_en_s` sobre silencio. Devuelve su ruta. */
export function crearVideoPitido({dir, nombre, duracion_s, pitido_en_s, ancho = 320, alto = 180, fps = 30}) {
  const ruta = path.join(dir, /\.mp4$/i.test(nombre) ? nombre : `${nombre}.mp4`);
  correr([
    '-f', 'lavfi', '-i', `testsrc=size=${ancho}x${alto}:rate=${fps}`,
    '-f', 'lavfi', '-i', 'sine=frequency=880:duration=0.3:sample_rate=48000',
    '-filter_complex', `[1:a]adelay=${Math.round(pitido_en_s * 1000)}:all=1,apad[a]`,
    '-map', '0:v', '-map', '[a]', '-t', String(duracion_s),
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-ar', '48000', '-ac', '2', ruta,
  ]);
  return ruta;
}

/** MP4 de solo audio (sin imagen) de `duracion_s` con un pitido a `pitido_en_s`; barato aunque dure una hora. */
export function crearAudioLargoPitido({dir, nombre, duracion_s, pitido_en_s}) {
  const ruta = path.join(dir, /\.mp4$/i.test(nombre) ? nombre : `${nombre}.mp4`);
  correr([
    '-f', 'lavfi', '-i', 'sine=frequency=880:duration=0.3:sample_rate=8000',
    '-filter_complex', `[0:a]adelay=${Math.round(pitido_en_s * 1000)}:all=1,apad[a]`,
    '-map', '[a]', '-t', String(duracion_s), '-c:a', 'aac', '-b:a', '8k', '-ar', '8000', '-ac', '1', ruta,
  ]);
  return ruta;
}
