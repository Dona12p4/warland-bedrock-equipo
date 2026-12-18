// Recorridos, Task 5: grabadora de la página con DOM, URL y storage simulados.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const crearOrig = URL.createObjectURL, revocarOrig = URL.revokeObjectURL;
test.after(() => { URL.createObjectURL = crearOrig; URL.revokeObjectURL = revocarOrig; });

const imp = (f) => import(pathToFileURL(path.resolve(f)).href);
const {crearGrabadora, enlazarGrabacion, cablearGrabacion} = await imp('tools/simulador/web/recorrido_pagina.js');
const {parsearRecorrido, MAX_PASOS} = await imp('tools/simulador/recorrido/formato.js');

function nodo() {
  return {hijos: [], attrs: {}, textContent: '', oy: {},
    appendChild(h) { this.hijos.push(h); h.padre = this; return h; },
    remove() { this.padre.hijos = this.padre.hijos.filter((x) => x !== this); },
    setAttribute(k, v) { this.attrs[k] = v; },
    addEventListener(t, f) { (this.oy[t] ??= []).push(f); }, removeEventListener(t, f) { this.oy[t] = (this.oy[t] ?? []).filter((g) => g !== f); }};
}
function montar(opts = {}) {
  let t = 0, ms = 0, esc = 'lista_larga';
  const cont = {tick: () => t, ms: () => ms};
  const g = crearGrabadora({tick: () => t, escenario: () => esc, pantalla: () => ({preset: 'pc-1080p', escalaGui: 3}), reloj: () => ms});
  const urls = [], revocadas = [], mem = new Map();
  globalThis.URL.createObjectURL = (b) => { urls.push(b); return `blob:${urls.length}`; };
  globalThis.URL.revokeObjectURL = (u) => revocadas.push(u);
  const boton = nodo(), anuncio = nodo(), descarga = nodo(), cambios = [];
  let recargas = 0;
  const storage = {getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: (k) => mem.delete(k)};
  const e = enlazarGrabacion({boton, anuncio, descarga, doc: {createElement: nodo}, storage, escenario: () => (opts.sinEscenario ? undefined : esc), recargar: () => recargas++, grabadora: g, alCambiar: (v) => cambios.push(v), antesDeArmar: opts.antesDeArmar});
  return {g, e, boton, anuncio, descarga, urls, revocadas, mem, cambios, storage, recargas: () => recargas, set: (a, b) => { t = a; if (b !== undefined) ms = b; }, cont};
}
const CERRAR = {tipo: 'cerrar'};

test('grabadora: inactiva no guarda; guarda tick y ms enteros; aviso no es paso', () => {
  const m = montar();
  assert.deepEqual(m.g.registrar(CERRAR), {ok: false, motivo: 'inactiva'});
  m.g.iniciar();
  m.g.registrar({tipo: 'clic', x: 1, y: 2, objetivo: null});
  m.set(12, 812.4);
  m.g.registrar({tipo: 'cerrar'});
  assert.deepEqual(m.g.registrar({tipo: 'aviso', motivo: 'arrastre_cancelado'}), {ok: true, aviso: 'arrastre_cancelado'});
  const r = m.g.parar('manual');
  assert.equal(m.g.cantidad(), 2);
  assert.deepEqual(r.recorrido.pasos, [{tipo: 'clic', tick: 0, x: 1, y: 2, objetivo: null, ms: 0}, {tipo: 'cerrar', tick: 12, ms: 812}]);
  assert.ok(parsearRecorrido(r.texto).ok);
  assert.equal(m.g.registrar(CERRAR).motivo, 'inactiva');
});

test('grabadora: límites de pasos, ticks y bytes conservan lo válido', () => {
  let m = montar(); m.g.iniciar();
  for (let i = 0; i < MAX_PASOS; i++) assert.ok(m.g.registrar(CERRAR).ok);
  assert.deepEqual(m.g.registrar(CERRAR), {ok: false, motivo: 'limite_pasos'});
  assert.ok(m.g.activa());
  assert.equal(parsearRecorrido(m.g.parar('limite_pasos').texto).recorrido.pasos.length, 5000);
  m = montar(); m.g.iniciar(); m.set(72001);
  assert.deepEqual(m.g.registrar(CERRAR), {ok: false, motivo: 'limite_ticks'});
  assert.equal(m.g.cantidad(), 0);
  m = montar(); m.g.iniciar();
  let r;
  do { r = m.g.registrar({tipo: 'tecla', nombre: 'n'.repeat(32), scroll: 's'.repeat(512)}); } while (r.ok);
  assert.equal(r.motivo, 'limite_bytes');
  assert.ok(m.g.cantidad() < MAX_PASOS);
  assert.ok(parsearRecorrido(m.g.parar('limite_bytes').texto).ok);
});

test('enlace: armar, reanudar, descarga, revocación y avisos', () => {
  const m = montar();
  m.e.armar();
  assert.equal(m.mem.get('wl_grabar'), 'lista_larga'); assert.equal(m.recargas(), 1);
  m.e.reanudar();
  assert.equal(m.mem.has('wl_grabar'), false); assert.equal(m.boton.attrs['aria-pressed'], 'true'); assert.ok(m.e.grabando());
  m.e.registrar({tipo: 'aviso', motivo: 'arrastre_huerfano'});
  assert.equal(m.anuncio.textContent, 'Arrastre sin soltar: no se graba.'); assert.ok(m.e.grabando());
  m.e.registrar(CERRAR);
  m.boton.oy.click[0]();
  assert.equal(m.boton.attrs['aria-pressed'], 'false');
  assert.equal(m.anuncio.textContent, 'Grabación detenida: 1 pasos.');
  const a = m.descarga.hijos[0];
  assert.equal(a.download, 'recorrido-lista_larga.json'); assert.equal(a.href, 'blob:1');
  assert.equal(a.textContent, 'Descargar recorrido (1 pasos)'); assert.equal(m.urls[0].type, 'application/json');
  m.mem.set('wl_grabar', 'lista_larga'); m.e.reanudar(); m.e.parar('vista');
  assert.deepEqual(m.revocadas, ['blob:1']); assert.equal(m.descarga.hijos.length, 1);
  assert.equal(m.anuncio.textContent, 'Grabación detenida: cambió la vista.');
  const n = m.anuncio.textContent; m.e.parar('scriptevent'); assert.equal(m.anuncio.textContent, n); // inactiva: nada
  m.mem.set('wl_grabar', 'otro'); m.e.reanudar(); assert.equal(m.mem.has('wl_grabar'), false); assert.ok(!m.e.grabando());
  m.boton.oy.click[0](); assert.equal(m.recargas(), 2); // inactivo: arma
  assert.deepEqual(m.cambios, [true, false, true, false]);
});

test('enlace: el límite detiene la grabación con aviso y enlace', () => {
  const m = montar(); m.mem.set('wl_grabar', 'lista_larga'); m.e.reanudar();
  m.set(72001);
  assert.equal(m.e.registrar(CERRAR).ok, false);
  assert.ok(!m.e.grabando()); assert.equal(m.boton.attrs['aria-pressed'], 'false');
  assert.equal(m.anuncio.textContent, 'Grabación detenida: se alcanzó el límite de 72000 ticks.');
  assert.equal(m.descarga.hijos.length, 1);
});

test('enlace: antesDeArmar corre solo al armar, desenlazar quita el clic y parar con rechazo no ofrece descarga', () => {
  let antes = 0;
  const m = montar({antesDeArmar: () => antes++});
  m.boton.oy.click[0]();
  assert.equal(antes, 1); assert.equal(m.recargas(), 1);
  m.e.desenlazar();
  assert.equal(m.boton.oy.click.length, 0);
  // Rechazo: un recorrido que no valida (tick fuera de rango) no genera descarga.
  const n = montar();
  n.mem.set('wl_grabar', 'lista_larga'); n.e.reanudar();
  n.set(72001);
  n.g.registrar = () => ({ok: true}); // fuerza un paso fuera de rango sin pasar por el límite
  n.g.parar = (motivo) => ({recorrido: {version: 1, escenario: 'lista_larga', pantalla: {preset: 'pc-1080p', escalaGui: 3}, pasos: [{tipo: 'cerrar', tick: 72001}]}, texto: '{}', pasos: 1, motivo});
  n.g.activa = () => true;
  n.e.parar('manual');
  assert.match(n.anuncio.textContent, /^No se puede descargar el recorrido: /);
  assert.equal(n.descarga.hijos.length, 0);
});

test('cableado: pulsar y cerrar se graban, los demás puntos paran con su motivo y Reiniciar no recarga grabando', () => {
  const m = montar(); let apagado = 0;
  const c = cablearGrabacion({grabacion: m.e, inspector: {apagar: () => apagado++}, nombreEscenario: () => 'lista_larga'});
  c.alScriptevent(); c.alReiniciar(); // sin grabación: nada
  assert.equal(m.anuncio.textContent, ''); assert.equal(c.alReiniciar(), true);
  const empezar = () => { m.mem.set('wl_grabar', 'lista_larga'); m.e.reanudar(); };
  empezar(); c.alResponder(2); c.alCerrar();
  assert.deepEqual(m.g.parar('x').recorrido.pasos.map((p) => [p.tipo, p.indice]), [['pulsar', 2], ['cerrar', undefined]]);
  for (const [fn, motivo] of [['alScriptevent', 'scriptevent'], ['alPropiedades', 'propiedades'], ['alVista', 'vista'], ['alPantalla', 'pantalla']]) {
    empezar(); c[fn]();
    assert.ok(!m.e.grabando()); assert.match(m.anuncio.textContent, /^Grabación detenida: /); assert.equal(m.anuncio.textContent, {
      scriptevent: 'Grabación detenida: se disparó un scriptevent (no se graba en v1).', propiedades: 'Grabación detenida: se aplicaron propiedades de jugador o mundo.',
      vista: 'Grabación detenida: cambió la vista.', pantalla: 'Grabación detenida: cambió la pantalla o la escala GUI.'}[motivo]);
  }
  empezar(); const recargas = m.recargas();
  assert.equal(c.alReiniciar(), false); assert.ok(!m.e.grabando()); assert.equal(m.recargas(), recargas); assert.equal(m.descarga.hijos.length, 1);
  empezar(); c.alInspector(true); assert.ok(!m.e.grabando()); assert.equal(m.anuncio.textContent.startsWith('Grabación detenida: '), true);
  c.antesDeArmar(); assert.equal(apagado, 1);
  const v = montar({sinEscenario: true, antesDeArmar: () => apagado++}); v.boton.oy.click[0](); assert.equal(v.recargas(), 0); assert.equal(apagado, 1); // sin escenario cargado no arma
});

test('marca: consumir la borra al instante; un arranque fallido no reanuda ni la deja; grabando el botón se habilita', () => {
  const m = montar(); m.boton.disabled = true;
  m.mem.set('wl_grabar', 'lista_larga');
  const v = m.e.consumir();
  assert.equal(v, 'lista_larga'); assert.equal(m.mem.has('wl_grabar'), false); assert.ok(!m.e.grabando()); // arranque fallido: no se llama a reanudar
  m.e.reanudar(v);
  assert.ok(m.e.grabando()); assert.equal(m.boton.disabled, false); assert.equal(m.mem.has('wl_grabar'), false);
  assert.equal(montar().e.consumir(), null);
});

test('index.html y app.js: #grabar, #anuncio_recorrido y la guardia', () => {
  const html = fs.readFileSync('tools/simulador/web/index.html', 'utf8');
  assert.match(html, /<button id="grabar" type="button" aria-pressed="false"/);
  assert.match(html, /<div id="anuncio_recorrido" aria-live="polite"><\/div>/);
  assert.doesNotMatch(fs.readFileSync('tools/simulador/web/app.js', 'utf8'), /innerHTML|outerHTML|insertAdjacent|cssText|node:/);
});

test('guardia web', () => {
  assert.doesNotMatch(fs.readFileSync('tools/simulador/web/recorrido_pagina.js', 'utf8'), /innerHTML|outerHTML|insertAdjacentHTML|cssText|node:/);
});
