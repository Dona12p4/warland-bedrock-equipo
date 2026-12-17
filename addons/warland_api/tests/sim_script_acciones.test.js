// Plan 3, Task 6: acciones del escenario que emiten los eventos reales de mundo.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const imp = (r) => import(pathToFileURL(path.resolve(r)).href);
const {sim} = await imp('tools/simulador/mc/nucleo.js');
const S = await imp('tools/simulador/mc/server.js');
const {ejecutarAccion, emitirArranque} = await imp('tools/simulador/mc/acciones.js');
const {world, system, registrarMundo} = S;

test.beforeEach(() => { sim.reiniciar(); });

const crear = () => registrarMundo({
  jugadores: [{id: 'j1', nombre: 'Ana', posicion: [0, 0, 0]}],
  entidades: [
    {id: 'e1', tipo: 'x:mob', posicion: [1, 2, 3], vida: 20},
    {id: 'e2', tipo: 'x:otro', posicion: [5, 0, 5], aparece: true},
  ],
});
const espiar = (orden, grupo, nombre, etiqueta = nombre) => {
  world[grupo][nombre].subscribe((ev) => orden.push([etiqueta, ev]));
};
const avisosDe = () => sim.avisos.map((a) => a.api);

test('aparecer con carga: entitySpawn y luego entityLoad en el tick de la acción', () => {
  const mundo = crear();
  const orden = [];
  espiar(orden, 'afterEvents', 'entitySpawn');
  espiar(orden, 'afterEvents', 'entityLoad');
  assert.equal(world.getEntity('e2'), undefined);
  sim.avanzar(4);
  ejecutarAccion({tick: 4, tipo: 'aparecer', entidad: 'e2', carga: true}, mundo, []);
  assert.deepEqual(orden.map((o) => o[0]), ['entitySpawn', 'entityLoad']);
  assert.equal(orden[0][1].cause, 'Spawned');
  assert.equal(orden[0][1].entity.id, 'e2');
  assert.equal(world.getEntity('e2'), mundo.entidades.get('e2'));
  assert.equal(sim.reloj, 4);
});

test('aparecer sin carga no emite entityLoad', () => {
  const mundo = crear();
  const orden = [];
  espiar(orden, 'afterEvents', 'entityLoad');
  ejecutarAccion({tipo: 'aparecer', entidad: 'e2'}, mundo, []);
  assert.equal(orden.length, 0);
});

test('herir: before antes que after, vida 20 -> 17, causa por defecto; cancel evita el after', () => {
  const mundo = crear();
  const orden = [];
  espiar(orden, 'beforeEvents', 'entityHurt', 'before');
  espiar(orden, 'afterEvents', 'entityHurt', 'after');
  ejecutarAccion({tipo: 'herir', entidad: 'e1', danio: 3}, mundo, []);
  assert.deepEqual(orden.map((o) => o[0]), ['before', 'after']);
  assert.equal(mundo.entidades.get('e1').getComponent('minecraft:health').currentValue, 17);
  assert.equal(orden[1][1].damageSource.cause, 'entityAttack');
  assert.equal(orden[1][1].damage, 3);
  assert.equal(orden[1][1].hurtEntity.id, 'e1');

  world.beforeEvents.entityHurt.subscribe((ev) => { ev.cancel = true; });
  orden.length = 0;
  ejecutarAccion({tipo: 'herir', entidad: 'e1', danio: 5}, mundo, []);
  assert.deepEqual(orden.map((o) => o[0]), ['before']);
  assert.equal(mundo.entidades.get('e1').getComponent('minecraft:health').currentValue, 17);
});

test('herir con atacante y causa; applyDamage usa la misma ruta', () => {
  const mundo = crear();
  const vistos = [];
  world.afterEvents.entityHurt.subscribe((ev) => vistos.push(ev));
  ejecutarAccion({tipo: 'herir', entidad: 'e1', danio: 1, causa: 'fire', atacante: {$jugador: 'j1'}}, mundo, []);
  assert.equal(vistos[0].damageSource.cause, 'fire');
  assert.equal(vistos[0].damageSource.damagingEntity.id, 'j1');
  assert.equal(mundo.entidades.get('e1').applyDamage(2), true);
  assert.equal(vistos.length, 2);
  assert.equal(mundo.entidades.get('e1').getComponent('minecraft:health').currentValue, 17);
});

test('herir hasta 0: entityHurt, entityDie, entityRemove; isValid false; getEntity ya no la devuelve', () => {
  const mundo = crear();
  const orden = [];
  for (const n of ['entityHurt', 'entityDie', 'entityRemove']) espiar(orden, 'afterEvents', n);
  const e = mundo.entidades.get('e1');
  ejecutarAccion({tipo: 'herir', entidad: 'e1', danio: 25}, mundo, []);
  assert.deepEqual(orden.map((o) => o[0]), ['entityHurt', 'entityDie', 'entityRemove']);
  assert.equal(e.getComponent('minecraft:health').currentValue, 0);
  assert.equal(e.isValid, false);
  assert.equal(world.getEntity('e1'), undefined);
  assert.deepEqual([orden[2][1].removedEntityId, orden[2][1].typeId], ['e1', 'x:mob']);
  assert.equal(orden[1][1].deadEntity.id, 'e1');
});

test('matar emite entityDie y entityRemove', () => {
  const mundo = crear();
  const orden = [];
  for (const n of ['entityDie', 'entityRemove']) espiar(orden, 'afterEvents', n);
  ejecutarAccion({tipo: 'matar', entidad: 'e1', causa: 'void'}, mundo, []);
  assert.deepEqual(orden.map((o) => o[0]), ['entityDie', 'entityRemove']);
  assert.equal(orden[0][1].damageSource.cause, 'void');
  assert.equal(mundo.entidades.get('e1').isValid, false);
});

test('golpear, interactuar y usar_objeto llegan con sus campos', () => {
  const mundo = crear();
  const orden = [];
  for (const n of ['playerSwingStart', 'playerInteractWithEntity', 'playerInteractWithBlock', 'itemUse']) espiar(orden, 'afterEvents', n);
  espiar(orden, 'beforeEvents', 'itemUse', 'itemUse.before');
  ejecutarAccion({tipo: 'golpear', jugador: 'j1'}, mundo, []);
  ejecutarAccion({tipo: 'interactuar', jugador: 'j1', entidad: 'e1'}, mundo, []);
  ejecutarAccion({tipo: 'interactuar', jugador: 'j1', bloque: {id: 'minecraft:stone', posicion: [1, 2, 3]}}, mundo, []);
  ejecutarAccion({tipo: 'usar_objeto', jugador: 'j1', objeto: 'x:espada'}, mundo, []);
  assert.deepEqual(orden.map((o) => o[0]), ['playerSwingStart', 'playerInteractWithEntity', 'playerInteractWithBlock', 'itemUse.before', 'itemUse']);
  assert.equal(orden[0][1].player.id, 'j1');
  assert.equal(orden[0][1].swingSource, 'Attack');
  assert.equal(orden[1][1].target.id, 'e1');
  assert.equal(orden[2][1].block.typeId, 'minecraft:stone');
  assert.deepEqual(orden[2][1].block.location, {x: 1, y: 2, z: 3});
  assert.equal(orden[4][1].source.id, 'j1');
  assert.equal(orden[4][1].itemStack.typeId, 'x:espada');
});

test('usar_objeto: cancel en before evita el after', () => {
  const mundo = crear();
  const despues = [];
  world.beforeEvents.itemUse.subscribe((ev) => { ev.cancel = true; });
  world.afterEvents.itemUse.subscribe((ev) => despues.push(ev));
  ejecutarAccion({tipo: 'usar_objeto', jugador: 'j1', objeto: 'x:a'}, mundo, []);
  assert.equal(despues.length, 0);
});

test('evento_entidad llama a triggerEvent (marca evento)', () => {
  const mundo = crear();
  ejecutarAccion({tipo: 'evento_entidad', entidad: 'e1', evento: 'x:ev'}, mundo, []);
  assert.ok(sim.marcas.some((m) => m.tipo === 'evento' && m.entidad === 'e1' && m.evento === 'x:ev' && m.origen === 'api'));
});

test('scriptevent con entidad o jugador llega con sourceType Entity y sourceEntity', () => {
  const mundo = crear();
  const vistos = [];
  system.afterEvents.scriptEventReceive.subscribe((ev) => vistos.push(ev));
  ejecutarAccion({tipo: 'scriptevent', id: 'a:b', mensaje: 'hola', entidad: 'e1'}, mundo, []);
  ejecutarAccion({tipo: 'scriptevent', id: 'a:c', jugador: 'j1'}, mundo, []);
  ejecutarAccion({tipo: 'scriptevent', id: 'a:d'}, mundo, []);
  assert.equal(vistos[0].sourceType, 'Entity');
  assert.equal(vistos[0].sourceEntity, mundo.entidades.get('e1'));
  assert.equal(vistos[0].message, 'hola');
  assert.equal(vistos[1].sourceEntity.id, 'j1');
  assert.equal(vistos[2].sourceType, 'Server');
  assert.equal(vistos[2].sourceEntity, undefined);
});

test('emitirArranque: startup y worldLoad una vez cada uno, en el tick 1, startup primero', () => {
  const orden = [];
  system.beforeEvents.startup.subscribe(() => orden.push(['startup', sim.reloj]));
  world.afterEvents.worldLoad.subscribe(() => orden.push(['worldLoad', sim.reloj]));
  emitirArranque();
  emitirArranque();
  sim.avanzar(5);
  assert.deepEqual(orden, [['startup', 1], ['worldLoad', 1]]);
});

test('acciones torcidas: Error con el índice y sin tocar el estado', () => {
  const mundo = crear();
  const antes = JSON.stringify(sim.marcas);
  const vistos = [];
  world.afterEvents.entityHurt.subscribe((ev) => vistos.push(ev));
  const malas = [
    {tipo: 'herir', entidad: 'nadie', danio: 1},
    {tipo: 'herir', entidad: 'e1', danio: NaN},
    {tipo: 'herir', entidad: 'e1', danio: -2},
    {tipo: 'herir', entidad: 'e1', danio: 1, atacante: {$jugador: 'fantasma'}},
    {tipo: 'herir', entidad: 'e2', danio: 1}, // aún no ha aparecido
    {tipo: 'aparecer', entidad: 'e1'}, // ya está en el mundo
    {tipo: 'golpear', jugador: 'nadie'},
    {tipo: 'interactuar', jugador: 'j1'},
    {tipo: 'scriptevent', id: 'a:b', jugador: 'j1', entidad: 'e1'},
    {tipo: 'llamada', modulo: 'x', funcion: 'y'},
    {tipo: 'volar'},
  ];
  malas.forEach((a, i) => assert.throws(() => ejecutarAccion(a, mundo, [], i), (e) => e.message.startsWith(`acción ${i}:`) && e.indice === i, JSON.stringify(a)));
  assert.equal(vistos.length, 0);
  assert.equal(mundo.entidades.get('e1').getComponent('minecraft:health').currentValue, 20);
  assert.equal(JSON.stringify(sim.marcas), antes);
});

test('entidad eliminada: nueva acción y aparecer repetido fallan', () => {
  const mundo = crear();
  ejecutarAccion({tipo: 'matar', entidad: 'e1'}, mundo, []);
  assert.throws(() => ejecutarAccion({tipo: 'herir', entidad: 'e1', danio: 1}, mundo, [], 3), /ya fue eliminada/);
  assert.throws(() => ejecutarAccion({tipo: 'aparecer', entidad: 'e1'}, mundo, [], 4), /ya fue eliminada/);
  ejecutarAccion({tipo: 'aparecer', entidad: 'e2'}, mundo, []);
  assert.throws(() => ejecutarAccion({tipo: 'aparecer', entidad: 'e2'}, mundo, [], 5), /ya está en el mundo/);
});

test('un suscriptor que lanza no impide a los demás y va a sim.log como error', () => {
  const mundo = crear();
  const vistos = [];
  world.afterEvents.entityHurt.subscribe(() => { throw new Error('boom'); });
  world.afterEvents.entityHurt.subscribe((ev) => vistos.push(ev));
  ejecutarAccion({tipo: 'herir', entidad: 'e1', danio: 1}, mundo, []);
  assert.equal(vistos.length, 1);
  assert.ok(sim.log.some((l) => l.tipo === 'error' && l.mensaje === 'boom'));
});

test('suscribirse a un evento no emitido sigue avisando; a los emitidos ya no', () => {
  for (const n of ['entitySpawn', 'entityLoad', 'entityHurt', 'entityDie', 'entityRemove', 'playerSwingStart',
    'playerInteractWithEntity', 'playerInteractWithBlock', 'itemUse', 'worldLoad']) world.afterEvents[n].subscribe(() => {});
  world.beforeEvents.entityHurt.subscribe(() => {});
  world.beforeEvents.itemUse.subscribe(() => {});
  system.beforeEvents.startup.subscribe(() => {});
  assert.deepEqual(avisosDe(), []);
  world.afterEvents.playerBreakBlock.subscribe(() => {});
  assert.deepEqual(avisosDe(), ['world.afterEvents.playerBreakBlock (suscripción sin emisor)']);
});

test('componente de salud: effectiveMax y setCurrentValue acotado', () => {
  const mundo = crear();
  const h = mundo.entidades.get('e1').getComponent('minecraft:health');
  assert.equal(h.effectiveMax, 20);
  h.setCurrentValue(50);
  assert.equal(h.currentValue, 20);
  h.setCurrentValue(-3);
  assert.equal(h.currentValue, 0);
});

test('re-entrada: un suscriptor del after de herir que mata o elimina no hace lanzar a la acción', () => {
  for (const modo of ['matar', 'remove']) {
    sim.reiniciar();
    const mundo = crear();
    const orden = [];
    world.afterEvents.entityHurt.subscribe((ev) => {
      if (modo === 'matar') { if (ev.damage === 25) ev.hurtEntity.applyDamage(999); }
      else ev.hurtEntity.remove();
    });
    world.afterEvents.entityDie.subscribe(() => orden.push('die'));
    world.afterEvents.entityRemove.subscribe(() => orden.push('remove'));
    ejecutarAccion({tipo: 'herir', entidad: 'e1', danio: 25}, mundo, []);
    assert.equal(orden.filter((x) => x === 'remove').length, 1, modo);
    assert.equal(world.getEntity('e1'), undefined);
  }
});

test('entityDie que vuelve a matar: una sola muerte y un solo entityRemove', () => {
  const mundo = crear();
  const orden = [];
  world.afterEvents.entityDie.subscribe((ev) => { orden.push('die'); ev.deadEntity.applyDamage(5); });
  world.afterEvents.entityRemove.subscribe(() => orden.push('remove'));
  ejecutarAccion({tipo: 'matar', entidad: 'e1'}, mundo, []);
  assert.deepEqual(orden, ['die', 'remove']);
});

test('herir letal sobre un jugador avisa como matar; el daño no válido de un before avisa; uno válido también', () => {
  const mundo = crear();
  const textos = () => sim.marcas.filter((m) => m.tipo === 'aviso').map((m) => m.texto);
  world.beforeEvents.entityHurt.subscribe((ev) => { if (ev.hurtEntity.id === 'e1') ev.damage = ev.damage === 1 ? Number.NaN : 2; });
  ejecutarAccion({tipo: 'herir', entidad: 'e1', danio: 1}, mundo, []);
  assert.equal(mundo.entidades.get('e1').getComponent('minecraft:health').currentValue, 19);
  assert.ok(textos().some((t) => t.includes('no válido') && t.includes('NaN')));
  ejecutarAccion({tipo: 'herir', entidad: 'e1', danio: 5}, mundo, []);
  assert.equal(mundo.entidades.get('e1').getComponent('minecraft:health').currentValue, 17);
  assert.ok(textos().some((t) => t.includes('cambió el daño de 5 a 2')));
  const muertes = [];
  world.afterEvents.entityDie.subscribe((ev) => muertes.push(ev.deadEntity.id));
  ejecutarAccion({tipo: 'herir', entidad: 'j1', danio: 99}, mundo, []);
  assert.deepEqual(muertes, ['j1']);
  assert.ok(textos().some((t) => t.includes('solo emite entityDie')));
});
