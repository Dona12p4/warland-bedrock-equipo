// Plan 3, Task 2: entidades, dimensiones, estado de jugadores y enumeraciones del mundo simulado.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const imp = (r) => import(pathToFileURL(path.resolve(r)).href);
const {sim} = await imp('tools/simulador/mc/nucleo.js');
const S = await imp('tools/simulador/mc/server.js');
const {world, Player, Entity, registrarMundo, crearEntidad, crearDimension, emitirEventoMundo,
  EasingType, InputPermissionCategory, InputButton, ButtonState, EntitySwingSource} = S;

test.beforeEach(() => { sim.reiniciar(); });

const estado = (extra = {}) => registrarMundo({
  jugadores: [
    {id: 'j1', nombre: 'Ana', posicion: [9, 0, 0]},
    {id: 'j2', nombre: 'Beto', posicion: [11, 0, 0]},
  ],
  entidades: [{id: 'e1', tipo: 'x:mob', posicion: [1, 2, 3], propiedades: {'x:fase': 2}, etiquetas: ['jefe']}],
  bloques: [{caja: [0, 0, 0, 2, 2, 2], id: 'x:piedra'}],
  ...extra,
});

test('world.getEntity y propiedades de Entity', () => {
  estado();
  const e = world.getEntity('e1');
  assert.equal(e.typeId, 'x:mob');
  assert.deepEqual(e.location, {x: 1, y: 2, z: 3});
  e.location.x = 99; // es una copia
  assert.equal(e.location.x, 1);
  assert.equal(e.getProperty('x:fase'), 2);
  e.setProperty('x:fase', 3);
  assert.equal(e.getProperty('x:fase'), 3);
  assert.ok(e.hasTag('jefe'));
  assert.deepEqual(e.getTags(), ['jefe']);
  e.setRotation({x: 10, y: 20});
  assert.deepEqual(e.getRotation(), {x: 10, y: 20});
  e.clearVelocity();
  assert.deepEqual(e.getVelocity(), {x: 0, y: 0, z: 0});
  assert.ok(e instanceof Entity);
  e.remove();
  assert.equal(e.isValid, false);
  assert.equal(world.getEntity('e1'), undefined);
  assert.equal(world.getEntity('no_existe'), undefined);
});

test('getPlayers con location y maxDistance', () => {
  const {entidades} = estado();
  const dim = entidades.get('e1').dimension;
  assert.deepEqual(dim.getPlayers({location: [0, 0, 0], maxDistance: 10}).map((p) => p.id), ['j1']);
  assert.deepEqual(dim.getPlayers({location: {x: 0, y: 0, z: 0}, maxDistance: 12}).map((p) => p.id), ['j1', 'j2']);
  assert.deepEqual(dim.getEntities({type: 'x:mob'}).map((e) => e.id), ['e1']);
});

test('getBlock, getBlockFromRay e isChunkLoaded', () => {
  const {entidades} = estado();
  const dim = entidades.get('e1').dimension;
  assert.equal(dim.getBlock({x: 1, y: 1, z: 1}).isAir, false);
  assert.equal(dim.getBlock({x: 1, y: 1, z: 1}).typeId, 'x:piedra');
  assert.equal(dim.getBlock({x: 5, y: 1, z: 1}).isAir, true);
  const golpe = dim.getBlockFromRay({x: -5, y: 1, z: 1}, {x: 1, y: 0, z: 0}, {maxDistance: 10});
  assert.equal(golpe.block.typeId, 'x:piedra');
  assert.equal(golpe.face, 'West');
  assert.equal(golpe.faceLocation.x, 0);
  assert.equal(dim.getBlockFromRay({x: -12, y: 1, z: 1}, {x: 1, y: 0, z: 0}, {maxDistance: 10}), undefined);
  assert.equal(dim.isChunkLoaded({x: 0, y: 0, z: 0}), true);
  const sin = registrarMundo({chunksCargados: false});
  assert.ok(sin);
  assert.equal(world.getDimension('overworld').isChunkLoaded({x: 0, y: 0, z: 0}), false);
});

test('jugador: instanceof Player y estado por defecto', () => {
  const {jugadores} = estado();
  const p = jugadores.get('j1');
  assert.ok(p instanceof Player);
  assert.ok(p instanceof Entity);
  assert.equal(p.getComponent('minecraft:health').currentValue, 20);
  assert.equal(p.getGameMode(), 'Survival');
  assert.equal(p.isOnGround, true);
  assert.equal(p.isSneaking, false);
  assert.equal(p.getComponent('minecraft:riding'), undefined);
  assert.equal(p.getHeadLocation().y, 1.62);
  assert.equal(p.inputInfo.getButtonState(InputButton.Jump), ButtonState.Released);
  assert.equal(p.inputPermissions.isPermissionCategoryEnabled(InputPermissionCategory.Camera), true);
  p.inputPermissions.setPermissionCategory(InputPermissionCategory.Camera, false);
  assert.equal(p.inputPermissions.isPermissionCategoryEnabled(InputPermissionCategory.Camera), false);
  assert.deepEqual(p.runCommand('say x'), {successCount: 0}); // comando fuera del subconjunto: marca comando_no_simulado
  assert.ok(sim.marcas.some((m) => m.tipo === 'comando_no_simulado'));
});

test('jugador con entra_tick: aparece en ese tick, playerSpawn una vez y marca jugador', () => {
  const vistos = [];
  world.afterEvents.playerSpawn.subscribe((e) => vistos.push(e.player.id));
  const {jugadores} = registrarMundo({jugadores: [{id: 'j', nombre: 'Tarde', posicion: [0, 0, 0], entra_tick: 5}]});
  sim.avanzar(4);
  assert.equal(world.getAllPlayers().length, 0);
  assert.equal(jugadores.size, 0);
  sim.avanzar(1);
  assert.deepEqual(world.getAllPlayers().map((p) => p.id), ['j']);
  assert.equal(jugadores.get('j').name, 'Tarde');
  sim.avanzar(3);
  assert.deepEqual(vistos, ['j']);
  assert.deepEqual(sim.marcas.filter((m) => m.tipo === 'jugador').map((m) => [m.tick, m.accion, m.jugador]), [[5, 'entra', 'j']]);
});

test('triggerEvent llega a dataDrivenEntityTrigger', () => {
  const {entidades} = estado();
  const vistos = [];
  world.afterEvents.dataDrivenEntityTrigger.subscribe((e) => vistos.push([e.entity.id, e.eventId]));
  entidades.get('e1').triggerEvent('x:evento');
  assert.deepEqual(vistos, [['e1', 'x:evento']]);
  assert.equal(sim.avisos.length, 0);
});

test('entidad con aparece: no está en el mundo hasta colocarla', () => {
  const {entidades} = registrarMundo({entidades: [{id: 'n', tipo: 'x:mob', posicion: [0, 0, 0], aparece: true}]});
  assert.equal(world.getEntity('n'), undefined);
  assert.equal(entidades.get('n').isValid, false);
  S.colocarEntidad(entidades.get('n'));
  assert.equal(world.getEntity('n').isValid, true);
});

test('spawnParticle deja la marca particula', () => {
  const dim = crearDimension('overworld');
  sim.avanzar(2);
  dim.spawnParticle('x:p', {x: 1, y: 2, z: 3});
  assert.deepEqual(sim.marcas.map(({tipo, tick, dimension, id, ubicacion}) => ({tipo, tick, dimension, id, ubicacion})),
    [{tipo: 'particula', tick: 2, dimension: 'minecraft:overworld', id: 'x:p', ubicacion: {x: 1, y: 2, z: 3}}]);
});

test('opciones o APIs sin simular avisan, no pasan en silencio', () => {
  const {entidades} = estado();
  const dim = entidades.get('e1').dimension;
  dim.getPlayers({gameMode: 'Survival'});
  assert.ok(sim.avisos.some((a) => a.api.includes('getPlayers({gameMode})')));
  assert.throws(() => String(world.getMoonPhase()), /No simulado/);
  assert.ok(sim.avisos.some((a) => a.api === 'server.world.getMoonPhase'));
  assert.throws(() => crearEntidad({id: 'm', tipo: 'x', posicion: [0, 'a', 0]}), /posición inválida/);
});

test('enumeraciones con los valores de la API 2.12.0', () => {
  assert.equal(EasingType.Linear, 'Linear');
  assert.equal(EasingType.InOutCubic, 'InOutCubic');
  assert.equal(InputPermissionCategory.Camera, 1);
  assert.equal(InputPermissionCategory.Movement, 2);
  assert.equal(EntitySwingSource.Attack, 'Attack');
  assert.equal(ButtonState.Pressed, 'Pressed');
  assert.equal(InputButton.Sneak, 'Sneak');
});

test('emitirEventoMundo entrega a los suscriptores de afterEvents', () => {
  const vistos = [];
  world.afterEvents.playerSpawn.subscribe((e) => vistos.push(e.x));
  emitirEventoMundo('playerSpawn', {x: 1});
  assert.deepEqual(vistos, [1]);
});

test('Fix 1: Block, enums y componentes simples avisan de lo no simulado', async () => {
  const {avisosNoSimulado} = await imp('tools/simulador/mc/marcas.js');
  const {jugadores} = estado();
  const p = jugadores.get('j1');
  const b = world.getDimension('overworld').getBlock({x: 1, y: 1, z: 1});
  assert.equal(b.typeId, 'x:piedra');
  void b.permutation;
  assert.ok(avisosNoSimulado().some((a) => a.includes('server.Block.permutation')), 'Block.permutation');
  void p.getComponent('minecraft:health').regeneracionInventada;
  assert.ok(avisosNoSimulado().some((a) => a.includes('EntityHealthComponent.regeneracionInventada')));
  void p.inputInfo.getButtons;
  assert.ok(avisosNoSimulado().some((a) => a.includes('inputInfo.getButtons')));
  void p.inputPermissions.otraCosa;
  assert.ok(avisosNoSimulado().some((a) => a.includes('inputPermissions.otraCosa')));
});

test('Fix 2: InputPermissionCategory completa y enums con aviso', async () => {
  const {avisosNoSimulado} = await imp('tools/simulador/mc/marcas.js');
  assert.deepEqual([InputPermissionCategory.Dismount, InputPermissionCategory.MoveForward, InputPermissionCategory.MoveBackward,
    InputPermissionCategory.MoveLeft, InputPermissionCategory.MoveRight], [8, 9, 10, 11, 12]);
  assert.equal(EasingType.Spring, 'Spring');
  void InputButton.Inexistente;
  assert.ok(avisosNoSimulado().some((a) => a.includes('InputButton.Inexistente')));
});
