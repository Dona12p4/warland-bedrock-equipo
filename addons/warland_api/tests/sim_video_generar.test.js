// Vídeo, Task 7: generación en flujo, presupuesto y JSON compañero (packs y medios sintéticos; sin material de Mojang).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const imp = (p) => import(pathToFileURL(path.resolve(p)).href);
const {packCriatura} = await imp('tests/helpers/packs_prueba.mjs');
const {omitirSinFfmpeg, crearOggPitido} = await imp('tests/helpers/medios_prueba.mjs');
const {abrirFuentes} = await imp('tools/simulador/animacion/fuentes_criaturas.mjs');
const {ejecutarAnimacion} = await imp('tools/simulador/animacion/ejecutar.mjs');
const {generarVideo} = await imp('tools/simulador/animacion/video.mjs');
const {sondear, decodificarAudio, ejecutarFfmpeg, ErrorFfmpeg} = await imp('tools/simulador/animacion/ffmpeg.mjs');
const {decodificarImagen} = await imp('tools/simulador/packs/imagen.mjs');

const omitir = omitirSinFfmpeg();
const opc = {skip: omitir || false};
const raices = [];
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'video-gen-')); raices.push(d); return d; };
test.after(() => { for (const d of raices) fs.rmSync(d, {recursive: true, force: true}); });

const ID = 'prueba.oso.golpe';

/** Fuentes con un pack cuyo sonido es un pitido real (el `.ogg` de packCriatura no se decodifica). */
function fuentes({sinOgg = false} = {}) {
  const p = path.join(tmp(), 'pack');
  packCriatura(p, {id: 'oso', addon: 'prueba'});
  const ogg = path.join(p, 'sounds/prueba/oso/golpe.ogg');
  if (sinOgg) fs.rmSync(ogg);
  else crearOggPitido({dir: path.dirname(ogg), nombre: 'golpe', duracion_s: 0.2});
  return abrirFuentes({registro: false, cliente: null, packs: [p]});
}
const escenario = (extra = {}, eventos = [{tick: 10, tipo: 'sonido', id: ID}, {tick: 30, tipo: 'sonido', id: ID}]) => ({
  nombre: 'prueba_video',
  animacion: {criatura: {id: 'prueba:oso'}, hastaTick: 40, eventos, supuestos: {fps: 30, latencia_eventos_ms: 100}, calidad: 'juego', capturas: [{tick: 0}, {tick: 10}, {tick: 20}], ...extra},
});
const JUEGO = {calidad: 'juego', luz: 'dia', fondo: 'cielo'};
async function preparar(f, esc = escenario()) {
  const {traza} = await ejecutarAnimacion({escenario: esc, fuentes: f, png: false, tam: 64, conservarFotogramas: true});
  return {traza, esc};
}
async function video(f, extra = {}, esc) {
  const {traza, esc: e} = await preparar(f, esc);
  const dir = tmp();
  const salida = path.join(dir, 'v.mp4');
  const r = await generarVideo({traza, escenario: e, fuentes: f, salida, fps: 30, tam: 64, calidad: JUEGO, ...extra});
  return {...r, dir, salida, traza, esc: e};
}
async function fotogramaMp4(mp4, k, dir) {
  const png = path.join(dir, `f${k}.png`);
  const r = await ejecutarFfmpeg(['-v', 'error', '-y', '-i', mp4, '-vf', `select=eq(n\\,${k})`, '-frames:v', '1', png]);
  assert.equal(r.codigo, 0, r.stderr);
  return decodificarImagen(new Uint8Array(fs.readFileSync(png)), 'f.png');
}
const difMedia = (a, b) => { let s = 0; let n = 0; for (let i = 0; i < a.rgba.length; i += 4) for (let c = 0; c < 3; c++) { s += Math.abs(a.rgba[i + c] - b.rgba[i + c]); n++; } return s / n; };
function arranques(m, tasa, umbral = 0.05) {
  const salida = [];
  let silencio = 0;
  for (let i = 0; i < m.length; i++) {
    if (Math.abs(m[i]) > umbral) { if (silencio === 0 || i - silencio > tasa * 0.1) salida.push(i / tasa); silencio = i; }
  }
  return salida;
}

test('(a)(b)(d) sondeo, arranques de sonido descontando el silencio propio y sin PNG por defecto', opc, async () => {
  const f = fuentes();
  const v = await video(f);
  const s = await sondear(v.salida);
  assert.ok(Math.abs(s.duracion_s - 2) <= 0.034, `duración ${s.duracion_s}`);
  assert.equal(s.fps, 30);
  assert.equal(s.ancho, 64);
  assert.equal(s.alto, 64);
  assert.equal(s.tieneAudio, true);
  const ok = v.meta.audio.sonidos.filter((x) => x.id === ID && !x.omitido);
  assert.equal(ok.length, 2);
  const tasa = 16000;
  const pista = await decodificarAudio(v.salida, {canales: 1, tasa});
  const a = arranques(pista, tasa);
  for (const [i, esperado] of [0.6, 1.6].entries()) {
    const real = a.find((t) => Math.abs(t - (esperado + ok[i].silencio_inicial_ms / 1000)) <= 0.034 + 0.02);
    assert.ok(real !== undefined, `arranque esperado ${esperado}; hay ${a.join(', ')}`);
  }
  assert.equal(v.png.length, 0);
  assert.deepEqual(fs.readdirSync(v.dir).filter((n) => n.endsWith('.png')), [], 'sin PNG con --video por defecto');
  assert.ok(fs.existsSync(v.json));
  const j = JSON.parse(fs.readFileSync(v.json, 'utf8'));
  assert.equal(j.version, 1);
  assert.equal(j.video.fotogramas, 60);
  assert.equal(j.video.archivo, 'v.mp4');
  assert.equal(j.calidad.perfil, 'juego');
  assert.ok(j.supuestos.some((t) => /sin calibrar/.test(t)));
  assert.ok(!JSON.stringify(j).includes(os.tmpdir()), 'sin rutas absolutas');
  assert.equal(Object.hasOwn(j.traza.clientes[0], 'fotogramas'), false);
  assert.ok(Array.isArray(j.traza.avisos));
});

test('(c)(d) tres fotogramas del MP4 se parecen a los PNG de ejecutarAnimacion; incluirPng escribe los PNG', opc, async () => {
  const f = fuentes();
  const esc = escenario();
  const v = await video(f, {incluirPng: true}, esc);
  assert.equal(v.png.length, 3);
  const png = await ejecutarAnimacion({escenario: esc, fuentes: f, dirSalida: tmp(), png: true, tam: 64});
  const porTick = {0: 0, 10: 15, 20: 30};
  for (const [tick, k] of Object.entries(porTick)) {
    const ref = png.archivos.find((x) => x.endsWith(`_${tick}.png`));
    const a = decodificarImagen(new Uint8Array(fs.readFileSync(ref)), 'a.png');
    const b = await fotogramaMp4(v.salida, k, v.dir);
    assert.ok(difMedia(a, b) < 12, `tick ${tick}: diferencia ${difMedia(a, b)}`);
    assert.ok(fs.existsSync(path.join(v.dir, v.png.find((n) => n.endsWith(`_${tick}.png`)))));
  }
});

test('(e) presupuesto: recorta a 1 s, baja el tamaño y omite el sonido tras el corte', opc, async () => {
  const v = await video(fuentes(), {presupuesto: {duracion_max_s: 1, lado_max: 32}});
  const s = await sondear(v.salida);
  assert.equal(s.ancho, 32);
  assert.ok(Math.abs(s.duracion_s - 1) <= 0.034, `duración ${s.duracion_s}`);
  assert.equal(v.meta.video.recortado, true);
  assert.equal(v.meta.video.ancho, 32);
  const tarde = v.meta.audio.sonidos.find((x) => x.id === ID && x.t_s === 1.6);
  assert.equal(tarde.omitido, 'tras el corte');
  assert.ok(v.meta.avisos.some((t) => /recortado a 1 s por el presupuesto/.test(t)), v.meta.avisos.join('\n'));
  assert.ok(v.meta.avisos.some((t) => /pasa del máximo 32/.test(t)));
  assert.ok(v.meta.avisos.some((t) => /sonido .*tras el corte/.test(t)));
});

test('(f) sonido sin definición y con .ogg ausente: avisos, el vídeo sale y el JSON los lista', opc, async () => {
  const f = fuentes({sinOgg: true});
  const v = await video(f, {}, escenario({}, [{tick: 10, tipo: 'sonido', id: ID}, {tick: 20, tipo: 'sonido', id: 'no.existe'}]));
  assert.ok(fs.existsSync(v.salida));
  const omitidos = v.meta.audio.sonidos.filter((x) => x.omitido);
  assert.ok(omitidos.some((x) => x.id === ID), JSON.stringify(omitidos));
  assert.ok(omitidos.some((x) => x.id === 'no.existe'));
  assert.ok(v.meta.avisos.some((t) => /no\.existe/.test(t)));
});

test('(g) sin ningún sonido el MP4 lleva pista de audio y audio.sonidos queda vacío de sonidos mezclados', opc, async () => {
  const esc = escenario({}, []);
  esc.animacion.hastaTick = 20;
  const v = await video(fuentes(), {}, esc);
  const s = await sondear(v.salida);
  assert.equal(s.tieneAudio, true);
  assert.equal(v.meta.audio.sonidos.filter((x) => !x.omitido).length, 0);
});

test('(h) dos sonidos en el mismo tick suenan los dos y la mezcla no recorta', opc, async () => {
  const v = await video(fuentes(), {}, escenario({}, [{tick: 10, tipo: 'sonido', id: ID}, {tick: 10, tipo: 'sonido', id: ID}]));
  assert.equal(v.meta.audio.sonidos.filter((x) => x.id === ID && !x.omitido).length, 2);
  const pista = await decodificarAudio(v.salida, {canales: 1, tasa: 16000});
  let pico = 0;
  for (const x of pista) pico = Math.max(pico, Math.abs(x));
  assert.ok(pico > 0.1, `pico ${pico}`);
  assert.ok(pico <= 1.0, `pico ${pico}`);
});

test('(i) fondo transparente produce vídeo con el supuesto de aplanado', opc, async () => {
  const v = await video(fuentes(), {calidad: {...JUEGO, fondo: 'transparente'}});
  assert.ok(fs.existsSync(v.salida));
  assert.ok(v.meta.supuestos.includes('fondo transparente: el vídeo MP4 no tiene alfa, se aplana sobre negro'));
});

test('(j) memoria acotada: 60 fotogramas a 128 px con RSS máximo por debajo de 300 MB', opc, async () => {
  const f = fuentes();
  const {traza, esc} = await preparar(f);
  let maximo = 0;
  const reloj = setInterval(() => { maximo = Math.max(maximo, process.memoryUsage().rss); }, 5);
  try {
    await generarVideo({traza, escenario: esc, fuentes: f, salida: path.join(tmp(), 'm.mp4'), fps: 30, tam: 128, calidad: JUEGO});
  } finally { clearInterval(reloj); }
  maximo = Math.max(maximo, process.memoryUsage().rss);
  assert.ok(maximo < 300 * 1024 * 1024, `RSS máximo ${(maximo / 1048576).toFixed(0)} MB`);
});

test('(k) tam impar o bucles 0 rechazan con mensaje antes de lanzar ffmpeg', async () => {
  const f = fuentes();
  const {traza, esc} = await preparar(f);
  for (const [extra, texto] of [[{tam: 63}, /tamaño/], [{tam: NaN}, /tamaño/], [{tam: 64, bucles: 0}, /bucles/]]) {
    const salida = path.join(tmp(), 'k.mp4');
    await assert.rejects(generarVideo({traza, escenario: esc, fuentes: f, salida, fps: 30, calidad: JUEGO, ...extra}), (e) => e instanceof ErrorFfmpeg && texto.test(e.message));
    assert.equal(fs.existsSync(salida), false);
  }
});

test('(l) sin ffmpeg: error claro, sin MP4, y los PNG pedidos siguen escritos', async () => {
  const f = fuentes();
  const {traza, esc} = await preparar(f);
  const dir = tmp();
  const salida = path.join(dir, 'l.mp4');
  const antes = process.env.WARLAND_FFMPEG;
  process.env.WARLAND_FFMPEG = path.join(dir, 'no-existe');
  try {
    await assert.rejects(generarVideo({traza, escenario: esc, fuentes: f, salida, fps: 30, tam: 64, calidad: JUEGO, incluirPng: true}), /ffmpeg no disponible/);
  } finally {
    if (antes === undefined) delete process.env.WARLAND_FFMPEG; else process.env.WARLAND_FFMPEG = antes;
  }
  assert.equal(fs.existsSync(salida), false);
  assert.equal(fs.readdirSync(dir).filter((n) => n.endsWith('.png')).length, 3);
});

test('(m) dos ejecuciones dan los mismos fotogramas y la misma lista de sonidos', opc, async () => {
  const f = fuentes();
  const a = await video(f);
  const b = await video(f);
  for (const k of [0, 20, 45]) {
    const x = await fotogramaMp4(a.salida, k, a.dir);
    const y = await fotogramaMp4(b.salida, k, b.dir);
    assert.deepEqual(Buffer.from(x.rgba), Buffer.from(y.rgba), `fotograma ${k}`);
  }
  assert.deepEqual(a.meta.audio.sonidos, b.meta.audio.sonidos);
});

test('conservarFotogramas no cambia la traza serializada ni se ejecuta sin la opción', async () => {
  const f = fuentes();
  const esc = escenario({calidad: 'basica'});
  const sin = await ejecutarAnimacion({escenario: esc, fuentes: f, png: false});
  const con = await ejecutarAnimacion({escenario: esc, fuentes: f, png: false, conservarFotogramas: true});
  assert.equal(JSON.stringify(con.traza), JSON.stringify(sin.traza));
  assert.equal(sin.traza.clientes[0].fotogramas, undefined);
  assert.ok(con.traza.clientes[0].fotogramas.length > 0);
  assert.ok(con.traza.paquete && con.traza.fuentes);
});

test('Task 7 fix: calidad del escenario sin argumento, validación previa y luz normalizada', opc, async () => {
  const f = fuentes();
  const a = await video(f, {calidad: undefined}); // el escenario trae calidad 'juego'
  assert.equal(a.meta.calidad.perfil, 'juego');
  assert.equal(a.meta.calidad.luz, 'dia');
  const b = await video(f, {calidad: {luz: 99}});
  assert.equal(b.meta.calidad.luz, 'dia');
  assert.ok(b.meta.avisos.some((t) => /luz/.test(t) && /99/.test(t)));
  for (const calidad of [{fondo: 'rojo'}, {calidad: 'raro'}]) {
    const {traza, esc} = await preparar(f);
    const dir = tmp();
    await assert.rejects(generarVideo({traza, escenario: esc, fuentes: f, salida: path.join(dir, 'v.mp4'), fps: 30, tam: 64, calidad, incluirPng: true}), (e) => e instanceof ErrorFfmpeg && /fondo|calidad/.test(e.message));
    assert.deepEqual(fs.readdirSync(dir), [], 'no se escribe nada');
  }
});
