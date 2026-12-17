// Proyecto 2: eventos de la página (rueda, arrastre, teclas, persistencia) con un lienzo simulado.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {crearDesplazamiento} from '../tools/simulador/render/entrada.js';
import {enlazarEntrada, conservarTabla} from '../tools/simulador/web/entrada_pagina.js';

const ID = 'raiz/0:scroll';
const ESCENA = {scrolls: [{id: ID, nombre: 'scroll', vista: {x: 0, y: 0, w: 100, h: 40}, yMax: 80}]};

function montar({activo = () => true, foco} = {}) {
  const oyentes = {};
  const doc = {activeElement: foco, addEventListener(t, f) { (oyentes.doc ??= {})[t] = f; }, removeEventListener() {}};
  const lienzo = {
    ownerDocument: doc, capturas: 0,
    addEventListener(t, f, op) { (oyentes[t] ??= []).push({f, captura: op === true}); },
    removeEventListener() {},
    getBoundingClientRect: () => ({left: 0, top: 0}),
    setPointerCapture() { this.capturas++; },
  };
  const tabla = crearDesplazamiento();
  const cambios = [];
  enlazarEntrada({lienzo, escena: () => ESCENA, tabla, escalaGui: () => 3, factor: () => 0.5, activo, alCambiar: () => cambios.push(1)});
  const pulsos = [];
  lienzo.addEventListener('click', () => pulsos.push(1)); // lo que hace pintar(): escucha en burbujeo
  const emitir = (tipo, ev = {}) => {
    const e = {preventDefault() { this.evitado = (this.evitado ?? 0) + 1; }, stopPropagation() { this.parado = true; }, ...ev};
    const todos = oyentes[tipo] ?? [];
    for (const {f} of todos.filter((o) => o.captura)) f(e);
    if (!e.parado) for (const {f} of todos.filter((o) => !o.captura)) f(e);
    return e;
  };
  const tecla = (key) => { const e = {key, preventDefault() { this.evitado = true; }}; oyentes.doc.keydown(e); return e; };
  return {lienzo, tabla, cambios, pulsos, emitir, tecla};
}

test('rueda: deltaY 100 = una muesca de 16 px UI aunque haya escala y zoom del marco', () => {
  const m = montar();
  const e = m.emitir('wheel', {clientX: 30, clientY: 20, deltaY: 100});
  assert.equal(m.tabla.get(ID), 16);
  assert.equal(e.evitado, 1);
  assert.equal(m.cambios.length, 1);
});

test('arrastre: sigue al puntero, captura y no entrega el clic posterior', () => {
  const m = montar();
  m.emitir('pointerdown', {clientX: 30, clientY: 40, pointerId: 1});
  m.emitir('pointermove', {clientX: 30, clientY: 0, pointerId: 1, buttons: 1});
  assert.ok(Math.abs(m.tabla.get(ID) - 40 / 1.5) < 0.01);
  assert.equal(m.lienzo.capturas, 1);
  m.emitir('pointerup', {clientX: 30, clientY: 0});
  m.emitir('click');
  assert.equal(m.pulsos.length, 0);
});

test('un toque sin arrastre sí entrega el clic', () => {
  const m = montar();
  m.emitir('pointerdown', {clientX: 30, clientY: 30, pointerId: 1});
  m.emitir('pointerup', {clientX: 30, clientY: 30});
  m.emitir('click');
  assert.equal(m.pulsos.length, 1);
});

test('un toque o un movimiento bajo el umbral no captura el puntero', () => {
  const m = montar();
  m.emitir('pointerdown', {clientX: 30, clientY: 40, pointerId: 1, button: 0});
  m.emitir('pointermove', {clientX: 30, clientY: 38, pointerId: 1, buttons: 1}); // 2 px UI < 6
  m.emitir('pointerup', {clientX: 30, clientY: 38, pointerId: 1});
  assert.equal(m.lienzo.capturas, 0);
  assert.equal(m.tabla.get(ID), 0);
});

test('arrastre huérfano: soltar fuera y volver sin pulsar no desplaza ni captura', () => {
  const m = montar();
  m.emitir('pointerdown', {clientX: 30, clientY: 40, pointerId: 1, button: 0});
  m.emitir('pointermove', {clientX: 30, clientY: 0, pointerId: 1, buttons: 0}); // hover: ya no hay botón
  assert.equal(m.tabla.get(ID), 0);
  assert.equal(m.lienzo.capturas, 0);
  m.emitir('pointermove', {clientX: 30, clientY: 0, pointerId: 1, buttons: 1}); // el arrastre quedó terminado
  assert.equal(m.tabla.get(ID), 0);
  m.emitir('click');
  assert.equal(m.pulsos.length, 1);
});

test('otro puntero, botón secundario y pointercancel no dejan estado', () => {
  const m = montar();
  m.emitir('pointerdown', {clientX: 30, clientY: 40, pointerId: 1, button: 2});
  m.emitir('pointermove', {clientX: 30, clientY: 0, pointerId: 1, buttons: 2});
  assert.equal(m.tabla.get(ID), 0);
  m.emitir('pointerdown', {clientX: 30, clientY: 40, pointerId: 1, button: 0});
  m.emitir('pointermove', {clientX: 30, clientY: 0, pointerId: 2, buttons: 1});
  assert.equal(m.tabla.get(ID), 0);
  m.emitir('pointermove', {clientX: 30, clientY: 0, pointerId: 1, buttons: 1});
  assert.ok(m.tabla.get(ID) > 0);
  m.emitir('pointercancel', {pointerId: 1});
  m.emitir('click');
  assert.equal(m.pulsos.length, 1);
});

test('teclas con el puntero fuera de la vista: actúan sobre el único scroll con desplazamiento', () => {
  const m = montar();
  m.emitir('pointermove', {clientX: 300, clientY: 300}); // dentro del lienzo, fuera de la vista
  assert.equal(m.tecla('End').evitado, true);
  assert.equal(m.tabla.get(ID), 80);
});

test('rueda en líneas: una línea es una muesca', () => {
  const m = montar();
  m.emitir('wheel', {clientX: 30, clientY: 20, deltaY: 2, deltaMode: 1});
  assert.equal(m.tabla.get(ID), 32);
});

test('la rueda y el puntero no actúan con activo() falso', () => {
  const m = montar({activo: () => false});
  m.emitir('wheel', {clientX: 30, clientY: 20, deltaY: 100});
  m.emitir('pointerdown', {clientX: 30, clientY: 40, pointerId: 1, button: 0});
  m.emitir('pointermove', {clientX: 30, clientY: 0, pointerId: 1, buttons: 1});
  assert.equal(m.tabla.get(ID), 0);
});

test('teclas: solo con el puntero dentro, activo y sin foco en un campo', () => {
  const fuera = montar();
  fuera.tecla('End');
  assert.equal(fuera.tabla.get(ID), 0);
  const inactivo = montar({activo: () => false});
  inactivo.emitir('pointermove', {clientX: 30, clientY: 20});
  inactivo.tecla('End');
  assert.equal(inactivo.tabla.get(ID), 0);
  const campo = montar({foco: {tagName: 'INPUT'}});
  campo.emitir('pointermove', {clientX: 30, clientY: 20});
  campo.tecla('End');
  assert.equal(campo.tabla.get(ID), 0);
  const ok = montar();
  ok.emitir('pointermove', {clientX: 30, clientY: 20});
  assert.equal(ok.tecla('End').evitado, true);
  assert.equal(ok.tabla.get(ID), 80);
  assert.equal(ok.tecla('Escape').evitado, undefined);
});

test('persistencia: mismo título conserva, otro lo vacía, sin formulario no hace nada', () => {
  const tabla = crearDesplazamiento();
  const politica = conservarTabla(tabla);
  politica({titulo: '[WLUI1|a]Lista'});
  tabla.set(ID, 40);
  politica({titulo: '[WLUI1|b]Lista'}); // otra marca, mismo título
  politica(undefined);
  assert.equal(tabla.get(ID), 40);
  politica({titulo: 'Otra'});
  assert.equal(tabla.get(ID), 0);
});

test('web/entrada_pagina.js no usa APIs prohibidas', () => {
  const s = readFileSync(new URL('../tools/simulador/web/entrada_pagina.js', import.meta.url), 'utf8');
  assert.doesNotMatch(s, /innerHTML|outerHTML|insertAdjacentHTML|cssText|node:/);
});
