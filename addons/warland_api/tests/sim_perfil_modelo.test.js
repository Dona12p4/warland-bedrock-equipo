// Perfilado T4: modelo del panel «Perfil» con reloj inyectado.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const {crearModeloPerfil} = await import(pathToFileURL(path.resolve('tools/simulador/web/perfil_modelo.js')).href);

function montar() {
  let t = 0;
  const m = crearModeloPerfil(() => t);
  const paso = (id, ms) => m.medir(id, () => { t += ms; });
  return {m, paso, avanza: (ms) => { t += ms; }};
}

test('una acción = calculo + primer cuadro; total con hueco; sin atribuir; pct', () => {
  const {m, paso, avanza} = montar();
  m.accion();
  paso('ui.calculo', 10); avanza(5); paso('ui.lista', 20); paso('ui.dom', 15);
  const tb = m.tabla();
  assert.equal(tb.total_ms, 50);
  assert.deepEqual(tb.filas.map((f) => [f.id, f.n, f.total_ms, f.max_ms, f.pct]), [['ui.calculo', 1, 10, 10, 20], ['ui.lista', 1, 20, 20, 40], ['ui.dom', 1, 15, 15, 30]]);
  assert.equal(tb.sin_atribuir_ms, 5);
  assert.equal(tb.pct_sin_atribuir, 10);
  assert.equal(tb.filas[2].rotulo, 'Mutación del DOM (sin layout ni pintado del navegador)');
});

test('los cuadros siguientes no cambian la tabla hasta la siguiente acción', () => {
  const {m, paso} = montar();
  m.accion(); paso('ui.calculo', 1); paso('ui.lista', 2); paso('ui.dom', 3);
  const antes = JSON.stringify(m.tabla());
  paso('ui.lista', 9); paso('ui.dom', 9);
  assert.equal(JSON.stringify(m.tabla()), antes);
  m.accion(); paso('ui.calculo', 4); paso('ui.lista', 1); paso('ui.dom', 1);
  assert.equal(m.tabla().total_ms, 6);
});

test('sin mediciones la tabla está vacía y fuera de acción medir solo ejecuta', () => {
  const {m, paso} = montar();
  assert.deepEqual(m.tabla().filas, []);
  assert.equal(m.medir('ui.lista', () => 7), 7);
  paso('ui.dom', 1);
  m.accion();
  assert.deepEqual(m.tabla().filas, []);
});

test('descartar: si el render lanza, la acción abierta no queda midiendo', () => {
  const {m, paso} = montar();
  m.accion();
  assert.throws(() => m.medir('ui.calculo', () => { throw new Error('x'); }));
  m.descartar();
  paso('ui.lista', 5); paso('ui.dom', 5); // sin acción abierta: no se miden
  assert.deepEqual(m.tabla().filas, []);
  m.accion();
  paso('ui.calculo', 1); paso('ui.lista', 2); paso('ui.dom', 3);
  assert.equal(m.tabla().total_ms, 6, 'la acción siguiente empieza limpia');
});

test('app.js descarta la acción abierta en el catch del render', async () => {
  const {readFileSync} = await import('node:fs');
  assert.match(readFileSync('tools/simulador/web/app.js', 'utf8'), /try \{ renderizarEscena\(form\); \} catch \(e\) \{\s*perfil\.descartar\(\);/);
});
