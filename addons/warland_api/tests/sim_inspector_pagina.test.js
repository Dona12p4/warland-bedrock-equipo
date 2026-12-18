// Inspector de menús, Task 5: modo inspector de la página con un DOM simulado.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const imp = (f) => import(pathToFileURL(path.resolve(f)).href);
const {enlazarEntrada} = await imp('tools/simulador/web/entrada_pagina.js');
const {enlazarInspector} = await imp('tools/simulador/web/inspector_pagina.js');
const {crearDesplazamiento} = await imp('tools/simulador/render/entrada.js');
const {escenaDe} = await imp('tests/helpers/escena_scroll.mjs');

const PANTALLA = {w: 400, h: 300};
const ESCENA = escenaDe({
  archivo: 'scroll_form.json', origenes: ['rp:ui/scroll_form.json'], ref: 'scroll_form.lista', pantalla: PANTALLA,
  form: {titulo: 't', cuerpo: '', botones: [...Array.from({length: 12}, (_, i) => ({texto: `B${i}`})), {texto: 'Cerrar'}]},
});

function elemento() {
  const oy = {};
  return {
    oy, hijos: [], attrs: {}, style: {}, hidden: false, textContent: '', className: '',
    addEventListener(t, f, c) { (oy[t] ??= []).push({f, captura: c === true || c?.capture === true}); },
    removeEventListener(t, f, c) { const k = c === true || c?.capture === true; oy[t] = (oy[t] ?? []).filter((o) => !(o.f === f && o.captura === k)); },
    setAttribute(k, v) { this.attrs[k] = v; }, getAttribute(k) { return this.attrs[k]; },
    appendChild(h) { this.hijos.push(h); return h; },
    getBoundingClientRect: () => ({left: 0, top: 0}),
    querySelectorAll() { return this.hijos.filter((h) => h.dataset); },
  };
}
const cuenta = (el) => Object.values(el.oy).reduce((n, l) => n + l.length, 0);

function montar({activo = () => true, factor = 0.5} = {}) {
  const ventana = elemento();
  const doc = {createElement: () => elemento(), addEventListener() {}, removeEventListener() {}};
  const lienzo = elemento();
  lienzo.ownerDocument = doc;
  const hijo = elemento(); hijo.dataset = {indice: '1'}; hijo.salidas = 0;
  hijo.dispatchEvent = (e) => { if (e.type === 'pointerout') hijo.salidas++; };
  lienzo.hijos.push(hijo);
  const marco = elemento(), boton = elemento(), panel = elemento(), anuncio = elemento();
  boton.setAttribute('aria-pressed', 'false');
  const tabla = crearDesplazamiento();
  const est = {escalaGui: 3, escena: ESCENA};
  enlazarEntrada({lienzo, escena: () => ESCENA, tabla, escalaGui: () => est.escalaGui, factor: () => factor, activo, alCambiar() {}});
  const llegan = [];
  for (const t of ['click', 'pointerover', 'pointerout']) lienzo.addEventListener(t, () => llegan.push(t));
  const ins = enlazarInspector({lienzo, marco, ventana, boton, panel, anuncio, escena: () => est.escena, escalaGui: () => est.escalaGui, factor: () => factor, pantalla: () => PANTALLA, activo});
  const emitir = (el, tipo, ev = {}) => {
    const e = {type: tipo, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, stopPropagation() { this.parado = true; }, ...ev};
    const l = el.oy[tipo] ?? [];
    for (const {f} of l.filter((o) => o.captura)) f(e);
    if (!e.parado) for (const {f} of l.filter((o) => !o.captura)) f(e);
    return e;
  };
  return {lienzo, ventana, boton, panel, anuncio, marco, ins, emitir, llegan, tabla, est, hijo};
}

test('apagado: ni el lienzo ni la ventana tienen listeners del inspector; el botón sí', () => {
  const m = montar();
  assert.equal(m.ventana.oy.keydown?.length ?? 0, 0);
  assert.equal(m.lienzo.oy.click.length, 2); // el de entrada (captura) y el de la prueba
  assert.equal(m.boton.oy.click.length, 1);
});

test('conmutar alterna aria-pressed', () => {
  const m = montar();
  m.ins.conmutar(); assert.equal(m.boton.getAttribute('aria-pressed'), 'true');
  m.ins.conmutar(); assert.equal(m.boton.getAttribute('aria-pressed'), 'false');
});

test('encendido frena click, pointerover y pointerout, pero no la rueda ni el puntero', () => {
  const m = montar();
  m.ins.conmutar();
  for (const t of ['click', 'pointerover', 'pointerout']) m.emitir(m.lienzo, t, {clientX: 67.5, clientY: 87});
  assert.deepEqual(m.llegan, []);
  m.emitir(m.lienzo, 'wheel', {clientX: 67.5, clientY: 87, deltaY: 100});
  assert.equal(m.tabla.get(ESCENA.scrolls[0].id), 16);
  assert.equal(m.lienzo.oy.pointerdown.length, 1);
});

test('clic fija la inspección: panel, anuncio y resaltado', () => {
  const m = montar();
  m.ins.conmutar();
  m.emitir(m.lienzo, 'click', {clientX: 67.5, clientY: 87});
  assert.match(m.panel.textContent, /Pulsable: sí → botón 0/);
  assert.notEqual(m.anuncio.textContent, '');
  const [caja, recorte] = m.marco.hijos;
  assert.equal(caja.style.left, '22.5px');
  assert.equal(caja.style.pointerEvents, 'none');
  assert.equal(recorte.style.pointerEvents, 'none');
  m.anuncio.textContent = 'x';
  m.est.escalaGui = 4; m.ins.recolocar();
  assert.equal(caja.style.left, '30px');
  assert.equal(m.anuncio.textContent, 'x'); // recolocar no anuncia
});

test('el clic que termina un arrastre se ignora', () => {
  const m = montar();
  m.ins.conmutar();
  m.emitir(m.lienzo, 'click', {clientX: 67.5, clientY: 87, defaultPrevented: true});
  assert.equal(m.panel.textContent, '');
  assert.equal(m.anuncio.textContent, '');
});

test('Esc con el modo activo lo apaga con preventDefault; apagado no hay listener', () => {
  const m = montar();
  m.ins.conmutar();
  m.emitir(m.lienzo, 'click', {clientX: 67.5, clientY: 87});
  const e = m.emitir(m.ventana, 'keydown', {key: 'Escape'});
  assert.equal(e.defaultPrevented, true);
  assert.equal(m.ins.encendido(), false);
  assert.equal(m.marco.hijos[0].hidden, true);
  assert.equal(cuenta(m.ventana), 0);
});

test('con activo() falso Esc no se intercepta y el modo se apaga', () => {
  let a = true;
  const m = montar({activo: () => a});
  m.ins.conmutar();
  a = false;
  const e = m.emitir(m.ventana, 'keydown', {key: 'Escape'});
  assert.equal(e.defaultPrevented, false);
  assert.equal(m.ins.encendido(), false);
});

test('al apagar se despacha pointerout sobre cada botón', () => {
  const m = montar();
  m.ins.conmutar(); m.ins.apagar();
  assert.equal(m.hijo.salidas, 1);
});

test('si la escena cambia, recolocar reinspecciona el punto sin anunciar; sin escena oculta el resaltado', () => {
  const m = montar();
  m.ins.conmutar();
  m.emitir(m.lienzo, 'click', {clientX: 67.5, clientY: 87});
  const caja = m.marco.hijos[0];
  m.anuncio.textContent = 'x';
  m.est.escena = escenaDe({
    archivo: 'scroll_form.json', origenes: ['rp:ui/scroll_form.json'], ref: 'scroll_form.lista', pantalla: PANTALLA,
    form: {titulo: 't', cuerpo: '', botones: [{texto: 'Solo'}]},
  });
  m.panel.textContent = 'viejo';
  m.ins.recolocar();
  assert.notEqual(m.panel.textContent, 'viejo');
  assert.equal(m.anuncio.textContent, 'x');
  m.est.escena = undefined; m.ins.recolocar();
  assert.equal(caja.hidden, true);
});
