// Recorridos, Task 4: emisión de acciones (`alAccion`) de la entrada de la página, con un DOM simulado.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const imp = (f) => import(pathToFileURL(path.resolve(f)).href);
const {enlazarEntrada} = await imp('tools/simulador/web/entrada_pagina.js');
const {enlazarInspector} = await imp('tools/simulador/web/inspector_pagina.js');
const {crearDesplazamiento} = await imp('tools/simulador/render/entrada.js');
const {escenaDe} = await imp('tests/helpers/escena_scroll.mjs');

const ESCENA = escenaDe({
  archivo: 'scroll_form.json', origenes: ['rp:ui/scroll_form.json'], ref: 'scroll_form.lista', pantalla: {w: 400, h: 300},
  form: {titulo: 't', cuerpo: '', botones: [...Array.from({length: 12}, (_, i) => ({texto: `B${i}`})), {texto: 'Cerrar'}]},
});
const ID = ESCENA.scrolls[0].id;
const P = {clientX: 67.5, clientY: 87}; // px UI (45, 58)
const UI = (x, y) => ({clientX: x * 1.5, clientY: y * 1.5});

function elemento() {
  const oy = {};
  return {
    oy, hijos: [], attrs: {}, style: {}, hidden: false, textContent: '',
    addEventListener(t, f, c) { (oy[t] ??= []).push({f, captura: c === true || c?.capture === true}); },
    removeEventListener(t, f, c) { const k = c === true || c?.capture === true; oy[t] = (oy[t] ?? []).filter((o) => !(o.f === f && o.captura === k)); },
    setAttribute(k, v) { this.attrs[k] = v; }, appendChild(h) { return h; },
    getBoundingClientRect: () => ({left: 0, top: 0}),
    querySelectorAll: () => [],
  };
}

function montar({activo = () => true, escena = () => ESCENA, campo} = {}) {
  const doc = {createElement: elemento, activeElement: campo, oy: {}, addEventListener(t, f) { (this.oy[t] ??= []).push(f); }, removeEventListener() {}};
  const lienzo = elemento();
  lienzo.ownerDocument = doc;
  const acciones = [];
  enlazarEntrada({lienzo, escena, tabla: crearDesplazamiento(), escalaGui: () => 3, factor: () => 0.5, activo, alCambiar() {}, alAccion: (a) => acciones.push(a)});
  const emitir = (tipo, ev = {}) => {
    const e = {type: tipo, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, stopPropagation() { this.parado = true; }, pointerId: 1, buttons: 1, ...ev};
    for (const {f} of (lienzo.oy[tipo] ?? []).filter((o) => o.captura)) f(e);
    for (const {f} of (lienzo.oy[tipo] ?? []).filter((o) => !o.captura)) f(e);
    return e;
  };
  const tecla = (key) => { for (const f of doc.oy.keydown ?? []) f({key, preventDefault() {}}); };
  return {lienzo, acciones, emitir, tecla, doc};
}
const hijo = (i) => ({closest: () => ({dataset: {indice: i}})});

test('clic: emite objetivo o null; no emite sin activo, sin escena ni con defaultPrevented', () => {
  let m = montar();
  m.emitir('click', {...P, target: hijo('0')});
  m.emitir('click', {...P, target: {closest: () => null}});
  assert.deepEqual(m.acciones, [{tipo: 'clic', x: 45, y: 58, objetivo: {indice: 0}}, {tipo: 'clic', x: 45, y: 58, objetivo: null}]);
  m = montar({activo: () => false}); m.emitir('click', P); assert.deepEqual(m.acciones, []);
  m = montar({escena: () => undefined}); m.emitir('click', P); assert.deepEqual(m.acciones, []);
  m = montar(); m.emitir('click', {...P, defaultPrevented: true}); assert.deepEqual(m.acciones, []);
});

test('rueda: muescas sin redondear; no emite con deltaY 0 ni fuera de un scroll; sí en el tope', () => {
  const m = montar();
  m.emitir('wheel', {...P, deltaY: 150, deltaMode: 0});
  m.emitir('wheel', {...P, deltaY: 0, deltaMode: 0});
  m.emitir('wheel', {clientX: 1, clientY: 87, deltaY: 100, deltaMode: 0});
  assert.deepEqual(m.acciones, [{tipo: 'rueda', x: 45, y: 58, muescas: 1.5, scroll: ID}]);
  m.acciones.length = 0;
  for (let i = 0; i < 10; i++) m.emitir('wheel', {...P, deltaY: 100, deltaMode: 0});
  assert.equal(m.acciones.length, 10); // también tras llegar al tope
});

test('arrastre: ida y vuelta bajo el umbral es clic; pasado el umbral emite desde/hasta/via y suprime el clic', () => {
  let m = montar();
  m.emitir('pointerdown', {...UI(45, 58), button: 0}); m.emitir('pointermove', UI(45, 60)); m.emitir('pointerup', UI(45, 58));
  m.emitir('click', {...P, target: hijo('2')});
  assert.deepEqual(m.acciones.map((a) => a.tipo), ['clic']);
  m = montar();
  m.emitir('pointerdown', {...UI(45, 58), button: 0}); m.emitir('pointermove', UI(45, 65)); m.emitir('pointermove', UI(45, 59)); m.emitir('pointerup', UI(45, 59));
  m.emitir('click', P);
  assert.deepEqual(m.acciones, [{tipo: 'arrastrar', desde: [45, 58], hasta: [45, 59], via: [45, 65], scroll: ID}]);
});

test('arrastre fuera de scroll: scroll null (via se calcula aunque mueve() dé null)', () => {
  const m = montar();
  m.emitir('pointerdown', {...UI(5, 5), button: 0}); m.emitir('pointermove', UI(5, 100)); m.emitir('pointerup', UI(5, 100));
  assert.deepEqual(m.acciones, [{tipo: 'arrastrar', desde: [5, 5], hasta: [5, 100], via: [5, 100], scroll: null}]);
});

test('cancelado, huérfano y lostpointercapture sin pointerup: solo avisos y solo tras el umbral', () => {
  let m = montar();
  m.emitir('pointerdown', {...UI(45, 58), button: 0}); m.emitir('pointermove', UI(45, 65)); m.emitir('pointercancel');
  assert.deepEqual(m.acciones, [{tipo: 'aviso', motivo: 'arrastre_cancelado'}]);
  m = montar();
  m.emitir('pointerdown', {...UI(45, 58), button: 0}); m.emitir('pointermove', UI(45, 65)); m.emitir('pointermove', {...UI(45, 66), buttons: 0});
  assert.deepEqual(m.acciones, [{tipo: 'aviso', motivo: 'arrastre_huerfano'}]);
  m = montar();
  m.emitir('pointerdown', {...UI(45, 58), button: 0}); m.emitir('pointermove', UI(45, 65)); m.emitir('lostpointercapture');
  assert.deepEqual(m.acciones, [{tipo: 'aviso', motivo: 'arrastre_huerfano'}]);
  m = montar();
  m.emitir('pointerdown', {...UI(45, 58), button: 0}); m.emitir('pointermove', UI(45, 60)); m.emitir('pointercancel');
  m.emitir('pointerdown', {...UI(45, 58), button: 0}); m.emitir('lostpointercapture');
  assert.deepEqual(m.acciones, []);
});

test('lostpointercapture tras pointerup no repite', () => {
  const m = montar();
  m.emitir('pointerdown', {...UI(45, 58), button: 0}); m.emitir('pointermove', UI(45, 65)); m.emitir('pointerup', UI(45, 65)); m.emitir('lostpointercapture');
  assert.deepEqual(m.acciones.map((a) => a.tipo), ['arrastrar']);
});

test('tecla: mapeada con el puntero sobre el scroll; no con a, con campo enfocado ni sin puntero', () => {
  let m = montar();
  m.tecla('Home'); assert.deepEqual(m.acciones, []); // sin puntero
  m.emitir('pointermove', UI(45, 58)); m.tecla('End'); m.tecla('a');
  assert.deepEqual(m.acciones, [{tipo: 'tecla', nombre: 'End', scroll: ID}]);
  m = montar({campo: {tagName: 'INPUT'}}); m.emitir('pointermove', UI(45, 58)); m.tecla('End');
  assert.deepEqual(m.acciones, []);
});

test('inspector: alCambiar(true/false) una vez por cambio real', () => {
  const lienzo = elemento(), ventana = elemento(), boton = elemento();
  lienzo.ownerDocument = {createElement: elemento};
  const c = [];
  const ins = enlazarInspector({lienzo, marco: elemento(), ventana, boton, panel: elemento(), anuncio: elemento(), escena: () => ESCENA, escalaGui: () => 3, factor: () => 0.5, pantalla: () => ({w: 400, h: 300}), activo: () => true, alCambiar: (v) => c.push(v)});
  ins.conmutar(); ins.conmutar(); ins.conmutar();
  for (const {f} of ventana.oy.keydown) f({key: 'Escape', preventDefault() {}});
  ins.apagar();
  assert.deepEqual(c, [true, false, true, false]);
});
