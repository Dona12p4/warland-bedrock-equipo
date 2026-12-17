// Detección del primer sonido por energía sobre el ruido de fondo (sin dependencias). Sirve para alinear una grabación
// con la simulación: nunca inventa un arranque; si no lo ve claro, lo dice y se pide `--desfase`.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {decodificarAudio, sondear, localizarFfmpeg} from './ffmpeg.mjs';
import {medirSilencioInicial} from './mezcla_audio.mjs';

/** Umbrales con nombre (se vuelcan a los supuestos de la comparación). */
export const UMBRALES_ARRANQUE = Object.freeze({
  ventana_ms: 10, // ventana de energía RMS
  ruido_ms: 500, // tramo inicial que define el ruido de fondo
  factor: 8, // umbral = factor × ruido RMS
  minimo: 1e-3, // suelo del umbral (RMS)
  sostenido_ms: 30, // tiempo que debe mantenerse por encima del umbral
  ruido_alto: 0.05, // RMS de fondo por encima del cual la grabación no es fiable
});
const TASA_DEFECTO = 16000;
/** Segundos del principio de la grabación que se decodifican para buscar el arranque (acota la memoria: 120 s son ~8 MB). */
export const VENTANA_DECODIFICACION_S = 120;

/**
 * @returns {{arranque_s: number, ruido_rms: number, umbral: number, claro: true} | {claro: false, motivo: string, ruido_rms: number}}
 */
export function detectarArranque(muestras, {
  tasa = TASA_DEFECTO,
  ventana_ms = UMBRALES_ARRANQUE.ventana_ms,
  ruido_ms = UMBRALES_ARRANQUE.ruido_ms,
  factor = UMBRALES_ARRANQUE.factor,
  minimo = UMBRALES_ARRANQUE.minimo,
  sostenido_ms = UMBRALES_ARRANQUE.sostenido_ms,
} = {}) {
  if (!muestras || muestras.length === 0) return {claro: false, motivo: 'sin_audio', ruido_rms: 0};
  const tam = Math.max(1, Math.round((tasa * ventana_ms) / 1000));
  const nRuido = Math.max(1, Math.round(ruido_ms / ventana_ms));
  const nVentanas = Math.floor(muestras.length / tam);
  const rms = new Float64Array(nVentanas);
  for (let w = 0; w < nVentanas; w++) {
    let s = 0;
    for (let i = w * tam; i < (w + 1) * tam; i++) s += muestras[i] * muestras[i];
    rms[w] = Math.sqrt(s / tam);
  }
  if (nVentanas < nRuido) return {claro: false, motivo: 'demasiado_corta', ruido_rms: 0};
  let sr = 0;
  for (let w = 0; w < nRuido; w++) sr += rms[w] * rms[w];
  const ruido_rms = Math.sqrt(sr / nRuido);
  if (ruido_rms > UMBRALES_ARRANQUE.ruido_alto) return {claro: false, motivo: 'ruido_alto', ruido_rms};
  const umbral = Math.max(minimo, factor * ruido_rms);
  const nSost = Math.max(1, Math.round(sostenido_ms / ventana_ms));
  let racha = 0;
  for (let w = nRuido; w < nVentanas; w++) {
    racha = rms[w] > umbral ? racha + 1 : 0;
    if (racha >= nSost) return {arranque_s: ((w - nSost + 1) * tam) / tasa, ruido_rms, umbral, claro: true};
  }
  return {claro: false, motivo: 'sin_salto', ruido_rms};
}

/**
 * Arranque del primer sonido de una grabación (decodificada en mono a 16 kHz, solo los primeros `VENTANA_DECODIFICACION_S`
 * segundos; si la grabación es más larga el resultado trae `ventana_s`). Sin pista de audio: `sin_audio`.
 */
export async function arranqueDeGrabacion(ruta, ffmpegInfo) {
  const info = ffmpegInfo?.ffmpeg && ffmpegInfo?.ffprobe ? ffmpegInfo : localizarFfmpeg();
  if (!info.disponible) throw new Error(info.motivo);
  const datos = await sondear(ruta, {ffmpeg: info.ffmpeg, ffprobe: info.ffprobe});
  if (!datos.tieneAudio) return {claro: false, motivo: 'sin_audio', ruido_rms: 0};
  const acotada = datos.duracion_s > VENTANA_DECODIFICACION_S;
  const m = await decodificarAudio(ruta, {canales: 1, tasa: TASA_DEFECTO, ffmpeg: info.ffmpeg, ...(acotada ? {duracion_max_s: VENTANA_DECODIFICACION_S} : {})});
  const r = detectarArranque(m, {tasa: TASA_DEFECTO});
  return acotada ? {...r, ventana_s: VENTANA_DECODIFICACION_S} : r;
}

/**
 * Primer sonido que oye el cliente observado: `t_s` de la traza (ya con latencia) más el silencio propio del `.ogg`.
 * `cliente` se acepta por simetría con el resto de la API. `undefined` si no hay sonido.
 */
export async function arranqueDeSimulacion(cliente, eventosSonido, ffmpegInfo) {
  const lista = (eventosSonido ?? []).filter((e) => e && Number.isFinite(e.t_s) && e.bytes?.length);
  if (!lista.length) return undefined;
  const e = lista.reduce((a, b) => (b.t_s < a.t_s ? b : a));
  const info = ffmpegInfo?.ffmpeg ? ffmpegInfo : localizarFfmpeg();
  if (!info.disponible) throw new Error(info.motivo);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'arranque-sim-'));
  try {
    const ruta = path.join(dir, 'sonido.ogg');
    fs.writeFileSync(ruta, e.bytes);
    const silencio_inicial_ms = await medirSilencioInicial(ruta, info);
    return {arranque_s: e.t_s + silencio_inicial_ms / 1000, id: e.id, t_s: e.t_s, silencio_inicial_ms};
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
}
