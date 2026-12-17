import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {crearBpPrueba} from './helpers/bp_prueba.mjs';
import {hashArbol} from './helpers/hash_arbol.mjs';

const imp = (r) => import(pathToFileURL(path.resolve(r)).href);
const {correrScript} = await imp('tools/simulador/animacion/corredor_scripts.mjs');
const {validarBloqueScript, sustituirReferencias} = await imp('tools/simulador/animacion/bloque_script.mjs');
const {resolverScripts} = await imp('tools/simulador/animacion/resolver_scripts.mjs');

const MUNDO = {
  jugadores: [{id: 'j1', nombre: 'Ana', posicion: [0, 64, 0]}],
  entidades: [{id: 'e1', tipo: 'x:mob', posicion: [1, 64, 1], observada: true}],
};
const bloque = (bp, extra = {}) => ({origen: {pack: bp.dir}, mundo: MUNDO, acciones: [], ticks: 10, observa: 'j1', ...extra});
const correr = (bp, extra, opc = {}) => correrScript({script: bloque(bp, extra), ...opc});

test('(a) scriptevent activa la suscripción real y deja la marca en su tick', async () => {
  const bp = crearBpPrueba({'scripts/main.js': `
    import {world, system} from '@minecraft/server';
    system.afterEvents.scriptEventReceive.subscribe((ev) => {
      if (ev.id !== 'x:ir') return;
      const p = world.getAllPlayers()[0]; const e = world.getEntity('e1');
      p.setPropertyOverrideForEntity(e, 'x:p', 1);
    });`});
  try {
    const r = await correr(bp, {acciones: [{tick: 3, tipo: 'scriptevent', id: 'x:ir'}]});
    assert.deepEqual(r.errores, []);
    const m = r.marcas.find((x) => x.tipo === 'propiedad_override');
    assert.equal(m.tick, 3);
    assert.equal(m.clave, 'x:p');
    assert.equal(r.entidadObservada, 'e1');
    assert.deepEqual(r.jugadores, [{id: 'j1', nombre: 'Ana', entra_tick: 0, dimension: 'minecraft:overworld'}]);
    assert.ok(r.supuestos.some((s) => s.includes('Date.now')) && r.supuestos.some((s) => s.includes('Math.random')));
  } finally { bp.limpiar(); }
});

test('(b) llamada con referencias y cada_tick', async () => {
  const bp = crearBpPrueba({
    'scripts/main.js': '',
    'scripts/efectos.js': `
      import {Entity, Player} from '@minecraft/server';
      export function sonar(e, p, n) {
        if (!(e instanceof Entity) || !(p instanceof Player) || n !== 7) throw new Error('args torcidos');
        p.playSound('x:s');
      }`,
  });
  try {
    const r = await correrScript({script: bloque(bp, {acciones: [{tick: 2, tipo: 'llamada', modulo: 'efectos.js', funcion: 'sonar', args: [{$entidad: 'e1'}, {$jugador: 'j1'}, 7], cada_tick: true, hasta_tick: 4}]})});
    assert.deepEqual(r.errores, []);
    assert.deepEqual(r.marcas.filter((m) => m.tipo === 'sonido').map((m) => m.tick), [2, 3, 4]);
  } finally { bp.limpiar(); }
});

test('(c) aparecer, herir y matar activan los eventos reales en su orden; worldLoad sin acción', async () => {
  const bp = crearBpPrueba({'scripts/main.js': `
    import {world} from '@minecraft/server';
    const t = (n) => world.getAllPlayers()[0].playSound(n);
    world.afterEvents.worldLoad.subscribe(() => t('load'));
    world.afterEvents.entitySpawn.subscribe(() => t('spawn'));
    world.beforeEvents.entityHurt.subscribe(() => t('hurt_antes'));
    world.afterEvents.entityHurt.subscribe((ev) => t('hurt_' + ev.damage));
    world.afterEvents.entityDie.subscribe(() => t('die'));`});
  try {
    const mundo = {...MUNDO, entidades: [{id: 'e1', tipo: 'x:mob', posicion: [1, 64, 1], observada: true}, {id: 'e2', tipo: 'x:otro', posicion: [0, 64, 0], aparece: true}]};
    const r = await correrScript({script: bloque(bp, {mundo, acciones: [
      {tick: 2, tipo: 'aparecer', entidad: 'e2'}, {tick: 4, tipo: 'herir', entidad: 'e1', danio: 3}, {tick: 6, tipo: 'matar', entidad: 'e1'}]})});
    assert.deepEqual(r.errores, []);
    assert.deepEqual(r.marcas.filter((m) => m.tipo === 'sonido').map((m) => `${m.tick}:${m.id}`),
      ['0:load', '2:spawn', '4:hurt_antes', '4:hurt_3', '6:die']);
  } finally { bp.limpiar(); }
});

test('(c2) herir con daño 3 deja la vida en 17', async () => {
  const bp = crearBpPrueba({
    'scripts/main.js': '',
    'scripts/vida.js': `import {world} from '@minecraft/server';
      export function ver() { world.getAllPlayers()[0].playSound('v' + world.getEntity('e1').getComponent('minecraft:health').currentValue); }`,
  });
  try {
    const r = await correr(bp, {acciones: [{tick: 1, tipo: 'herir', entidad: 'e1', danio: 3}, {tick: 2, tipo: 'llamada', modulo: 'vida.js', funcion: 'ver'}]});
    assert.deepEqual(r.errores, []);
    assert.equal(r.marcas.find((m) => m.tipo === 'sonido').id, 'v17');
  } finally { bp.limpiar(); }
});

test('(d) determinismo: Date.now y Math.random iguales entre ejecuciones', async () => {
  const bp = crearBpPrueba({'scripts/main.js': `
    import {world, system} from '@minecraft/server';
    system.runTimeout(() => world.getAllPlayers()[0].playSound('t' + Date.now() + 'r' + Math.random()), 5);`});
  try {
    const a = await correr(bp, {}, {semilla: 7});
    const b = await correr(bp, {}, {semilla: 7});
    assert.equal(JSON.stringify(a), JSON.stringify(b));
    assert.match(a.marcas.find((m) => m.tipo === 'sonido').id, /^t1700000000250r0\./);
  } finally { bp.limpiar(); }
});

test('(e) fallos del script: sin JS compilado, excepciones, import inexistente, llamada a función inexistente', async () => {
  const solo_ts = crearBpPrueba({'scripts/main.ts': 'export {}'});
  const sin_manifiesto = crearBpPrueba({'scripts/main.js': ''}, {manifiesto: false});
  const lanza = crearBpPrueba({'scripts/main.js': `throw new Error('boom ${'${'}1}');`});
  const inexistente = crearBpPrueba({'scripts/main.js': `import '@minecraft/inexistente';`});
  const llamada = crearBpPrueba({'scripts/main.js': '', 'scripts/m.js': 'export const x = 1;'});
  try {
    await assert.rejects(correr(solo_ts), /compila/);
    await assert.rejects(correr(sin_manifiesto), /compila/);
    for (const bp of [lanza, inexistente]) {
      const r = await correr(bp);
      assert.equal(r.errores.length, 1);
      assert.ok(!r.errores[0].includes(bp.dir), r.errores[0]);
    }
    assert.match((await correr(lanza)).errores[0], /boom/);
    assert.match((await correr(inexistente)).errores[0], /minecraft\/inexistente/);
    const r = await correr(llamada, {acciones: [{tick: 1, tipo: 'llamada', modulo: 'm.js', funcion: 'nada'}]});
    assert.match(r.errores[0], /"nada" no existe/);
  } finally { for (const b of [solo_ts, sin_manifiesto, lanza, inexistente, llamada]) b.limpiar(); }
});

test('(f) bucle infinito muere por tiempo; inundación se recorta', async () => {
  const bucle = crearBpPrueba({'scripts/main.js': `
    import {system} from '@minecraft/server';
    system.afterEvents.scriptEventReceive.subscribe(() => { while (true) {} });`});
  const inunda = crearBpPrueba({'scripts/main.js': `
    import {world, system} from '@minecraft/server';
    system.runInterval(() => { for (let i = 0; i < 3; i++) world.getAllPlayers()[0].playSound('s'); }, 1);`});
  try {
    const t0 = Date.now();
    const r = await correr(bucle, {acciones: [{tick: 1, tipo: 'scriptevent', id: 'x:y'}], limite_ms: 500});
    assert.ok(Date.now() - t0 < 5000);
    assert.match(r.errores[0], /no terminó en 500 ms/);
    const f = await correr(inunda, {ticks: 12000});
    assert.equal(f.recortado, true);
    assert.equal(f.marcas.length, 20000);
    assert.ok(f.avisos.some((a) => a.includes('MAX_MARCAS')));
  } finally { bucle.limpiar(); inunda.limpiar(); }
});

test('(g) validación: módulos torcidos y referencias inexistentes', async () => {
  const bp = crearBpPrueba({'scripts/main.js': ''});
  try {
    for (const modulo of ['../fuera.js', '/abs.js', 'file:///x.js', 'a/../b.js', 'a\\b.js']) {
      await assert.rejects(correr(bp, {acciones: [{tick: 1, tipo: 'llamada', modulo, funcion: 'f'}]}), /modulo/, modulo);
    }
    await assert.rejects(correr(bp, {acciones: [{tick: 1, tipo: 'llamada', modulo: 'm.js', funcion: 'f', args: [{$jugador: 'nadie'}]}]}), /nadie/);
    await assert.rejects(correr(bp, {acciones: [{tick: 3, tipo: 'llamada', modulo: 'm.js', funcion: 'f', hasta_tick: 2}]}), /hasta_tick/);
    await assert.rejects(correr(bp, {acciones: [{tick: 11, tipo: 'golpear', jugador: 'j1'}]}), /supera/);
    await assert.rejects(correr(bp, {acciones: [{tick: 1, tipo: 'herir', entidad: 'e1', danio: -1}]}), /danio/);
    await assert.rejects(correr(bp, {acciones: [{tick: 1, tipo: 'herir', entidad: 'zz', danio: 1}]}), /zz/);
    await assert.rejects(correr(bp, {acciones: [{tick: 1, tipo: 'baila'}]}), /desconocido/);
    await assert.rejects(correr(bp, {ticks: 12001}), /ticks/);
    await assert.rejects(correr(bp, {limite_ms: 50}), /limite_ms/);
    await assert.rejects(correr(bp, {observa: 'otro'}), /otro/);
    await assert.rejects(correr(bp, {mundo: {...MUNDO, entidades: [{...MUNDO.entidades[0]}, {id: 'e2', tipo: 'x:y', posicion: [0, 0, 0], observada: true}]}}), /observada/);
    const avisos = validarBloqueScript({...bloque(bp), raro: 1}, 'esc.json');
    assert.match(avisos[0], /esc\.json.*raro/);
    assert.throws(() => sustituirReferencias([{$entidad: 'nope'}], {entidades: new Map(), jugadores: new Map()}), /nope/);
    assert.deepEqual(sustituirReferencias([1, {a: [2]}], {}), [1, {a: [2]}]);
  } finally { bp.limpiar(); }
});

test('(h) resolverScripts por {mundo, rp} y por {pack} con RP + BP hermano', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'res-'));
  try {
    const UUID_RP = '11111111-1111-4111-8111-111111111111';
    const escribir = (rel, obj) => { fs.mkdirSync(path.dirname(path.join(tmp, rel)), {recursive: true}); fs.writeFileSync(path.join(tmp, rel), typeof obj === 'string' ? obj : JSON.stringify(obj)); };
    const mundo = 'srv/worlds/m';
    escribir(`${mundo}/world_resource_packs.json`, [{pack_id: UUID_RP, version: [1, 0, 0]}]);
    escribir('srv/resource_packs/mi_rp/manifest.json', {format_version: 2, header: {name: 'mi_rp', uuid: UUID_RP, version: [1, 0, 0]}, modules: [{type: 'resources', uuid: '22222222-2222-4222-8222-222222222222', version: [1, 0, 0]}]});
    escribir('srv/behavior_packs/mi_bp/manifest.json', {format_version: 2, header: {name: 'mi_bp', uuid: '33333333-3333-4333-8333-333333333333', version: [1, 0, 0]}, dependencies: [{uuid: UUID_RP, version: [1, 0, 0]}], modules: [{type: 'script', language: 'javascript', uuid: '44444444-4444-4444-8444-444444444444', version: [1, 0, 0], entry: 'scripts/main.js'}]});
    escribir('srv/behavior_packs/mi_bp/scripts/main.js', '');
    escribir('srv/behavior_packs/mi_bp/entities/x.json', {});
    const r = resolverScripts({mundo: path.join(tmp, mundo), rp: 'mi_rp'});
    assert.equal(r.dirScripts, path.join(tmp, 'srv/behavior_packs/mi_bp/scripts'));
    assert.equal(r.entrada, 'main.js');
    assert.equal(r.dirEntidades, path.join(tmp, 'srv/behavior_packs/mi_bp/entities'));
    assert.throws(() => resolverScripts({mundo: path.join(tmp, mundo), rp: 'no_existe'}), /no_existe/);
    // por {pack}: el RP lleva a su BP hermano; el BP directo también
    escribir('par/rp/manifest.json', {format_version: 2, header: {name: 'rp', uuid: UUID_RP, version: [1, 0, 0]}, modules: [{type: 'resources', uuid: '55555555-5555-4555-8555-555555555555', version: [1, 0, 0]}]});
    escribir('par/bp/manifest.json', {format_version: 2, header: {name: 'bp', uuid: '66666666-6666-4666-8666-666666666666', version: [1, 0, 0]}, dependencies: [{uuid: UUID_RP, version: [1, 0, 0]}], modules: [{type: 'script', language: 'javascript', uuid: '77777777-7777-4777-8777-777777777777', version: [1, 0, 0], entry: 'scripts/main.js'}]});
    escribir('par/bp/scripts/main.js', '');
    assert.equal(resolverScripts({pack: path.join(tmp, 'par/rp')}).dirScripts, path.join(tmp, 'par/bp/scripts'));
    assert.equal(resolverScripts({pack: path.join(tmp, 'par/bp')}).entrada, 'main.js');
  } finally { fs.rmSync(tmp, {recursive: true, force: true}); }
});

test('(i) el árbol del BP queda intacto y los mensajes no llevan rutas absolutas', async () => {
  const bp = crearBpPrueba({'scripts/main.js': `import {world} from '@minecraft/server'; world.getAllPlayers()[0].playSound('x');`, 'entities/e.json': '{}'});
  try {
    const antes = hashArbol(bp.dir);
    const r = await correr(bp, {acciones: [{tick: 1, tipo: 'golpear', jugador: 'j1'}]});
    assert.equal(hashArbol(bp.dir), antes);
    assert.ok(!JSON.stringify(r).includes(bp.dir));
  } finally { bp.limpiar(); }
});

test('entidades del BP: entity_spawned y las propiedades del escenario mandan al inicio', async () => {
  const bp = crearBpPrueba({
    'scripts/main.js': '',
    'entities/m.json': JSON.stringify({'minecraft:entity': {description: {identifier: 'x:mob', properties: {'x:n': {type: 'int', range: [0, 9], default: 0}}},
      events: {'minecraft:entity_spawned': {set_property: {'x:n': 5}}}}}),
  });
  try {
    const mundo = {...MUNDO, entidades: [{id: 'e1', tipo: 'x:mob', posicion: [0, 0, 0], observada: true, propiedades: {'x:n': 2}}]};
    const r = await correr(bp, {mundo});
    assert.deepEqual(r.errores, []);
    const props = r.marcas.filter((m) => m.tipo === 'propiedad').map((m) => m.valor);
    assert.deepEqual(props, [5, 2]);
  } finally { bp.limpiar(); }
});

test('weight dentro de un sequence anidado en una entrada de randomize no avisa; fuera de randomize sí', async () => {
  const bp = crearBpPrueba({
    'scripts/main.js': '',
    'entities/m.json': JSON.stringify({'minecraft:entity': {description: {identifier: 'x:mob'}, events: {
      ok: {randomize: [{weight: 1, sequence: [{weight: 1, set_property: {}}]}]},
      suelto: {weight: 3},
    }}}),
  });
  try {
    const r = await correr(bp, {acciones: [{tick: 1, tipo: 'evento_entidad', entidad: 'e1', evento: 'ok'}, {tick: 2, tipo: 'evento_entidad', entidad: 'e1', evento: 'suelto'}]});
    const avisos = r.marcas.filter((m) => m.tipo === 'aviso').map((m) => m.texto);
    assert.equal(avisos.filter((t) => t.includes('evento ok') && t.includes('weight')).length, 0, avisos.join('|'));
    assert.ok(avisos.some((t) => t.includes('evento suelto') && t.includes('weight')));
  } finally { bp.limpiar(); }
});

test('el mapa de entidades está completo antes de interpretar entity_spawned (comandos sobre una entidad declarada después)', async () => {
  const bp = crearBpPrueba({
    'scripts/main.js': '',
    'entities/m.json': JSON.stringify({'minecraft:entity': {description: {identifier: 'x:mob'}, events: {'minecraft:entity_spawned': {queue_command: {command: ['tag @e[type=x:otro] add visto']}}}}}),
  });
  try {
    const mundo = {...MUNDO, entidades: [{id: 'e1', tipo: 'x:mob', posicion: [0, 0, 0], observada: true}, {id: 'e2', tipo: 'x:otro', posicion: [1, 0, 0]}]};
    const r = await correr(bp, {mundo});
    assert.ok(r.marcas.some((m) => m.tipo === 'etiqueta' && m.entidad === 'e2' && m.nombre === 'visto'), JSON.stringify(r.marcas));
  } finally { bp.limpiar(); }
});

test('gameRules y los registros de startup no lanzan: quedan como avisos', async () => {
  const bp = crearBpPrueba({'scripts/main.js': `
    import {world, system} from '@minecraft/server';
    system.beforeEvents.startup.subscribe((ev) => {
      ev.blockComponentRegistry.registerCustomComponent('x:b', {});
      ev.itemComponentRegistry.registerCustomComponent('x:i', {});
      ev.customCommandRegistry.registerCommand({name: 'x:c'}, () => {});
    });
    world.gameRules.keepInventory = true;
    world.gameRules.regla_rara = 3;
    if (world.gameRules.doFireTick !== true) throw new Error('defecto');
  `});
  try {
    const r = await correr(bp, {});
    assert.deepEqual(r.errores, []);
    const a = r.avisos.join('\n');
    for (const t of ['gameRules.keepInventory = true', 'gameRules.regla_rara = 3', 'blockComponent "x:b"', 'itemComponent "x:i"', 'command "x:c"']) assert.ok(a.includes(t), t + '\n' + a);
  } finally { bp.limpiar(); }
});
