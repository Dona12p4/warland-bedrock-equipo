// Calidad juego, Task 12: aceptación con el coloso de Venue real (solo lectura; se omite con AVISO si falta la raíz externa,
// el cliente vanilla o ffmpeg). Los ids de addons reales solo aparecen aquí, nunca en `tools/simulador/`.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const imp = (r) => import(pathToFileURL(path.resolve(r)).href);
const {rutaExterna} = await imp('tools/simulador/rutas.mjs');
const {abrirFuentes} = await imp('tools/simulador/animacion/fuentes_criaturas.mjs');
const {construirPaquete} = await imp('tools/simulador/animacion/paquete.mjs');
const {ejecutarAnimacion} = await imp('tools/simulador/animacion/ejecutar.mjs');
const {generarVideo} = await imp('tools/simulador/animacion/video.mjs');
const {compararConGrabacion} = await imp('tools/simulador/animacion/comparar.mjs');
const {eventosSonidoDe} = await imp('tools/simulador/animacion/mezcla_audio.mjs');
const {arranqueDeSimulacion} = await imp('tools/simulador/animacion/arranque_audio.mjs');
const {sondear, decodificarAudio} = await imp('tools/simulador/animacion/ffmpeg.mjs');
const {infoFfmpeg} = await imp('tests/helpers/medios_prueba.mjs');
const {localizarCliente} = await imp('tools/simulador/render/cliente_vanilla.mjs');
const {escenarioColoso, VENUE_BP} = await imp('tests/helpers/escenario_coloso.mjs');

const VENUE_RP = rutaExterna('venue/addon/resource_packs');
/**
 * Grabación del usuario, por prioridad: `WARLAND_GRABACION`; las `evidencias/` de esta carpeta; las de la raíz externa
 * (donde el usuario deja sus capturas aunque se trabaje en otra copia del repositorio). `donde` nunca lleva rutas absolutas.
 */
function localizarGrabacion() {
  if (process.env.WARLAND_GRABACION) return {ruta: process.env.WARLAND_GRABACION, donde: 'variable WARLAND_GRABACION'};
  const local = path.resolve('evidencias/coloso.mp4');
  if (fs.existsSync(local)) return {ruta: local, donde: 'evidencias local'};
  const externa = rutaExterna('warland_api/evidencias/coloso.mp4');
  if (fs.existsSync(externa)) return {ruta: externa, donde: 'evidencias de la raíz externa'};
  return {ruta: local, donde: undefined};
}
const {ruta: GRABACION, donde: DONDE_GRABACION} = localizarGrabacion();
const FPS = 30;
const LATENCIA_MS = 200;

function motivoOmitir() {
  if (!fs.existsSync(VENUE_BP) || !fs.existsSync(VENUE_RP)) return 'no existe venue/addon bajo la raíz externa (WARLAND_EXTERNAL_ROOT)';
  const ff = infoFfmpeg();
  if (!ff.disponible) return `ffmpeg no disponible (${ff.motivo})`;
  if (!localizarCliente().disponible) return 'sin cliente vanilla de Bedrock (el suelo del perfil juego lee grass_top)';
  return false;
}
const motivo = motivoOmitir();
if (motivo) console.warn(`AVISO: se omite la aceptación de calidad juego con el coloso real: ${motivo}`);

const raices = [];
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'juego-real-')); raices.push(d); return d; };
test.after(() => { for (const d of raices) fs.rmSync(d, {recursive: true, force: true}); });
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');

/** Primer instante en que la pista (mono, 16 kHz) supera el silencio: ventanas de 10 ms con RMS > 1e-3 durante 30 ms. */
function primerSonido(m, tasa = 16000) {
  const tam = tasa / 100;
  let racha = 0;
  for (let w = 0; w + tam <= m.length; w += tam) {
    let s = 0;
    for (let i = w; i < w + tam; i++) s += m[i] * m[i];
    racha = Math.sqrt(s / tam) > 1e-3 ? racha + 1 : 0;
    if (racha >= 3) return (w - 2 * tam) / tasa;
  }
  return undefined;
}

let cache;
async function generar() {
  if (cache) return cache;
  const f = abrirFuentes({registro: false, packs: [VENUE_RP]});
  const paquete = construirPaquete(f, 'warland_meteor:geode_colossus');
  const escenario = escenarioColoso({latencia: LATENCIA_MS, manual: false, nombre: 'coloso_juego_real'});
  escenario.animacion.calidad = 'juego';
  escenario.animacion.supuestos = {...escenario.animacion.supuestos, fps: FPS};
  const {traza} = await ejecutarAnimacion({escenario, fuentes: f, paquete, png: false, entornoScript: {confiarOrigen: true}, conservarFotogramas: true});
  assert.deepEqual(traza.errores, []);
  const dir = tmp();
  const r = await generarVideo({traza, escenario, fuentes: f, paquete: traza.paquete, cliente: 'j1', salida: path.join(dir, 'coloso.mp4'), fps: FPS, tam: 256, calidad: {calidad: 'juego', luz: 'dia', fondo: 'cielo'}});
  cache = {f, traza, escenario, dir, r, cliente: traza.clientes.find((c) => c.nombre === 'j1')};
  return cache;
}

test('coloso real con calidad juego: vídeo coherente, sonido a ±1 fotograma del instante con latencia, JSON con supuestos sin calibrar', {skip: motivo, timeout: 600_000}, async () => {
  const {f, traza, r, cliente} = await generar();
  const s = await sondear(r.archivo);
  assert.equal(s.fps, FPS);
  assert.equal(s.ancho, 256);
  assert.ok(s.tieneAudio, 'el MP4 lleva pista de audio');
  const esperada = traza.hastaTick / 20; // sin cola extra: el escenario es explícito
  assert.ok(Math.abs(s.duracion_s - esperada) <= 2 / FPS + 0.05, `duración ${s.duracion_s} contra ${esperada}`);
  assert.equal(r.meta.video.fotogramas, Math.round(esperada * FPS));
  assert.equal(r.meta.video.recortado, false);

  // arranque del sonido en la pista decodificada contra: t_s del evento (ya con latencia) más el silencio inicial del .ogg (el .ogg suena tras su silencio propio)
  const sonidos = eventosSonidoDe(cliente, {fuentes: f, avisos: {aviso() {}, supuesto() {}}});
  assert.ok(sonidos.length >= 1, 'el cliente observado oye al menos un sonido');
  const sim = await arranqueDeSimulacion('j1', sonidos);
  assert.ok(sim, 'arranque de la simulación');
  const decod = await decodificarAudio(r.archivo, {canales: 1, tasa: 16000});
  const medido = primerSonido(decod);
  assert.ok(medido !== undefined, 'la pista decodificada tiene un arranque de sonido');
  assert.ok(Math.abs(medido - sim.arranque_s) <= 1 / FPS, `arranque medido ${medido} s contra esperado ${sim.arranque_s} s (t_s ${sim.t_s} + silencio ${sim.silencio_inicial_ms} ms)`);

  // JSON compañero
  const meta = JSON.parse(fs.readFileSync(r.json, 'utf8'));
  assert.equal(meta.version, 1);
  assert.equal(meta.calidad.perfil, 'juego');
  assert.equal(meta.calidad.calibrado, false, 'el indicador global sigue en false');
  assert.ok(meta.supuestos.some((t) => /sin calibrar/.test(t)), 'los supuestos dicen sin calibrar');
  assert.ok(meta.supuestos.some((t) => /calibrado con capturas/.test(t)), 'y lo calibrado con capturas');
  assert.ok(Array.isArray(meta.avisos) && meta.avisos.some((t) => /^no simulado:/.test(t)), 'lo que no se simula está en avisos');
  assert.ok(meta.audio.sonidos.length >= 1);
  const texto = JSON.stringify(meta);
  assert.ok(!/\/home\/|\/var\/home\//.test(texto), 'sin rutas personales en el JSON');
});

const sinGrabacion = DONDE_GRABACION === undefined;
if (!motivo && sinGrabacion) console.warn('AVISO: sin grabación del usuario en evidencias/ (ni local ni en la raíz externa); se omite la comparación');
else if (!motivo) console.warn(`AVISO: comparación con la grabación del usuario: ${DONDE_GRABACION}`);

test('comparación con la grabación del usuario (solo lectura): desfase con origen, dentro del tramo, grabación intacta', {skip: motivo || (sinGrabacion && 'sin grabación del usuario en evidencias/'), timeout: 600_000}, async () => {
  const {r} = await generar();
  const antes = sha(GRABACION);
  const dirEvidencias = path.dirname(GRABACION);
  const listaAntes = fs.readdirSync(dirEvidencias).sort().join('|');
  const salida = tmp();
  let c;
  try {
    c = await compararConGrabacion({videoSimulacion: {archivo: r.archivo, json: r.json}, grabacion: GRABACION, salida, nombre: 'coloso_comparacion'});
  } catch (e) {
    // sin arranque claro la herramienta pide --desfase: es un resultado válido, no un fallo
    assert.match(e.message, /--desfase/, e.message);
    console.warn(`AVISO: la grabación no tiene arranque de sonido claro (${e.message}); se repite con --desfase 0`);
    c = await compararConGrabacion({videoSimulacion: {archivo: r.archivo, json: r.json}, grabacion: GRABACION, salida, nombre: 'coloso_comparacion', desfase_s: 0});
  }
  const m = c.meta;
  assert.ok(['automatico', 'manual'].includes(m.origen_desfase));
  assert.ok(Number.isFinite(m.desfase_s));
  const [t0, t1] = m.tramo_comun_s;
  assert.ok(t0 >= 0 && t1 > t0, `tramo ${m.tramo_comun_s}`);
  for (const t of m.fotogramas_lamina.t_s_simulacion) assert.ok(t >= t0 - 1e-6 && t <= t1 + 1e-6, `instante ${t} fuera del tramo`);
  assert.equal(sha(GRABACION), antes, 'la grabación no cambió');
  assert.equal(fs.readdirSync(dirEvidencias).sort().join('|'), listaAntes, 'no se escribió nada en evidencias/');
});
