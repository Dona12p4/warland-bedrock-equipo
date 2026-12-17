// Reproductor P3, tarea 11: vista 'mano' fija relativa al brazo derecho del rig, para attachables de primera persona.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const imp = (r) => import(pathToFileURL(path.resolve(r)).href);
const {crearEntidad} = await imp('tools/simulador/animacion/entidad.js');
const {mallasDeFotograma, camaraDeFotograma} = await imp('tools/simulador/dibujo/escena.js');
const {rasterizar} = await imp('tools/simulador/dibujo/rasterizador.js');
const {crearInforme} = await imp('tools/simulador/revisor/informe.js');
const {SUPUESTOS_POR_DEFECTO: S, combinarSupuestos} = await imp('tools/simulador/animacion/supuestos.js');
const {validarEscenarioAnimacion} = await imp('tools/simulador/animacion/escenario_animacion.mjs');
const {paqueteMinimo} = await imp('tests/helpers/paquetes_animacion.mjs');
const {envolverGeometria} = await imp('tests/helpers/geometrias_prueba.mjs');

const ENTRADA = {propiedades: {}, golpe: false, equipado: null, animacionesExtra: []};
const texturaDe = () => ({ancho: 16, alto: 16, rgba: Uint8Array.from({length: 16 * 16 * 4}, (_, i) => [200, 100, 50, 255][i % 4])});
const colector = () => { const av = []; const su = []; return {av, su, avisos: {aviso: (t) => av.push(t), supuesto: (t) => su.push(t)}}; };

// Rig de juguete: body, head (solo da el ojo de la vista 'primera'), rightarm y su hijo rightitem.
function rigPrueba({girar = false} = {}) {
  return paqueteMinimo({
    id: 'prueba:rig',
    descripcion: {...paqueteMinimo().descripcion, geometria: {default: 'geometry.rig'}, animaciones: {girar: 'animation.girar'},
      scripts: {initialize: [], pre_animation: [], animate: girar ? ['girar'] : []}},
    geometrias: {'geometry.rig': envolverGeometria('geometry.rig', [
      {name: 'body', pivot: [0, 24, 0], cubes: [{origin: [-4, 12, -2], size: [8, 12, 4], uv: [0, 0]}]},
      {name: 'head', pivot: [0, 24, 0], cubes: []},
      {name: 'rightarm', parent: 'body', pivot: [-5, 22, 0], cubes: [{origin: [-8, 12, -2], size: [4, 12, 4], uv: [0, 0]}]},
      {name: 'rightitem', parent: 'rightarm', pivot: [-6, 15, 1], cubes: []},
    ], {ancho: 16, alto: 16})},
    animaciones: {'animation.girar': {animation_length: 1, bones: {rightarm: {rotation: {'0.0': [0, 0, 0], '1.0': [60, 0, 0]}}}}},
  });
}
// Attachable de juguete: un cubo de 4 unidades colgado de rightitem.
function attachable({girar = false, rig = rigPrueba({girar})} = {}) {
  return paqueteMinimo({
    id: 'prueba:adj', tipo: 'attachable',
    descripcion: {...paqueteMinimo().descripcion, geometria: {default: 'geometry.adj'}},
    geometrias: {'geometry.adj': envolverGeometria('geometry.adj', [{name: 'rightitem', pivot: [0, 0, 0], cubes: [{origin: [-2, -2, -2], size: [4, 4, 4], uv: [0, 0]}]}], {ancho: 16, alto: 16})},
    rig,
  });
}
function fotogramaEn(paquete, t) {
  const e = crearEntidad({paquete, supuestos: S, avisos: crearInforme()});
  e.inicializar();
  let r = e.fotograma(0, 0, ENTRADA);
  if (t > 0) r = e.fotograma(t, t, ENTRADA);
  return r;
}
function pintar({paquete, fotograma, vista, supuestos = S, avisos = colector().avisos}) {
  const camara = camaraDeFotograma({vista, fotograma, paquete, supuestos, avisos});
  const mallas = mallasDeFotograma({paquete, fotograma, texturaDe, avisos, ocultarRig: camara.vista === 'mano'});
  return rasterizar(mallas, camara, {ancho: 128, alto: 128}, avisos);
}
const opacos = (img) => { let n = 0; for (let i = 3; i < img.rgba.length; i += 4) if (img.rgba[i] > 0) n++; return n; };
function centro(img) {
  let n = 0; let sx = 0; let sy = 0;
  for (let y = 0; y < img.alto; y++) for (let x = 0; x < img.ancho; x++) if (img.rgba[(y * img.ancho + x) * 4 + 3] > 0) { n++; sx += x; sy += y; }
  return {n, x: sx / n, y: sy / n};
}
// Solo el attachable (el brazo del rig no cuenta): se quita la malla del rig antes de dibujar.
function pintarSoloAdj({paquete, fotograma, vista, supuestos = S, avisos = colector().avisos}) {
  const mallas = mallasDeFotograma({paquete, fotograma, texturaDe, avisos, ocultarRig: true});
  const camara = camaraDeFotograma({vista, fotograma, paquete, supuestos, avisos});
  return rasterizar(mallas, camara, {ancho: 128, alto: 128}, avisos);
}

test("vista 'primera' deja vacío el PNG de un attachable de mano; 'mano' lo dibuja", () => {
  const p = attachable(); const f = fotogramaEn(p, 0);
  assert.equal(opacos(pintarSoloAdj({paquete: p, fotograma: f, vista: 'primera'})), 0);
  const img = pintarSoloAdj({paquete: p, fotograma: f, vista: 'mano'});
  assert.ok(opacos(img) > 50, String(opacos(img)));
  const c = centro(img);
  assert.ok(c.x > 0 && c.x < 128 && c.y > 0 && c.y < 128, JSON.stringify(c));
});

test('vista mano: el giro del brazo mueve el objeto en la imagen', () => {
  const p = attachable({girar: true});
  const a = centro(pintarSoloAdj({paquete: p, fotograma: fotogramaEn(p, 0), vista: 'mano'}));
  const b = centro(pintarSoloAdj({paquete: p, fotograma: fotogramaEn(p, 1), vista: 'mano'}));
  assert.ok(a.n > 50 && b.n > 10, `${a.n} ${b.n}`);
  assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 1, `${JSON.stringify(a)} ${JSON.stringify(b)}`);
});

test('camara_mano.desplazamiento cambia la imagen; valores fuera de rango o NaN dan aviso y el defecto', () => {
  const p = attachable(); const f = fotogramaEn(p, 0);
  const base = pintarSoloAdj({paquete: p, fotograma: f, vista: 'mano'});
  const otra = pintarSoloAdj({paquete: p, fotograma: f, vista: 'mano', supuestos: {camara_mano: {desplazamiento: [10, -6, -30]}}});
  assert.notDeepEqual(Buffer.from(base.rgba), Buffer.from(otra.rgba));
  for (const malo of [[1e9, 0, 0], [NaN, 0, 0], [0, 0], 'x']) {
    const av = [];
    const s = combinarSupuestos({camara_mano: {desplazamiento: malo}}, {aviso: (t) => av.push(t)});
    assert.equal(av.length, 1, JSON.stringify(malo));
    assert.match(av[0], /camara_mano/);
    assert.deepEqual(s.camara_mano, S.camara_mano);
    const img = pintarSoloAdj({paquete: p, fotograma: f, vista: 'mano', supuestos: s});
    assert.deepEqual(Buffer.from(img.rgba), Buffer.from(base.rgba));
  }
  const ok = combinarSupuestos({camara_mano: {desplazamiento: [1, 2, 3]}}, {aviso() { assert.fail('sin aviso'); }});
  assert.deepEqual(ok.camara_mano.desplazamiento, [1, 2, 3]);
});

test('sin rig (sin cliente vanilla): aviso y tercera persona no vacía', () => {
  const p = attachable({rig: null}); const f = fotogramaEn(p, 0);
  const c = colector();
  const img = pintar({paquete: p, fotograma: f, vista: 'mano', avisos: c.avisos});
  assert.ok(c.av.some((t) => /sin cliente vanilla/.test(t)), c.av.join('|'));
  assert.ok(opacos(img) > 50);
});

test('mismo escenario dos veces: mismo PNG byte a byte', () => {
  const p = attachable({girar: true});
  const una = () => Buffer.from(pintar({paquete: p, fotograma: fotogramaEn(p, 0.5), vista: 'mano'}).rgba);
  assert.deepEqual(una(), una());
});

test("el escenario acepta animacion.vista 'mano'", () => {
  const base = {nombre: 'm', animacion: {criatura: {id: 'x:y'}, hastaTick: 10}};
  validarEscenarioAnimacion({...base, animacion: {...base.animacion, vista: 'mano'}});
  assert.throws(() => validarEscenarioAnimacion({...base, animacion: {...base.animacion, vista: 'otra'}}), /vista/);
});

test('vista mano: hueso inexistente, mira nula y camara_rotacion avisan sin lanzar', () => {
  const p = attachable(); const f = fotogramaEn(p, 0);
  const c1 = colector();
  const cam = camaraDeFotograma({vista: 'mano', fotograma: f, paquete: p, supuestos: {camara_mano: {hueso: 'noexiste'}}, avisos: c1.avisos});
  assert.equal(cam.vista, 'tercera');
  assert.ok(c1.av.some((t) => /noexiste/.test(t)), c1.av.join('|'));
  const c2 = colector();
  const nula = camaraDeFotograma({vista: 'mano', fotograma: f, paquete: p, supuestos: {camara_mano: {desplazamiento: [0, -12, 0]}}, avisos: c2.avisos});
  assert.equal(nula.vista, 'mano');
  assert.ok(c2.av.some((t) => /nula/.test(t)), c2.av.join('|'));
  assert.ok(opacos(pintarSoloAdj({paquete: p, fotograma: f, vista: 'mano', supuestos: {camara_mano: {desplazamiento: [0, -12, 0]}}})) >= 0);
  const c3 = colector();
  camaraDeFotograma({vista: 'mano', fotograma: f, paquete: p, supuestos: S, rotacion: [10, 20], avisos: c3.avisos});
  assert.ok(c3.av.some((t) => /camara_rotacion/.test(t)), c3.av.join('|'));
});
