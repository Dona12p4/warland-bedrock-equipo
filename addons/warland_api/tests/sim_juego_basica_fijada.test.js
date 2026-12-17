// Calidad juego, Task 1: fija con hashes la salida del perfil 'basica' antes de añadir el perfil 'juego'.
// Para regenerar un hash (solo si el cambio de 'basica' es intencionado): ejecutar con FIJAR=1 y copiar los valores impresos.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

const imp = (p) => import(pathToFileURL(path.resolve(p)).href);
const {cargarGeometria} = await imp('tools/simulador/dibujo/geometria.js');
const {construirMalla} = await imp('tools/simulador/dibujo/malla.js');
const {crearCamara, rasterizar} = await imp('tools/simulador/dibujo/rasterizador.js');
const {envolverGeometria} = await imp('tests/helpers/geometrias_prueba.mjs');
const {packCriatura} = await imp('tests/helpers/packs_prueba.mjs');
const CLI = path.resolve('tools/simulador/animacion/cli.mjs');

const HASH_CUBO = 'ea04db66816742abc32e7a35806c2170d49c5e2210027b0b95043e829ab5c11a';
const HASH_MATERIALES = 'f7ff9cf4382384751c51dc668d491f64f01ec4d3080efcfe8e92d371add5c1ea';
const HASH_PNG_CLI = '170c5f4d90e46eb2b0b67c0f3a909c99e9aa2246f40f8e0704a8d9670c2c1e01';

const sha = (bytes) => crypto.createHash('sha256').update(bytes).digest('hex');
const avisos = () => ({aviso() {}, supuesto() {}});
const geo = () => cargarGeometria(
  envolverGeometria('geometry.t', [{name: 'cuerpo', pivot: [0, 0, 0], cubes: [{origin: [-4, 0, -4], size: [8, 8, 8], uv: [0, 0]}]}], {ancho: 16, alto: 16}),
  'geometry.t', avisos());
// Textura de 16x16 con un patrón determinista que no es plano (cada píxel distinto por posición).
const textura = (alfa = 255) => {
  const rgba = new Uint8Array(16 * 16 * 4);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) rgba.set([(x * 16) & 255, (y * 16) & 255, (x * 7 + y * 11) & 255, alfa], (y * 16 + x) * 4);
  return {ancho: 16, alto: 16, rgba};
};
const malla = (material, tex) => construirMalla(geo(), {}, {geometria: 'geometry.t', textura: 't', material, uvAnim: null, tinte: null}, tex, avisos());
const camara = () => crearCamara({vista: 'tercera', yaw: 35, pitch: 20});
const dibujar = (entrada, extra = {}) => rasterizar(entrada, camara(), {ancho: 128, alto: 128, fondo: [20, 40, 60, 255], ...extra}, avisos());

function informar(nombre, valor) { if (process.env.FIJAR) console.log(`${nombre} = ${valor}`); }

test('cubo con textura 16x16 a 128 px, tercera persona y sombreado fijo: rgba fijado', () => {
  const img = dibujar(malla('entity_alphatest', textura()));
  informar('HASH_CUBO', sha(img.rgba));
  assert.equal(sha(img.rgba), HASH_CUBO);
});

test('materiales entity_alphablend y entity_emissive: rgba fijado', () => {
  const mezcla = dibujar(malla('entity_alphablend', textura(128)));
  const emisivo = dibujar(malla('entity_emissive', textura()));
  const h = sha(Buffer.concat([Buffer.from(mezcla.rgba), Buffer.from(emisivo.rgba)]));
  informar('HASH_MATERIALES', h);
  assert.equal(h, HASH_MATERIALES);
});

test('npm run animar con una criatura de fixture a 64 px: PNG fijados', () => {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'juego-fijada-'));
  try {
    const pack = path.join(raiz, 'pack');
    fs.mkdirSync(pack);
    packCriatura(pack, {id: 'oso', addon: 'prueba'});
    const out = path.join(raiz, 'png');
    const r = spawnSync(process.execPath, [CLI, '--criatura', 'prueba:oso', '--pack', pack, '--salida', out, '--tam', '64', '--hasta-tick', '20'], {
      encoding: 'utf8', env: {...process.env, WARLAND_BEDROCK_VERSION_DIR: path.join(os.tmpdir(), 'no-existe-cliente')},
    });
    assert.equal(r.status, 0, r.stderr);
    const nombres = JSON.parse(r.stdout).clientes[0].png;
    assert.ok(nombres.length >= 1);
    const h = sha(Buffer.concat(nombres.map((n) => fs.readFileSync(path.join(out, n)))));
    informar('HASH_PNG_CLI', h);
    assert.equal(h, HASH_PNG_CLI);
  } finally { fs.rmSync(raiz, {recursive: true, force: true}); }
});

test('opciones sin escena: mismo rgba que el cubo fijado y las opciones no se tocan', () => {
  const opciones = {ancho: 128, alto: 128, fondo: [20, 40, 60, 255]};
  const claves = Object.keys(opciones);
  const img = rasterizar(malla('entity_alphatest', textura()), camara(), opciones, avisos());
  assert.equal(sha(img.rgba), HASH_CUBO);
  assert.deepEqual(Object.keys(opciones), claves);
  assert.ok(!('escena' in opciones));
});
