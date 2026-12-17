// Simulador F1, Task 1: núcleo de simulación (reloj de ticks, buses, registro).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const {sim, crearBus} = await import(pathToFileURL(path.resolve('tools/simulador/mc/nucleo.js')).href);

test.beforeEach(() => { sim.alReiniciar.length = 0; sim.reiniciar(); });

test('avanzar dispara un timeout exactamente en su tick', () => {
  const vistos = [];
  sim.programar(() => vistos.push(sim.tick), 3);
  sim.avanzar(5);
  assert.deepEqual(vistos, [3]);
  assert.equal(sim.tick, 5);
});

test('intervalo de 2 ticks corre en 2 y 4 y no tras cancelar', () => {
  const vistos = [];
  const h = sim.programar(() => vistos.push(sim.tick), 2, true);
  sim.avanzar(4);
  assert.deepEqual(vistos, [2, 4]);
  sim.cancelar(h);
  sim.avanzar(4);
  assert.deepEqual(vistos, [2, 4]);
});

test('un intervalo puede cancelarse a sí mismo', () => {
  const vistos = [];
  const h = sim.programar(() => { vistos.push(sim.tick); sim.cancelar(h); }, 1, true);
  sim.avanzar(4);
  assert.deepEqual(vistos, [1]);
});

test('lo vencido en el mismo tick corre en orden de programación', () => {
  const orden = [];
  sim.programar(() => orden.push('a'), 2);
  sim.programar(() => orden.push('b'), 2);
  sim.avanzar(2);
  assert.deepEqual(orden, ['a', 'b']);
});

test('crearBus entrega a todos y aísla excepciones en sim.log', () => {
  const bus = crearBus();
  const vistos = [];
  bus.subscribe(() => { throw new Error('boom'); });
  const f = bus.subscribe((e) => vistos.push(e));
  assert.equal(typeof f, 'function');
  bus.emit(7);
  assert.deepEqual(vistos, [7]);
  const err = sim.log.find((l) => l.tipo === 'error');
  assert.ok(err);
  assert.match(JSON.stringify(err), /boom/);
  bus.unsubscribe(f);
  bus.emit(8);
  assert.deepEqual(vistos, [7]);
});

test('reiniciar limpia todo y ejecuta alReiniciar', () => {
  let llamado = 0;
  sim.alReiniciar.push(() => { llamado++; });
  sim.players.set('p1', {});
  sim.world.props.set('k', 1);
  sim.avisos.push({api: 'x', cuenta: 1});
  const bus = crearBus();
  const vistos = [];
  bus.subscribe((e) => vistos.push(e));
  let corrio = false;
  sim.programar(() => { corrio = true; }, 2);
  sim.avanzar(1);
  sim.reiniciar();
  assert.equal(sim.tick, 0);
  assert.equal(sim.players.size, 0);
  assert.equal(sim.world.props.size, 0);
  assert.equal(sim.avisos.length, 0);
  assert.equal(sim.log.length, 0);
  assert.equal(llamado, 1);
  sim.avanzar(5);
  assert.equal(corrio, false);
  bus.emit(1);
  assert.deepEqual(vistos, []);
});

test('registrar añade a log y notifica a alRegistrar', () => {
  const recibidos = [];
  sim.alRegistrar = (e) => recibidos.push(e);
  sim.avanzar(2);
  sim.registrar('prueba', {a: 1});
  assert.deepEqual(sim.log.at(-1), {tick: 2, tipo: 'prueba', a: 1});
  assert.equal(recibidos.length, 1);
  sim.alRegistrar = undefined;
});

test('avanzarAsync deja correr promesas encadenadas entre ticks', async () => {
  const vistos = [];
  sim.programar(async () => {
    vistos.push(['a', sim.tick]);
    await Promise.resolve();
    await Promise.resolve();
    vistos.push(['b', sim.tick]);
  }, 1);
  await sim.avanzarAsync(3);
  assert.deepEqual(vistos, [['a', 1], ['b', 1]]);
  assert.equal(sim.tick, 3);
  // un await que cede dos macrotasks observa el tick siguiente
  let tickTras;
  sim.programar(async () => {
    await new Promise((r) => setImmediate(r));
    await new Promise((r) => setImmediate(r));
    tickTras = sim.tick;
  }, 1);
  await sim.avanzarAsync(3);
  assert.equal(tickTras, 5);
});

test('esperarHasta devuelve true al cumplirse y false tras maxTicks', async () => {
  let listo = false;
  sim.programar(() => { listo = true; }, 4);
  assert.equal(await sim.esperarHasta(() => listo, 10), true);
  assert.equal(sim.tick, 4);
  assert.equal(await sim.esperarHasta(() => false, 5), false);
  assert.equal(sim.tick, 9);
});
