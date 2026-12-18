// Perfilado T4: panel «Perfil» de la página con DOM simulado.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const {enlazarPerfil} = await import(pathToFileURL(path.resolve('tools/simulador/web/perfil_pagina.js')).href);

function nodo() {
  return {hijos: [], attrs: {}, textContent: '', oy: {}, hidden: true,
    appendChild(h) { this.hijos.push(h); return h; },
    setAttribute(k, v) { this.attrs[k] = v; },
    addEventListener(t, f) { (this.oy[t] ??= []).push(f); }};
}
function montar() {
  let relojes = 0, t = 0, enc = 0;
  const boton = nodo(), panel = nodo(), ints = [], canc = [];
  const ventana = {setInterval: (f, ms) => { ints.push({f, ms}); return ints.length; }, clearInterval: (id) => canc.push(id)};
  const p = enlazarPerfil({boton, panel, doc: {createElement: nodo}, ventana, activo: () => true, alEncender: () => enc++, reloj: () => { relojes++; return t += 10; }});
  return {p, boton, panel, ints, canc, relojes: () => relojes, enc: () => enc, clic: () => boton.oy.click[0]()};
}

test('apagado: medir ejecuta sin reloj ni tabla', () => {
  const m = montar();
  assert.equal(m.p.medir('x', () => 5), 5);
  m.p.accion();
  assert.equal(m.relojes(), 0);
  assert.equal(m.panel.hijos.length, 0);
});

test('botón alterna aria-pressed y hidden, llama alEncender y programa un intervalo ≥ 250 ms', () => {
  const m = montar();
  m.clic();
  assert.equal(m.boton.attrs['aria-pressed'], 'true');
  assert.equal(m.panel.hidden, false);
  assert.equal(m.enc(), 1);
  assert.equal(m.ints.length, 1);
  assert.ok(m.ints[0].ms >= 250);
  m.clic();
  assert.equal(m.boton.attrs['aria-pressed'], 'false');
  assert.equal(m.panel.hidden, true);
  assert.deepEqual(m.canc, [1]);
});

test('la tabla se pinta con filas data-id y sin innerHTML', () => {
  const m = montar();
  m.clic();
  m.p.accion();
  m.p.medir('ui.calculo', () => {}); m.p.medir('ui.lista', () => {}); m.p.medir('ui.dom', () => {});
  m.ints[0].f();
  const tabla = m.panel.hijos.find((h) => h.hijos.length);
  const ids = tabla.hijos[0].hijos.map((tr) => tr.attrs['data-id']);
  assert.deepEqual(ids, ['ui.calculo', 'ui.lista', 'ui.dom', 'sin_atribuir', 'total']);
  assert.equal('innerHTML' in m.panel, false);
});
