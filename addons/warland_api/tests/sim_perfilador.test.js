// Proyecto 5d, T1: perfilador puro con reloj inyectado.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const url = (p) => pathToFileURL(path.resolve(p)).href;
const {crearPerfilador, SIN_PERFIL, resumir, construirPerfil, parsearRepeticiones} = await import(url('tools/simulador/perfil/perfilador.js'));

function nuevo() {
  const est = {t: 0};
  return {est, p: crearPerfilador(() => est.t)};
}

test('anidamiento y resto', () => {
  const {est, p} = nuevo();
  p.medir('recursos', () => { est.t += 2; p.medir('recursos.vanilla', () => { est.t += 3; }); est.t += 1; });
  const {tramos} = p.resultado();
  assert.deepEqual(tramos.recursos, {n: 1, total_ms: 6, max_ms: 6});
  assert.deepEqual(tramos['recursos.vanilla'], {n: 1, total_ms: 3, max_ms: 3});
  assert.deepEqual(tramos['recursos.resto'], {n: 1, total_ms: 3, max_ms: 3});
});

test('agregación por id', () => {
  const {est, p} = nuevo();
  for (const d of [1, 5, 2]) p.medir('ui.calculo', () => { est.t += d; });
  assert.deepEqual(p.resultado().tramos['ui.calculo'], {n: 3, total_ms: 8, max_ms: 5});
});

test('medir cierra ante excepción', async () => {
  const {est, p} = nuevo();
  assert.throws(() => p.medir('x', () => { est.t += 1; throw new Error('e'); }), /e/);
  await assert.rejects(p.medirAsync('z', async () => { est.t += 1; throw new Error('r'); }), /r/);
  p.medir('y', () => { est.t += 1; });
  const r = p.resultado();
  assert.equal(r.tramos.x.n, 1);
  assert.equal(r.tramos.z.n, 1);
  assert.equal(r.tramos['y.resto'], undefined);
  assert.equal(r.total_ms, 3); // x, z e y eran de primer nivel
});

test('medirAsync agrega como medir', async () => {
  const {est, p} = nuevo();
  await p.medirAsync('escenario', async () => { est.t += 4; });
  assert.deepEqual(p.resultado().tramos.escenario, {n: 1, total_ms: 4, max_ms: 4});
});

test('SIN_PERFIL no usa reloj ni toca ticks', async () => {
  const real = globalThis.performance.now;
  let llamadas = 0;
  globalThis.performance.now = () => { llamadas++; return real.call(globalThis.performance); };
  try {
    assert.equal(SIN_PERFIL.medir('x', () => 7), 7);
    assert.equal(await SIN_PERFIL.medirAsync('y', async () => 8), 8);
    const f = () => {};
    const falso = {_unTick: f};
    SIN_PERFIL.iniciar(); SIN_PERFIL.terminar();
    SIN_PERFIL.medirTicks(falso)();
    assert.equal(falso._unTick, f);
    assert.equal(llamadas, 0);
  } finally { globalThis.performance.now = real; }
});

test('perfilador.js no importa módulos de Node', async () => {
  const fs = await import('node:fs');
  assert.doesNotMatch(fs.readFileSync(path.resolve('tools/simulador/perfil/perfilador.js'), 'utf8'), /node:/);
});

test('la cuenta cuadra', () => {
  const {est, p} = nuevo();
  p.iniciar();
  p.medir('recursos', () => { est.t += 3; p.medir('recursos.vanilla', () => { est.t += 1; }); });
  const sim = {_unTick() { est.t += 2; }};
  p.medirTicks(sim);
  for (let i = 0; i < 3; i++) sim._unTick();
  p.medir('ui.calculo', () => { est.t += 1; });
  est.t += 5;
  p.terminar();
  const r = p.resultado();
  assert.equal(r.total_ms, 16);
  assert.equal(r.sin_atribuir_ms, 5);
  assert.deepEqual(r.ticks, {n: 3, total_ms: 6, max_ms: 2});
  const primer = r.tramos.recursos.total_ms + r.tramos['ui.calculo'].total_ms;
  assert.equal(r.sin_atribuir_ms + primer + r.ticks.total_ms, r.total_ms);
});

test('_unTick se restaura (restaurar, doble restaurar, reiniciar)', async () => {
  const {sim} = await import(url('tools/simulador/mc/nucleo.js'));
  const orig = sim._unTick;
  const p = crearPerfilador();
  const restaurar = p.medirTicks(sim);
  assert.notEqual(sim._unTick, orig);
  restaurar();
  assert.equal(sim._unTick, orig);
  restaurar();
  assert.equal(sim._unTick, orig);
  p.medirTicks(sim);
  sim.reiniciar();
  assert.equal(sim._unTick, orig);
});

test('resumir, construirPerfil y parsearRepeticiones', () => {
  const r = resumir([{total_ms: 10, tramos: {a: {n: 1, total_ms: 4, max_ms: 4}}}, {total_ms: 30, tramos: {}}, {total_ms: 20, tramos: {}}]);
  assert.deepEqual(r.total, {min_ms: 10, mediana_ms: 20, max_ms: 30});
  assert.deepEqual(r.a, {min_ms: 0, mediana_ms: 0, max_ms: 4});
  assert.equal(resumir([{total_ms: 10}, {total_ms: 20}]).total.mediana_ms, 15);
  const e = [{total_ms: 1, tramos: {}}, {total_ms: 2, tramos: {}}];
  const perfil = construirPerfil({entorno: {}, ejecuciones: e});
  assert.deepEqual(Object.keys(perfil), ['version', 'entorno', 'repeticiones', 'avisos', 'ejecuciones', 'resumen']);
  assert.equal(perfil.version, 1);
  assert.equal(perfil.repeticiones, 2);
  assert.equal(parsearRepeticiones(undefined), 5);
  assert.equal(parsearRepeticiones('1'), 1);
  assert.equal(parsearRepeticiones('50'), 50);
  for (const mal of ['0', '51', '1.5', 'abc', '', '-1', '1e1', '0x10', ' 5']) assert.throws(() => parsearRepeticiones(mal), /--repeticiones/, mal);
});
