// Reproductor P2, integración: adaptador fotograma del motor -> mallas/dibujo (rig con prefijo, enlaces, escala).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const imp = (r) => import(pathToFileURL(path.resolve(r)).href);
const {crearEntidad} = await imp('tools/simulador/animacion/entidad.js');
const {mallasDeFotograma, dibujarFotograma} = await imp('tools/simulador/dibujo/escena.js');
const {construirMalla} = await imp('tools/simulador/dibujo/malla.js');
const {cargarGeometria} = await imp('tools/simulador/dibujo/geometria.js');
const {crearInforme} = await imp('tools/simulador/revisor/informe.js');
const {SUPUESTOS_POR_DEFECTO: S} = await imp('tools/simulador/animacion/supuestos.js');
const {paqueteMinimo} = await imp('tests/helpers/paquetes_animacion.mjs');
const {envolverGeometria} = await imp('tests/helpers/geometrias_prueba.mjs');

const ENTRADA = {propiedades: {}, golpe: false, equipado: null, animacionesExtra: []};
const colector = () => { const av = []; return {av, avisos: {aviso: (t) => av.push(t), supuesto() {}}}; };
const tex = (c) => ({ancho: 16, alto: 16, rgba: Uint8Array.from({length: 16 * 16 * 4}, (_, i) => c[i % 4])});
const texturaDe = () => tex([200, 100, 50, 255]);
const centroY = (m) => { const v = m.caras.flatMap((c) => c.vertices); return v.reduce((a, p) => a + p[1], 0) / v.length; };
const centroX = (m) => { const v = m.caras.flatMap((c) => c.vertices); return v.reduce((a, p) => a + p[0], 0) / v.length; };

// Rig: un brazo con pivote en el hombro (y=10) que gira en Z con el tiempo; attachable: un objeto en el extremo del brazo.
function geoRig() {
  return envolverGeometria('geometry.rig', [{name: 'brazo', pivot: [0, 10, 0], cubes: [{origin: [-1, 4, -1], size: [2, 6, 2], uv: [0, 0]}]}], {ancho: 16, alto: 16});
}
function geoAdj(nombre = 'brazo', id = 'geometry.adj') {
  return envolverGeometria(id, [{name: nombre, pivot: [0, 4, 0], cubes: [{origin: [-1, 3, -1], size: [2, 2, 2], uv: [0, 0]}]}], {ancho: 16, alto: 16});
}
function paquetes({binding, extra = {}, nombreAdj = 'brazo'} = {}) {
  const rig = paqueteMinimo({
    id: 'prueba:rig',
    descripcion: {...paqueteMinimo().descripcion, geometria: {default: 'geometry.rig'}, animaciones: {girar: 'animation.girar'},
      scripts: {initialize: [], pre_animation: [], animate: ['girar']}},
    geometrias: {'geometry.rig': geoRig()},
    animaciones: {'animation.girar': {animation_length: 1, bones: {brazo: {rotation: {'0.0': [0, 0, 0], '1.0': [0, 0, 90]}}}}},
  });
  const adj = geoAdj(nombreAdj);
  if (binding) adj['minecraft:geometry'][0].bones[0].binding = binding;
  return paqueteMinimo({
    id: 'prueba:adj', tipo: 'attachable',
    descripcion: {...paqueteMinimo().descripcion, geometria: {default: 'geometry.adj'}},
    geometrias: {'geometry.adj': adj}, rig, ...extra,
  });
}
function fotogramas(paquete, tiempos) {
  const inf = crearInforme();
  const e = crearEntidad({paquete, supuestos: S, avisos: inf});
  e.inicializar();
  let t = 0;
  return tiempos.map((x) => { const r = e.fotograma(x, x - t, ENTRADA); t = x; return r; });
}

test('attachable enlazado al brazo del rig: se mueve cuando el brazo gira', () => {
  const p = paquetes();
  const [f0, f1] = fotogramas(p, [0, 1]);
  assert.equal(f0.pose.enlaces.brazo, 'rig:brazo'); // el motor emite cadenas
  const c = colector();
  const adjDe = (f) => mallasDeFotograma({paquete: p, fotograma: f, texturaDe, avisos: c.avisos})[1]; // rig primero, luego el attachable
  const a0 = adjDe(f0); const a1 = adjDe(f1);
  assert.ok(a0 && a1);
  // reposo: x ~ 0, y ~ 4; con el brazo girado 90º en Z el objeto pasa a un lado del hombro
  assert.ok(Math.abs(centroX(a0)) < 1e-6, String(centroX(a0)));
  assert.ok(Math.abs(centroX(a1)) > 3, String(centroX(a1)));
  assert.ok(Math.abs(centroY(a1) - 10) < 1, String(centroY(a1)));
  assert.deepEqual(c.av, []);
});

test('rig: huesos con prefijo se dibujan con la pose del rig y los aspectos rig no usan la del attachable', () => {
  const p = paquetes();
  const [, f1] = fotogramas(p, [0, 1]);
  assert.ok(f1.pose.huesos['rig:brazo']);
  assert.equal(f1.pose.huesos.brazo, undefined);
  assert.ok(f1.aspectos.some((a) => a.rig === true));
  const mallas = mallasDeFotograma({paquete: p, fotograma: f1, texturaDe, avisos: colector().avisos});
  assert.equal(mallas.length, 2); // rig + attachable
  assert.ok(Math.abs(centroX(mallas[0])) > 2); // el brazo del rig girado
});

test('enlace a un hueso que el rig no dibuja: aviso, el attachable queda sin enlace', () => {
  const p = paquetes();
  const [f] = fotogramas(p, [0]);
  const roto = {...f, pose: {...f.pose, enlaces: {brazo: 'rig:fantasma'}}};
  const c = colector();
  const m = mallasDeFotograma({paquete: p, fotograma: roto, texturaDe, avisos: c.avisos});
  assert.equal(m.length, 2);
  assert.ok(c.av.some((a) => /fantasma/.test(a)), c.av.join('|'));
});

test('malla: un enlace que no es objeto avisa en vez de ignorarse', () => {
  const g = cargarGeometria(geoAdj(), 'geometry.adj', colector().avisos);
  const c = colector();
  construirMalla(g, {enlaces: {brazo: 'rig:brazo'}}, {material: 'entity_alphatest'}, tex([1, 2, 3, 255]), c.avisos);
  assert.ok(c.av.some((a) => /enlace del hueso brazo/.test(a)));
});

test('pose.escala escala el modelo respecto del origen', () => {
  const g = cargarGeometria(geoAdj('cuerpo'), 'geometry.adj', colector().avisos);
  const m1 = construirMalla(g, {}, {material: 'entity_alphatest'}, tex([1, 2, 3, 255]), colector().avisos);
  const m2 = construirMalla(g, {escala: [2, 3, 1]}, {material: 'entity_alphatest'}, tex([1, 2, 3, 255]), colector().avisos);
  assert.ok(Math.abs(centroY(m2) - centroY(m1) * 3) < 1e-9);
  assert.ok(Math.abs(Math.max(...m2.caras.flatMap((c) => c.vertices.map((v) => v[0]))) - 2 * Math.max(...m1.caras.flatMap((c) => c.vertices.map((v) => v[0])))) < 1e-9);
});

test('motor -> adaptador: scripts.scale llega a la malla', () => {
  const base = paqueteMinimo();
  const p = paqueteMinimo({descripcion: {...base.descripcion, scripts: {...base.descripcion.scripts, scale: '2'}}, geometrias: {'geometry.prueba': geoAdj('cuerpo', 'geometry.prueba')}});
  const [f] = fotogramas(p, [0]);
  assert.deepEqual(f.pose.escala, [2, 2, 2]);
  const m = mallasDeFotograma({paquete: p, fotograma: f, texturaDe, avisos: colector().avisos})[0];
  assert.equal(Math.max(...m.caras.flatMap((c) => c.vertices.map((v) => v[1]))), 10); // cubo hasta y=5 con escala 2
});

test('dibujarFotograma: varias capas de textura del aspecto se dibujan todas', () => {
  const p = paqueteMinimo({geometrias: {'geometry.prueba': geoAdj('cuerpo', 'geometry.prueba')}});
  const [f] = fotogramas(p, [0]);
  const capas = {...f, aspectos: [{...f.aspectos[0], texturas: [{textura: 'a', material: 'entity_alphatest'}, {textura: 'b', material: 'entity_alphatest'}]}]};
  const pedidas = [];
  const img = dibujarFotograma({paquete: p, fotograma: capas, texturaDe: (r) => { pedidas.push(r); return r === 'a' ? tex([200, 0, 0, 255]) : tex([0, 0, 200, 255]); }, tam: 32});
  assert.deepEqual(pedidas, ['a', 'b']);
  const o = (16 * 32 + 16) * 4;
  assert.ok(img.rgba[o + 2] > img.rgba[o]); // la segunda capa queda encima
});

test('el paquete real guarda la definición suelta de cada geometría ({description, bones}): se carga igual', () => {
  const suelta = geoAdj('cuerpo', 'geometry.prueba')['minecraft:geometry'][0];
  const p = paqueteMinimo({geometrias: {'geometry.prueba': suelta}});
  const [f] = fotogramas(p, [0]);
  const c = colector();
  const m = mallasDeFotograma({paquete: p, fotograma: f, texturaDe, avisos: c.avisos});
  assert.equal(m.length, 1);
  assert.equal(m[0].caras.length, 6);
  assert.deepEqual(c.av, []);
});

test('dibujarFotograma reenvía la escena del perfil juego: la luz cambia la salida y sin escena no cambia nada', () => {
  const p = paqueteMinimo({geometrias: {'geometry.prueba': geoAdj('cuerpo', 'geometry.prueba')}});
  const [f] = fotogramas(p, [0]);
  const dib = (escena) => dibujarFotograma({paquete: p, fotograma: f, texturaDe: () => tex([200, 200, 200, 255]), tam: 32, ...(escena ? {escena} : {})});
  const dia = dib({luz: 15}); const noche = dib({luz: 4}); const basica = dib();
  assert.notDeepEqual(Buffer.from(dia.rgba), Buffer.from(noche.rgba));
  assert.notDeepEqual(Buffer.from(dia.rgba), Buffer.from(basica.rgba));
  assert.deepEqual(Buffer.from(dib().rgba), Buffer.from(basica.rgba));
});
