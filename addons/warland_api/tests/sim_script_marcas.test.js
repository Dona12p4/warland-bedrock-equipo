// Plan 3, Task 1: marcas con tick, reloj y azar deterministas, avisos de lo no simulado.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';

const imp = (r) => import(pathToFileURL(path.resolve(r)).href);
const {sim} = await imp('tools/simulador/mc/nucleo.js');
const {registrarMarca, MAX_MARCAS, instalarRelojDeterminista, avisosNoSimulado, resultadoParcial} =
  await imp('tools/simulador/mc/marcas.js');
const {crearNoSimulado} = await imp('tools/simulador/mc/no_simulado.js');
const {crearBpPrueba} = await imp('tests/helpers/bp_prueba.mjs');

test.beforeEach(() => { sim.alReiniciar.length = 0; sim.reiniciar(); });

test('registrarMarca: tick, orden creciente, log y reinicio', () => {
  sim.avanzar(3);
  const a = registrarMarca('sonido', {id: 'x'});
  const b = registrarMarca('sonido', {id: 'y'});
  assert.equal(a.tick, 3);
  assert.deepEqual(sim.marcas.map((m) => m.id), ['x', 'y']);
  assert.ok(b.orden > a.orden);
  assert.ok(sim.log.some((e) => e.tipo === 'marca'));
  sim.reiniciar();
  assert.equal(sim.marcas.length, 0);
  assert.equal(registrarMarca('sonido', {id: 'z'}).orden, 0);
});

test('tope MAX_MARCAS: recorta con un único aviso', () => {
  for (let i = 0; i < MAX_MARCAS + 1; i++) registrarMarca('sonido', {id: 'x'});
  assert.equal(sim.marcas.length, 20000);
  const r = resultadoParcial();
  assert.equal(r.recortado, true);
  assert.equal(r.avisos.filter((a) => a.includes('MAX_MARCAS')).length, 1);
  assert.equal(sim.log.filter((e) => e.tipo === 'aviso').length, 1);
});

test('reloj determinista: Date.now y Math.random sembrados, restauración', () => {
  const dn = Date.now, mr = Math.random;
  let restaurar = instalarRelojDeterminista({semilla: 7});
  assert.equal(Date.now(), 1_700_000_000_000);
  sim.avanzar(4);
  assert.equal(Date.now(), 1_700_000_000_000 + 50 * 4);
  const s1 = [Math.random(), Math.random(), Math.random()];
  restaurar();
  assert.equal(Date.now, dn);
  assert.equal(Math.random, mr);
  restaurar = instalarRelojDeterminista({semilla: 7});
  const s2 = [Math.random(), Math.random(), Math.random()];
  restaurar();
  assert.deepEqual(s1, s2);
  assert.ok(s1.every((v) => v >= 0 && v < 1));
});

test('avisosNoSimulado: texto sin rutas absolutas', () => {
  crearNoSimulado('server.X');
  const t = avisosNoSimulado();
  assert.equal(t.length, 1);
  assert.match(t[0], /^no simulado: server\.X \(×1/);
  assert.ok(!/(^|[\s(])\//.test(t[0]));
});

test('crearBpPrueba: BP de juguete en directorio temporal', () => {
  const bp = crearBpPrueba({'scripts/main.js': 'export const a = 1;'});
  try {
    assert.ok(fs.existsSync(path.join(bp.dir, 'manifest.json')));
    assert.equal(fs.readFileSync(path.join(bp.scripts, 'main.js'), 'utf8'), 'export const a = 1;');
  } finally { bp.limpiar(); }
  assert.ok(!fs.existsSync(bp.dir));
});

test('I6: new Date(), Date() y performance.now() son deterministas durante el script y se restauran', () => {
  const FechaReal = globalThis.Date;
  const dn = FechaReal.now;
  const pn = performance.now;
  const restaurar = instalarRelojDeterminista({semilla: 3});
  sim.avanzar(2);
  assert.equal(new Date().getTime(), 1_700_000_000_000 + 100);
  assert.equal(new Date().toISOString(), new FechaReal(1_700_000_000_100).toISOString());
  assert.equal(Date(), new FechaReal(1_700_000_000_100).toString());
  assert.equal(performance.now(), 100);
  sim.avanzar(1);
  assert.equal(performance.now(), 150);
  assert.equal(Date.now(), 1_700_000_000_150);
  // con argumentos no cambia, y los estáticos y el prototipo siguen siendo los de Date
  assert.equal(new Date(0).getTime(), 0);
  assert.equal(new Date(2020, 0, 1).getFullYear(), 2020);
  assert.equal(Date.UTC(1970, 0, 1), 0);
  assert.ok(new Date() instanceof FechaReal && new Date() instanceof Date);
  restaurar();
  assert.equal(globalThis.Date, FechaReal);
  assert.equal(Date.now, dn);
  assert.equal(performance.now, pn);
  assert.ok(Math.abs(new Date().getTime() - FechaReal.now()) < 1000, 'vuelve el reloj real');
});
