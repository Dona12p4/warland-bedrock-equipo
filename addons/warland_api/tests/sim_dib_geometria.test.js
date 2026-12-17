// Reproductor P2, Task 5: carga de geometrías Bedrock con avisos de lo no soportado.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const imp = (p) => import(pathToFileURL(path.resolve(p)).href);
const {cargarGeometria, CARACTERISTICAS_SOPORTADAS} = await imp('tools/simulador/dibujo/geometria.js');
const {geoCubo, geoBrazo, envolverGeometria} = await imp('tests/helpers/geometrias_prueba.mjs');

function carga(doc, id) {
  const avisos = [];
  const supuestos = [];
  const g = cargarGeometria(doc, id, {aviso: (t) => avisos.push(t), supuesto: (t) => supuestos.push(t)});
  return {g, avisos, supuestos};
}

test('formato nuevo y antiguo del mismo cubo dan la misma Geometria', () => {
  const nuevo = carga(geoCubo('geometry.cubo'), 'geometry.cubo');
  const viejo = carga(geoCubo('geometry.cubo', {formato: 'antiguo'}), 'geometry.cubo');
  assert.deepEqual(nuevo.avisos, []);
  assert.deepEqual(viejo.avisos, []);
  assert.deepEqual(viejo.g, nuevo.g);
  assert.equal(nuevo.g.id, 'geometry.cubo');
  assert.equal(nuevo.g.anchoTextura, 64);
  assert.deepEqual(nuevo.g.huesos[0].cubos[0].tamano, [4, 4, 4]);
});

test('herencia "geometry.hijo:geometry.padre" añade los huesos del padre y el hijo gana por nombre', () => {
  const doc = {
    'geometry.padre': {texturewidth: 32, textureheight: 32, bones: [
      {name: 'cuerpo', pivot: [0, 0, 0], cubes: [{origin: [0, 0, 0], size: [1, 1, 1], uv: [0, 0]}]},
      {name: 'cabeza', pivot: [0, 8, 0], cubes: [{origin: [0, 8, 0], size: [2, 2, 2], uv: [0, 0]}]},
    ]},
    'geometry.hijo:geometry.padre': {bones: [
      {name: 'cabeza', pivot: [0, 9, 0], cubes: [{origin: [0, 9, 0], size: [3, 3, 3], uv: [0, 0]}]},
      {name: 'cola', parent: 'cuerpo', pivot: [0, 0, 0]},
    ]},
  };
  const {g, avisos} = carga(doc, 'geometry.hijo');
  assert.deepEqual(avisos, []);
  assert.deepEqual([...g.orden].sort(), ['cabeza', 'cola', 'cuerpo']);
  assert.deepEqual(g.huesos.find((h) => h.nombre === 'cabeza').cubos[0].tamano, [3, 3, 3]);
  assert.equal(g.anchoTextura, 32);
  assert.equal(g.huesos.find((h) => h.nombre === 'cola').padre, 'cuerpo');
});

test('orden pone padres antes que hijos aunque el JSON los traiga al revés; nombres en minúsculas con original', () => {
  const doc = envolverGeometria('geometry.x', [
    {name: 'Hoja', parent: 'Rama', pivot: [0, 0, 0]},
    {name: 'Rama', parent: 'Tronco', pivot: [0, 0, 0]},
    {name: 'Tronco', pivot: [0, 0, 0]},
  ]);
  const {g, avisos} = carga(doc, 'geometry.x');
  assert.deepEqual(avisos, []);
  assert.deepEqual(g.orden, ['tronco', 'rama', 'hoja']);
  const hoja = g.huesos.find((h) => h.nombre === 'hoja');
  assert.equal(hoja.original, 'Hoja');
  assert.equal(hoja.padre, 'rama');
});

test('UV por caja y por cara', () => {
  const caja = carga(geoCubo('geometry.a'), 'geometry.a').g.huesos[0].cubos[0].uv;
  assert.deepEqual(caja, {tipo: 'caja', u: 0, v: 0});
  const caras = carga(geoCubo('geometry.a', {uv: 'caras'}), 'geometry.a').g.huesos[0].cubos[0].uv;
  assert.equal(caras.tipo, 'caras');
  assert.deepEqual(caras.caras.norte, {u: 8, v: 8, ancho: 4, alto: 4});
  assert.deepEqual(caras.caras.sur, {u: 16, v: 8, ancho: 4, alto: 4});
  assert.deepEqual(caras.caras.arriba, {u: 8, v: 0, ancho: 4, alto: 4});
  assert.equal(caras.caras.abajo, undefined);
});

test('inflate y mirror del hueso y del cubo', () => {
  const doc = envolverGeometria('geometry.i', [
    {name: 'a', mirror: true, inflate: 0.5, cubes: [
      {origin: [0, 0, 0], size: [1, 1, 1], uv: [0, 0]},
      {origin: [0, 0, 0], size: [1, 1, 1], uv: [0, 0], mirror: false, inflate: 0.1},
    ]},
  ]);
  const {g} = carga(doc, 'geometry.i');
  const hueso = g.huesos[0];
  assert.equal(hueso.espejo, true);
  assert.equal(hueso.inflar, 0.5);
  assert.equal(hueso.cubos[0].espejo, true);
  assert.equal(hueso.cubos[0].inflar, 0.5);
  assert.equal(hueso.cubos[1].espejo, false);
  assert.equal(hueso.cubos[1].inflar, 0.1);
  const suelto = carga(geoCubo('geometry.s', {espejo: true, inflar: 0.25}), 'geometry.s').g.huesos[0];
  assert.equal(suelto.cubos[0].espejo, true);
  assert.equal(suelto.cubos[0].inflar, 0.25);
});

test('geoBrazo: pivote, rotación y padre', () => {
  const {g, avisos} = carga(geoBrazo('geometry.brazo'), 'geometry.brazo');
  assert.deepEqual(avisos, []);
  assert.deepEqual(g.orden, ['hombro', 'antebrazo']);
  assert.deepEqual(g.huesos[0].rotacion, [0, 0, 15]);
  assert.deepEqual(g.huesos[1].pivote, [6, 12, 0]);
  assert.equal(g.huesos[1].padre, 'hombro');
});

test('poly_mesh avisa una vez y el hueso se dibuja sin esa parte', () => {
  const doc = envolverGeometria('geometry.p', [
    {name: 'a', pivot: [0, 0, 0], poly_mesh: {normalized_uvs: true, positions: []}, cubes: [{origin: [0, 0, 0], size: [1, 1, 1], uv: [0, 0]}]},
    {name: 'b', pivot: [0, 0, 0], poly_mesh: {}},
  ]);
  const {g, avisos} = carga(doc, 'geometry.p');
  assert.deepEqual(avisos.filter((a) => a.includes('poly_mesh')), ['geometría geometry.p: poly_mesh no soportado']);
  assert.equal(g.huesos[0].cubos.length, 1);
});

test('texture_meshes, binding y clave de cubo desconocida avisan una vez', () => {
  const doc = envolverGeometria('geometry.c', [
    {name: 'a', binding: "q.item_slot_to_bone_name('main_hand')", texture_meshes: [{texture: 't'}], locators: {l: [0, 0, 0]},
      cubes: [{origin: [0, 0, 0], size: [1, 1, 1], uv: [0, 0], rareza: 1}, {origin: [0, 0, 0], size: [1, 1, 1], uv: [0, 0], rareza: 2}]},
    {name: 'b', texture_meshes: [{}], locators: {m: [0, 0, 0]}, binding: 'x'},
  ]);
  const {g, avisos} = carga(doc, 'geometry.c');
  for (const clave of ['texture_meshes', 'binding', 'rareza']) {
    assert.equal(avisos.filter((a) => a.includes(clave)).length, 1, `${clave}: ${JSON.stringify(avisos)}`);
  }
  assert.equal(avisos.filter((a) => a.includes('locators')).length, 0);
  assert.deepEqual(g.huesos[0].locators, {l: [0, 0, 0]});
  assert.equal(g.huesos[0].binding, "q.item_slot_to_bone_name('main_hand')");
});

test('locators: [x,y,z] y {offset} válidos; otro formato avisa una vez por nombre y se omite', () => {
  const doc = envolverGeometria('geometry.l', [
    {name: 'a', pivot: [0, 0, 0], locators: {punta: [1, 2, 3], otro: {offset: [4, 5, 6]}, malo: 'x'}},
    {name: 'b', pivot: [0, 0, 0], locators: {malo: 5}},
  ]);
  const {g, avisos} = carga(doc, 'geometry.l');
  assert.deepEqual(g.huesos[0].locators, {punta: [1, 2, 3], otro: [4, 5, 6]});
  assert.deepEqual(avisos.filter((a) => a.includes('locator ')), ['geometría geometry.l: locator malo no válido']);
});

test('ciclo de parent no cuelga y avisa; parent inexistente se cuelga de la raíz', () => {
  const ciclo = envolverGeometria('geometry.y', [
    {name: 'a', parent: 'b', pivot: [0, 0, 0]},
    {name: 'b', parent: 'a', pivot: [0, 0, 0]},
    {name: 'c', parent: 'c', pivot: [0, 0, 0]},
  ]);
  const r = carga(ciclo, 'geometry.y');
  assert.equal(r.g.orden.length, 3);
  assert.ok(r.avisos.some((a) => a.includes('ciclo')));
  assert.ok(r.g.huesos.some((h) => h.padre === null));
  const huerfano = carga(envolverGeometria('geometry.h', [{name: 'a', parent: 'nadie'}]), 'geometry.h');
  assert.equal(huerfano.g.huesos[0].padre, null);
  assert.ok(huerfano.avisos.some((a) => a.includes('nadie')));
});

test('id inexistente da null y un aviso; documento no objeto también', () => {
  const r = carga(geoCubo('geometry.a'), 'geometry.otra');
  assert.equal(r.g, null);
  assert.equal(r.avisos.length, 1);
  assert.match(r.avisos[0], /geometry\.otra/);
  assert.equal(carga(null, 'geometry.a').g, null);
  assert.equal(carga([], 'geometry.a').g, null);
});

test('texture_width ausente: 64x64 con aviso', () => {
  const doc = envolverGeometria('geometry.t', [{name: 'a'}], {ancho: null, alto: null});
  const {g, avisos} = carga(doc, 'geometry.t');
  assert.equal(g.anchoTextura, 64);
  assert.equal(g.altoTextura, 64);
  assert.ok(avisos.some((a) => a.includes('64')));
});

test('cubo de tamaño 0 se conserva; nombres repetidos: gana el primero con aviso', () => {
  const doc = envolverGeometria('geometry.z', [
    {name: 'a', cubes: [{origin: [0, 0, 0], size: [0, 2, 2], uv: [0, 0]}]},
    {name: 'A', cubes: [{origin: [0, 0, 0], size: [9, 9, 9], uv: [0, 0]}]},
  ]);
  const {g, avisos} = carga(doc, 'geometry.z');
  assert.equal(g.huesos.length, 1);
  assert.deepEqual(g.huesos[0].cubos[0].tamano, [0, 2, 2]);
  assert.ok(avisos.some((a) => a.includes('repetido')));
});

test('claves de pack hostiles (__proto__, constructor) no rompen ni contaminan', () => {
  const doc = JSON.parse('{"minecraft:geometry":[{"description":{"identifier":"geometry.q","texture_width":16,"texture_height":16},"bones":[{"name":"__proto__","parent":"constructor"},{"name":"constructor","parent":"__proto__"},{"name":"toString"}]}]}');
  const {g} = carga(doc, 'geometry.q');
  assert.equal(g.huesos.length, 3);
  assert.equal(({}).polluted, undefined);
  assert.equal(carga(doc, 'constructor').g, null);
});

test('CARACTERISTICAS_SOPORTADAS es una lista no vacía de textos', () => {
  assert.ok(Array.isArray(CARACTERISTICAS_SOPORTADAS) && CARACTERISTICAS_SOPORTADAS.length > 0);
  assert.ok(CARACTERISTICAS_SOPORTADAS.every((c) => typeof c === 'string'));
});

test('material_instance por cara es una clave conocida e ignorada: no avisa; otra clave de cara sí', () => {
  const doc = (extra) => envolverGeometria('geometry.c', [{name: 'b', pivot: [0, 0, 0], cubes: [{origin: [0, 0, 0], size: [1, 1, 1], uv: {north: {uv: [0, 0], uv_size: [1, 1], ...extra}}}]}]);
  const a = carga(doc({material_instance: 'x'}), 'geometry.c');
  assert.deepEqual(a.avisos, []);
  const b = carga(doc({rara: 1}), 'geometry.c');
  assert.ok(b.avisos.some((t) => /clave de cara rara/.test(t)), b.avisos.join('|'));
});
