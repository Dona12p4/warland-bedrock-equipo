// Reproductor P2, Task 12: malla de cubos y rasterizador por software (todo inventado en la prueba).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const imp = (p) => import(pathToFileURL(path.resolve(p)).href);
const {cargarGeometria} = await imp('tools/simulador/dibujo/geometria.js');
const {construirMalla} = await imp('tools/simulador/dibujo/malla.js');
const {crearCamara, rasterizar, dibujarCriatura} = await imp('tools/simulador/dibujo/rasterizador.js');
const {envolverGeometria} = await imp('tests/helpers/geometrias_prueba.mjs');

const colector = () => { const av = []; const su = []; return {av, su, avisos: {aviso: (t) => av.push(t), supuesto: (t) => su.push(t)}}; };
const geo = (huesos, opc) => cargarGeometria(envolverGeometria('geometry.t', huesos, opc), 'geometry.t', colector().avisos);
const cubo = (extra = {}, hueso = {}) => geo([{name: 'cuerpo', pivot: [0, 0, 0], ...hueso, cubes: [{origin: [0, 0, 0], size: [4, 4, 4], uv: [0, 0], ...extra}]}], {ancho: 16, alto: 16});
const textura = (ancho, alto, f) => {
  const rgba = new Uint8Array(ancho * alto * 4);
  for (let y = 0; y < alto; y++) for (let x = 0; x < ancho; x++) rgba.set(f(x, y), (y * ancho + x) * 4);
  return {ancho, alto, rgba};
};
const sol = (c) => textura(16, 16, () => c);
const aspecto = (material = 'entity_alphatest', extra = {}) => ({geometria: 'geometry.t', textura: 't', material, uvAnim: null, tinte: null, ...extra});
const caja = (pts) => {
  const mn = [Infinity, Infinity, Infinity]; const mx = [-Infinity, -Infinity, -Infinity];
  for (const p of pts) for (let i = 0; i < 3; i++) { mn[i] = Math.min(mn[i], p[i]); mx[i] = Math.max(mx[i], p[i]); }
  return {mn, mx};
};
const todosVertices = (m) => m.caras.flatMap((c) => c.vertices);
const rect = (c) => { const us = c.uv.map((p) => p[0]); const vs = c.uv.map((p) => p[1]); return [Math.min(...us), Math.min(...vs), Math.max(...us), Math.max(...vs)]; };
const dir = (m, n) => m.caras.find((c) => c.normal.every((x, i) => Math.abs(x - n[i]) < 1e-9));
const cerca = (a, b, e = 1e-9) => a.every((x, i) => Math.abs(x - b[i]) < e);
const pix = (img, x, y) => [...img.rgba.slice((y * img.ancho + x) * 4, (y * img.ancho + x) * 4 + 4)];
const frente = crearCamara({yaw: 0, pitch: 0});

test('UV por caja: disposición estándar, mirror e inflate', () => {
  const m = construirMalla(cubo(), {}, aspecto(), sol([1, 2, 3, 255]), colector().avisos);
  assert.equal(m.caras.length, 6);
  assert.deepEqual(rect(dir(m, [0, 0, -1])), [4, 4, 8, 8]); // norte
  assert.deepEqual(rect(dir(m, [0, 0, 1])), [12, 4, 16, 8]); // sur
  assert.deepEqual(rect(dir(m, [1, 0, 0])), [0, 4, 4, 8]); // este
  assert.deepEqual(rect(dir(m, [-1, 0, 0])), [8, 4, 12, 8]); // oeste
  assert.deepEqual(rect(dir(m, [0, 1, 0])), [4, 0, 8, 4]); // arriba
  assert.deepEqual(rect(dir(m, [0, -1, 0])), [8, 0, 12, 4]); // abajo
  const e = construirMalla(cubo({mirror: true}), {}, aspecto(), sol([1, 2, 3, 255]), colector().avisos);
  const n = dir(e, [0, 0, -1]);
  assert.deepEqual(n.uv[0], [8, 4]); // u invertida
  assert.deepEqual(n.uv[1], [4, 4]);
  assert.deepEqual(rect(dir(e, [1, 0, 0])), [8, 4, 12, 8]); // este usa la región de oeste
  const inf = construirMalla(cubo({inflate: 1}), {}, aspecto(), sol([1, 2, 3, 255]), colector().avisos);
  const {mn, mx} = caja(todosVertices(inf));
  assert.deepEqual([mn, mx], [[-5, -1, -1], [1, 5, 5]]); // la X del archivo se niega (espacio Blockbench)
  assert.deepEqual(rect(dir(inf, [0, 0, -1])), [4, 4, 8, 8]); // las UV no cambian con inflate
});

test('UV por cara: usa u,v,ancho,alto y el ancho negativo invierte', () => {
  const g = cubo({uv: {north: {uv: [2, 3], uv_size: [5, 6]}, south: {uv: [9, 3], uv_size: [-5, 6]}}});
  const m = construirMalla(g, {}, aspecto(), sol([1, 2, 3, 255]), colector().avisos);
  assert.equal(m.caras.length, 2);
  assert.deepEqual(rect(dir(m, [0, 0, -1])), [2, 3, 7, 9]);
  const s = dir(m, [0, 0, 1]);
  assert.deepEqual(s.uv[0], [9, 3]);
  assert.deepEqual(s.uv[1], [4, 3]);
});

test('pose: rotación, posición, escala, pivote, herencia y visibilidad', () => {
  const g = geo([{name: 'cuerpo', pivot: [0, 0, 0], cubes: [{origin: [-2, 0, -4], size: [4, 2, 8], uv: [0, 0]}]}]);
  const base = caja(todosVertices(construirMalla(g, {}, aspecto(), sol([0, 0, 0, 255]), colector().avisos)));
  assert.deepEqual([base.mx[0] - base.mn[0], base.mx[2] - base.mn[2]], [4, 8]);
  const rot = caja(todosVertices(construirMalla(g, {huesos: {cuerpo: {rot: [0, 90, 0]}}}, aspecto(), sol([0, 0, 0, 255]), colector().avisos)));
  assert.ok(Math.abs(rot.mx[0] - rot.mn[0] - 8) < 1e-9 && Math.abs(rot.mx[2] - rot.mn[2] - 4) < 1e-9);
  const pos = caja(todosVertices(construirMalla(g, {huesos: {cuerpo: {pos: [3, 0, 0]}}}, aspecto(), sol([0, 0, 0, 255]), colector().avisos)));
  assert.ok(Math.abs(pos.mn[0] - (-2 - 3)) < 1e-9); // pos x del archivo +3 = -3 en el espacio de malla
  const esc = caja(todosVertices(construirMalla(g, {huesos: {cuerpo: {esc: [2, 2, 2]}}}, aspecto(), sol([0, 0, 0, 255]), colector().avisos)));
  assert.ok(Math.abs(esc.mx[2] - esc.mn[2] - 16) < 1e-9);
  // pivote respetado: el punto del pivote no se mueve al girar
  const gp = geo([{name: 'cuerpo', pivot: [10, 0, 0], cubes: [{origin: [10, 0, 0], size: [2, 2, 2], uv: [0, 0]}]}]);
  const rp = caja(todosVertices(construirMalla(gp, {huesos: {cuerpo: {rot: [0, 90, 0]}}}, aspecto(), sol([0, 0, 0, 255]), colector().avisos)));
  assert.ok(Math.abs(rp.mx[0] + 10) < 1e-9 || Math.abs(rp.mn[0] + 10) < 1e-9);
  // herencia
  const gh = geo([
    {name: 'padre', pivot: [0, 0, 0], cubes: []},
    {name: 'hijo', parent: 'padre', pivot: [0, 0, 0], cubes: [{origin: [0, 0, 0], size: [1, 1, 1], uv: [0, 0]}]},
  ]);
  const mh = construirMalla(gh, {huesos: {padre: {pos: [5, 0, 0]}}}, aspecto(), sol([0, 0, 0, 255]), colector().avisos);
  assert.ok(Math.abs(caja(todosVertices(mh)).mn[0] - (-1 - 5)) < 1e-9);
  // visibilidad
  const c = geo([{name: 'cuerpo', pivot: [0, 0, 0], cubes: [{origin: [0, 0, 0], size: [1, 1, 1], uv: [0, 0]}]}]);
  assert.equal(construirMalla(c, {visibilidad: {cuerpo: false}}, aspecto(), sol([0, 0, 0, 255]), colector().avisos).caras.length, 0);
});

test('rasterizado: cubo rojo, alphatest, alphablend, emisivo, tinte y determinismo', () => {
  const g = cubo();
  const rojo = construirMalla(g, {}, aspecto(), sol([255, 0, 0, 255]), colector().avisos);
  const img = rasterizar(rojo, crearCamara(), {ancho: 32, alto: 32, fondo: [9, 9, 9, 255]}, colector().avisos);
  const c = pix(img, 16, 16);
  assert.ok(c[0] >= 120 && c[1] === 0 && c[2] === 0 && c[3] === 255, c.join());
  assert.deepEqual(pix(img, 0, 0), [9, 9, 9, 255]);
  assert.deepEqual(pix(img, 31, 31), [9, 9, 9, 255]);
  // frente: cara norte sombreada 0,8; emisivo sin sombrear
  const fr = (mat, tex, extra) => pix(rasterizar(construirMalla(g, {}, aspecto(mat, extra), tex, colector().avisos), frente, {ancho: 32, alto: 32, fondo: [0, 0, 255, 255]}, colector().avisos), 16, 16);
  assert.deepEqual(fr('entity_alphatest', sol([255, 0, 0, 255])), [204, 0, 0, 255]);
  assert.deepEqual(fr('entity_emissive_alpha', sol([255, 0, 0, 255])), [255, 0, 0, 255]);
  // alphatest
  assert.deepEqual(fr('entity_alphatest', sol([255, 0, 0, 102])), [0, 0, 255, 255]); // 0,4 se descarta
  assert.deepEqual(fr('entity_alphatest', sol([255, 0, 0, 153])), [204, 0, 0, 255]); // 0,6 se dibuja
  // alphablend sobre el fondo opaco: media
  const una = cubo({uv: {north: {uv: [0, 0], uv_size: [4, 4]}}});
  const mz = pix(rasterizar(construirMalla(una, {}, aspecto('entity_alphablend'), sol([255, 255, 255, 128]), colector().avisos), frente, {ancho: 32, alto: 32, fondo: [0, 0, 255, 255]}, colector().avisos), 16, 16);
  assert.ok(Math.abs(mz[0] - 0.8 * 255 * 0.502) <= 2 && Math.abs(mz[2] - (0.8 * 255 * 0.502 + 255 * 0.498)) <= 2 && mz[3] === 255, mz.join());
  // tinte sobre blanco (emisivo para no oscurecer)
  assert.deepEqual(fr('entity_emissive_alpha', sol([255, 255, 255, 255]), {tinte: [1, 0, 0, 0.5]}), [255, 128, 128, 255]);
  // determinismo
  const a = rasterizar(rojo, crearCamara(), {ancho: 32, alto: 32}, colector().avisos);
  const b = rasterizar(rojo, crearCamara(), {ancho: 32, alto: 32}, colector().avisos);
  assert.deepEqual(Buffer.from(a.rgba), Buffer.from(b.rgba));
});

test('uv_anim desplaza la textura con envoltura', () => {
  const tex = textura(16, 16, (x) => (x < 8 ? [255, 0, 0, 255] : [0, 255, 0, 255]));
  const g = cubo({uv: {north: {uv: [0, 0], uv_size: [4, 4]}}});
  const px = (anim) => pix(rasterizar(construirMalla(g, {}, aspecto('entity_emissive_alpha', {uvAnim: anim}), tex, colector().avisos), frente, {ancho: 32, alto: 32}, colector().avisos), 16, 16);
  assert.deepEqual(px(null).slice(0, 3), [255, 0, 0]);
  assert.deepEqual(px({desp: [0.5, 0], esc: [1, 1]}).slice(0, 3), [0, 255, 0]);
});

test('robustez: textura de otra resolución, cubo 0, UV fuera, malla vacía, velocidad', () => {
  const g = cubo();
  const c = colector();
  const m = construirMalla(g, {}, aspecto(), textura(32, 16, () => [255, 0, 0, 255]), c.avisos);
  assert.ok(c.av.some((t) => t.includes('proporciones')), c.av.join());
  assert.equal(m.caras.length, 6);
  const c2 = colector();
  const m2 = construirMalla(geo([{name: 'a', pivot: [0, 0, 0], cubes: [{origin: [0, 0, 0], size: [0, 0, 0], uv: [0, 0]}]}]), {}, aspecto(), sol([0, 0, 0, 255]), c2.avisos);
  assert.equal(m2.caras.length, 0);
  assert.ok(c2.av.length > 0);
  const fuera = cubo({uv: [100, 100]});
  const img = rasterizar(construirMalla(fuera, {}, aspecto(), sol([0, 255, 0, 255]), colector().avisos), crearCamara(), {ancho: 16, alto: 16}, colector().avisos);
  assert.equal(img.rgba.length, 16 * 16 * 4);
  const vacia = rasterizar({caras: [], textura: sol([0, 0, 0, 255])}, crearCamara(), {ancho: 8, alto: 8, fondo: [1, 2, 3, 4]}, colector().avisos);
  assert.deepEqual(pix(vacia, 3, 3), [1, 2, 3, 4]);
  const c3 = colector();
  rasterizar(construirMalla(g, {}, aspecto('material_raro'), sol([0, 0, 0, 255]), colector().avisos), crearCamara(), {ancho: 8, alto: 8}, c3.avisos);
  assert.equal(c3.av.filter((t) => t.includes('material_raro')).length, 1);
  const cubos = [];
  for (let i = 0; i < 200; i++) cubos.push({name: `h${i}`, pivot: [0, 0, 0], cubes: [{origin: [(i % 20) * 3 - 30, Math.floor(i / 20) * 3, 0], size: [2, 2, 2], uv: [0, 0], rotation: [10, 20, 30]}]});
  const gg = geo(cubos, {ancho: 16, alto: 16});
  const t0 = Date.now();
  dibujarCriatura({geometria: gg, pose: {}, aspecto: aspecto(), textura: sol([255, 0, 0, 255]), tam: 512, avisos: colector().avisos});
  assert.ok(Date.now() - t0 < 2000, `${Date.now() - t0} ms`);
});

test('primera persona: una cara a 1 unidad delante de la cabeza cae en el centro', () => {
  const g = geo([
    {name: 'head', pivot: [0, 10, 0], cubes: []},
    {name: 'marca', pivot: [0, 0, 0], cubes: [{origin: [-0.5, 9.5, -1.01], size: [1, 1, 0.01], uv: [0, 0]}]},
  ], {ancho: 16, alto: 16});
  const m = construirMalla(g, {}, aspecto('entity_emissive_alpha'), sol([255, 0, 0, 255]), colector().avisos);
  const img = rasterizar(m, crearCamara({vista: 'primera'}), {ancho: 33, alto: 33, fondo: [0, 0, 0, 255]}, colector().avisos);
  assert.deepEqual(pix(img, 16, 16), [255, 0, 0, 255]);
  assert.deepEqual(pix(img, 2, 2), [0, 0, 0, 255]);
});

// Hechos anclados a una referencia externa: Blockbench (render de .bbmodel de equipo y su exportación Bedrock).
// Blockbench exporta origin.x = -to.x, rotation = [-rx, -ry, rz] y deja los nombres de cara (east, west, ...) intactos.

test('izquierda/derecha: un hueso en x<0 del archivo (brazo derecho) sale a la izquierda de la pantalla vista de frente', () => {
  const mat = {geometria: 'geometry.t', textura: 't', material: 'entity_emissive_alpha', uvAnim: null, tinte: null};
  const tex = sol([255, 0, 0, 255]);
  const solo = (nombre) => geo([{name: nombre, pivot: [0, 0, 0], cubes: [{origin: nombre === 'rightarm' ? [-6, 0, -1] : [4, 0, -1], size: [2, 4, 2], uv: [0, 0]}]}], {ancho: 16, alto: 16});
  const centroX = (img) => { let n = 0; let sx = 0; for (let y = 0; y < img.alto; y++) for (let x = 0; x < img.ancho; x++) if (img.rgba[(y * img.ancho + x) * 4 + 3] > 0) { n++; sx += x; } return sx / n; };
  const cam = crearCamara({yaw: 0, pitch: 0, objetivo: [0, 2, 0]});
  const cx = (nombre) => centroX(rasterizar(construirMalla(solo(nombre), {}, mat, tex, colector().avisos), cam, {ancho: 64, alto: 32}, colector().avisos));
  assert.ok(cx('rightarm') < 32 && cx('leftarm') > 32, `${cx('rightarm')} ${cx('leftarm')}`);
});

test('orejas del conejo de Blockbench (z del archivo +12 en x>0, -12 en x<0): forman una V hacia fuera', () => {
  const orejas = geo([{name: 'ears', pivot: [0, 13, 0], cubes: [
    {origin: [1.5, 12, -1], size: [2, 6, 2], pivot: [0, 13, 0], rotation: [0, 0, 12], uv: [0, 0]},
    {origin: [-3.5, 12, -1], size: [2, 6, 2], pivot: [0, 13, 0], rotation: [0, 0, -12], uv: [0, 0]},
  ]}], {ancho: 16, alto: 16});
  const m = construirMalla(orejas, {}, aspecto(), sol([0, 0, 0, 255]), colector().avisos);
  const xMedia = (cara) => cara.vertices.reduce((a, v) => a + v[0], 0) / 4;
  for (let i = 0; i < 2; i++) {
    const arriba = m.caras[i * 6 + 4]; const abajo = m.caras[i * 6 + 5]; // orden de caras: norte, sur, este, oeste, arriba, abajo
    assert.ok(Math.abs(xMedia(arriba)) > Math.abs(xMedia(abajo)) + 1, `oreja ${i}: ${xMedia(arriba)} vs ${xMedia(abajo)}`);
  }
});

test('rotación X del archivo -20 (Blockbench +20), la cola del gato: la punta sube hacia atrás (+Z)', () => {
  const g = geo([{name: 'body', pivot: [0, 0, 0], cubes: [{origin: [-1, 1, 3], size: [2, 5, 2], pivot: [0, 0, 0], rotation: [-20, 0, 0], uv: [0, 0]}]}], {ancho: 16, alto: 16});
  const sinRot = geo([{name: 'body', pivot: [0, 0, 0], cubes: [{origin: [-1, 1, 3], size: [2, 5, 2], uv: [0, 0]}]}], {ancho: 16, alto: 16});
  const tope = (gg) => Math.max(...todosVertices(construirMalla(gg, {}, aspecto(), sol([0, 0, 0, 255]), colector().avisos)).filter((v) => v[1] > 2.5).map((v) => v[2]));
  assert.ok(tope(g) > tope(sinRot) + 0.5, `${tope(g)} vs ${tope(sinRot)}`);
});

test('rotación Y del archivo +90 (Blockbench -90): cubo con rotación Y de +90 en un hueso lateral queda donde lo dibuja Blockbench', () => {
  // exportado por Blockbench: origin [9,16,-16], size [1,3,6], pivot [14,16,-9], rotation [0,90,0]
  const g = geo([{name: 'panel', pivot: [0, 0, 0], cubes: [{origin: [9, 16, -16], size: [1, 3, 6], pivot: [14, 16, -9], rotation: [0, 90, 0], uv: [0, 0]}]}], {ancho: 16, alto: 16});
  const {mn, mx} = caja(todosVertices(construirMalla(g, {}, aspecto(), sol([0, 0, 0, 255]), colector().avisos)));
  assert.ok(cerca(mn, [-13, 16, -5]) && cerca(mx, [-7, 19, -4]), `${mn} ${mx}`);
});

test('entity_emissive (sin _alpha) no recorta por alfa; entity_emissive_alpha sí', () => {
  const g = cubo();
  const px = (mat) => pix(rasterizar(construirMalla(g, {}, aspecto(mat), sol([255, 0, 0, 102]), colector().avisos), frente, {ancho: 32, alto: 32, fondo: [0, 0, 255, 255]}, colector().avisos), 16, 16);
  assert.deepEqual(px('entity_emissive'), [255, 0, 0, 255]);
  assert.deepEqual(px('entity_emissive_alpha'), [0, 0, 255, 255]);
});

test('cara superior por cara (referencia: render de Blockbench del conejo): uv [15,7] tamaño [-8,-7] arranca en +X, +Z del espacio de malla', () => {
  const g = geo([{name: 'head', pivot: [0, 6, 0], cubes: [{origin: [-4, 6, -4], size: [8, 7, 7], uv: {up: {uv: [15, 7], uv_size: [-8, -7]}}}]}], {ancho: 64, alto: 64});
  const m = construirMalla(g, {}, aspecto(), textura(64, 64, () => [0, 0, 0, 255]), colector().avisos);
  const v0 = m.caras[0].vertices[0];
  assert.deepEqual(m.caras[0].uv[0], [15, 7]);
  assert.ok(cerca(v0, [4, 13, 3]), v0.join()); // x archivo -4..4 -> espacio malla simétrico; z máxima = 3
});

// Capas de textura: varias mallas del mismo modelo se dibujan en orden, cada una con la regla de alfa de su material.
const capa = (material, tex, g = cubo()) => construirMalla(g, {}, aspecto(material), tex, colector().avisos);
const centro = (cap) => pix(rasterizar(cap, frente, {ancho: 32, alto: 32}, colector().avisos), 16, 16);

test('capas: alphatest descarta alfa < 0.5 y deja ver la capa de abajo', () => {
  const base = sol([200, 0, 0, 255]);
  const ojos = textura(16, 16, () => [0, 0, 200, 40]);
  const [r, g, b] = centro([capa('entity_alphatest', base), capa('entity_alphatest', ojos)]);
  assert.deepEqual([r > 150, g, b], [true, 0, 0]); // la capa transparente no tapa
});

test('capas: alphatest opaco de la segunda capa tapa a la primera (misma profundidad)', () => {
  const [r, , b] = centro([capa('entity_alphatest', sol([200, 0, 0, 255])), capa('entity_alphatest', sol([0, 0, 200, 255]))]);
  assert.ok(b > r, `${r} ${b}`);
});

test('capas: alphablend mezcla con la capa de abajo', () => {
  const [r, , b] = centro([capa('entity_alphatest', sol([200, 0, 0, 255])), capa('entity_alphablend', textura(16, 16, () => [0, 0, 200, 128]))]);
  assert.ok(r > 40 && b > 40, `${r} ${b}`);
});

test('capas: entity_emissive no descarta alfa bajo y va a brillo completo; entity_alphatest sí descarta', () => {
  const tenue = textura(16, 16, () => [0, 200, 0, 40]);
  const base = sol([200, 0, 0, 255]);
  const emisivo = centro([capa('entity_alphatest', base), capa('entity_emissive', tenue)]);
  assert.deepEqual([emisivo[0], emisivo[1]], [0, 200]); // pinta encima, sin sombreado de cara
  const normal = centro([capa('entity_alphatest', base), capa('entity_alphatest', tenue)]);
  assert.ok(normal[0] > 100 && normal[1] === 0);
});

test('capas: material encantado mezcla la capa de brillo con transparencia constante y lo registra como supuesto', () => {
  const c = colector();
  const img = rasterizar([capa('armor', sol([200, 0, 0, 255])), capa('armor_enchanted', sol([0, 0, 200, 255]))], frente, {ancho: 32, alto: 32}, c.avisos);
  const [r, , b] = pix(img, 16, 16);
  assert.ok(r > 60 && b > 30 && r > b, `${r} ${b}`); // la base sigue visible y el brillo la tiñe
  // La mezcla es del 35 % exacto: base·0,65 + brillo·0,35 (cada capa con su propio sombreado de cara).
  const [r0] = centro([capa('armor', sol([200, 0, 0, 255]))]);
  const [, , b1] = centro([capa('armor', sol([0, 0, 200, 255]))]);
  assert.ok(Math.abs(r - r0 * 0.65) <= 2, `rojo ${r} vs ${r0 * 0.65}`);
  assert.ok(Math.abs(b - b1 * 0.35) <= 2, `azul ${b} vs ${b1 * 0.35}`);
  assert.ok(c.su.some((x) => /brillo de encantamiento/.test(x)));
});

test('rasterizar registra los supuestos de dibujo (sombreado, muestreo, umbral, uv_anim)', () => {
  const g = cubo();
  const av = colector();
  const m = construirMalla(g, {}, aspecto(), sol([255, 0, 0, 255]), av.avisos);
  const dib = colector();
  rasterizar(m, crearCamara(), {ancho: 16, alto: 16}, dib.avisos);
  const sup = dib.su;
  for (const re of [/sombreado fijo por cara/, /vecino más próximo/, /umbral_alfa/]) assert.ok(sup.some((s) => re.test(s)), `${re}: ${sup.join('|')}`);
  assert.ok(!sup.some((s) => /uv_anim/.test(s)));
});
