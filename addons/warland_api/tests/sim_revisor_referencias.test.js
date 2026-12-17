// Reproductor P1, Task 4: informe del revisor y comprobación de referencias (packs inventados).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const imp = (p) => import(pathToFileURL(path.resolve(p)).href);
const {packReferenciasRotas, packSano, packEquipo} = await imp('tests/helpers/packs_prueba.mjs');
const {crearPack, pngConAlfa} = await imp('tests/helpers/packs_prueba.mjs');
const {abrirPackCarpeta} = await imp('tools/simulador/packs/fuentes.mjs');
const {indexarPack, crearConjunto} = await imp('tools/simulador/packs/indice.mjs');
const {crearInforme, codigoSalida, textoLegible, rutaPresentable} = await imp('tools/simulador/revisor/informe.js');
const {revisarReferencias} = await imp('tools/simulador/revisor/referencias.mjs');

/** Cliente vanilla de mentira (un pack inventado con una entrada no relacionada por categoría). */
function vanillaFalso() {
  const dir = crearPack(fs.mkdtempSync(path.join(os.tmpdir(), 'sim-rev-van-')), {
    'models/entity/v.geo.json': {'minecraft:geometry': [{description: {identifier: 'geometry.vanilla.v'}, bones: []}]},
    'animations/v.animation.json': {animations: {'animation.vanilla.v': {}}},
    'animation_controllers/v.ac.json': {animation_controllers: {'controller.animation.vanilla.v': {states: {}}}},
    'render_controllers/v.rc.json': {render_controllers: {'controller.render.vanilla.v': {}}},
    'materials/v.material': {materials: {version: '1.0.0', vanilla_v: {}}},
    'particles/v.particle.json': {particle_effect: {description: {identifier: 'vanilla:v'}}},
    'sounds/sound_definitions.json': {sound_definitions: {'vanilla.v': {sounds: []}}},
    'textures/entity/v.png': pngConAlfa(1, 1, () => [1, 2, 3, 255]),
  });
  return {...abrirPackCarpeta(dir, {nombre: 'vanilla'}), tipo: 'vanilla'};
}

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'sim-rev-ref-'));

function revisar(dir) {
  const indice = indexarPack(abrirPackCarpeta(dir));
  const conjunto = crearConjunto([indice]);
  const informe = crearInforme();
  revisarReferencias(conjunto, [indice], informe);
  return informe.resultado([{nombre: indice.fuente.nombre, ruta: dir, revisado: true}]);
}

test('pack roto: un hallazgo de cada tipo, archivos relativos y gravedades', () => {
  const r = revisar(packReferenciasRotas(tmp()));
  assert.deepEqual(r.resumen.porTipo, {
    geometria_ausente: 1, textura_ausente: 1, animacion_ausente: 1, controlador_ausente: 1, render_controller_ausente: 1,
    particula_ausente: 1, sonido_ausente: 1, audio_ausente: 1, estado_ausente: 1, animacion_de_estado_ausente: 1,
    hueso_ausente: 1, mayusculas_distintas: 1,
  });
  assert.equal(r.resumen.errores, 11);
  assert.equal(r.resumen.sospechas, 1);
  for (const h of r.hallazgos) {
    assert.equal(h.pack, 'Pack roto');
    assert.ok(h.id, h.tipo);
    assert.ok(h.archivo && !h.archivo.startsWith('/') && !path.isAbsolute(h.archivo), `${h.tipo}: ${h.archivo}`);
    assert.equal(h.gravedad, h.tipo === 'mayusculas_distintas' ? 'sospecha' : 'error', h.tipo);
  }
  const por = (t) => r.hallazgos.find((h) => h.tipo === t);
  assert.equal(por('hueso_ausente').id, 'animation.prueba.mover/cola');
  assert.equal(por('estado_ausente').id, 'controller.animation.prueba.propio/estado_fantasma');
  assert.equal(por('mayusculas_distintas').id, 'textures/entity/prueba/Bicho');
  assert.equal(por('audio_ausente').archivo, 'sounds/sound_definitions.json');
  assert.equal(codigoSalida(r), 2);
  assert.match(textoLegible(r), /Resumen: 11 errores, 1 sospechas/);
  assert.match(textoLegible(r), /\[error\] Pack roto entity\/bicho\.entity\.json geometry\.prueba\.falta: /);
});

test('material vanilla sin cliente: aviso, nunca material_ausente', () => {
  const r = revisar(packReferenciasRotas(tmp()));
  assert.ok(r.avisos.some((a) => a.startsWith('sin cliente vanilla: no se verifica material entity_alphatest (Pack roto: entity/bicho.entity.json)')));
  assert.equal(r.resumen.porTipo.material_ausente, undefined);
  assert.ok(r.supuestos.length >= 1);
});

test('pack sano: sin hallazgos y código 0', () => {
  const r = revisar(packSano(tmp()));
  assert.deepEqual(r.hallazgos, []);
  assert.equal(codigoSalida(r), 0);
  assert.match(textoLegible(r), /Resumen: 0 errores, 0 sospechas/);
});

test('los avisos no cambian el código de salida y no se repiten', () => {
  const informe = crearInforme();
  informe.aviso('a');
  informe.aviso('a');
  informe.supuesto('s');
  informe.supuesto('s');
  const r = informe.resultado([]);
  assert.deepEqual(r.avisos, ['a']);
  assert.deepEqual(r.supuestos, ['s']);
  assert.equal(codigoSalida(r), 0);
  assert.throws(() => informe.hallazgo({tipo: 'x', gravedad: 'grave', pack: 'p', mensaje: 'm'}));
});

test('rutas del informe nunca absolutas', () => {
  const o = {raizUi: '/a/warland_ui', raizExterna: '/a'};
  assert.equal(rutaPresentable('/a/warland_ui/tools/x', o), 'tools/x');
  assert.equal(rutaPresentable('/a/venue/rp', o), '<raíz externa>/venue/rp');
  assert.equal(rutaPresentable('/otro/lugar/rp', o), 'rp');
  assert.equal(rutaPresentable('rel/x', o), 'rel/x');
});

test('con cliente vanilla un material ajeno ausente es error; con el índice vanilla vacío, aviso', () => {
  const dir = packReferenciasRotas(tmp());
  const indice = indexarPack(abrirPackCarpeta(dir));
  const vacio = {nombre: 'vanilla', tipo: 'vanilla', listar: () => [], leer: () => undefined, resolverNombre: () => undefined, avisos: []};
  const inf = crearInforme();
  revisarReferencias(crearConjunto([indice], {vanilla: vacio}), [indice], inf);
  const rv = inf.resultado([]);
  assert.equal(rv.resumen.porTipo.material_ausente, undefined);
  assert.ok(rv.avisos.some((a) => a.includes('entity_alphatest') && /vanilla/.test(a)));
  const vanilla = vanillaFalso();
  const informe = crearInforme();
  revisarReferencias(crearConjunto([indice], {vanilla}), [indice], informe);
  const r = informe.resultado([]);
  assert.equal(r.resumen.porTipo.material_ausente, 1);
  assert.ok(!r.avisos.some((a) => a.includes('entity_alphatest')));
});

test('estilo equipo sin vanilla: ids vanilla son avisos, la textura propia que falta es error, huesos no verificados', () => {
  const r = revisar(packEquipo(tmp()));
  // `humanoid` no es un espacio de nombres definido por el pack aunque defina su propio controlador.
  assert.equal(r.resumen.porTipo.controlador_ausente, undefined);
  assert.equal(r.resumen.porTipo.animacion_ausente, undefined);
  assert.equal(r.resumen.porTipo.geometria_ausente, 1); // geometry.team.lobo no existe: propia
  assert.equal(r.resumen.porTipo.textura_ausente, 1);
  assert.equal(r.hallazgos.find((h) => h.tipo === 'textura_ausente').id, 'textures/mobs/lobo/falta');
  for (const id of ['geometry.humanoid.custom', 'controller.animation.humanoid.base', 'animation.humanoid.walk', 'controller.render.default']) {
    assert.ok(r.avisos.some((a) => a.includes(id) && a.includes('entity/lobo.entity.json')), id);
  }
  // sin_geo: geometría vanilla sin resolver -> no se comprueba el hueso; un aviso, ningún hueso_ausente
  assert.equal(r.resumen.porTipo.hueso_ausente, undefined);
  assert.ok(r.avisos.some((a) => a.startsWith('huesos no verificables: animation.team.cola')));
  assert.ok(r.supuestos.some((a) => a.includes('avisos')));
  assert.equal(codigoSalida(r), 2);
});

test('con cliente vanilla, todo lo no resuelto es error', () => {
  const indice = indexarPack(abrirPackCarpeta(packEquipo(tmp())));
  const vanilla = vanillaFalso();
  const informe = crearInforme();
  revisarReferencias(crearConjunto([indice], {vanilla}), [indice], informe);
  const r = informe.resultado([]);
  for (const t of ['geometria_ausente', 'animacion_ausente', 'controlador_ausente', 'render_controller_ausente', 'textura_ausente']) assert.ok(r.resumen.porTipo[t] >= 1, t);
  assert.ok(!r.avisos.some((a) => a.startsWith('sin cliente vanilla')));
});

test('hueso: la animación usada por una entidad con geometría sin resolver (ya error) no se comprueba', () => {
  const r = revisar(packReferenciasRotas(tmp()));
  assert.ok(!r.hallazgos.some((h) => h.tipo === 'hueso_ausente' && h.id.startsWith('animation.prueba.caminar')));
  assert.ok(!r.avisos.some((a) => a.includes('animation.prueba.caminar')));
});

test('audio_ausente: toda definición de sonido del pack revisado, la use o no una entidad; vanilla no entra', () => {
  const dir = crearPack(tmp(), {
    'manifest.json': {format_version: 2, header: {name: 'Pack sonoro', uuid: '11111111-1111-4111-8111-111111111111', version: [1, 0, 0], min_engine_version: [1, 21, 0]}, modules: [{type: 'resources', uuid: '22222222-2222-4222-8222-222222222222', version: [1, 0, 0]}]},
    'sounds/sound_definitions.json': {format_version: '1.14.0', sound_definitions: {'prueba.suelto': {sounds: ['sounds/prueba/no_existe']}, 'prueba.bien': {sounds: ['sounds/prueba/hay']}}},
    'sounds/prueba/hay.ogg': new Uint8Array(4),
  });
  const r = revisar(dir);
  const a = r.hallazgos.filter((h) => h.tipo === 'audio_ausente');
  assert.equal(a.length, 1, JSON.stringify(r.hallazgos));
  assert.equal(a[0].gravedad, 'error');
  assert.equal(a[0].pack, 'Pack sonoro');
  assert.equal(a[0].archivo, 'sounds/sound_definitions.json');
  assert.equal(a[0].id, 'sounds/prueba/no_existe');
  // un pack vanilla (no revisado) con un audio inexistente no genera nada
  const vanilla = vanillaFalso();
  const indice = indexarPack(abrirPackCarpeta(dir));
  const informe = crearInforme();
  revisarReferencias(crearConjunto([indice], {vanilla}), [indice], informe);
  assert.equal(informe.resultado().hallazgos.filter((h) => h.tipo === 'audio_ausente').length, 1);
});
