// Calidad juego, Task 4: brillo de encantamiento animado con el reloj de la línea de tiempo.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const imp = (p) => import(pathToFileURL(path.resolve(p)).href);
const P = await imp('tools/simulador/dibujo/perfil_juego.js');
const {crearCamara, rasterizar} = await imp('tools/simulador/dibujo/rasterizador.js');
const {construirEscenaJuego} = await imp('tools/simulador/dibujo/escena_juego.js');

const colector = () => {
  const avisos = []; const supuestos = [];
  return {avisos, supuestos, aviso: (m) => avisos.push(m), supuesto: (m) => supuestos.push(m)};
};
// textura 4x4 con franjas verticales claras/oscuras para que el desplazamiento en u se vea
const franjas = {ancho: 4, alto: 4, rgba: new Uint8Array(Array.from({length: 16}, (_, i) => (i % 4 < 2 ? [255, 255, 255, 255] : [0, 0, 0, 255])).flat())};
const gris = {ancho: 2, alto: 2, rgba: new Uint8Array([90, 90, 90, 255, 90, 90, 90, 255, 90, 90, 90, 255, 90, 90, 90, 255])};
function cubo(material) {
  const h = 1; const y = 1;
  const q = (n, a, b, d) => ({vertices: [a, b, d, [a[0] + d[0] - b[0], a[1] + d[1] - b[1], a[2] + d[2] - b[2]]], uv: [[0, 0], [2, 0], [2, 2], [0, 2]], normal: n, material});
  return [
    q([0, 1, 0], [-h, y + h, -h], [h, y + h, -h], [h, y + h, h]),
    q([1, 0, 0], [h, y - h, -h], [h, y - h, h], [h, y + h, h]),
    q([0, 0, 1], [h, y - h, h], [-h, y - h, h], [-h, y + h, h]),
    q([0, 0, -1], [-h, y - h, -h], [h, y - h, -h], [h, y + h, -h]),
    q([-1, 0, 0], [-h, y - h, h], [-h, y - h, -h], [-h, y + h, -h]),
  ];
}
const MAT = 'entity_alphatest_enchanted_prueba';
const camara = () => crearCamara({vista: 'tercera', yaw: 20, pitch: -35});
const escena = (t_s, textura = franjas) => ({luz: 15, cielo: null, niebla: null, suelo: null, mancha: null, glint: {t_s, textura}});
const dibujar = (material, esc, av = colector()) => rasterizar([{caras: cubo(material), textura: gris, huesos: {}}], camara(), {ancho: 48, alto: 48, escena: esc}, av);
const igual = (a, b) => Buffer.compare(Buffer.from(a.rgba), Buffer.from(b.rgba)) === 0;

test('(a) el brillo se mueve con t_s y es determinista', () => {
  const a0 = dibujar(MAT, escena(0)); const a1 = dibujar(MAT, escena(0)); const b = dibujar(MAT, escena(0.5));
  assert.ok(igual(a0, a1));
  assert.ok(!igual(a0, b));
  assert.ok(igual(b, dibujar(MAT, escena(0.5))));
});

test('(b) un periodo entero de t_s da el mismo dibujo que t_s 0', () => {
  const periodo = 1 / P.PERFIL_JUEGO.GLINT.velocidad_u_s;
  assert.ok(igual(dibujar(MAT, escena(0)), dibujar(MAT, escena(periodo))));
});

test('(c) un PNG suelto (construirEscenaJuego sin t_s) usa t_s 0', () => {
  const mallas = [{caras: cubo(MAT), textura: gris, huesos: {}}];
  const sinT = construirEscenaJuego({mallas, luz: 15, fondo: 'transparente', texturas: {suelo: null, glint: franjas}});
  const conT = construirEscenaJuego({mallas, luz: 15, fondo: 'transparente', texturas: {suelo: null, glint: franjas}, t_s: 0});
  assert.equal(sinT.glint.t_s, 0);
  assert.ok(igual(dibujar(MAT, sinT), dibujar(MAT, conT)));
  assert.ok(igual(dibujar(MAT, sinT), dibujar(MAT, escena(0))));
});

test('(d) un material no encantado no cambia con t_s, y el encantado difiere de él', () => {
  assert.ok(igual(dibujar('entity_alphatest', escena(0)), dibujar('entity_alphatest', escena(0.5))));
  assert.ok(!igual(dibujar('entity_alphatest', escena(0)), dibujar(MAT, escena(0))));
});

test('(e) el supuesto del brillo aparece una vez y solo con cara encantada', () => {
  const av = colector(); dibujar(MAT, escena(0), av);
  const re = /brillo de encantamiento animado: velocidad .* en el reloj de la línea de tiempo/;
  assert.equal(av.supuestos.filter((s) => re.test(s)).length, 1);
  assert.ok(!av.supuestos.some((s) => /brillo de encantamiento aproximado/.test(s)));
  const av2 = colector(); dibujar('entity_alphatest', escena(0), av2);
  assert.equal(av2.supuestos.filter((s) => re.test(s)).length, 0);
});

test('(f) sin textura de brillo salen rayas sintéticas, con aviso, y también se mueven', () => {
  const av = colector(); const a = dibujar(MAT, escena(0, null), av);
  assert.ok(av.avisos.includes('brillo de encantamiento: sin textura vanilla, rayas sintéticas'));
  assert.ok(!igual(a, dibujar('entity_alphatest', escena(0, null))));
  assert.ok(!igual(a, dibujar(MAT, escena(0.5, null))));
});

test('una cara encantada opaca escribe profundidad y tapa la capa posterior; la alphablend no', () => {
  const rojo = {ancho: 1, alto: 1, rgba: new Uint8Array([255, 0, 0, 255])};
  const plano = (z, material) => ({caras: [{vertices: [[-3, -2, z], [3, -2, z], [3, 4, z], [-3, 4, z]], uv: [[0, 0], [1, 0], [1, 1], [0, 1]], normal: [0, 0, -1], material}], textura: rojo, huesos: {}});
  const cam = crearCamara({vista: 'tercera', yaw: 0, pitch: 0});
  const dibujar2 = (mallas) => rasterizar(mallas, cam, {ancho: 32, alto: 32, escena: escena(0, null)}, colector());
  const verde = (m) => ({...m, textura: {ancho: 1, alto: 1, rgba: new Uint8Array([0, 255, 0, 255])}});
  const opaca = dibujar2([plano(0, MAT), verde(plano(1, 'entity_alphatest'))]);
  const centro = (img) => [...img.rgba.slice((16 * 32 + 16) * 4, (16 * 32 + 16) * 4 + 3)];
  assert.ok(centro(opaca)[0] > centro(opaca)[1], `la encantada opaca debe tapar: ${centro(opaca)}`);
  const trans = dibujar2([plano(0, 'entity_alphablend_enchanted'), verde(plano(1, 'entity_alphatest'))]);
  assert.ok(centro(trans)[1] > 0);
});

test('textura de brillo mal formada: rayas sintéticas con aviso, sin NaN', () => {
  for (const mala of [{ancho: 0, alto: 0, rgba: new Uint8Array(0)}, {ancho: 4, alto: 4, rgba: new Uint8Array(8)}]) {
    const av = colector(); const img = dibujar(MAT, escena(0, mala), av);
    assert.ok(av.avisos.includes('brillo de encantamiento: sin textura vanilla, rayas sintéticas'));
    assert.ok(igual(img, dibujar(MAT, escena(0, null))));
  }
});
