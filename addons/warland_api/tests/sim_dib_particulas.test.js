// Calidad juego, Plan B, Task 2: locators, anclas y cuadros de partículas en el rasterizador.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const imp = (p) => import(pathToFileURL(path.resolve(p)).href);
const {crearCamara, rasterizar} = await imp('tools/simulador/dibujo/rasterizador.js');
const {cargarGeometria} = await imp('tools/simulador/dibujo/geometria.js');
const {matricesDeHuesos, punto} = await imp('tools/simulador/dibujo/malla.js');
const {posicionDeLocalizador, crearAnclas} = await imp('tools/simulador/dibujo/escena.js');
const {luzDeEntidad} = await imp('tools/simulador/dibujo/perfil_juego.js');
const {envolverGeometria} = await imp('tests/helpers/geometrias_prueba.mjs');

const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const colector = () => { const avisos = []; const supuestos = []; return {avisos, supuestos, aviso: (m) => avisos.push(m), supuesto: (m) => supuestos.push(m)}; };
const tex1 = (rgba) => ({ancho: 1, alto: 1, rgba: new Uint8Array(rgba)});
const BLANCO = tex1([255, 255, 255, 255]);
// Malla sintética de una cara cuadrada de lado 16 en el plano z = 0 (ojo del lado -z con yaw 0).
const cara = (material, rgba, normal = [0, 0, 1]) => ({
  caras: [{vertices: [[-8, 8, 0], [8, 8, 0], [8, -8, 0], [-8, -8, 0]], uv: [[0, 0], [1, 0], [1, 1], [0, 1]], normal, material}],
  textura: tex1(rgba), huesos: {},
});
const INVISIBLE = () => cara('entity_alphatest', [0, 0, 0, 0]); // solo encuadra: no pinta nada
const cuadro = (z, extra = {}) => ({
  centro: [0, 0, z], mitad: [2, 2], giro: 0, orientacion: 'rotate_xyz', color: [1, 0, 0, 1], material: 'particles_blend',
  textura: BLANCO, uv: [0, 0, 1, 1], orden: 0, ...extra,
});
const cam = (extra = {}) => crearCamara({vista: 'tercera', yaw: 0, pitch: 0, objetivo: [0, 0, 0], ...extra});
const dib = (mallas, particulas, {camara = cam(), escena = {luz: 15}, fondo = [0, 0, 0, 255], av = colector(), tam = 64} = {}) =>
  rasterizar(mallas, camara, {ancho: tam, alto: tam, fondo, escena: particulas === undefined ? escena : {...escena, particulas}}, av);
const px = (img, x, y) => [...img.rgba.slice((y * img.ancho + x) * 4, (y * img.ancho + x) * 4 + 4)];
const centro = (img) => px(img, img.ancho / 2, img.alto / 2);

test('(a) sin partículas o con [] la imagen y los supuestos no cambian, en juego y en basica', () => {
  const m = cara('entity_alphatest', [200, 100, 50, 255]);
  const base = colector(); const vacio = colector();
  assert.equal(sha(dib(m, undefined, {av: base}).rgba), sha(dib(m, [], {av: vacio}).rgba));
  assert.deepEqual(base.supuestos, vacio.supuestos);
  assert.ok(![...base.supuestos, ...vacio.supuestos].some((s) => s.includes('partículas')));
  const b1 = rasterizar(m, cam(), {ancho: 64, alto: 64}, colector());
  const b2 = rasterizar(m, cam(), {ancho: 64, alto: 64, escena: undefined}, colector());
  assert.equal(sha(b1.rgba), sha(b2.rgba));
  const con = colector();
  dib(m, [cuadro(-2)], {av: con});
  assert.ok(con.supuestos.some((s) => s.startsWith('partículas:')));
  assert.ok(con.supuestos.some((s) => s.includes('sin calibrar') && s.includes('partículas (tamaño, material, luz)')));
});

test('(b) un cuadro delante tapa la entidad y uno detrás no', () => {
  const m = cara('opaque', [0, 255, 0, 255]);
  assert.deepEqual(centro(dib(m, [cuadro(-2)])), [255, 0, 0, 255]);
  const detras = centro(dib(m, [cuadro(2)]));
  assert.ok(detras[1] > 0 && detras[0] === 0, JSON.stringify(detras));
});

test('(c) las caras mezcladas de la entidad y los cuadros se ordenan juntos de atrás adelante', () => {
  const m = cara('entity_alphablend', [0, 255, 0, 128]);
  const fondo = [20, 40, 60, 255];
  const rojo = cuadro(-2, {color: [1, 0, 0, 0.5], orden: 1});
  const azul = cuadro(2, {color: [0, 0, 1, 0.5], orden: 0});
  const luz = luzDeEntidad([0, 0, 1]);
  const sobre = (c, a, d) => c.map((x, i) => Math.round(x * a + d[i] * (1 - a)));
  let esperado = sobre([0, 0, 255], 0.5, fondo);
  esperado = sobre([0, 255 * luz, 0], 128 / 255, esperado);
  esperado = sobre([255, 0, 0], 0.5, esperado);
  const img = dib(m, [rojo, azul], {fondo});
  assert.deepEqual(centro(img).slice(0, 3), esperado);
  // el orden de entrada no importa
  assert.equal(sha(dib(m, [azul, rojo], {fondo}).rgba), sha(img.rgba));
});

test('(c) la mancha se pinta antes: un cuadro bajo la entidad no queda tapado por ella', () => {
  const m = INVISIBLE();
  const mancha = {radio: 100, y: 0, centro: [0, 0], alfa: 1};
  const c = crearCamara({vista: 'tercera', yaw: 0, pitch: -15, objetivo: [0, 0, 0]});
  const q = cuadro(10, {centro: [0, -20, 10], mitad: [3, 3]});
  const img = dib(m, [q], {camara: c, escena: {luz: 15, mancha}, tam: 96});
  let rojos = 0;
  for (let i = 0; i < img.rgba.length; i += 4) if (img.rgba[i] === 255 && img.rgba[i + 1] === 0 && img.rgba[i + 2] === 0) rojos++;
  assert.ok(rojos > 0, 'sin píxeles rojos: la mancha tapó al cuadro');
});

const caja = (img) => {
  let x0 = Infinity; let x1 = -1; let y0 = Infinity; let y1 = -1;
  for (let y = 0; y < img.alto; y++) for (let x = 0; x < img.ancho; x++) if (px(img, x, y)[0] > 0) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return {ancho: x1 - x0 + 1, alto: y1 - y0 + 1};
};
const grande = (camara, extra) => caja(dib(INVISIBLE(), [cuadro(0, {mitad: [3, 3], material: 'particles_alpha', ...extra})], {camara, tam: 128}));
const cerca = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= b * tol, `${msg}: ${a} vs ${b}`);

test('(d) tamaño en pantalla, billboard y ejes de rotate_xyz y lookat_y', () => {
  const fov = 40 * Math.PI / 180;
  const esperado = (2 * 3 * ((128 / 2) / Math.tan(fov / 2))) / ((Math.hypot(16, 16) / 2) / Math.sin(fov / 2));
  const a = grande(cam({yaw: 0}));
  const b = grande(cam({yaw: 50}));
  cerca(a.alto, esperado, 0.1, 'alto yaw 0');
  cerca(b.ancho, esperado, 0.1, 'ancho yaw 50');
  cerca(b.alto, a.alto, 0.1, 'billboard');
  cerca(grande(cam({pitch: 60})).alto, grande(cam({pitch: 0})).alto, 0.1, 'rotate_xyz');
  const y0 = grande(cam({pitch: 0}), {orientacion: 'lookat_y'}).alto;
  const y60 = grande(cam({pitch: 60}), {orientacion: 'lookat_y'}).alto;
  cerca(y60, y0 * 0.5, 0.1, 'lookat_y');
});

test('(e) particles_add suma; particles_alpha descarta el texel transparente y no escribe profundidad', () => {
  const fondo = [100, 100, 100, 255];
  const medio = {color: [1, 1, 1, 0.5]};
  const mezcla = centro(dib(INVISIBLE(), [cuadro(0, medio)], {fondo}));
  const suma = centro(dib(INVISIBLE(), [cuadro(0, {...medio, material: 'particles_add'})], {fondo}));
  assert.deepEqual(mezcla.slice(0, 3), [178, 178, 178]);
  assert.deepEqual(suma.slice(0, 3), [228, 228, 228]);
  const dosTexeles = {ancho: 2, alto: 1, rgba: new Uint8Array([255, 255, 255, 0, 255, 0, 0, 255])};
  const recorte = cuadro(-1, {material: 'particles_alpha', textura: dosTexeles, uv: [0, 0, 2, 1], mitad: [4, 4]});
  const detras = cuadro(1, {color: [0, 0, 1, 1], mitad: [4, 4], orden: 1});
  const img = dib(INVISIBLE(), [recorte, detras]);
  assert.deepEqual(px(img, 28, 32), [0, 0, 255, 255]); // mitad con texel de alfa 0: se ve lo de detrás
  assert.deepEqual(px(img, 36, 32), [255, 0, 0, 255]);
});

test('(f) tamaño 0, alfa 0 y cuadros detrás del ojo no dibujan ni lanzan; sin entidad avisa', () => {
  const m = cara('opaque', [0, 255, 0, 255]);
  const casos = [
    ['tercera', cam(), -1000],
    ['primera', crearCamara({vista: 'primera'}), 50],
    ['mano', crearCamara({vista: 'mano', ojo: [0, 0, 20], adelante: [0, 0, -1]}), 100],
  ];
  for (const [nombre, camara, zDetras] of casos) {
    const sin = sha(dib(m, undefined, {camara}).rgba);
    for (const q of [cuadro(0, {mitad: [0, 2]}), cuadro(0, {mitad: [2, 0]}), cuadro(0, {color: [1, 0, 0, 0]}), cuadro(zDetras, {mitad: [3, 3]}), cuadro(0, {centro: [NaN, 0, 0]}), cuadro(0, {textura: null})]) {
      assert.equal(sha(dib(m, [q], {camara}).rgba), sin, `${nombre}: ${JSON.stringify(q.centro)} ${q.mitad}`);
    }
  }
  for (const entrada of [[], {caras: [], textura: BLANCO, huesos: {}}]) {
    const av = colector();
    const img = dib(entrada, [cuadro(0)], {av});
    assert.ok(av.avisos.includes('partículas: sin entidad que encuadrar, no se dibujan'));
    assert.equal(centro(img)[0], 0);
  }
});

test('(g) las UV van en texels y el resultado es determinista', () => {
  const t = {ancho: 2, alto: 2, rgba: new Uint8Array([10, 0, 0, 255, 0, 20, 0, 255, 0, 0, 30, 255, 40, 40, 0, 255])};
  const q = cuadro(-1, {color: [1, 1, 1, 1], textura: t, uv: [1, 0, 2, 1]});
  const a = dib(INVISIBLE(), [q]);
  assert.deepEqual(centro(a), [0, 20, 0, 255]);
  assert.equal(sha(a.rgba), sha(dib(INVISIBLE(), [q]).rgba));
});

const docCabeza = (id) => envolverGeometria(id, [{name: 'head', pivot: [0, 8, 0], locators: {punta: [1, 2, 3]}, cubes: [{origin: [-1, 0, -1], size: [2, 2, 2], uv: [0, 0]}]}]);
const carga = (doc, id) => cargarGeometria(doc, id, colector());

test('(h) posicionDeLocalizador: hueso girado, inexistente y fotograma sin entrar', () => {
  const doc = docCabeza('geometry.t');
  const paquete = {geometrias: {'geometry.t': doc}};
  const pose = {huesos: {head: {rot: [0, 90, 0]}}, visibilidad: {}};
  const fotograma = {pose, aspectos: [{geometria: 'geometry.t', textura: 't', material: 'm'}]};
  const geo = carga(doc, 'geometry.t');
  const esperado = punto(matricesDeHuesos(geo, pose).get('head'), [-1, 2, 3]);
  const av = colector();
  const r = posicionDeLocalizador({paquete, fotograma, localizador: 'punta', avisos: av});
  assert.deepEqual(r, esperado);
  assert.ok(Math.abs(r[0] + 1) > 0.5 || Math.abs(r[2] - 3) > 0.5, 'la rotación no se aplicó');
  assert.deepEqual(av.avisos, []);
  assert.deepEqual(posicionDeLocalizador({paquete, fotograma, avisos: av}), [0, 0, 0]);
  const aviso = 'partícula: localizador nada no existe en la geometría; se ancla al origen de la entidad';
  assert.deepEqual(posicionDeLocalizador({paquete, fotograma, localizador: 'nada', avisos: av}), [0, 0, 0]);
  assert.deepEqual(posicionDeLocalizador({paquete, fotograma: {aspectos: [], pose: {huesos: {}, visibilidad: {}}, sinEntrar: true}, localizador: 'nada', avisos: av}), [0, 0, 0]);
  assert.deepEqual(av.avisos, [aviso, aviso]);
});

test('(h) un attachable con enlaces al rig da la posición del hueso animado del rig', () => {
  const rigDoc = envolverGeometria('geometry.rig', [{name: 'brazo', pivot: [0, 10, 0], cubes: [{origin: [-1, 0, -1], size: [2, 10, 2], uv: [0, 0]}]}]);
  const armaDoc = envolverGeometria('geometry.arma', [{name: 'arma', pivot: [0, 0, 0], locators: {punta: [0, 4, 0]}, cubes: [{origin: [-1, 0, -1], size: [2, 4, 2], uv: [0, 0]}]}]);
  const paquete = {geometrias: {'geometry.arma': armaDoc}, rig: {geometrias: {'geometry.rig': rigDoc}}};
  const poseRig = {huesos: {brazo: {rot: [0, 0, 90]}}, visibilidad: {}};
  const fotograma = {
    pose: {huesos: {'rig:brazo': {rot: [0, 0, 90]}}, visibilidad: {}, enlaces: {arma: 'rig:brazo'}},
    aspectos: [{rig: true, geometria: 'geometry.rig'}, {geometria: 'geometry.arma', textura: 't', material: 'm'}],
  };
  const m = matricesDeHuesos(carga(rigDoc, 'geometry.rig'), poseRig).get('brazo');
  const r = posicionDeLocalizador({paquete, fotograma, localizador: 'punta', avisos: colector()});
  assert.deepEqual(r, punto(m, [0, 4, 0]));
  assert.ok(Math.abs(r[0] - 0) > 1, 'el hueso del rig no movió el punto');
});

test('(h) crearAnclas: script, localizador, memoria y fallos', () => {
  const av = colector();
  const sinLlamar = () => { throw new Error('no debería llamarse'); };
  const anclas = crearAnclas({paquete: {}, fotogramaEn: sinLlamar, posicionObservada: [0, 0, 0], avisos: av});
  assert.deepEqual(anclas({indice: 0, t_s: 0, id: 'p', ubicacion: {x: 1, y: 2, z: 3}}), [-16, 32, 48]);
  assert.deepEqual(anclas({indice: 1, t_s: 0, id: 'p'}), [0, 0, 0]);
  assert.equal(anclas({indice: 2, t_s: 0, id: 'p', ubicacion: {x: NaN, y: 0, z: 0}}), null);
  assert.equal(av.avisos.length, 1);
  const sin = colector();
  assert.deepEqual(crearAnclas({paquete: {}, fotogramaEn: sinLlamar, posicionObservada: null, avisos: sin})({indice: 0, t_s: 0, id: 'p', ubicacion: {x: 1, y: 2, z: 3}}), [0, 0, 0]);
  assert.deepEqual(sin.avisos, ['partícula de script: sin posición de la entidad observada; se ancla al origen de la entidad']);
  // localizador: una sola llamada a fotogramaEn por emisor
  const doc = docCabeza('geometry.t');
  let llamadas = 0;
  const fotograma = {pose: {huesos: {}, visibilidad: {}}, aspectos: [{geometria: 'geometry.t', textura: 't', material: 'm'}]};
  const a2 = crearAnclas({paquete: {geometrias: {'geometry.t': doc}}, fotogramaEn: (t) => { llamadas++; assert.equal(t, 0.5); return fotograma; }, posicionObservada: null, avisos: colector()});
  const em = {indice: 0, t_s: 0.5, id: 'p', localizador: 'punta'};
  const p1 = a2(em);
  assert.deepEqual(p1, punto(matricesDeHuesos(carga(doc, 'geometry.t'), fotograma.pose).get('head'), [-1, 2, 3]));
  assert.deepEqual(a2(em), p1);
  assert.equal(llamadas, 1);
  const av3 = colector();
  const a3 = crearAnclas({paquete: {}, fotogramaEn: () => { throw new Error('boom'); }, posicionObservada: null, avisos: av3});
  assert.deepEqual(a3({indice: 0, t_s: 0, id: 'p', localizador: 'punta'}), [0, 0, 0]);
  assert.equal(av3.avisos.length, 1);
});

test('lookat_xyz, giro 90 y color fuera de rango', () => {
  const l = grande(cam({yaw: 40, pitch: 20}), {orientacion: 'lookat_xyz', mitad: [3, 1]});
  assert.ok(l.ancho > 0 && l.alto > 0);
  const sin = grande(cam(), {mitad: [3, 1]});
  const girado = grande(cam(), {mitad: [3, 1], giro: 90});
  cerca(girado.ancho, sin.alto, 0.15, 'ancho girado');
  cerca(girado.alto, sin.ancho, 0.15, 'alto girado');
  const c1 = dib(INVISIBLE(), [cuadro(0, {color: [1, 0, 0, 1]})]);
  const c2 = dib(INVISIBLE(), [cuadro(0, {color: [2, -1, 0, 2]})]);
  assert.equal(sha(c1.rgba), sha(c2.rgba));
  const o = (orden) => dib(INVISIBLE(), [cuadro(0, {orden})]);
  assert.equal(sha(o(NaN).rgba), sha(o(0).rgba));
});
