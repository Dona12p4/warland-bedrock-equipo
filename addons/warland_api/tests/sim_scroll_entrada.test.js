// Proyecto 2, Task 2: tabla de scroll, desplazamiento tras el layout y módulo de entrada.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const {escenaDe, aplanar} = await import(pathToFileURL(path.resolve('tests/helpers/escena_scroll.mjs')).href);
const E = await import(pathToFileURL(path.resolve('tools/simulador/render/entrada.js')).href);
const REF = 'scroll_fixture.lista_larga';
const con = (tabla, ref = REF) => escenaDe({ref, extra: {desplazamiento: tabla}});
const ID = escenaDe({ref: REF}).scrolls[0].id;

test('(a) tabla vacía no mueve; set(30) baja el contenido -30 y deja visor y barra', () => {
  const base = aplanar(con(E.crearDesplazamiento()).raiz);
  assert.deepEqual(base, aplanar(escenaDe({ref: REF}).raiz));
  const t = E.crearDesplazamiento();
  t.set(ID, 30);
  const mov = aplanar(con(t).raiz);
  const cambiadas = mov.filter((c, i) => c.y !== base[i].y);
  assert.ok(cambiadas.length > 0);
  for (const c of cambiadas) assert.equal(c.y - base[mov.indexOf(c)].y, -30);
  assert.ok(cambiadas.every((c) => /contenido/.test(c.id)), cambiadas.map((c) => c.id).join());
  assert.ok(mov.filter((c) => /visor$|barra/.test(c.id)).every((c) => c.y === base[mov.indexOf(c)].y));
});

test('(b) recorte y reescritura en la tabla', () => {
  const t = E.crearDesplazamiento();
  t.set(ID, 500); con(t); assert.equal(t.get(ID), 80);
  t.set(ID, -5); con(t); assert.equal(t.get(ID), 0);
  const u = E.crearDesplazamiento(); u.set(ID, 80);
  const e = escenaDe({ref: REF, extra: {desplazamiento: u}, edita: (d) => d.filas.controls.pop()});
  assert.equal(e.scrolls[0].contenido, 110);
  assert.equal(e.scrolls[0].y, 70);
  assert.equal(u.get(ID), 70);
});

const sc = (id, vista, yMax) => ({id, vista, yMax});
const S = [sc('ext', {x: 0, y: 0, w: 100, h: 100}, 200), sc('int', {x: 10, y: 10, w: 50, h: 40}, 80)];

test('(c) rueda', () => {
  const t = E.crearDesplazamiento(); const s = [S[1]];
  const p = {x: 20, y: 20};
  assert.deepEqual(E.rueda(t, s, {...p, muescas: 1}), {id: 'int', y: 16});
  t.limpiar();
  assert.equal(E.rueda(t, s, {...p, muescas: 5}).y, 80);
  assert.equal(E.rueda(t, s, {...p, muescas: 1}), null);
  t.set('int', 16);
  assert.equal(E.rueda(t, s, {...p, muescas: -1}).y, 0);
  assert.equal(E.rueda(t, s, {...p, muescas: -1}), null);
  assert.equal(E.rueda(t, s, {x: 500, y: 5, muescas: 1}), null);
  const t2 = E.crearDesplazamiento();
  assert.equal(E.rueda(t2, S, {...p, muescas: 1}).id, 'int');
  t2.set('int', 80);
  assert.equal(E.rueda(t2, S, {...p, muescas: 1}), null);
  assert.equal(t2.get('ext'), 0);
});

test('(d) arrastre', () => {
  const s = [sc('a', {x: 0, y: 0, w: 50, h: 200}, 80)];
  const t = E.crearDesplazamiento(); const a = E.crearArrastre(t);
  a.baja(10, 100, s);
  assert.equal(a.mueve(10, 97), null);
  assert.equal(a.suelta().esClic, true);
  assert.equal(t.get('a'), 0);
  a.baja(10, 100, s);
  assert.equal(a.mueve(10, 70), 30);
  assert.equal(a.suelta().esClic, false);
  a.baja(10, 100, s);
  assert.equal(a.mueve(10, 130), 0);
  a.suelta();
  a.baja(900, 900, s);
  assert.equal(a.mueve(900, 800), null);
  assert.equal(a.suelta().esClic, false, 'un arrastre largo fuera de todo scroll no es clic');
  a.baja(900, 900, s);
  a.mueve(900, 898);
  assert.equal(a.suelta().esClic, true);
});

test('(e) teclas', () => {
  const s = sc('a', {x: 0, y: 0, w: 50, h: 40}, 80);
  const t = E.crearDesplazamiento();
  assert.equal(E.tecla(t, s, 'End'), 80);
  assert.equal(E.tecla(t, s, 'Home'), 0);
  assert.equal(E.tecla(t, s, 'PageDown'), 32);
  assert.equal(E.tecla(t, s, 'PageUp'), 0);
  assert.equal(E.tecla(t, s, 'ArrowDown'), 16);
  assert.equal(E.tecla(t, s, 'q'), null);
});

test('(f) quitarMarca y limpiar', () => {
  assert.equal(E.quitarMarca('[WLUI1|a|b]Lista'), 'Lista');
  assert.equal(E.quitarMarca('Lista'), 'Lista');
  const t = E.crearDesplazamiento(); t.set('x', 3); t.limpiar();
  assert.equal(t.get('x'), 0); assert.deepEqual(Object.keys(t), []);
});

test('(g) escena.scrolls serializa sin nodo', () => {
  const e = escenaDe({ref: REF});
  const j = JSON.stringify(e.scrolls);
  assert.ok(!j.includes('nodo'));
  assert.equal(e.scrolls[0].contenido, 120);
});

test('PageDown con vista diminuta avanza al menos 1', () => {
  const t = E.crearDesplazamiento();
  assert.equal(E.tecla(t, sc('a', {x: 0, y: 0, w: 5, h: 3}, 80), 'PageDown'), 1);
});

test('sin yMax > 0 no hay escena.scrolls', () => {
  assert.equal(escenaDe({ref: 'scroll_fixture.lista_corta'}).scrolls, undefined);
});

test('scrollParaTecla: bajo el puntero; si no, el único con yMax > 0; con varios y ninguno bajo el puntero, null', () => {
  const {scrollParaTecla} = E;
  const a = {id: 'a', vista: {x: 0, y: 0, w: 10, h: 10}, yMax: 5};
  const b = {id: 'b', vista: {x: 20, y: 0, w: 10, h: 10}, yMax: 5};
  const c = {id: 'c', vista: {x: 40, y: 0, w: 10, h: 10}, yMax: 0};
  assert.equal(scrollParaTecla([a], {x: 99, y: 99}), a);
  assert.equal(scrollParaTecla([c, a], {x: 99, y: 99}), a);
  assert.equal(scrollParaTecla([a, b], {x: 25, y: 5}), b);
  assert.equal(scrollParaTecla([a, b], {x: 99, y: 99}), null);
  assert.equal(scrollParaTecla([a, b], undefined), null);
});
