// Motor de animación, Task 8: render controllers.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const imp = (r) => import(pathToFileURL(path.resolve(r)).href);
const {crearRenderControllers, resolverAspecto} = await imp('tools/simulador/animacion/render_controller.js');
const {crearAleatorio} = await imp('tools/simulador/animacion/molang.js');
const {crearInforme} = await imp('tools/simulador/revisor/informe.js');

function nuevo(tabla = {}) {
  const inf = crearInforme();
  const ctx = {
    v: new Map(), t: new Map(), avisos: inf, aleatorio: crearAleatorio(1),
    consulta: (n) => (Object.hasOwn(tabla, n) ? tabla[n] : undefined),
    contexto: () => undefined,
  };
  return {inf, ctx, tabla, avisos: () => inf.resultado().avisos};
}
const GEO = {bones: [{name: 'Cabeza'}, {name: 'cuerpo'}, {name: 'brazo_izq'}]};
function paquete(rc, extra = {}, rcs = [{id: 'controller.render.x'}]) {
  return {
    id: 'a:b', tipo: 'entidad',
    descripcion: {
      geometria: {default: 'geometry.a'},
      texturas: {default: 'textures/a', rojo: 'textures/rojo', azul: 'textures/azul'},
      materiales: {default: 'entity_alphatest'},
      render_controllers: rcs,
    },
    geometrias: {'geometry.a': GEO},
    renderControllers: {'controller.render.x': {geometry: 'Geometry.default', textures: ['Texture.default'], materials: [{'*': 'Material.default'}], ...rc}},
    ...extra,
  };
}
function resolver(rc, tabla, extra, rcs) {
  const n = nuevo(tabla);
  const r = crearRenderControllers(paquete(rc, extra, rcs), n.inf);
  return {n, r, res: () => resolverAspecto(r, n.ctx, n.inf)};
}

test('referencias por defecto producen el Aspecto con los ids de la descripcion', () => {
  const {n, res} = resolver({});
  const {aspectos, visibilidad} = res();
  assert.deepEqual(aspectos, [{geometria: 'geometry.a', textura: 'textures/a', material: 'entity_alphatest', texturas: [{textura: 'textures/a', material: 'entity_alphatest'}], uvAnim: null, tinte: null}]);
  assert.deepEqual(visibilidad, {});
  assert.deepEqual(n.avisos(), []);
});

test('array de texturas elige por indice de Molang; el indice se trunca y se envuelve', () => {
  const rc = {textures: ['Array.skins[q.variant]'], arrays: {textures: {'Array.skins': ['Texture.rojo', 'Texture.azul']}}};
  const {n, res} = resolver(rc, {variant: 1});
  assert.equal(res().aspectos[0].textura, 'textures/azul');
  n.tabla.variant = 0;
  assert.equal(res().aspectos[0].textura, 'textures/rojo');
  n.tabla.variant = 7;
  assert.equal(res().aspectos[0].textura, 'textures/azul');
  n.tabla.variant = 1.9;
  assert.equal(res().aspectos[0].textura, 'textures/azul');
  n.tabla.variant = -1;
  assert.equal(res().aspectos[0].textura, 'textures/azul');
  assert.deepEqual(n.avisos(), []);
});

test('la condicion del paquete falsa descarta el render controller', () => {
  const {res, n} = resolver({}, {variant: 0}, undefined, [{id: 'controller.render.x', condicion: 'q.variant == 1'}]);
  assert.equal(res().aspectos.length, 0);
  n.tabla.variant = 1;
  assert.equal(res().aspectos.length, 1);
});

test('part_visibility con comodin, sin distinguir mayusculas; la ultima regla gana', () => {
  const {res} = resolver({part_visibility: [{'*': 0}, {cabeza: 1}]});
  assert.deepEqual(res().visibilidad, {cabeza: true, cuerpo: false, brazo_izq: false});
  const b = resolver({part_visibility: [{'*': 1}, {'BRAZO*': 0}]});
  assert.deepEqual(b.res().visibilidad, {cabeza: true, cuerpo: true, brazo_izq: false});
});

test('part_visibility admite expresiones Molang', () => {
  const {res, n} = resolver({part_visibility: [{cuerpo: 'q.variant == 2'}]}, {variant: 2});
  assert.equal(res().visibilidad.cuerpo, true);
  n.tabla.variant = 0;
  assert.equal(res().visibilidad.cuerpo, false);
});

test('uv_anim se evalua por fotograma', () => {
  const {res, n} = resolver({uv_anim: {offset: ['0', 'q.life_time * 0.5'], scale: [1, 2]}}, {life_time: 2});
  assert.deepEqual(res().aspectos[0].uvAnim, {desp: [0, 1], esc: [1, 2]});
  n.tabla.life_time = 4;
  assert.deepEqual(res().aspectos[0].uvAnim.desp, [0, 2]);
});

test('overlay_color da tinte 0..1; sin el, null', () => {
  const {res, n} = resolver({overlay_color: {r: 1, g: 0, b: 0, a: "q.property('x:hit') * 0.5"}}, {property: 1});
  assert.deepEqual(res().aspectos[0].tinte, [1, 0, 0, 0.5]);
  n.tabla.property = 0;
  assert.equal(res().aspectos[0].tinte[3], 0);
  n.tabla.property = 10;
  assert.equal(res().aspectos[0].tinte[3], 1);
  assert.equal(resolver({}).res().aspectos[0].tinte, null);
});

test('campos no soportados avisan una sola vez', () => {
  const {res, n} = resolver({on_fire_color: {r: 1, g: 0, b: 0}, is_hurt_color: {r: 1, g: 0, b: 0, a: 0.5}, ignore_lighting: true});
  for (let i = 0; i < 100; i++) res();
  const a = n.avisos().filter((x) => /no soportado/.test(x));
  assert.equal(a.filter((x) => /on_fire_color/.test(x)).length, 1);
  assert.equal(a.filter((x) => /is_hurt_color/.test(x)).length, 1);
  assert.equal(a.filter((x) => /ignore_lighting/.test(x)).length, 1);
  assert.match(a[0], /^render_controller controller\.render\.x: \w+ no soportado$/);
});

test('referencias sin resolver: aviso y geometria vacia', () => {
  const t = resolver({textures: ['Texture.nada']});
  const r = t.res().aspectos[0];
  assert.equal(r.geometria, '');
  assert.ok(t.n.avisos().some((a) => /controller\.render\.x/.test(a) && /nada/.test(a)));
  const g = resolver({geometry: 'Geometry.nada'});
  assert.equal(g.res().aspectos[0].geometria, '');
  assert.ok(g.n.avisos().length >= 1);
});

test('render controller ausente del paquete y entrada con forma rara: aviso, sin excepcion', () => {
  const n = nuevo();
  const p = paquete({}, {}, [{id: 'controller.render.no_existe'}, 'controller.render.x', null]);
  const r = crearRenderControllers(p, n.inf);
  const {aspectos} = resolverAspecto(r, n.ctx, n.inf);
  assert.equal(aspectos.length, 1);
  assert.ok(n.avisos().some((a) => /no_existe/.test(a)));
});

test('materiales: el patron * o el primero; otros distintos avisan', () => {
  const p = paquete({materials: [{'cabeza*': 'Material.otro'}, {'*': 'Material.default'}]});
  p.descripcion.materiales.otro = 'entity_emissive';
  const n = nuevo();
  const r = crearRenderControllers(p, n.inf);
  const {aspectos} = resolverAspecto(r, n.ctx, n.inf);
  assert.equal(aspectos[0].material, 'entity_alphatest');
  assert.ok(n.avisos().some((a) => /materiales por hueso/.test(a)));
});

test('array de geometrias y de materiales', () => {
  const p = paquete({geometry: 'Array.g[q.variant]', materials: [{'*': 'Array.m[q.variant]'}],
    arrays: {geometries: {'Array.g': ['Geometry.default', 'Geometry.b']}, materials: {'Array.m': ['Material.default', 'Material.otro']}}});
  p.descripcion.geometria.b = 'geometry.b';
  p.descripcion.materiales.otro = 'entity_emissive';
  p.geometrias['geometry.b'] = {bones: [{name: 'x'}]};
  const n = nuevo({variant: 1});
  const r = crearRenderControllers(p, n.inf);
  const a = resolverAspecto(r, n.ctx, n.inf).aspectos[0];
  assert.equal(a.geometria, 'geometry.b');
  assert.equal(a.material, 'entity_emissive');
});

test('texturas: todas las capas en orden con su material; textura/material = primera capa', () => {
  const {res} = resolver({textures: ['Texture.default', 'Texture.rojo', 'Texture.azul']});
  const {aspectos} = res();
  assert.deepEqual(aspectos[0].texturas, [
    {textura: 'textures/a', material: 'entity_alphatest'},
    {textura: 'textures/rojo', material: 'entity_alphatest'},
    {textura: 'textures/azul', material: 'entity_alphatest'},
  ]);
  assert.equal(aspectos[0].textura, 'textures/a');
  assert.equal(aspectos[0].material, 'entity_alphatest');
});

test('texturas: una capa sin resolver se omite con aviso y las demás se conservan', () => {
  const {n, res} = resolver({textures: ['Texture.nada', 'Texture.rojo']});
  const {aspectos} = res();
  assert.deepEqual(aspectos[0].texturas.map((c) => c.textura), ['textures/rojo']);
  assert.equal(aspectos[0].textura, 'textures/rojo');
  assert.ok(n.avisos().some((a) => /nada/.test(a)));
});

test('materiales por hueso colapsados quedan registrados como supuesto', () => {
  const {n, res} = resolver({materials: [{'*': 'Material.default'}, {'brazo*': 'Material.otro'}]}, {}, {
    descripcion: {...paquete({}).descripcion, materiales: {default: 'entity_alphatest', otro: 'entity_emissive'}},
  });
  res();
  assert.ok(n.inf.resultado().supuestos.some((s) => /materiales por hueso colapsados/.test(s)));
});

test('material con condición ternaria y capa de brillo de encantamiento solo con material encantado', () => {
  const extra = {descripcion: {...paquete({}).descripcion, texturas: {default: 'textures/a', enchanted: 'textures/misc/enchanted_actor_glint'}, materiales: {default: 'armor', enchanted: 'armor_enchanted'}}};
  const rc = {textures: ['Texture.default', 'Texture.enchanted'], materials: [{'*': 'query.is_enchanted ? Material.enchanted : Material.default'}]};
  let r = resolver(rc, {is_enchanted: 0}, extra);
  let a = r.res().aspectos[0];
  assert.equal(a.material, 'armor');
  assert.deepEqual(a.texturas, [{textura: 'textures/a', material: 'armor'}]); // sin brillo
  assert.ok(r.n.inf.resultado().supuestos.some((x) => /brillo de encantamiento/.test(x)));
  r = resolver(rc, {is_enchanted: 1}, extra);
  a = r.res().aspectos[0];
  assert.deepEqual(a.texturas, [{textura: 'textures/a', material: 'armor'}, {textura: 'textures/misc/enchanted_actor_glint', material: 'armor_enchanted'}]);
  assert.equal(a.material, 'armor'); // = primera capa
});

test('overlay_color con un canal ausente: aviso y 0 (no silencioso)', () => {
  const {n, res} = resolver({overlay_color: {r: 1, g: 0, b: 0}});
  assert.deepEqual(res().aspectos[0].tinte, [1, 0, 0, 0]);
  assert.ok(n.avisos().some((a) => /overlay_color sin el canal a/.test(a)), n.avisos().join('\n'));
});
