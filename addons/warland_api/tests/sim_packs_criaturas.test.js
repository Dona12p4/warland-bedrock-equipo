// Reproductor P2, Task 11: fuentes de criaturas y paquete de criatura (todo inventado en directorios temporales).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {hashRutas, rutasDePacksDeServidor} from './helpers/hash_arbol.mjs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import {pathToFileURL} from 'node:url';

const imp = (p) => import(pathToFileURL(path.resolve(p)).href);
const {crearPack, packCriatura, DURACION_OGG_CRIATURA} = await imp('tests/helpers/packs_prueba.mjs');
const {abrirFuentes, listarCriaturas, MUNDO_PRUEBAS_REL} = await imp('tools/simulador/animacion/fuentes_criaturas.mjs');
const {construirPaquete, rigJugador, bytesTextura, bytesSonido, ErrorCriatura} = await imp('tools/simulador/animacion/paquete.mjs');
const {decodificarPng} = await imp('tools/simulador/packs/png_rgba.mjs');
const {rutaExterna} = await imp('tools/simulador/rutas.mjs');
const {localizarCliente} = await imp('tools/simulador/render/cliente_vanilla.mjs');

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'criaturas-'));
const abrir = (packs, extra = {}) => abrirFuentes({registro: false, cliente: null, packs, ...extra});
const todas = (f) => listarCriaturas(f).flatMap((g) => g.criaturas);


test('listarCriaturas: una entidad y un attachable agrupados bajo su espacio de nombres', () => {
  const d = packCriatura(tmp(), {id: 'oso', addon: 'prueba'});
  const g = listarCriaturas(abrir([d]));
  assert.equal(g.length, 1);
  assert.equal(g[0].addon, 'prueba');
  assert.deepEqual(g[0].criaturas.map((c) => [c.id, c.tipo, c.geometria]), [
    ['prueba:oso', 'entidad', 'geometry.prueba.oso'],
    ['prueba:oso_arma', 'attachable', 'geometry.prueba.oso'],
  ]);
});

test('misma entidad en dos packs: un item del pack de mayor prioridad y aviso con el perdedor', () => {
  const a = packCriatura(tmp(), {id: 'oso', addon: 'prueba'});
  const b = packCriatura(tmp(), {id: 'oso', addon: 'prueba'});
  fs.writeFileSync(path.join(b, 'manifest.json'), JSON.stringify({header: {name: 'Perdedor', uuid: 'eeeeeeee-0000-4000-8000-000000000001', version: [1, 0, 0]}, modules: []}));
  const f = abrir([a, b]);
  const osos = todas(f).filter((c) => c.id === 'prueba:oso');
  assert.equal(osos.length, 1);
  assert.equal(osos[0].pack, 'Pack prueba.oso');
  assert.ok(f.avisos.some((x) => /repetido/.test(x) && x.includes('Perdedor')), f.avisos.join('\n'));
  assert.equal(construirPaquete(f, 'prueba:oso').pack, 'Pack prueba.oso');
  assert.equal(construirPaquete(f, 'prueba:oso', {pack: 'Perdedor'}).pack, 'Perdedor');
});

test('JSON roto: aviso con pack y archivo y las demás criaturas siguen', () => {
  const d = packCriatura(tmp(), {id: 'oso', addon: 'prueba'});
  fs.writeFileSync(path.join(d, 'entity/roto.entity.json'), '{ "minecraft:client_entity": ');
  const f = abrir([d]);
  assert.equal(todas(f).length, 2);
  assert.ok(f.avisos.some((x) => x.includes('Pack prueba.oso') && x.includes('roto.entity.json')), f.avisos.join('\n'));
});

test('entidad sin geometría: se lista sin geometria y con aviso', () => {
  const d = packCriatura(tmp(), {id: 'oso', addon: 'prueba', sinGeometria: true});
  const f = abrir([d]);
  const ent = todas(f).find((c) => c.tipo === 'entidad');
  assert.ok(ent && !('geometria' in ent));
  assert.ok(f.avisos.some((x) => x.includes('prueba:oso') && /sin geometría/.test(x)));
});

test('construirPaquete: definiciones, sonido con duración conocida y duraciones fijas', () => {
  const d = packCriatura(tmp(), {id: 'oso', addon: 'prueba'});
  const f = abrir([d]);
  const p = construirPaquete(f, 'prueba:oso');
  assert.equal(p.tipo, 'entidad');
  assert.equal(p.addon, 'prueba');
  assert.deepEqual(Object.keys(p.geometrias), ['geometry.prueba.oso']);
  assert.deepEqual(Object.keys(p.animaciones), ['animation.prueba.oso.mover']);
  assert.deepEqual(Object.keys(p.controladores), ['controller.animation.prueba.oso']);
  assert.deepEqual(Object.keys(p.renderControllers), ['controller.render.prueba.oso']);
  assert.deepEqual(p.descripcion.scripts.animate, [{nombre: 'ctrl'}]);
  assert.deepEqual(p.descripcion.render_controllers, [{id: 'controller.render.prueba.oso'}]);
  assert.deepEqual(p.descripcion.propiedades, {'prueba:modo': {tipo: 'int', defecto: 3}});
  assert.deepEqual(p.texturas, {'textures/entity/prueba/oso': {ancho: 2, alto: 2}});
  const s = p.sonidos['prueba.oso.golpe'];
  assert.ok(Math.abs(s.duraciones_s[0] - DURACION_OGG_CRIATURA) < 0.01);
  assert.equal(s.archivos[0], 'sounds/prueba/oso/golpe.ogg');
  assert.ok(p.duracionesFijas.some((x) => x.valor === 0.35 && x.forma === 'division'), JSON.stringify(p.duracionesFijas));
  assert.equal(p.rig, null);
  assert.deepEqual(JSON.parse(JSON.stringify(p)), p, 'JSON puro');
  assert.ok(bytesSonido(f, 'prueba.oso.golpe', 0).length > 0);
  assert.throws(() => bytesSonido(f, 'prueba.oso.golpe', 5), ErrorCriatura);
});

test('un .ogg ausente da duración null y aviso', () => {
  const d = packCriatura(tmp(), {id: 'oso', addon: 'prueba', sinOgg: true});
  const p = construirPaquete(abrir([d]), 'prueba:oso');
  assert.deepEqual(p.sonidos['prueba.oso.golpe'].duraciones_s, [null]);
  assert.deepEqual(p.avisos, ["sonido 'prueba.oso.golpe': sin archivo"]);
  assert.deepEqual(p.sonidos['prueba.oso.golpe'], {archivos: ['sounds/prueba/oso/golpe.ogg'], duraciones_s: [null], motivo: 'sin archivo'});
});

test('un .tga figura con su tamaño y bytesTextura lo entrega como PNG decodificable', () => {
  const d = packCriatura(tmp(), {id: 'oso', addon: 'prueba', tga: true});
  const f = abrir([d]);
  const p = construirPaquete(f, 'prueba:oso');
  assert.deepEqual(p.texturas['textures/entity/prueba/oso_tga'], {ancho: 4, alto: 2});
  const {bytes, tipo} = bytesTextura(f, 'textures/entity/prueba/oso_tga');
  assert.equal(tipo, 'image/png');
  const img = decodificarPng(bytes);
  assert.deepEqual([img.ancho, img.alto], [4, 2]);
  assert.deepEqual([...img.rgba.slice(4, 8)], [50, 0, 7, 255]);
  assert.equal(bytesTextura(f, 'textures/entity/prueba/oso').tipo, 'image/png');
  assert.throws(() => bytesTextura(f, 'textures/entity/prueba/nada'), ErrorCriatura);
});

test('rigJugador sin cliente: null y aviso (una sola vez)', () => {
  const f = abrir([packCriatura(tmp(), {id: 'oso', addon: 'prueba'})]);
  assert.equal(rigJugador(f), null);
  assert.equal(rigJugador(f), null);
  assert.equal(f.avisos.filter((x) => x === 'sin cliente vanilla: el attachable se dibuja sin rig').length, 1);
  assert.equal(construirPaquete(f, 'prueba:oso_arma').rig, null);
});

test('id inexistente: ErrorCriatura', () => {
  const f = abrir([packCriatura(tmp(), {id: 'oso', addon: 'prueba'})]);
  assert.throws(() => construirPaquete(f, 'prueba:nada'), ErrorCriatura);
});

test('mundo de prueba hecho a mano: los packs activos, en su orden', () => {
  const raiz = tmp();
  const mundo = path.join(raiz, 'worlds', 'Mundo');
  const a = packCriatura(path.join(raiz, 'resource_packs', 'a'), {id: 'oso', addon: 'uno'});
  const b = packCriatura(path.join(raiz, 'resource_packs', 'b'), {id: 'zorro', addon: 'uno'});
  packCriatura(path.join(raiz, 'resource_packs', 'c'), {id: 'lobo', addon: 'dos'});
  packCriatura(path.join(raiz, 'resource_packs', 'inactivo'), {id: 'rata', addon: 'tres'});
  const uuid = (dir) => JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8')).header.uuid;
  crearPack(mundo, {'world_resource_packs.json': [{pack_id: uuid(b), version: [1, 0, 0]}, {pack_id: uuid(path.join(raiz, 'resource_packs', 'c')), version: [1, 0, 0]}, {pack_id: uuid(a), version: [1, 0, 0]}]});
  const f = abrirFuentes({registro: false, cliente: null, mundo});
  assert.deepEqual(f.grupos.map((g) => g.packs[0]), ['Pack uno.zorro', 'Pack dos.lobo', 'Pack uno.oso']);
  assert.deepEqual(listarCriaturas(f).map((g) => g.addon), ['dos', 'uno']);
  assert.ok(!todas(f).some((c) => c.id.startsWith('tres:')));
  assert.equal(f.fuentes[0].tipo, 'mundo');
});

const RAIZ = rutaExterna(MUNDO_PRUEBAS_REL);
const hayMundo = fs.existsSync(RAIZ);
if (!hayMundo) console.warn('AVISO: no existe el mundo de pruebas bajo la raíz externa; se omite la prueba contra los packs reales');

test('mundo de pruebas real: lista criaturas sin escribir nada', {skip: !hayMundo}, () => {
  const servidor = path.dirname(path.dirname(RAIZ));
  const leidas = rutasDePacksDeServidor(servidor, RAIZ); // solo lo que se lee: el servidor en marcha reescribe logs y mundo
  const antes = hashRutas(leidas);
  const f = abrirFuentes({registro: false, cliente: null, mundo: RAIZ});
  const g = listarCriaturas(f);
  const n = g.reduce((s, x) => s + x.criaturas.length, 0);
  console.log(`# criaturas del mundo de pruebas: ${n}; rss ${Math.round(process.memoryUsage().rss / 1048576)} MB`);
  assert.ok(n > 0);
  assert.ok(process.memoryUsage().rss < 400 * 1048576, 'rss < 400 MB');
  assert.equal(hashRutas(leidas), antes);
});

const cliente = localizarCliente();
if (!cliente.disponible) console.warn('AVISO: no hay cliente vanilla; se omite la prueba del rig del jugador');

test('rig del jugador con cliente vanilla: geometría con huesos y nada guardado', {skip: !cliente.disponible}, () => {
  const f = abrirFuentes({registro: false, cliente, packs: []});
  const rig = rigJugador(f);
  assert.ok(rig, f.avisos.join('\n'));
  const geos = Object.values(rig.geometrias);
  assert.ok(geos.length > 0 && geos.some((g) => Array.isArray(g.bones) && g.bones.length > 0));
  assert.ok(!fs.existsSync(path.join(process.cwd(), 'vanilla')));
});

test('fuentes y avisos no llevan rutas absolutas (directorio temporal y pack inexistente)', () => {
  const dir = tmp();
  const falta = path.join(dir, 'no_existe');
  const f = abrirFuentes({registro: false, cliente: null, packs: [dir, falta], mundo: path.join(dir, 'mundo_inexistente')});
  const texto = JSON.stringify([f.fuentes, f.avisos]);
  assert.ok(!texto.includes(dir), texto);
  assert.ok(!/(^|[^\w])\/(tmp|var|home)\//.test(texto), texto);
  assert.ok(f.avisos.some((a) => a.includes('no existe')), 'sigue avisando del pack inexistente');
});
