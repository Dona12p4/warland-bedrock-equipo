// Comparación, Task 9: detección del primer sonido por energía sobre el ruido de fondo.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const imp = (p) => import(pathToFileURL(path.resolve(p)).href);
const {detectarArranque, arranqueDeGrabacion, arranqueDeSimulacion, UMBRALES_ARRANQUE, VENTANA_DECODIFICACION_S} = await imp('tools/simulador/animacion/arranque_audio.mjs');
const {decodificarAudio} = await imp('tools/simulador/animacion/ffmpeg.mjs');
const {omitirSinFfmpeg, crearOggPitido, crearVideoPitido, crearAudioLargoPitido, binariosPrueba} = await imp('tests/helpers/medios_prueba.mjs');

const TASA = 16000;
// Generador pseudoaleatorio determinista (mulberry32) y ruido gaussiano (Box-Muller) con RMS dado.
function ruido(n, rms, semilla = 1) {
  let s = semilla >>> 0;
  const u = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const a = new Float32Array(n);
  for (let i = 0; i < n; i++) a[i] = rms * Math.sqrt(-2 * Math.log(u() + 1e-12)) * Math.cos(2 * Math.PI * u());
  return a;
}
function tono(a, desde_s, dur_s, amp = 0.5, f = 880) {
  const i0 = Math.round(desde_s * TASA);
  const n = Math.round(dur_s * TASA);
  for (let i = 0; i < n && i0 + i < a.length; i++) a[i0 + i] += amp * Math.sin((2 * Math.PI * f * i) / TASA);
}

test('detectarArranque: ruido de 0,002 RMS y un tono desde 1,25 s da 1,25 ± 0,02', () => {
  const a = ruido(3 * TASA, 0.002);
  tono(a, 1.25, 0.3);
  const r = detectarArranque(a);
  assert.equal(r.claro, true);
  assert.ok(Math.abs(r.arranque_s - 1.25) <= 0.02, String(r.arranque_s));
  assert.ok(r.umbral >= r.ruido_rms);
});

test('detectarArranque: solo ruido da sin_salto', () => {
  const r = detectarArranque(ruido(3 * TASA, 0.002, 7));
  assert.deepEqual([r.claro, r.motivo], [false, 'sin_salto']);
});

test('detectarArranque: ruido de fondo de 0,08 RMS da ruido_alto', () => {
  const r = detectarArranque(ruido(3 * TASA, 0.08, 3));
  assert.deepEqual([r.claro, r.motivo], [false, 'ruido_alto']);
  assert.ok(r.ruido_rms > 0.05);
});

test('detectarArranque: 0,3 s de audio da demasiado_corta; vacío da sin_audio', () => {
  assert.equal(detectarArranque(ruido(Math.round(0.3 * TASA), 0.002)).motivo, 'demasiado_corta');
  assert.equal(detectarArranque(new Float32Array(0)).motivo, 'sin_audio');
});

test('detectarArranque: un tono que ya suena en los primeros 0,5 s es ruido_alto y no inventa un arranque', () => {
  const a = ruido(3 * TASA, 0.002);
  tono(a, 0.1, 0.8);
  const r = detectarArranque(a);
  assert.equal(r.claro, false);
  assert.equal(r.motivo, 'ruido_alto');
  assert.equal(r.arranque_s, undefined);
});

test('detectarArranque: un click de 5 ms (menos que sostenido_ms) no cuenta', () => {
  const a = ruido(3 * TASA, 0.002);
  tono(a, 1.0, 0.005, 0.8);
  const r = detectarArranque(a);
  assert.deepEqual([r.claro, r.motivo], [false, 'sin_salto']);
});

test('UMBRALES_ARRANQUE: constantes con nombre y valores del contrato', () => {
  assert.deepEqual(UMBRALES_ARRANQUE, {ventana_ms: 10, ruido_ms: 500, factor: 8, minimo: 1e-3, sostenido_ms: 30, ruido_alto: 0.05});
});

const omitir = omitirSinFfmpeg();
const opciones = {skip: omitir || false};
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'comparar-arranque-'));
const info = omitir ? undefined : binariosPrueba();

test('arranqueDeGrabacion: un MP4 con pitido a 1,25 s da 1,25 ± 0,034', opciones, async () => {
  const dir = tmp();
  try {
    const r = await arranqueDeGrabacion(crearVideoPitido({dir, nombre: 'g', pitido_en_s: 1.25, duracion_s: 3}), info);
    assert.equal(r.claro, true, JSON.stringify(r));
    assert.ok(Math.abs(r.arranque_s - 1.25) <= 0.034, String(r.arranque_s));
  } finally { fs.rmSync(dir, {recursive: true, force: true}); }
});

test('arranqueDeGrabacion: un MP4 sin pista de audio da sin_audio', opciones, async () => {
  const dir = tmp();
  try {
    const ruta = path.join(dir, 'mudo.mp4');
    const {spawnSync} = await import('node:child_process');
    const r0 = spawnSync(info.ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=size=160x90:rate=10', '-t', '1', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-an', ruta]);
    assert.equal(r0.status, 0);
    const r = await arranqueDeGrabacion(ruta, info);
    assert.deepEqual([r.claro, r.motivo], [false, 'sin_audio']);
  } finally { fs.rmSync(dir, {recursive: true, force: true}); }
});

test('arranqueDeSimulacion: t_s 0,75 con 0,2 s de silencio inicial da 0,95 ± 0,03; el menor t_s gana; sin sonidos undefined', opciones, async () => {
  const dir = tmp();
  try {
    const bytes = new Uint8Array(fs.readFileSync(crearOggPitido({dir, nombre: 'p', silencio_inicial_s: 0.2})));
    const ev = (t_s, id) => ({t_s, id, archivo: `${id}.ogg`, bytes, volumen: 1, tono: 1, silencio_inicial_ms: 0});
    const r = await arranqueDeSimulacion({}, [ev(2.0, 'b'), ev(0.75, 'a')], info);
    assert.equal(r.id, 'a');
    assert.equal(r.t_s, 0.75);
    assert.ok(Math.abs(r.arranque_s - 0.95) <= 0.03, String(r.arranque_s));
    assert.ok(Math.abs(r.silencio_inicial_ms - 200) <= 30, String(r.silencio_inicial_ms));
    assert.equal(await arranqueDeSimulacion({}, [], info), undefined);
  } finally { fs.rmSync(dir, {recursive: true, force: true}); }
});

test('arranqueDeGrabacion: decodifica solo una ventana acotada (una grabación larga no se carga entera en memoria)', {...opciones, timeout: 120_000}, async () => {
  const dir = tmp();
  try {
    const larga = crearAudioLargoPitido({dir, nombre: 'hora', duracion_s: 400, pitido_en_s: 3}); // 400 s = más de 3 ventanas; basta para probar la acotación sin sintetizar una hora
    const r = await arranqueDeGrabacion(larga, info);
    assert.equal(r.claro, true, JSON.stringify(r));
    assert.ok(Math.abs(r.arranque_s - 3) <= 0.05, String(r.arranque_s));
    assert.equal(r.ventana_s, VENTANA_DECODIFICACION_S, 'dice la ventana usada');
    // la decodificación acotada produce como mucho la ventana, no la hora entera (400 s a 16 kHz = 6,4 M muestras)
    const m = await decodificarAudio(larga, {canales: 1, tasa: 16000, duracion_max_s: 10});
    assert.ok(m instanceof Float32Array);
    assert.ok(m.length <= 10 * 16000 + 16000 * 0.1, `${m.length} muestras`);
    assert.ok(m.length > 9 * 16000, `${m.length} muestras`);
    // el techo de salida propio de la decodificación hace fallar una orden sin límite sobre un medio enorme
    await assert.rejects(decodificarAudio(larga, {canales: 1, tasa: 16000, maxBytes: 1024 * 1024}), /demasiado grande/);
  } finally { fs.rmSync(dir, {recursive: true, force: true}); }
});

test('arranqueDeGrabacion: un sonido fuera de la ventana da sin_salto y dice qué ventana se miró', {...opciones, timeout: 120_000}, async () => {
  const dir = tmp();
  try {
    const r = await arranqueDeGrabacion(crearAudioLargoPitido({dir, nombre: 'tarde', duracion_s: VENTANA_DECODIFICACION_S + 60, pitido_en_s: VENTANA_DECODIFICACION_S + 30}), info);
    assert.deepEqual([r.claro, r.motivo, r.ventana_s], [false, 'sin_salto', VENTANA_DECODIFICACION_S]);
    const corta = await arranqueDeGrabacion(crearAudioLargoPitido({dir, nombre: 'corta', duracion_s: 5, pitido_en_s: 1}), info);
    assert.equal(corta.claro, true);
    assert.equal(corta.ventana_s, undefined, 'si el medio cabe entero no hay ventana que declarar');
  } finally { fs.rmSync(dir, {recursive: true, force: true}); }
});
