// Proyecto 4, Task 3: inspector puro, texto compartido y buscarBoton como envoltorio.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const imp = (f) => import(pathToFileURL(path.resolve(f)).href);
const {inspeccionar, buscarBoton} = await imp('tools/simulador/render/inspector.js');
const {formatearInspeccion} = await imp('tools/simulador/render/inspeccion_texto.js');
const {escenaDe} = await imp('tests/helpers/escena_scroll.mjs');
const {escenaSintetica} = await imp('tests/helpers/escena_inspector.mjs');

const PANTALLA = {w: 400, h: 300};
const real = () => escenaDe({
  archivo: 'scroll_form.json', origenes: ['rp:ui/scroll_form.json'], ref: 'scroll_form.lista', pantalla: PANTALLA,
  form: {titulo: 't', cuerpo: '', botones: [...Array.from({length: 12}, (_, i) => ({texto: `B${i}`})), {texto: 'Cerrar'}]},
});
const botones = (i) => i.pila.filter((e) => e.tipo === 'button');

test('escena real: clic dentro de la vista', () => {
  const i = inspeccionar(real(), 45, 58, PANTALLA);
  assert.equal(i.causa, 'ok');
  assert.equal(i.objetivo.indice, 0);
  const b = i.pila.find((e) => e.nombre === 'boton_0');
  assert.equal(b.estado, 'gana');
  assert.deepEqual(b.recorte, {x: 15, y: 53, w: 60, h: 40});
});

test('escena real: botón recortado por el scroll', () => {
  const i = inspeccionar(real(), 45, 98, PANTALLA);
  assert.equal(i.causa, 'fuera_del_recorte');
  assert.equal(i.objetivo, null);
  const b = i.pila.find((e) => e.nombre === 'boton_4');
  assert.equal(b.estado, 'fuera_de_vista');
  assert.equal(b.y_necesario, 10);
});

test('escena real: botón válido más botón recortado en el mismo punto', () => {
  const i = inspeccionar(real(), 45, 105, PANTALLA);
  assert.equal(i.causa, 'ok');
  assert.equal(i.objetivo.indice, 12);
  assert.deepEqual(botones(i).map((e) => e.nombre), ['boton_12', 'boton_5']);
  assert.deepEqual(botones(i).map((e) => e.estado), ['gana', 'fuera_de_vista']);
  assert.equal(botones(i)[1].y_necesario, 20);
});

test('escena real: sin botón y fuera de pantalla', () => {
  const e = real();
  const i = inspeccionar(e, 1, 1, PANTALLA);
  assert.equal(i.causa, 'sin_boton');
  assert.deepEqual(i.pila.map((p) => [p.nombre, p.estado]), [['lista', 'no_recibe_clic']]);
  for (const [x, y] of [[-1, 0], [400, 10], [10, 300]]) {
    const f = inspeccionar(e, x, y, PANTALLA);
    assert.equal(f.causa, 'fuera_de_pantalla');
    assert.equal(f.objetivo, null);
    assert.deepEqual(f.pila, []);
    assert.deepEqual(buscarBoton(e, x, y), {destino: null, causa: 'sin_boton'});
  }
  assert.notEqual(inspeccionar(e, -1, 0).causa, 'fuera_de_pantalla');
});

test('sintética: solape por capa, empate y estado tapado', () => {
  const e = escenaSintetica([
    {nombre: 'A', tipo: 'button', x: 0, y: 0, w: 10, h: 10, capa: 1}, {nombre: 'B', tipo: 'button', x: 0, y: 0, w: 10, h: 10, capa: 2},
  ], [0, 1]);
  const i = inspeccionar(e, 5, 5);
  assert.deepEqual(i.pila.map((p) => [p.nombre, p.estado, p.tapadoPor]), [['B', 'gana', undefined], ['A', 'tapado', 'B'], ['raiz', 'no_recibe_clic', undefined]].map(([a, b, c]) => [a, b, c]));
  const igual = escenaSintetica([
    {nombre: 'A', tipo: 'button', x: 0, y: 0, w: 10, h: 10}, {nombre: 'B', tipo: 'button', x: 0, y: 0, w: 10, h: 10},
  ], [0, 1]);
  assert.equal(inspeccionar(igual, 5, 5).objetivo.nombre, 'B');
  assert.deepEqual(buscarBoton(igual, 5, 5), {destino: 1, causa: 'ok'});
});

test('sintética: recortes anidados, vacío y sin recorte', () => {
  const e = escenaSintetica([
    {nombre: 'r1', x: 0, y: 0, w: 50, h: 50, recorta: true},
    {nombre: 'r2', x: 25, y: 25, w: 50, h: 50, recorta: true, padre: 0},
    {nombre: 'h', x: 0, y: 0, w: 100, h: 100, padre: 1},
    {nombre: 'lejos', x: 60, y: 60, w: 5, h: 5, padre: 0},
  ]);
  const i = inspeccionar(e, 30, 30);
  const h = i.pila.find((p) => p.nombre === 'h');
  assert.deepEqual(h.recorte, {x: 25, y: 25, w: 25, h: 25});
  assert.ok(!('recorte' in i.pila.find((p) => p.nombre === 'raiz')));
  const v = inspeccionar(e, 62, 62);
  const l = v.pila.find((p) => p.nombre === 'lejos');
  assert.ok('recorte' in l);
  assert.equal(l.recorte.w, 50);
  const vacio = escenaSintetica([
    {nombre: 'a', x: 0, y: 0, w: 10, h: 10, recorta: true}, {nombre: 'b', x: 50, y: 50, w: 10, h: 10, recorta: true, padre: 0},
    {nombre: 'c', x: 50, y: 50, w: 10, h: 10, padre: 1},
  ]);
  assert.equal(inspeccionar(vacio, 55, 55).pila.find((p) => p.nombre === 'c').recorte, null);
});

test('sintética: botón sin índice, escena sin scrolls y aviso animado', () => {
  const e = escenaSintetica([{nombre: 'huerfano', tipo: 'button', x: 0, y: 0, w: 10, h: 10}], []);
  assert.equal(e.scrolls, undefined);
  const i = inspeccionar(e, 5, 5);
  assert.equal(i.pila[0].estado, 'boton_sin_indice');
  assert.equal(i.causa, 'sin_boton');
  assert.deepEqual(i.avisos, []);
  const a = escenaSintetica([{nombre: 'm', x: 0, y: 0, w: 10, h: 10, datos: {anims: ['x']}}]);
  assert.deepEqual(inspeccionar(a, 5, 5).avisos, ['posición animada: aproximado']);
});

test('determinismo, redondeo y texto', () => {
  const e = escenaSintetica([{nombre: 'l', tipo: 'label', x: 0.12345, y: 0, w: 10, h: 10, lineas: [{}], props: {text: '§aHola'}}]);
  const s = JSON.stringify(inspeccionar(e, 5, 5));
  assert.equal(s, JSON.stringify(inspeccionar(e, 5, 5)));
  assert.ok(!s.includes('undefined') && s.includes('"x":0.12'));
  assert.ok(s.includes('"texto":"Hola"') && s.includes('"lineas":1'));
  assert.ok(formatearInspeccion(inspeccionar(e, 5, 5)).includes('texto "Hola" · 1 línea'));
  const sin = escenaSintetica([{nombre: 'l', tipo: 'label', x: 0, y: 0, w: 10, h: 10, props: {text: 'Hola'}}]);
  assert.ok(!JSON.stringify(inspeccionar(sin, 5, 5)).includes('lineas'));
  assert.ok(!formatearInspeccion(inspeccionar(sin, 5, 5)).includes('undefined'));
  const r = real();
  const t = JSON.stringify(inspeccionar(r, 45, 105, PANTALLA));
  assert.ok(!/"\/|"[A-Za-z]:\\/.test(t));
  const f = formatearInspeccion(inspeccionar(r, 45, 105, PANTALLA));
  assert.ok(f.includes('archivo  rp:ui/scroll_form.json'), f);
  assert.ok(f.startsWith('punto 45,105\n─') && /Pulsable[^\n]*\nPila/.test(f));
  assert.ok(!formatearInspeccion(inspeccionar(r, -1, 0, PANTALLA)).includes('Pila'));
  for (const frag of ['Pulsable: sí → botón 12', 'archivo', 'cadena', 'Pila (arriba → abajo)']) assert.ok(f.includes(frag), frag);
  assert.equal(f, formatearInspeccion(inspeccionar(r, 45, 105, PANTALLA)));
});

test('bindings: precedencia de nombre y aviso animado desde una caja fuera del punto', () => {
  const e = escenaSintetica([
    {nombre: 'b', x: 0, y: 0, w: 10, h: 10, props: {bindings: [
      {target_property_name: '#t', binding_name_override: '#o', binding_name: '#n'}, {binding_name_override: '#o2', binding_name: '#n2'}, {binding_name: '#n3'}, {}]}},
    {nombre: 'lejos', x: 200, y: 200, w: 5, h: 5, datos: {animProps: {offset: 'a'}}},
  ]);
  const i = inspeccionar(e, 5, 5);
  assert.deepEqual(i.pila.find((p) => p.nombre === 'b').bindings, ['#t', '#o2', '#n3']);
  assert.deepEqual(i.avisos, ['posición animada: aproximado']);
  assert.ok(formatearInspeccion(i).endsWith('posición animada: aproximado'));
});
