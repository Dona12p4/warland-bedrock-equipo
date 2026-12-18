// Del cliente observado de la traza a los sonidos que se mezclan en el MP4 (`adelay` + `amix`). El filtro solo lleva
// números calculados aquí: ningún id ni ruta del pack entra en el `filter_complex`.
import {duracionOgg, OggNoAnalizable} from '../packs/ogg.js';
import {bytesSonido, ajustesSonido, resolverSonidoUi} from './paquete.mjs';
import {avisoSonido} from './aviso_sonido.js';
import {decodificarAudio} from './ffmpeg.mjs';

const TASA = 48000;
const TONO_MIN = 0.25;
const TONO_MAX = 4;
const VOLUMEN_MAX = 10;

function emisor(avisos) {
  return (t) => {
    if (typeof avisos === 'function') avisos(t);
    else if (Array.isArray(avisos)) avisos.push(t);
    else if (avisos && typeof avisos.aviso === 'function') avisos.aviso(t);
  };
}

/**
 * Sonidos que se mezclan: los eventos `sonido` del cliente observado con `t_s >= 0` y archivo legible. El archivo es
 * siempre la variante 0 de la definición (supuesto: igual que la traza). Los omitidos se avisan y, si se pasa `omitidos`
 * (array), se añaden como `{t_s, id, omitido}` para el JSON del vídeo. `paquete` se acepta por simetría con el resto de
 * la API, pero el archivo y los bytes salen de la traza y de `fuentes`. `silencio_inicial_ms` queda en 0: lo rellena quien
 * escribe el `.ogg` a disco con `medirSilencioInicial`.
 * @returns {object[]} EventoSonidoMezcla[]
 */
export function eventosSonidoDe(cliente, {fuentes, paquete, avisos, omitidos} = {}) {
  const avisar = emisor(avisos);
  const salida = [];
  const avisados = new Set(); // un aviso de sonido por id
  const omitir = (e, motivo, texto) => { if (texto) avisar(texto); omitidos?.push({t_s: e.t_s, id: e.id, omitido: motivo}); };
  for (const e of (cliente && cliente.eventos) ?? []) {
    if (!e || e.tipo !== 'sonido') continue;
    const id = String(e.id);
    if (!Number.isFinite(e.t_s)) { omitir(e, 'instante no válido', `sonido ${id}: instante no válido, se omite`); continue; }
    if (e.t_s < 0) { omitir(e, 'antes de t = 0', `sonido ${id}: empieza antes de t = 0 (${e.t_s} s), se omite`); continue; }
    if (typeof e.archivo !== 'string' || !e.archivo) {
      // Un id que sí se resuelve no avisa: decir «sin archivo» sería falso.
      const {motivo} = resolverSonidoUi(fuentes, id);
      omitir(e, 'sin archivo', motivo && !avisados.has(id) ? (avisados.add(id), avisoSonido(id, motivo)) : undefined);
      continue;
    }
    let bytes;
    try {
      bytes = bytesSonido(fuentes, id, 0);
      if (/\.ogg$/i.test(e.archivo)) duracionOgg(bytes);
    } catch (err) {
      if (!(err instanceof OggNoAnalizable) && err?.name !== 'ErrorCriatura') throw err;
      omitir(e, 'archivo ilegible', avisados.has(id) ? undefined : (avisados.add(id), avisoSonido(id, 'sin archivo')));
      continue;
    }
    const {volumen, tono} = ajustesSonido(fuentes, id, avisos);
    salida.push({t_s: e.t_s, id, archivo: e.archivo, bytes, volumen, tono, silencio_inicial_ms: 0});
  }
  return salida;
}

const num = (v) => Number(v.toFixed(6));

/**
 * `filter_complex` que mezcla `sonidos` (entradas `primeraEntrada + k`) en `[a]`: estéreo a 48 kHz, volumen, tono
 * (`asetrate`, cambia la duración como en el juego), retardo `adelay` y `amix` sin normalizar. Sin sonidos, una pista
 * silenciosa de `duracion_s` para que el MP4 lleve siempre audio.
 */
export function construirFiltroAudio(sonidos, {duracion_s, primeraEntrada}) {
  const dur = Number.isFinite(duracion_s) && duracion_s > 0 ? num(duracion_s) : 1;
  if (!sonidos.length) return `anullsrc=r=${TASA}:cl=stereo,atrim=duration=${dur}[a]`;
  const primera = Number.isInteger(primeraEntrada) && primeraEntrada >= 0 ? primeraEntrada : 1;
  const partes = sonidos.map((s, k) => {
    const d = Math.max(0, Math.round(Number(s.t_s) * 1000));
    const v = Number.isFinite(s.volumen) ? Math.min(VOLUMEN_MAX, Math.max(0, s.volumen)) : 1;
    const tono = Number.isFinite(s.tono) ? Math.min(TONO_MAX, Math.max(TONO_MIN, s.tono)) : 1;
    if (!Number.isFinite(d)) throw new RangeError('instante de sonido no válido');
    return `[${primera + k}:a]aresample=${TASA},aformat=channel_layouts=stereo,volume=${num(v)},asetrate=${Math.round(TASA * tono)},aresample=${TASA},adelay=${d}|${d}[a${k}]`;
  });
  const entradas = sonidos.map((_, k) => `[a${k}]`).join('');
  return `${partes.join(';')};${entradas}amix=inputs=${sonidos.length}:normalize=0:duration=longest,apad=whole_dur=${dur}[a]`;
}

/**
 * Milisegundos de silencio propio al inicio del audio de `ruta` (primer instante con amplitud > 1e-3). Se anota; no se
 * recorta. `ffmpegInfo` es lo que devuelve `localizarFfmpeg`.
 */
export async function medirSilencioInicial(ruta, ffmpegInfo) {
  const tasa = 16000;
  const m = await decodificarAudio(ruta, {canales: 1, tasa, ffmpeg: ffmpegInfo?.ffmpeg});
  let i = 0;
  while (i < m.length && Math.abs(m[i]) <= 1e-3) i++;
  return Math.round((i / tasa) * 1000);
}
