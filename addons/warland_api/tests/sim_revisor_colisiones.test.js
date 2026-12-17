// Reproductor P1, Task 6: colisiones de ruta e id entre packs activos (packs inventados).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const imp = (p) => import(pathToFileURL(path.resolve(p)).href);
const {crearPack, pngConAlfa} = await imp('tests/helpers/packs_prueba.mjs');
const {abrirPackCarpeta} = await imp('tools/simulador/packs/fuentes.mjs');
const {indexarPack, crearConjunto} = await imp('tools/simulador/packs/indice.mjs');
const {crearInforme} = await imp('tools/simulador/revisor/informe.js');
const {revisarColisiones, ARCHIVOS_FUSIONABLES} = await imp('tools/simulador/revisor/colisiones.mjs');

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'sim-rev-col-'));
const manifiesto = (nombre, n) => ({format_version: 2, header: {name: nombre, uuid: `eeeeeeee-0000-4000-8000-00000000000${n}`, version: [1, 0, 0]}, modules: [{type: 'resources', uuid: `eeeeeeee-0000-4000-8000-00000000001${n}`, version: [1, 0, 0]}]});
const png = () => pngConAlfa(2, 2, () => [1, 2, 3, 255]);
const geo = (id) => ({format_version: '1.12.0', 'minecraft:geometry': [{description: {identifier: id, texture_width: 16, texture_height: 16}, bones: [{name: 'b'}]}]});

function pack(nombre, n, archivos) {
  return indexarPack(abrirPackCarpeta(crearPack(tmp(), {'manifest.json': manifiesto(nombre, n), ...archivos})));
}

/** `orden`: índices del conjunto por prioridad; `revisados`: los que se revisan. */
function correr(orden, revisados) {
  const informe = crearInforme();
  revisarColisiones(crearConjunto(orden), revisados, informe);
  return informe.resultado();
}
const tipos = (r, t) => r.hallazgos.filter((h) => h.tipo === t);

test('ruta: pierde el revisado, error; x.tga choca con x.png', () => {
  const E = pack('Contexto', 1, {'textures/entity/x.png': png(), 'textures/entity/y.png': png()});
  const R = pack('Revisado', 2, {'textures/entity/x.png': png(), 'textures/entity/y.tga': 'tga'});
  const r = correr([E, R], [R]);
  const h = tipos(r, 'colision_ruta');
  assert.equal(h.length, 2);
  for (const x of h) {
    assert.equal(x.gravedad, 'error');
    assert.equal(x.pack, 'Revisado');
    assert.equal(x.datos.ganador, 'Contexto');
    assert.deepEqual(x.datos.perdedores, ['Revisado']);
    assert.ok(!path.isAbsolute(x.archivo));
  }
  assert.deepEqual(h.map((x) => x.archivo).sort(), ['textures/entity/x.png', 'textures/entity/y.tga']);
});

test('ruta: si gana el revisado sobre contexto, sospecha; contexto contra contexto, nada', () => {
  const E = pack('Contexto', 1, {'textures/entity/x.png': png()});
  const R = pack('Revisado', 2, {'textures/entity/x.png': png()});
  const r = correr([R, E], [R]);
  const h = tipos(r, 'colision_ruta');
  assert.equal(h.length, 1);
  assert.equal(h[0].gravedad, 'sospecha');
  assert.equal(h[0].pack, 'Revisado');
  assert.equal(h[0].datos.ganador, 'Revisado');
  const E2 = pack('Contexto 2', 3, {'textures/entity/x.png': png()});
  assert.deepEqual(correr([E, E2, R], [R]).hallazgos.filter((x) => x.pack !== 'Revisado'), []);
  assert.deepEqual(correr([E, E2], [R]).hallazgos, []);
});

test('ruta: archivos fusionables no colisionan; ui/*.json es sospecha con supuesto', () => {
  const comunes = {'texts/en_US.lang': 'a=b', 'sounds/sound_definitions.json': {format_version: '1.14.0', sound_definitions: {}}, 'textures/terrain_texture.json': {texture_data: {}}, 'ui/_ui_defs.json': {ui_defs: []}};
  const E = pack('Contexto', 1, {...comunes, 'ui/hud_screen.json': {namespace: 'hud'}});
  const R = pack('Revisado', 2, {...comunes, 'ui/hud_screen.json': {namespace: 'hud'}});
  assert.ok(ARCHIVOS_FUSIONABLES.includes('ui/_ui_defs.json'));
  const r = correr([E, R], [R]);
  assert.equal(tipos(r, 'colision_ruta').length, 1);
  assert.equal(tipos(r, 'colision_ruta')[0].archivo, 'ui/hud_screen.json');
  assert.equal(tipos(r, 'colision_ruta')[0].gravedad, 'sospecha');
  assert.ok(r.supuestos.some((s) => /ui\/\*\.json/.test(s) && /fusion/.test(s)));
  assert.ok(r.supuestos.some((s) => /prioridad/.test(s)));
});

test('id: geometría repetida es error si pierde el revisado y sospecha si gana; definición de sonido repetida choca', () => {
  const sonido = {format_version: '1.14.0', sound_definitions: {'a.b.c': {sounds: ['sounds/x']}}};
  const E = pack('Contexto', 1, {'models/entity/e.geo.json': geo('geometry.comun'), 'sounds/sound_definitions.json': sonido});
  const R = pack('Revisado', 2, {'models/entity/r.geo.json': geo('geometry.comun'), 'sounds/sound_definitions.json': sonido});
  const r = correr([E, R], [R]);
  assert.equal(tipos(r, 'colision_ruta').length, 0);
  const g = tipos(r, 'colision_id').find((h) => h.id === 'geometry.comun');
  assert.equal(g.gravedad, 'error');
  assert.equal(g.pack, 'Revisado');
  assert.equal(g.archivo, 'models/entity/r.geo.json');
  assert.equal(g.datos.ganador, 'Contexto');
  assert.ok(tipos(r, 'colision_id').some((h) => h.id === 'a.b.c' && h.gravedad === 'error'));
  const r2 = correr([R, E], [R]);
  assert.equal(tipos(r2, 'colision_id').find((h) => h.id === 'geometry.comun').gravedad, 'sospecha');
});

test('id: claves de terrain_texture/item_texture, cada tabla por separado', () => {
  const td = (k) => ({texture_data: {[k]: {textures: 'textures/x'}}});
  const E = pack('Contexto', 1, {'textures/terrain_texture.json': td('cosa'), 'textures/item_texture.json': td('cosa2')});
  const R = pack('Revisado', 2, {'textures/terrain_texture.json': td('cosa'), 'textures/item_texture.json': td('otra')});
  const r = correr([E, R], [R]);
  assert.deepEqual(tipos(r, 'colision_id').map((h) => h.id), ['cosa']);
});

test('contexto contra contexto no se informa; id duplicado dentro de un pack revisado es error', () => {
  const E1 = pack('Contexto', 1, {'models/a.geo.json': geo('geometry.comun')});
  const E2 = pack('Contexto 2', 3, {'models/a.geo.json': geo('geometry.comun')});
  const R = pack('Revisado', 2, {
    'animations/a.animation.json': {animations: {'animation.r.x': {}}},
    'animations/b.animation.json': {animations: {'animation.r.x': {loop: true}}},
  });
  const r = correr([E1, E2, R], [R]);
  assert.deepEqual(r.hallazgos.map((h) => h.tipo), ['id_duplicado']);
  assert.equal(r.hallazgos[0].gravedad, 'error');
  assert.equal(r.hallazgos[0].pack, 'Revisado');
  assert.equal(r.hallazgos[0].id, 'animation.r.x');
});

test('id duplicado con archivos idénticos es sospecha; los archivos de la raíz del pack no colisionan', () => {
  const A = pack('A', 1, {
    'animations/a.animation.json': {animations: {'animation.r.y': {}}},
    'animations/b.animation.json': {animations: {'animation.r.y': {}}},
    'asset_sources.json': {a: 1},
  });
  const B = pack('B', 2, {'asset_sources.json': {a: 2}, 'extra.json': {x: 1}});
  const C = pack('C', 3, {'extra.json': {x: 2}});
  const r = correr([A, B, C], [A, B, C]);
  assert.deepEqual(r.hallazgos.map((h) => [h.tipo, h.gravedad]), [['id_duplicado', 'sospecha']]);
});
