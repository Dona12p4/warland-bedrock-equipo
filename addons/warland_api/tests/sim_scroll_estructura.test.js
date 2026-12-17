// Proyecto 2, Task 1: detección de contenido y vista de un scroll sobre el árbol ya posicionado.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const {escenaDe, aplanar} = await import(pathToFileURL(path.resolve('tests/helpers/escena_scroll.mjs')).href);
const {datosDeScroll, aplicarDesplazamientos} = await import(pathToFileURL(path.resolve('tools/simulador/render/layout.js')).href);

const AVISO = 'scrolling_panel sin cliente vanilla: sin desplazamiento';
const scrollsDe = (caja, salida = []) => {
  if (caja.tipo === 'scroll_view') salida.push(caja);
  for (const h of caja.hijos) scrollsDe(h, salida);
  return salida;
};

test('biblioteca: vista, contenido nieto y coordenadas absolutas', () => {
  const e = escenaDe({ref: 'scroll_fixture.lista_larga'});
  const d = datosDeScroll(scrollsDe(e.raiz)[0]);
  assert.equal(d.vista.h, 40);
  assert.equal(d.alturaContenido, 120);
  assert.equal(d.yMax, 80);
  assert.equal(d.puerto, 'visor');
  assert.equal(d.contenido.nombre, 'contenido');
  assert.equal(d.nombre, 'lista');
  assert.equal(d.vista.x, 15);
  assert.equal(d.vista.y, 53);
});

test('texto largo: el contenido también se detecta', () => {
  const d = datosDeScroll(scrollsDe(escenaDe({ref: 'scroll_fixture.texto_largo'}).raiz)[0]);
  assert.ok(d.yMax > 0, JSON.stringify(d.yMax));
});

test('vanilla sintético: la vista es el puerto con recorte', () => {
  const e = escenaDe({ref: 'scroll_fixture.vanilla_lista', vanilla: true});
  const d = datosDeScroll(scrollsDe(e.raiz)[0]);
  assert.equal(d.yMax, 80);
  assert.equal(d.puerto, 'scrolling_view_port');
  assert.equal(d.contenido.nombre, 'scrolling_content');
  assert.equal(e.avisos.filter((a) => a === AVISO).length, 0);
});

test('sin cliente vanilla: sin scroll, dibujo estático y un solo aviso', () => {
  const e = escenaDe({ref: 'scroll_fixture.vanilla_lista'});
  assert.equal(scrollsDe(e.raiz).length, 0);
  assert.equal(e.avisos.filter((a) => a === AVISO).length, 1);
  assert.ok(e.noSoportados.some((n) => n.nombre === 'lista'));
  assert.deepEqual(aplanar(e.raiz).map((c) => [c.id, c.x, c.y, c.w, c.h]), [['vanilla_lista', 0, 0, 400, 300], ['vanilla_lista/0:lista', 0, 0, 400, 300]]);
});

test('vanilla_minimo (panel vacío): sin aviso y sin scroll', () => {
  const e = escenaDe({ref: 'scroll_fixture.vanilla_lista', vanilla: 'minimo'});
  assert.equal(e.avisos.filter((a) => a === AVISO).length, 0);
  assert.equal(scrollsDe(e.raiz).length, 0);
  assert.equal(datosDeScroll(e.raiz), null);
});

test('bordes: contenido corto, vista cero, sin contenido', () => {
  const corta = datosDeScroll(scrollsDe(escenaDe({ref: 'scroll_fixture.lista_corta'}).raiz)[0]);
  assert.equal(corta.alturaContenido, 30);
  assert.equal(corta.yMax, 0);
  const cero = datosDeScroll(scrollsDe(escenaDe({ref: 'scroll_fixture.vista_cero'}).raiz)[0]);
  assert.equal(cero.vista.h, 0);
  assert.equal(cero.yMax, 0, 'una vista sin altura no se desplaza');
  assert.ok(Number.isFinite(cero.yMax));
  assert.equal(datosDeScroll(scrollsDe(escenaDe({ref: 'scroll_fixture.sin_contenido'}).raiz)[0]), null);
});

test('dos scrolls hermanos dan dos entradas con ids distintos', () => {
  const e = escenaDe({ref: 'scroll_fixture.hermanos'});
  const lista = aplicarDesplazamientos(e.raiz, {});
  assert.equal(lista.length, 2);
  assert.notEqual(lista[0].id, lista[1].id);
  assert.deepEqual(lista.map((s) => s.yMax), [80, 0]);
  assert.equal(typeof lista[0].contenido, 'number');
});

test('un scroll anidado no roba el contenido del exterior', () => {
  const e = escenaDe({ref: 'scroll_fixture.anidado'});
  const [externo, interno] = scrollsDe(e.raiz);
  const de = datosDeScroll(externo);
  assert.equal(de.contenido.nombre, 'contenido');
  assert.equal(de.contenido.id, 'anidado/0:externo/0:visor/0:contenido');
  assert.equal(de.alturaContenido, 100);
  const di = datosDeScroll(interno);
  assert.equal(di.contenido.id, 'anidado/0:externo/0:visor/0:contenido/1:interno/0:visor/0:contenido');
  assert.equal(di.yMax, 100);
});

test('aplicarDesplazamientos con tabla vacía no mueve nada; con y recorta, reescribe y desplaza', () => {
  const e = escenaDe({ref: 'scroll_fixture.lista_larga'});
  const antes = JSON.stringify(aplanar(e.raiz));
  aplicarDesplazamientos(e.raiz, {});
  assert.equal(JSON.stringify(aplanar(e.raiz)), antes);
  const id = 'lista_larga/0:lista';
  const tabla = {[id]: 500};
  const [s] = aplicarDesplazamientos(e.raiz, tabla);
  assert.equal(tabla[id], 80, 'se reescribe el valor recortado');
  assert.equal(s.y, 80);
  const f0 = aplanar(e.raiz).find((c) => c.id.endsWith('/0:f0'));
  assert.equal(f0.y, 53 - 80);
  const tabla2 = {[id]: -5};
  aplicarDesplazamientos(escenaDe({ref: 'scroll_fixture.lista_larga'}).raiz, tabla2);
  assert.equal(tabla2[id], 0);
});

test('sin cliente vanilla: el aviso sale también con herencia indirecta, una sola vez', () => {
  const e = escenaDe({ref: 'scroll_fixture.indirecto'});
  assert.equal(e.avisos.filter((a) => a === AVISO).length, 1);
  assert.ok(e.noSoportados.length >= 1);
  assert.equal(escenaDe({ref: 'scroll_fixture.indirecto', vanilla: 'minimo'}).avisos.filter((a) => a === AVISO).length, 0);
});
