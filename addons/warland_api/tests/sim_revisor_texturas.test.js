// Reproductor P1, Task 5: tamaño de textura contra geometría y material contra alfa (packs inventados).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import {pathToFileURL} from 'node:url';

const imp = (p) => import(pathToFileURL(path.resolve(p)).href);
const {crearPack, pngConAlfa} = await imp('tests/helpers/packs_prueba.mjs');
const {abrirPackCarpeta} = await imp('tools/simulador/packs/fuentes.mjs');
const {indexarPack, crearConjunto} = await imp('tools/simulador/packs/indice.mjs');
const {crearInforme} = await imp('tools/simulador/revisor/informe.js');
const {revisarTexturas, claseMaterial, parejasRender} = await imp('tools/simulador/revisor/texturas.mjs');

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'sim-rev-tex-'));
const opaco = () => [10, 20, 30, 255];
const geo = {format_version: '1.12.0', 'minecraft:geometry': [{description: {identifier: 'geometry.prueba.cubo', texture_width: 32, texture_height: 32}, bones: [{name: 'b', cubes: [{origin: [0, 0, 0], size: [4, 4, 4], uv: [0, 0]}]}]}]};

function pack({png, material = 'entity', rcUvAnim = false, extra = {}}) {
  return crearPack(tmp(), {
    'manifest.json': {format_version: 2, header: {name: 'Pack tex', uuid: 'eeeeeeee-0000-4000-8000-000000000001', version: [1, 0, 0]}, modules: [{type: 'resources', uuid: 'eeeeeeee-0000-4000-8000-000000000002', version: [1, 0, 0]}]},
    'entity/e.entity.json': {'minecraft:client_entity': {description: {identifier: 'prueba:e', geometry: {default: 'geometry.prueba.cubo'}, textures: {default: 'textures/entity/prueba/e'}, materials: {default: material}, render_controllers: ['controller.render.prueba.e']}}},
    'render_controllers/e.rc.json': {format_version: '1.8.0', render_controllers: {'controller.render.prueba.e': {geometry: 'Geometry.default', materials: [{'*': 'Material.default'}], textures: ['Texture.default'], ...(rcUvAnim ? {uv_anim: {offset: [0, 'v.x'], scale: [1, 0.3333]}} : {})}}},
    'models/entity/cubo.geo.json': geo,
    'textures/entity/prueba/e.png': png,
    ...extra,
  });
}

function revisar(dir) {
  const indice = indexarPack(abrirPackCarpeta(dir));
  const conjunto = crearConjunto([indice]);
  const informe = crearInforme();
  revisarTexturas(conjunto, [indice], informe);
  return informe.resultado([{nombre: indice.fuente.nombre, ruta: dir, revisado: true}]);
}
const tipos = (r) => r.hallazgos.map((h) => h.tipo);

test('tamaño: 32x32 coincide, 64x32 es textura_tamano', () => {
  assert.deepEqual(revisar(pack({png: pngConAlfa(32, 32, opaco)})).hallazgos, []);
  const r = revisar(pack({png: pngConAlfa(64, 32, opaco)}));
  assert.deepEqual(tipos(r), ['textura_tamano']);
  assert.equal(r.hallazgos[0].datos.ancho, 64);
  assert.equal(r.hallazgos[0].gravedad, 'error');
  assert.equal(r.hallazgos[0].archivo, 'textures/entity/prueba/e.png');
});

test('tira vertical: sin uv_anim es error, con uv_anim es válida', () => {
  const r = revisar(pack({png: pngConAlfa(32, 96, opaco)}));
  assert.deepEqual(tipos(r), ['tira_sin_uv_anim']);
  assert.deepEqual(revisar(pack({png: pngConAlfa(32, 96, opaco), rcUvAnim: true})).hallazgos, []);
  const flip = revisar(pack({png: pngConAlfa(32, 96, opaco), extra: {'textures/flipbook_textures.json': [{flipbook_texture: 'textures/entity/prueba/e', atlas_tile: 'x'}]}}));
  assert.deepEqual(flip.hallazgos, []);
});

test('material opaco con alfa: solo dentro de las regiones UV', () => {
  const dentro = revisar(pack({png: pngConAlfa(32, 32, (x, y) => (x === 1 && y === 5 ? [0, 0, 0, 0] : opaco()))}));
  assert.deepEqual(tipos(dentro), ['material_opaco_con_alfa']);
  assert.equal(dentro.hallazgos[0].datos.transparentes, 1);
  assert.equal(dentro.hallazgos[0].datos.material, 'entity');
  const fuera = revisar(pack({png: pngConAlfa(32, 32, (x, y) => (x === 30 && y === 30 ? [0, 0, 0, 0] : opaco()))}));
  assert.deepEqual(fuera.hallazgos, []);
});

test('alphatest semitransparente es sospecha; emissive_alpha no se comprueba', () => {
  const png = pngConAlfa(32, 32, (x, y) => (x === 1 && y === 5 ? [0, 0, 0, 128] : opaco()));
  const r = revisar(pack({png, material: 'entity_alphatest'}));
  assert.deepEqual(tipos(r), ['alphatest_semitransparente']);
  assert.equal(r.hallazgos[0].gravedad, 'sospecha');
  assert.deepEqual(revisar(pack({png, material: 'entity_emissive_alpha'})).hallazgos, []);
});

test('claseMaterial: pack con +states Blending, por nombre y desconocida con aviso', () => {
  const dir = pack({png: pngConAlfa(32, 32, opaco), material: 'raro_material', extra: {
    'materials/m.material': {materials: {version: '1.0.0', 'prueba_mat:entity_alphatest': {'+states': ['Blending']}, 'otro_mat:entity_alphatest': {'+defines': ['ALPHA_TEST']}}},
  }});
  const indice = indexarPack(abrirPackCarpeta(dir));
  const conjunto = crearConjunto([indice]);
  assert.equal(claseMaterial('prueba_mat', conjunto), 'mezcla');
  assert.equal(claseMaterial('otro_mat', conjunto), 'prueba');
  assert.equal(claseMaterial('entity_static', conjunto), 'opaco');
  assert.equal(claseMaterial('entity_custom_alphablend', conjunto), 'mezcla');
  assert.equal(claseMaterial('raro_material', conjunto), 'desconocida');
  const r = revisar(dir);
  assert.deepEqual(r.hallazgos, []);
  assert.ok(r.avisos.some((a) => a.includes('raro_material')));
  assert.ok(r.supuestos.length >= 1);
});

test('PNG entrelazado: aviso no analizable con su archivo y sin hallazgos', () => {
  const png = Buffer.from(pngConAlfa(32, 32, opaco));
  png[28] = 1; // entrelazado en IHDR (offset 8+8+12)
  png.writeUInt32BE(zlib.crc32(png.subarray(12, 29)), 29);
  const r = revisar(pack({png}));
  assert.deepEqual(r.hallazgos, []);
  assert.ok(r.avisos.some((a) => a.includes('no analizable') && a.includes('textures/entity/prueba/e.png')), r.avisos.join('|'));
});

test('parejasRender: Array expandido, expresiones no literales y sin render controllers', () => {
  const dir = crearPack(tmp(), {
    'entity/a.entity.json': {'minecraft:client_entity': {description: {identifier: 'p:a', geometry: {default: 'geometry.p.a'}, textures: {a: 'textures/a', b: 'textures/b', default: 'textures/d'}, materials: {default: 'entity'}, render_controllers: ['controller.render.p.arr', 'controller.render.p.expr']}}},
    'entity/b.entity.json': {'minecraft:client_entity': {description: {identifier: 'p:b', geometry: {default: 'geometry.p.a'}, textures: {default: 'textures/d'}, materials: {default: 'entity'}}}},
    'render_controllers/r.json': {render_controllers: {
      'controller.render.p.arr': {geometry: 'Geometry.default', materials: [{'*': 'Material.default'}], textures: ['Array.t[query.v]'], arrays: {textures: {'Array.t': ['Texture.a', 'Texture.b']}}},
      'controller.render.p.expr': {geometry: 'Geometry.default', materials: [{'*': 'Material.default'}], textures: ['query.v ? Texture.a : Texture.b']},
    }},
  });
  const indice = indexarPack(abrirPackCarpeta(dir));
  const conjunto = crearConjunto([indice]);
  const informe = crearInforme();
  const pares = parejasRender(indice.entidades.get('p:a'), conjunto, informe);
  assert.deepEqual(pares.map((p) => p.textura), ['textures/a', 'textures/b']);
  assert.deepEqual(pares[0].materiales, ['entity']);
  assert.ok(informe.resultado().avisos.some((a) => a.includes('controller.render.p.expr')));
  const sin = parejasRender(indice.entidades.get('p:b'), conjunto, informe);
  assert.deepEqual(sin, [{geometria: 'geometry.p.a', textura: 'textures/d', materiales: ['entity'], uvAnim: false, capa: 0}]);
});

test('capas: el tamaño se revisa en todas, el alfa solo en la primera', () => {
  const dir = pack({png: pngConAlfa(32, 32, opaco), extra: {
    'entity/e.entity.json': {'minecraft:client_entity': {description: {identifier: 'prueba:e', geometry: {default: 'geometry.prueba.cubo'}, textures: {default: 'textures/entity/prueba/e', capa2: 'textures/entity/prueba/c2'}, materials: {default: 'entity'}, render_controllers: ['controller.render.prueba.e']}}},
    'render_controllers/e.rc.json': {render_controllers: {'controller.render.prueba.e': {geometry: 'Geometry.default', materials: [{'*': 'Material.default'}], textures: ['Texture.default', 'Texture.capa2']}}},
    'textures/entity/prueba/c2.png': pngConAlfa(64, 32, () => [0, 0, 0, 0]),
  }});
  const r = revisar(dir);
  assert.deepEqual(tipos(r), ['textura_tamano']);
  assert.equal(r.hallazgos[0].archivo, 'textures/entity/prueba/c2.png');
  assert.ok(r.supuestos.some((x) => x.includes('capas de textura posteriores')));
});

test('textura fuera de los packs revisados y .tga: avisos', () => {
  const dirV = crearPack(tmp(), {'textures/entity/prueba/e.png': pngConAlfa(32, 32, opaco)});
  const dir = crearPack(tmp(), {
    'entity/e.entity.json': {'minecraft:client_entity': {description: {identifier: 'prueba:e', geometry: {default: 'geometry.prueba.cubo'}, textures: {default: 'textures/entity/prueba/e', t: 'textures/entity/prueba/t'}, materials: {default: 'entity'}, render_controllers: ['controller.render.prueba.e', 'controller.render.prueba.t']}}},
    'render_controllers/e.rc.json': {render_controllers: {
      'controller.render.prueba.e': {geometry: 'Geometry.default', materials: [{'*': 'Material.default'}], textures: ['Texture.default']},
      'controller.render.prueba.t': {geometry: 'Geometry.default', materials: [{'*': 'Material.default'}], textures: ['Texture.t']},
    }},
    'models/entity/cubo.geo.json': geo,
    'textures/entity/prueba/t.tga': 'no es png',
  });
  const iV = indexarPack(abrirPackCarpeta(dirV));
  const iP = indexarPack(abrirPackCarpeta(dir));
  const informe = crearInforme();
  revisarTexturas(crearConjunto([iP, iV]), [iP], informe);
  const r = informe.resultado();
  assert.ok(r.avisos.some((a) => a.includes('fuera de los packs revisados') && a.includes('textures/entity/prueba/e.png') && a.includes('entity/e.entity.json')), r.avisos.join('|'));
  assert.ok(r.avisos.some((a) => a.includes('textures/entity/prueba/t.tga')));
});

test('geometría de formato antiguo con texturewidth/textureheight', () => {
  const dir = pack({png: pngConAlfa(64, 32, opaco), extra: {'models/entity/cubo.geo.json': {'geometry.prueba.cubo': {texturewidth: 32, textureheight: 32, bones: []}}}});
  assert.deepEqual(tipos(revisar(dir)), ['textura_tamano']);
});

test('claseMaterial: emissive_alpha manda el nombre aunque la definición traiga ALPHA_TEST', () => {
  const dir = crearPack(fs.mkdtempSync(path.join(os.tmpdir(), 'sim-rev-tex-')), {
    'manifest.json': {format_version: 2, header: {name: 'M', uuid: 'aaaaaaaa-0000-4000-8000-0000000000a1', version: [1, 0, 0]}, modules: [{type: 'resources', uuid: 'aaaaaaaa-0000-4000-8000-0000000000a2', version: [1, 0, 0]}]},
    'materials/entity.material': {materials: {version: '1.0.0', entity_emissive_alpha: {'+defines': ['ALPHA_TEST', 'USE_EMISSIVE']}}},
  });
  const conjunto = crearConjunto([indexarPack(abrirPackCarpeta(dir))]);
  assert.equal(claseMaterial('entity_emissive_alpha', conjunto), 'emisivo_alfa');
});

test('entity_emissive con alfa: el mensaje dice que el alfa es máscara de brillo', () => {
  const r = revisar(pack({png: pngConAlfa(32, 32, (x, y) => (x === 1 && y === 5 ? [0, 0, 0, 0] : opaco())), material: 'entity_emissive'}));
  assert.deepEqual(tipos(r), ['material_opaco_con_alfa']);
  assert.equal(r.hallazgos[0].gravedad, 'sospecha');
  assert.match(r.hallazgos[0].mensaje, /el alfa es máscara de brillo; las zonas transparentes se verán sólidas en el juego/);
});
