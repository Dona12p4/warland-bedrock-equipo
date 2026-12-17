// Comparación, Task 10: vídeo lado a lado y lámina de fotogramas emparejados (medios sintéticos; nada de Mojang).
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const imp = (p) => import(pathToFileURL(path.resolve(p)).href);
const {packCriatura} = await imp('tests/helpers/packs_prueba.mjs');
const {omitirSinFfmpeg, crearOggPitido, crearVideoPitido, binariosPrueba} = await imp('tests/helpers/medios_prueba.mjs');
const {abrirFuentes} = await imp('tools/simulador/animacion/fuentes_criaturas.mjs');
const {ejecutarAnimacion} = await imp('tools/simulador/animacion/ejecutar.mjs');
const {generarVideo} = await imp('tools/simulador/animacion/video.mjs');
const {compararConGrabacion, ErrorComparacion} = await imp('tools/simulador/animacion/comparar.mjs');
const {sondear, decodificarAudio, ejecutarFfmpeg} = await imp('tools/simulador/animacion/ffmpeg.mjs');
const {decodificarImagen} = await imp('tools/simulador/packs/imagen.mjs');

const omitir = omitirSinFfmpeg();
const opc = {skip: omitir || false};
// Un único sondeo, el mismo que decide si se omite (no se vuelve a sondear aquí: bajo carga podría fallar).
const info = omitir ? undefined : binariosPrueba();
const FRAME = 1 / 30;
const raices = [];
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'cmp-lado-')); raices.push(d); return d; };
test.after(() => { for (const d of raices) fs.rmSync(d, {recursive: true, force: true}); });

const ID = 'prueba.oso.golpe';
let simulacion; // se genera una vez: 2 s, 64 px, sonidos a 0,6 y 1,6 s (0,5 y 1,5 s más 100 ms de latencia)
async function sim() {
  if (simulacion) return simulacion;
  const dir = tmp();
  const p = path.join(dir, 'pack');
  packCriatura(p, {id: 'oso', addon: 'prueba'});
  crearOggPitido({dir: path.join(p, 'sounds/prueba/oso'), nombre: 'golpe', duracion_s: 0.2});
  const f = abrirFuentes({registro: false, cliente: null, packs: [p]});
  const escenario = {
    nombre: 'prueba_lado',
    animacion: {criatura: {id: 'prueba:oso'}, hastaTick: 40, eventos: [{tick: 10, tipo: 'sonido', id: ID}, {tick: 30, tipo: 'sonido', id: ID}], supuestos: {fps: 30, latencia_eventos_ms: 100}, calidad: 'juego', capturas: [{tick: 0}]},
  };
  const {traza} = await ejecutarAnimacion({escenario, fuentes: f, png: false, tam: 64, conservarFotogramas: true});
  const r = await generarVideo({traza, escenario, fuentes: f, salida: path.join(dir, 'sim.mp4'), fps: 30, tam: 64, calidad: {calidad: 'juego', luz: 'dia', fondo: 'cielo'}});
  simulacion = {archivo: r.archivo, json: r.json, meta: r.meta};
  return simulacion;
}
const arranqueSim = (s) => { const x = s.meta.audio.sonidos.filter((q) => !q.omitido)[0]; return x.t_s + x.silencio_inicial_ms / 1000; };
const grabacionPitido = (extra = {}) => crearVideoPitido({dir: tmp(), nombre: 'grab', duracion_s: 4, pitido_en_s: 1.25, ancho: 320, alto: 180, ...extra});
const comparar = async (extra = {}) => {
  const s = await sim();
  const salida = tmp();
  const r = await compararConGrabacion({videoSimulacion: s, grabacion: extra.grabacion ?? grabacionPitido(), salida, nombre: 'cmp', ffmpegInfo: info, ...extra});
  return {...r, salida};
};
const sha = (ruta) => crypto.createHash('sha256').update(fs.readFileSync(ruta)).digest('hex');
function arranques(m, tasa, umbral = 0.05) {
  const salida = [];
  let ultimo = -Infinity;
  for (let i = 0; i < m.length; i++) {
    if (Math.abs(m[i]) > umbral) { if (i - ultimo > tasa * 0.1) salida.push(i / tasa); ultimo = i; }
  }
  return salida;
}
const rechaza = (promesa, motivo, patron) => assert.rejects(promesa, (e) => {
  assert.ok(e instanceof ErrorComparacion, `${e?.name}: ${e?.message}`);
  if (motivo) assert.equal(e.motivo, motivo);
  if (patron) assert.match(e.message, patron);
  assert.ok(!e.message.includes(os.tmpdir()), 'sin rutas absolutas');
  return true;
});

test('(a) detección automática: desfase = arranque de la grabación - arranque de la simulación', opc, async () => {
  const s = await sim();
  const r = await comparar();
  assert.equal(r.meta.origen_desfase, 'automatico');
  const esperado = 1.25 - arranqueSim(s);
  assert.ok(Math.abs(r.meta.desfase_s - esperado) <= FRAME, `${r.meta.desfase_s} vs ${esperado}`);
  assert.ok(r.meta.avisos.some((t) => /desfase usado/.test(t) && /automatico/.test(t)));
  assert.ok(Number.isFinite(r.meta.arranque_grabacion_s) && Number.isFinite(r.meta.arranque_simulacion_s));
});

test('(b) el lado a lado dura el tramo común y mide alto igual y ancho 64 + escalado', opc, async () => {
  const r = await comparar();
  const d = await sondear(r.lado_a_lado, {ffmpeg: info.ffmpeg, ffprobe: info.ffprobe});
  const [t0, t1] = r.meta.tramo_comun_s;
  assert.ok(Math.abs(d.duracion_s - (t1 - t0)) <= FRAME * 1.5, `${d.duracion_s} vs ${t1 - t0}`);
  assert.equal(d.alto, 64);
  const w = 2 * Math.round((Math.round((64 * 320) / 180)) / 2);
  assert.equal(d.ancho, 64 + w);
  assert.equal(d.tieneAudio, true);
  assert.deepEqual(r.meta.encuadre.lado_a_lado, [64 + w, 64]);
});

test('(c) desfase manual manda y el tramo común es [0, min(2, 3,5)]', opc, async () => {
  const r = await comparar({desfase_s: 0.5});
  assert.equal(r.meta.origen_desfase, 'manual');
  assert.equal(r.meta.desfase_s, 0.5);
  assert.deepEqual(r.meta.tramo_comun_s, [0, 2]);
  assert.equal(r.meta.arranque_grabacion_s, undefined);
});

test('(d) un desfase de 10 s no solapa: ErrorComparacion y no se escribe nada', opc, async () => {
  const s = await sim();
  const salida = tmp();
  await rechaza(compararConGrabacion({videoSimulacion: s, grabacion: grabacionPitido(), salida, nombre: 'cmp', desfase_s: 10, ffmpegInfo: info}), 'sin_solape', /no se solapan/);
  assert.deepEqual(fs.readdirSync(salida), []);
});

test('(e) grabación sin sonido: pide --desfase; con --desfase funciona', opc, async () => {
  const dir = tmp();
  const muda = path.join(dir, 'muda.mp4');
  const q = await ejecutarFfmpeg(['-v', 'error', '-f', 'lavfi', '-i', 'testsrc=size=320x180:rate=30', '-t', '4', '-an', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-y', muda], {ffmpeg: info.ffmpeg});
  assert.equal(q.codigo, 0, q.stderr);
  const s = await sim();
  await rechaza(compararConGrabacion({videoSimulacion: s, grabacion: muda, salida: tmp(), nombre: 'cmp', ffmpegInfo: info}), 'sin_audio', /no hay un arranque de sonido claro \(sin_audio\); pasa --desfase <segundos>/);
  const r = await compararConGrabacion({videoSimulacion: s, grabacion: muda, salida: tmp(), nombre: 'cmp', desfase_s: 0.25, ffmpegInfo: info});
  assert.equal(r.meta.origen_desfase, 'manual');
  const d = await sondear(r.lado_a_lado, {ffmpeg: info.ffmpeg, ffprobe: info.ffprobe});
  assert.equal(d.tieneAudio, true);
});

test('(f) la lámina es un PNG de 4x2 pares y los 8 instantes se reparten por igual', opc, async () => {
  const r = await comparar();
  const img = decodificarImagen(new Uint8Array(fs.readFileSync(r.lamina)), 'l.png');
  const [t0, t1] = r.meta.tramo_comun_s;
  const t = r.meta.fotogramas_lamina.t_s_simulacion;
  assert.equal(t.length, 8);
  assert.equal(r.meta.fotogramas_lamina.t_s_grabacion.length, 8);
  const paso = (t1 - t0) / 8;
  t.forEach((x, i) => { assert.ok(x > t0 && x < t1); assert.ok(Math.abs(x - (t0 + (i + 0.5) * paso)) < 1e-5); });
  for (let i = 1; i < 8; i++) assert.ok(Math.abs(t[i] - t[i - 1] - paso) < 1e-5);
  r.meta.fotogramas_lamina.t_s_grabacion.forEach((x, i) => assert.ok(Math.abs(x - (t[i] + r.meta.desfase_s)) < 1e-5));
  const celdaAncho = 114; // ancho de la grabación escalada a 64 px de alto (la simulación mide 64)
  assert.equal(img.ancho, 4 * celdaAncho + 3 * 4);
  assert.equal(img.alto, 2 * (2 * 64 + 4) + 4);
  // La simulación (arriba a la izquierda, 64x64, sin fondo de lienzo) no es de un solo color: tiene cielo, suelo y criatura.
  const colores = new Set();
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const k = (y * img.ancho + x) * 4; colores.add(`${img.rgba[k]},${img.rgba[k + 1]},${img.rgba[k + 2]}`); }
  assert.ok(colores.size > 1, `la simulación de la lámina es de un solo color (${colores.size})`);
});

test('(g) recorte válido da el mismo alto y se apunta; uno fuera del encuadre lanza error', opc, async () => {
  const r = await comparar({recorte: [0, 0, 160, 90]});
  assert.deepEqual(r.meta.recorte, [0, 0, 160, 90]);
  const d = await sondear(r.lado_a_lado, {ffmpeg: info.ffmpeg, ffprobe: info.ffprobe});
  assert.equal(d.alto, 64);
  assert.equal(d.ancho, 64 + 114); // 160x90 mantiene la proporción 16:9
  const s = await sim();
  const salida = tmp();
  await rechaza(compararConGrabacion({videoSimulacion: s, grabacion: grabacionPitido(), salida, nombre: 'cmp', recorte: [300, 0, 100, 90], ffmpegInfo: info}), 'recorte_invalido', /fuera del encuadre/);
  await rechaza(compararConGrabacion({videoSimulacion: s, grabacion: grabacionPitido(), salida, nombre: 'cmp', recorte: [0, 0, 0, 90], ffmpegInfo: info}), 'recorte_invalido');
  assert.deepEqual(fs.readdirSync(salida), []);
});

test('(h) una grabación ultra ancha (1000x100) se escala con bandas y el alto se mantiene', opc, async () => {
  const g = crearVideoPitido({dir: tmp(), nombre: 'ancha', duracion_s: 4, pitido_en_s: 1.25, ancho: 1000, alto: 100});
  const r = await comparar({grabacion: g});
  const d = await sondear(r.lado_a_lado, {ffmpeg: info.ffmpeg, ffprobe: info.ffprobe});
  assert.equal(d.alto, 64);
  assert.equal(d.ancho, 64 + 128); // como mucho dos veces el alto
  assert.equal(r.meta.encuadre.bandas, true);
  assert.ok(r.meta.avisos.some((t) => /bandas negras/.test(t)));
});

test('(i) un archivo que no es un vídeo lanza ErrorComparacion y no deja MP4 a medias', opc, async () => {
  const falso = path.join(tmp(), 'falso.mp4');
  fs.writeFileSync(falso, 'esto no es un vídeo');
  const s = await sim();
  const salida = tmp();
  await rechaza(compararConGrabacion({videoSimulacion: s, grabacion: falso, salida, nombre: 'cmp', ffmpegInfo: info}), 'no_es_video', /no se pudo leer como vídeo/);
  await rechaza(compararConGrabacion({videoSimulacion: s, grabacion: path.join(salida, 'no-existe.mp4'), salida, nombre: 'cmp', ffmpegInfo: info}), 'no_es_video');
  assert.deepEqual(fs.readdirSync(salida), []);
});

test('(j) solo se escribe en salida y la grabación no se modifica', opc, async () => {
  const g = grabacionPitido();
  const antes = sha(g);
  const dirG = path.dirname(g);
  const lista = fs.readdirSync(dirG);
  const r = await comparar({grabacion: g});
  assert.equal(sha(g), antes);
  assert.deepEqual(fs.readdirSync(dirG), lista);
  assert.deepEqual(fs.readdirSync(r.salida).sort(), ['cmp_comparacion.json', 'cmp_lado_a_lado.mp4', 'cmp_lamina.png']);
  const j = JSON.parse(fs.readFileSync(r.json, 'utf8'));
  assert.ok(!JSON.stringify(j).includes(os.tmpdir()), 'sin rutas absolutas en el JSON');
  assert.ok(j.supuestos.some((t) => /visual/.test(t)) && j.supuestos.some((t) => /canal izquierdo/.test(t)));
});

test('(k) audio por canales: izquierdo = simulación, derecho = grabación, ambos arrancan en su instante', opc, async () => {
  const s = await sim();
  const r = await comparar();
  const [t0] = r.meta.tramo_comun_s;
  const tasa = 16000;
  const izq = arranques(await decodificarAudio(r.lado_a_lado, {canales: 1, tasa, canal: 0, ffmpeg: info.ffmpeg}), tasa)[0];
  const der = arranques(await decodificarAudio(r.lado_a_lado, {canales: 1, tasa, canal: 1, ffmpeg: info.ffmpeg}), tasa)[0];
  assert.ok(izq !== undefined && der !== undefined, `${izq} ${der}`);
  // Instante de la simulación en el tramo; el de la grabación, medido desde su pitido y el desfase.
  assert.ok(Math.abs(izq - (arranqueSim(s) - t0)) <= FRAME * 1.5, `izq ${izq}`);
  assert.ok(Math.abs(der - (1.25 - (t0 + r.meta.desfase_s))) <= FRAME * 1.5, `der ${der}`);
});

test('(l) solape corto (0,3 s a 30 fps) con 8 láminas y 64 láminas sobre 2 s: el último instante se acota al último fotograma', opc, async () => {
  const corto = await comparar({desfase_s: 3.7});
  assert.ok(Math.abs(corto.meta.tramo_comun_s[1] - 0.3) < 1e-5, JSON.stringify(corto.meta.tramo_comun_s));
  assert.equal(corto.meta.fotogramas_lamina.t_s_simulacion.length, 8);
  assert.ok(fs.existsSync(corto.lamina));
  const largo = await comparar({desfase_s: 0, laminas: 64});
  assert.equal(largo.meta.fotogramas_lamina.t_s_simulacion.length, 64);
  const img = decodificarImagen(new Uint8Array(fs.readFileSync(largo.lamina)), 'l.png');
  assert.equal(img.ancho, 4 * 114 + 3 * 4);
  assert.equal(img.alto, 16 * (2 * 64 + 4) + 15 * 4);
});

test('(m) un fallo al extraer los fotogramas de la lámina no deja ningún archivo en salida', opc, async () => {
  const dir = tmp();
  const envoltorio = path.join(dir, 'ffmpeg-falla');
  fs.writeFileSync(envoltorio, `#!/bin/sh\ncase "$*" in *image2pipe*) exit 1;; esac\nexec "${info.ffmpeg}" "$@"\n`, {mode: 0o755});
  const s = await sim();
  const salida = tmp();
  await rechaza(compararConGrabacion({videoSimulacion: s, grabacion: grabacionPitido(), salida, nombre: 'cmp', ffmpegInfo: {ffmpeg: envoltorio, ffprobe: info.ffprobe}}), 'fotograma', /no se pudo extraer un fotograma/);
  assert.deepEqual(fs.readdirSync(salida), []);
});

test('(n) con desfase manual los onsets de los canales difieren: izquierdo = simulación, derecho = grabación', opc, async () => {
  // Con --desfase 0 el pitido de la grabación (1,25 s) cae en 1,25 s del tramo y el de la simulación en ~0,6 s.
  const s = await sim();
  const r = await comparar({desfase_s: 0});
  const tasa = 16000;
  const izq = arranques(await decodificarAudio(r.lado_a_lado, {canales: 1, tasa, canal: 0, ffmpeg: info.ffmpeg}), tasa)[0];
  const der = arranques(await decodificarAudio(r.lado_a_lado, {canales: 1, tasa, canal: 1, ffmpeg: info.ffmpeg}), tasa)[0];
  assert.ok(Math.abs(izq - arranqueSim(s)) <= FRAME * 1.5, `izq ${izq}`);
  assert.ok(Math.abs(der - 1.25) <= FRAME * 1.5, `der ${der}`);
});

test('compararConGrabacion: se niega (sin escribir) si la grabación es una de sus salidas o el vídeo de la simulación', opc, async () => {
  const s = await sim();
  const salida = tmp();
  const g = grabacionPitido();
  for (const nombre of ['cmp_lado_a_lado.mp4', 'cmp_lamina.png', 'cmp_comparacion.json', '.cmp_lado_a_lado.parcial.mp4']) {
    const rec = path.join(salida, nombre);
    fs.copyFileSync(g, rec);
    const antes = sha(rec);
    await rechaza(compararConGrabacion({videoSimulacion: s, grabacion: rec, salida, nombre: 'cmp', desfase_s: 0, ffmpegInfo: info}), 'colision', /grabaci[oó]n/);
    assert.equal(sha(rec), antes, nombre);
    fs.rmSync(rec);
  }
  await rechaza(compararConGrabacion({videoSimulacion: s, grabacion: s.archivo, salida, nombre: 'cmp', desfase_s: 0, ffmpegInfo: info}), 'colision', /grabaci[oó]n/);
  assert.deepEqual(fs.readdirSync(salida), []);
});

test('(h2) una grabación casi 2:1 que solo difiere por el redondeo a par no lleva bandas ni el aviso de grabación muy ancha', opc, async () => {
  const g = crearVideoPitido({dir: tmp(), nombre: 'casi', duracion_s: 4, pitido_en_s: 1.25, ancho: 260, alto: 126});
  const r = await comparar({grabacion: g});
  assert.equal(r.meta.encuadre.bandas, false);
  assert.ok(!r.meta.avisos.some((t) => /bandas negras/.test(t)), JSON.stringify(r.meta.avisos));
  const d = await sondear(r.lado_a_lado, {ffmpeg: info.ffmpeg, ffprobe: info.ffprobe});
  assert.equal(d.alto, 64);
});
