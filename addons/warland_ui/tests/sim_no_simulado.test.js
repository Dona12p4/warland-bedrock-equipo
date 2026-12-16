// Simulador F1, Task 2: política "no simulado" (Proxy).
import test from 'node:test';
import assert from 'node:assert/strict';
import util from 'node:util';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const {sim} = await import(pathToFileURL(path.resolve('tools/simulador/mc/nucleo.js')).href);
const {crearNoSimulado, crearModuloSeguro, resumenNoSimulado} =
  await import(pathToFileURL(path.resolve('tools/simulador/mc/no_simulado.js')).href);

test.beforeEach(() => { sim.alReiniciar.length = 0; sim.reiniciar(); });

const entrada = (api) => resumenNoSimulado().find((e) => e.api === api);

test('llamar a una API no simulada no lanza y se registra con su cuenta', () => {
  const ns = crearNoSimulado('x');
  ns.foo.bar(1);
  assert.equal(entrada('x.foo.bar').cuenta, 1);
  assert.equal(entrada('x').cuenta, 1);
});

test('dos llamadas suman en la misma entrada; leer sin llamar no cuenta', () => {
  const ns = crearNoSimulado('x');
  ns.foo.bar(); ns.foo.bar(); void ns.foo.baz;
  assert.equal(entrada('x.foo.bar').cuenta, 2);
  assert.equal(resumenNoSimulado().filter((e) => e.api === 'x.foo.bar').length, 1);
  assert.equal(entrada('x.foo.baz'), undefined);
});

test('resumen ordenado por cuenta descendente', () => {
  const ns = crearNoSimulado('x');
  ns.a(); ns.b(); ns.b(); ns.b();
  assert.equal(resumenNoSimulado()[0].api, 'x.b');
});

test('await sobre el Proxy no se cuelga y resuelve al propio Proxy', async () => {
  const ns = crearNoSimulado('x');
  const r = await Promise.race([ns, new Promise((res) => setTimeout(() => res('TIMEOUT'), 100))]);
  assert.equal(r, ns);
  const r2 = await Promise.race([ns.foo(), new Promise((res) => setTimeout(() => res('TIMEOUT'), 100))]);
  assert.notEqual(r2, 'TIMEOUT');
});

test('JSON.stringify, inspect y registro no lanzan', () => {
  const ns = crearNoSimulado('x');
  assert.doesNotThrow(() => JSON.stringify({a: ns}));
  assert.doesNotThrow(() => util.inspect(ns));
  assert.doesNotThrow(() => sim.registrar('prueba', {valor: ns}));
});

test('usar el resultado lanza con la API y el sitio de la llamada', () => {
  const ns = crearNoSimulado('x');
  const casos = [() => `${ns.a}`, () => ns.a + 1, () => [...ns.a], () => ns.a > 3, () => String(ns.a), () => ns.a.valueOf()];
  for (const f of casos) {
    assert.throws(f, (e) => e instanceof Error && e.message.includes('No simulado: x.a') && e.message.includes('sim_no_simulado.test.js'));
  }
  assert.throws(() => `${ns}`, /No simulado: x /);
});

test('crearModuloSeguro: lo existente se conserva y lo ausente es un Proxy', () => {
  const m = crearModuloSeguro({a: 1}, 'm');
  assert.equal(m.a, 1);
  m.b.c();
  assert.equal(entrada('m.b.c').cuenta, 1);
  assert.equal(m.then, undefined);
});

test('asignar una propiedad lanza con la API y el sitio', () => {
  const ns = crearNoSimulado('x');
  assert.throws(() => { ns.foo = 5; }, (e) => e.message.includes('No simulado: x.foo') && e.message.includes('asignación') && e.message.includes('sim_no_simulado.test.js'));
  assert.equal(entrada('x.foo').cuenta, 1);
});

test('new sobre una API no simulada lanza "No simulado", no un TypeError genérico', () => {
  const ns = crearNoSimulado('x');
  assert.throws(() => new ns.Foo(), (e) => !(e instanceof TypeError) && e.message.includes('No simulado: x.Foo') && e.message.includes('new') && e.message.includes('sim_no_simulado.test.js'));
});
