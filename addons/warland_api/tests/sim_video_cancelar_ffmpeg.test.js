// Proyecto 5d, T2: cancelar la mezcla de audio corta antes del siguiente ffprobe (generarVideo real; se salta sin ffmpeg).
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
const {ErrorFfmpeg} = await imp('tools/simulador/animacion/ffmpeg.mjs');

const opc = {skip: omitirSinFfmpeg() || false};
const raices = [];
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'video-canc-')); raices.push(d); return d; };
test.after(() => { for (const d of raices) fs.rmSync(d, {recursive: true, force: true}); });

const ID1 = 'prueba.oso.golpe';
const ID2 = 'prueba.oso.golpe2';

function fuentes() {
  const p = path.join(tmp(), 'pack');
  packCriatura(p, {id: 'oso', addon: 'prueba'});
  const dir = path.join(p, 'sounds/prueba/oso');
  crearOggPitido({dir, nombre: 'golpe', duracion_s: 0.2});
  crearOggPitido({dir, nombre: 'golpe2', duracion_s: 0.2, frecuencia: 440});
  const defs = path.join(p, 'sounds/sound_definitions.json');
  const j = JSON.parse(fs.readFileSync(defs, 'utf8'));
  j.sound_definitions[ID2] = {sounds: ['sounds/prueba/oso/golpe2']};
  fs.writeFileSync(defs, JSON.stringify(j));
  return abrirFuentes({registro: false, cliente: null, packs: [p]});
}
const escenario = () => ({
  nombre: 'prueba_cancelar',
  animacion: {criatura: {id: 'prueba:oso'}, hastaTick: 40, supuestos: {fps: 30, latencia_eventos_ms: 100}, calidad: 'juego',
    eventos: [{tick: 5, tipo: 'sonido', id: ID1}, {tick: 10, tipo: 'sonido', id: ID2}, {tick: 15, tipo: 'sonido', id: ID1}, {tick: 20, tipo: 'sonido', id: ID2}]},
});

test('cancelar durante la mezcla de audio: ErrorFfmpeg, sin más progreso, sin sonidos temporales ni MP4', opc, async () => {
  const f = fuentes();
  const esc = escenario();
  const {traza} = await ejecutarAnimacion({escenario: esc, fuentes: f, png: false, tam: 64, conservarFotogramas: true});
  const dirTrabajo = tmp();
  const salida = path.join(tmp(), 'v.mp4');
  const control = new AbortController();
  const vistos = [];
  const alProgreso = (p) => { vistos.push(p); if (p.fase === 'audio' && p.hechos === 1) control.abort(); };
  await assert.rejects(() => generarVideo({traza, escenario: esc, fuentes: f, salida, fps: 30, tam: 64, calidad: {calidad: 'juego', luz: 'dia', fondo: 'cielo'}, dirTrabajo, signal: control.signal, alProgreso}), ErrorFfmpeg);
  assert.deepEqual(vistos[0], {fase: 'audio', hechos: 0, total: 4}, 'la fase se abre con hechos: 0');
  assert.ok(vistos.every((p) => p.fase === 'audio' && p.hechos <= 1), JSON.stringify(vistos));
  assert.equal(fs.existsSync(path.join(dirTrabajo, 's1.ogg')), false);
  assert.equal(fs.existsSync(salida), false);
});

test('sin cancelar, la codificación llega a hechos == total al final', opc, async () => {
  const f = fuentes();
  const esc = escenario();
  const {traza} = await ejecutarAnimacion({escenario: esc, fuentes: f, png: false, tam: 64, conservarFotogramas: true});
  const vistos = [];
  await generarVideo({traza, escenario: esc, fuentes: f, salida: path.join(tmp(), 'v.mp4'), fps: 30, tam: 64, calidad: {calidad: 'juego', luz: 'dia', fondo: 'cielo'}, alProgreso: (p) => vistos.push(p)});
  const ultimo = vistos.at(-1);
  assert.equal(ultimo.fase, 'codificacion');
  assert.equal(ultimo.hechos, ultimo.total);
});
