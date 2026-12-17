// Reproductor P1, Task 2: fuentes de pack, índice por categoría, conjunto con prioridad y packs del mundo (todo inventado).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const imp = (p) => import(pathToFileURL(path.resolve(p)).href);
const {crearPack, pngConAlfa} = await imp('tests/helpers/packs_prueba.mjs');
const {abrirPackCarpeta, abrirVanilla} = await imp('tools/simulador/packs/fuentes.mjs');
const {indexarPack, crearConjunto} = await imp('tools/simulador/packs/indice.mjs');
const {packsDelMundo, bpDelPack, packsDelRegistro, SUPUESTO_ORDEN_MUNDO} = await imp('tools/simulador/packs/mundo.mjs');
const {leerArchivoVanilla, listarVanilla} = await imp('tools/simulador/render/cliente_vanilla.mjs');

const UUID_A = 'aaaaaaaa-0000-4000-8000-000000000001';
const UUID_B = 'bbbbbbbb-0000-4000-8000-000000000002';
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'sim-packs-'));
const png = pngConAlfa(2, 2, () => [1, 2, 3, 255]);
const manifiesto = (uuid, nombre, extra = {}) => ({format_version: 2, header: {name: nombre, uuid, version: [1, 0, 0]}, modules: [{type: 'resources', uuid: uuid.replace(/.$/, '9'), version: [1, 0, 0]}], ...extra});

function packA(dir) {
  return crearPack(dir, {
    'manifest.json': manifiesto(UUID_A, 'Pack A'),
    'entity/bicho.entity.json': {format_version: '1.10.0', 'minecraft:client_entity': {description: {identifier: 'prueba:bicho'}}},
    'models/entity/bicho.geo.json': {format_version: '1.12.0', 'minecraft:geometry': [{description: {identifier: 'geometry.Nuevo', texture_width: 16, texture_height: 32}, bones: []}]},
    'models/entity/viejo.geo.json': {format_version: '1.8.0', 'geometry.viejo:geometry.base': {texturewidth: 64, textureheight: 64, bones: []}},
    'textures/entity/Bicho.png': png,
    'materials/entity.material': {materials: {version: '1.0.0', 'prueba_mat:entity_alphatest': {depthFunc: 'LessEqual'}}},
    'sounds/sound_definitions.json': '// comentario\n{"format_version":"1.14.0","sound_definitions":{"prueba.sonido":{"sounds":["sounds/x"],},},}',
    'animations/roto.json': '{"animations": {',
    'animations/ok.animation.json': {animations: {'animation.prueba.ok': {animation_length: 1}}},
    'textures/terrain_texture.json': {texture_data: {mi_bloque: {textures: 'textures/blocks/mi_bloque'}}},
    'textures/flipbook_textures.json': [{flipbook_texture: 'textures/blocks/Agua', frames: [0, 1]}],
  });
}
function packB(dir) {
  return crearPack(dir, {
    'manifest.json': manifiesto(UUID_B, 'Pack B'),
    'entity/bicho.entity.json': {'minecraft:client_entity': {description: {identifier: 'prueba:bicho', materials: {default: 'b'}}}},
    'textures/entity/bicho.png': png,
  });
}

/** Cliente vanilla falso, con las mismas claves que `localizarCliente`, sin contenido de Mojang. */
function vanillaFalso(raiz) {
  const MAGIA = [0x7d, 0x27, 0x25, 0xb1, 0xa0, 0x52, 0x70, 0x26];
  const brarchive = (entradas) => {
    const datos = entradas.map(([, b]) => Buffer.from(b));
    const out = Buffer.alloc(16 + 256 * entradas.length + datos.reduce((s, d) => s + d.length, 0));
    Buffer.from(MAGIA).copy(out, 0);
    out.writeUInt32LE(entradas.length, 8);
    out.writeUInt32LE(1, 12);
    let off = 0;
    entradas.forEach(([n], i) => {
      const base = 16 + 256 * i;
      const nb = Buffer.from(n);
      out.writeUInt8(nb.length, base);
      nb.copy(out, base + 1);
      out.writeUInt32LE(off, base + 248);
      out.writeUInt32LE(datos[i].length, base + 252);
      datos[i].copy(out, 16 + 256 * entradas.length + off);
      off += datos[i].length;
    });
    return out;
  };
  const dirVanilla = path.join(raiz, 'vanilla');
  const dirVanillaBase = path.join(raiz, 'vanilla_base');
  crearPack(dirVanilla, {
    '__brarchive/animations.brarchive': brarchive([['Prueba.animation.json', JSON.stringify({animations: {'animation.prueba.x': {loop: true}}})]]),
    '__brarchive/models.brarchive': brarchive([['m.geo.json', '{}']]),
    '__brarchive/textures/entity.brarchive': brarchive([['Cosa.png', png]]),
    '__brarchive/textures/entity.brarchive.bol-orig': brarchive([['trampa.png', png]]),
    'textures/suelto/s.png': png,
  });
  crearPack(dirVanillaBase, {'__brarchive/animations.brarchive': brarchive([['base.json', JSON.stringify({animations: {'animation.prueba.base': {}}})]])});
  return {disponible: true, version: '0.0.0', dirVersion: raiz, dirVanilla, dirVanillaBase, archivos: []};
}

function contando(fuente) {
  const llamadas = {listar: [], leer: []};
  return {
    llamadas,
    fuente: {...fuente, listar: (d) => (llamadas.listar.push(d), fuente.listar(d)), leer: (r) => (llamadas.leer.push(r), fuente.leer(r))},
  };
}

test('abrirPackCarpeta: manifiesto, leer sin mayúsculas con resolverNombre, listar sin salir del pack', () => {
  const raiz = tmp();
  const f = abrirPackCarpeta(packA(path.join(raiz, 'A')));
  assert.equal(f.tipo, 'carpeta');
  assert.equal(f.nombre, 'Pack A');
  assert.equal(f.uuid, UUID_A);
  assert.deepEqual(f.version, [1, 0, 0]);
  assert.deepEqual(f.resolverNombre('textures/entity/Bicho.png'), {nombre: 'textures/entity/Bicho.png', exacto: true});
  assert.deepEqual(f.resolverNombre('textures/Entity/bicho.PNG'), {nombre: 'textures/entity/Bicho.png', exacto: false});
  assert.equal(f.resolverNombre('textures/entity/nada.png'), undefined);
  assert.ok(f.leer('textures/Entity/bicho.png'));
  assert.equal(f.leer('../x'), undefined);
  assert.ok(f.listar('models').includes('models/entity/viejo.geo.json'));
  // enlace que sale del pack: no se sigue
  const fuera = path.join(raiz, 'fuera');
  crearPack(fuera, {'secreto.json': {}});
  fs.symlinkSync(fuera, path.join(raiz, 'A', 'models', 'enlace'));
  assert.ok(!f.listar('models').some((r) => r.includes('secreto')));
  const sin = abrirPackCarpeta(crearPack(path.join(raiz, 'S'), {'x.json': {}}), {nombre: 'S'});
  assert.equal(sin.nombre, 'S');
  assert.match(sin.avisos.join('\n'), /manifest/);
});

test('indexarPack: categorías, formato antiguo, comentarios y JSON roto como aviso', () => {
  const raiz = tmp();
  const ia = indexarPack(abrirPackCarpeta(packA(path.join(raiz, 'A'))));
  assert.equal(ia.entidades.get('prueba:bicho').def.description.identifier, 'prueba:bicho');
  assert.ok(ia.geometrias.has('geometry.nuevo'));
  assert.equal(ia.geometrias.get('geometry.nuevo').id, 'geometry.Nuevo');
  assert.equal(ia.geometrias.get('geometry.nuevo').def.description.texture_width, 16);
  assert.ok(ia.geometrias.has('geometry.viejo'));
  assert.equal(ia.geometrias.get('geometry.viejo').def.description.texture_width, 64);
  assert.equal(ia.materiales.get('prueba_mat').def.base, 'entity_alphatest');
  assert.ok(ia.texturas.has('textures/entity/bicho'));
  assert.equal(ia.texturas.get('textures/entity/bicho').archivo, 'textures/entity/Bicho.png');
  assert.ok(ia.sonidos.has('prueba.sonido'));
  assert.ok(ia.animaciones.has('animation.prueba.ok'));
  assert.ok(ia.flipbooks.has('textures/blocks/agua'));
  assert.ok(ia.idsTextura.has('mi_bloque'));
  assert.deepEqual(ia.idsTextura.get('mi_bloque').rutas, ['textures/blocks/mi_bloque']);
  assert.equal(ia.avisos.filter((a) => a.includes('roto.json')).length, 1);
  assert.match(ia.avisos.find((a) => a.includes('roto.json')), /^Pack A: animations\/roto\.json: /);
});

test('indexarPack: duplicados y categorias restringidas', () => {
  const raiz = tmp();
  const d = crearPack(path.join(raiz, 'D'), {
    'manifest.json': manifiesto(UUID_A, 'D'),
    'animations/a.json': {animations: {'animation.d.x': {}}},
    'animations/b.json': {animations: {'Animation.D.x': {}}},
    'models/m.geo.json': {'minecraft:geometry': [{description: {identifier: 'geometry.d'}}]},
  });
  const i = indexarPack(abrirPackCarpeta(d), {categorias: ['animaciones']});
  assert.equal(i.duplicados.length, 1);
  assert.equal(i.duplicados[0].categoria, 'animaciones');
  assert.deepEqual(i.duplicados[0].archivos, ['animations/a.json', 'animations/b.json']);
  assert.equal(i.geometrias.size, 0);
});

test('crearConjunto: prioridad, definiciones y textura', () => {
  const raiz = tmp();
  const a = indexarPack(abrirPackCarpeta(packA(path.join(raiz, 'A'))));
  const b = indexarPack(abrirPackCarpeta(packB(path.join(raiz, 'B'))));
  const c = crearConjunto([b, a]);
  assert.equal(c.hayVanilla, false);
  assert.equal(c.resolver('entidades', 'prueba:bicho').indice.fuente.nombre, 'Pack B');
  assert.deepEqual(c.definiciones('entidades', 'PRUEBA:bicho').map((d) => d.indice.fuente.nombre), ['Pack B', 'Pack A']);
  const t = c.textura('textures/entity/bicho');
  assert.equal(t.indice.fuente.nombre, 'Pack B');
  assert.equal(t.archivo, 'textures/entity/bicho.png');
  assert.ok(c.leer(t.indice, t.archivo));
  assert.equal(c.resolver('entidades', 'otro:x'), undefined);
  assert.throws(() => c.resolver('inexistente', 'x'), /categor/);
});

test('crearConjunto con vanilla: se indexa por categoría y solo al fallar', () => {
  const raiz = tmp();
  const a = indexarPack(abrirPackCarpeta(packA(path.join(raiz, 'A'))));
  const cliente = vanillaFalso(path.join(raiz, 'cliente'));
  const v = abrirVanilla(cliente);
  assert.equal(v.nombre, 'vanilla');
  assert.equal(v.tipo, 'vanilla');
  const {fuente, llamadas} = contando(v);
  const c = crearConjunto([a], {vanilla: fuente});
  assert.equal(c.hayVanilla, true);
  // lo que está en el pack no toca vanilla
  assert.ok(c.resolver('animaciones', 'animation.prueba.ok'));
  assert.equal(llamadas.listar.length + llamadas.leer.length, 0);
  const r = c.resolver('animaciones', 'animation.prueba.x');
  assert.equal(r.indice.fuente.nombre, 'vanilla');
  assert.ok(r.def.loop);
  assert.ok(c.resolver('animaciones', 'animation.prueba.base'));
  assert.ok(llamadas.listar.length > 0);
  assert.ok(![...llamadas.listar, ...llamadas.leer].some((x) => x.startsWith('models')), 'models vanilla no se indexó');
  const n = llamadas.listar.length;
  c.resolver('animaciones', 'animation.prueba.otra');
  assert.equal(llamadas.listar.length, n, 'segunda búsqueda reutiliza el índice');
  assert.equal(c.textura('textures/entity/cosa').indice.fuente.nombre, 'vanilla');
  assert.ok(c.textura('textures/suelto/s'));
  // las entradas vanilla del índice no retienen la definición; definiciones solo consulta vanilla si se pide
  assert.equal(Object.hasOwn(crearConjunto([a], {vanilla: v}).resolver('animaciones', 'animation.prueba.x'), 'def'), true);
  const c2 = crearConjunto([a], {vanilla: fuente});
  assert.deepEqual(c2.definiciones('animaciones', 'animation.prueba.x').length, 0);
  const dv = c2.definiciones('animaciones', 'animation.prueba.x', {conVanilla: true});
  assert.equal(dv.length, 1);
  assert.equal(dv[0].indice.fuente.nombre, 'vanilla');
  assert.equal(dv[0].def.loop, true);
  assert.equal(dv[0].indice.animaciones.get('animation.prueba.x').def, undefined);
  assert.equal(v.resolverNombre('animations/prueba.animation.json').exacto, true);
  assert.equal(v.resolverNombre('animations/nada.json'), undefined);
});

test('crearConjunto: una definición vanilla ilegible sale como aviso, una vez por archivo', () => {
  const raiz = tmp();
  const a = indexarPack(abrirPackCarpeta(packA(path.join(raiz, 'A'))));
  const v = abrirVanilla(vanillaFalso(path.join(raiz, 'cliente')));
  const lecturas = new Map();
  const fuente = Object.create(v);
  fuente.leer = (rel) => {
    const n = (lecturas.get(rel) ?? 0) + 1;
    lecturas.set(rel, n);
    return n === 1 ? v.leer(rel) : new TextEncoder().encode('{ esto no es json');
  };
  const c = crearConjunto([a], {vanilla: fuente});
  const r = c.resolver('animaciones', 'animation.prueba.x');
  assert.equal(r.def, undefined);
  c.resolver('animaciones', 'animation.prueba.x');
  const avisos = c.avisosVanilla().filter((x) => /definición vanilla/.test(x));
  assert.equal(avisos.length, 1, avisos.join('\n'));
  assert.match(avisos[0], /animation\.prueba\.x/);
});

test('cliente vanilla: leerArchivoVanilla y listarVanilla', () => {
  const cliente = vanillaFalso(path.join(tmp(), 'cliente'));
  assert.ok(leerArchivoVanilla(cliente, 'animations/PRUEBA.animation.json'));
  assert.ok(leerArchivoVanilla(cliente, 'animations/base.json'));
  assert.equal(leerArchivoVanilla(cliente, 'animations/../x'), undefined);
  assert.equal(leerArchivoVanilla(cliente, 'textures/entity/trampa.png'), undefined);
  assert.deepEqual(listarVanilla(cliente, 'textures'), ['textures/entity/Cosa.png', 'textures/suelto/s.png']);
  assert.deepEqual(listarVanilla(cliente, 'animations'), ['animations/Prueba.animation.json', 'animations/base.json']);
  assert.equal(abrirVanilla({disponible: false}), undefined);
});

test('packsDelMundo: orden del archivo, versión distinta y uuid ajeno', () => {
  const raiz = tmp();
  packA(path.join(raiz, 'servidor/development_resource_packs/A'));
  packB(path.join(raiz, 'servidor/worlds/mundo/resource_packs/B'));
  const mundo = path.join(raiz, 'servidor/worlds/mundo');
  fs.writeFileSync(path.join(mundo, 'world_resource_packs.json'), JSON.stringify([{pack_id: UUID_B, version: [1, 0, 0]}, {pack_id: UUID_A, version: [1, 0, 0]}]));
  const r = packsDelMundo(mundo);
  assert.deepEqual(r.packs.map((p) => p.nombre), ['Pack B', 'Pack A']);
  assert.deepEqual(r.avisos, []);
  assert.match(SUPUESTO_ORDEN_MUNDO, /primero/);
  fs.writeFileSync(path.join(mundo, 'world_resource_packs.json'), JSON.stringify([{pack_id: UUID_A, version: [9, 0, 0]}, {pack_id: 'cccccccc-0000-4000-8000-000000000003', version: [1, 0, 0]}]));
  const r2 = packsDelMundo(mundo);
  assert.equal(r2.packs.length, 1);
  assert.equal(r2.packs[0].uuid, UUID_A);
  assert.match(r2.avisos[0], /versión/);
  assert.match(r2.avisos[1], /no encontrado/);
});

test('bpDelPack: el BP cuyo manifiesto depende del RP', () => {
  const raiz = tmp();
  packA(path.join(raiz, 'addon/RP'));
  crearPack(path.join(raiz, 'addon/BP'), {'manifest.json': {format_version: 2, header: {name: 'BP', uuid: UUID_B, version: [1, 0, 0]}, modules: [{type: 'data'}], dependencies: [{uuid: UUID_A, version: [1, 0, 0]}]}});
  crearPack(path.join(raiz, 'addon/otro/BP2'), {'manifest.json': {format_version: 2, header: {name: 'X', uuid: 'cccccccc-0000-4000-8000-000000000003', version: [1, 0, 0]}, modules: [{type: 'data'}], dependencies: [{uuid: 'dddddddd-0000-4000-8000-000000000004'}]}});
  assert.equal(bpDelPack(path.join(raiz, 'addon/RP'), UUID_A), path.join(raiz, 'addon/BP'));
  assert.equal(bpDelPack(path.join(raiz, 'addon/RP')), path.join(raiz, 'addon/BP'));
  assert.equal(bpDelPack(path.join(raiz, 'addon/RP'), 'eeeeeeee-0000-4000-8000-000000000005'), undefined);
  const registro = packsDelRegistro({router: {overrides: {zz_prueba: path.join(raiz, 'addon/RP')}}});
  assert.ok(Array.isArray(registro));
  const mio = registro.find((r) => r.nombre === 'zz_prueba');
  assert.ok(!mio || mio.dir === path.join(raiz, 'addon/RP'));
  assert.ok(registro.every((r) => r.dir && typeof r.nombre === 'string'));
});

// ---- Fix wave Plan 3: los packs del servidor pueden ser enlaces simbólicos a directorios ----
test('packsDelMundo y bpDelPack siguen enlaces a directorios; un enlace roto da un aviso concreto y no lanza', () => {
  const raiz = tmp();
  const ext = path.join(raiz, 'fuera');
  packA(path.join(ext, 'RP_real'));
  crearPack(path.join(ext, 'BP_real'), {'manifest.json': {format_version: 2, header: {name: 'BP', uuid: UUID_B, version: [1, 0, 0]}, modules: [{type: 'data'}], dependencies: [{uuid: UUID_A, version: [1, 0, 0]}]}});
  const servidor = path.join(raiz, 'servidor');
  const mundo = path.join(servidor, 'worlds/mundo');
  fs.mkdirSync(mundo, {recursive: true});
  fs.mkdirSync(path.join(servidor, 'resource_packs'), {recursive: true});
  fs.mkdirSync(path.join(servidor, 'behavior_packs'), {recursive: true});
  fs.symlinkSync(path.join(ext, 'RP_real'), path.join(servidor, 'resource_packs/enlace_rp'), 'dir');
  fs.symlinkSync(path.join(ext, 'BP_real'), path.join(servidor, 'behavior_packs/enlace_bp'), 'dir');
  fs.symlinkSync(path.join(raiz, 'no_existe'), path.join(servidor, 'resource_packs/roto_rp'), 'dir');
  fs.symlinkSync(path.join(raiz, 'no_existe'), path.join(servidor, 'behavior_packs/roto_bp'), 'dir');
  fs.writeFileSync(path.join(mundo, 'world_resource_packs.json'), JSON.stringify([{pack_id: UUID_A, version: [1, 0, 0]}]));
  const r = packsDelMundo(mundo);
  assert.deepEqual(r.packs.map((p) => p.nombre), ['Pack A']);
  assert.equal(r.avisos.length, 1, r.avisos.join('|'));
  assert.match(r.avisos[0], /enlace roto.*resource_packs\/roto_rp/);
  assert.ok(!r.avisos[0].includes(raiz), 'sin rutas absolutas');
  assert.equal(bpDelPack(r.packs[0].dir, UUID_A, {dirMundo: mundo}), path.join(servidor, 'behavior_packs/enlace_bp'));
  // un RP que es un enlace no se cuenta a sí mismo como hermano
  assert.equal(bpDelPack(path.join(servidor, 'resource_packs/enlace_rp'), UUID_A, {dirMundo: mundo}), path.join(servidor, 'behavior_packs/enlace_bp'));
});
