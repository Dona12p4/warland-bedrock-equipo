// Perfilado T5: interfaz de la exportación (botón Cancelar, textos de fase) con el DOM falso de sim_studio_vistas.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {setImmediate} from 'node:timers/promises';
import test from 'node:test';

class Nodo extends EventTarget {
  hijos = [];
  hidden = false;
  value = '';
  style = {};
  textContent = '';
  constructor(tag) { super(); this.tagName = tag; }
  setAttribute(k, v) { this[k] = v === '' && ['hidden', 'disabled'].includes(k) ? true : v; }
  append(...hijos) {
    for (const h of hijos) {
      if (h instanceof Nodo) h.padre = this;
      this.hijos.push(h);
    }
  }
  get firstChild() { return this.hijos[0]; }
  removeChild(h) { this.hijos.splice(this.hijos.indexOf(h), 1); }
  buscar(f) {
    return this.hijos.filter((h) => h instanceof Nodo).flatMap((h) => [...(f(h) ? [h] : []), ...h.buscar(f)]);
  }
  querySelectorAll(tag) { return this.buscar((h) => h.tagName === tag); }
  getContext() { return {clearRect() {}}; }
  focus() { this.padre.activeElement = this; }
  teclado(tecla) {
    const e = new Event('keydown', {cancelable: true});
    e.key = tecla;
    this.dispatchEvent(e);
    return e.defaultPrevented;
  }
  clic() { this.dispatchEvent(new Event('click')); }
  desplazamientos = 0;
  scrollIntoView() { this.desplazamientos += 1; }
}

const json = (cuerpo, status = 200) => ({status, json: async () => cuerpo});

test('exportación: Cancelar oculto/visible/deshabilitado, texto por fase y un solo POST de cancelar', async (t) => {
  const dom = new Nodo('document');
  dom.createElement = (tag) => new Nodo(tag);
  dom.getElementById = (id) => dom.buscar((n) => n.id === id)[0];
  for (const id of ['vista_menus', 'vista_animaciones', 'pestana_menus', 'pestana_animaciones', 'studio_anim_error']) {
    const n = new Nodo('div');
    n.id = id;
    n.hidden = id === 'vista_animaciones' || id === 'studio_anim_error';
    dom.append(n);
  }
  const {paqueteMinimo} = await import(pathToFileURL(resolve('tests/helpers/paquetes_animacion.mjs')).href);
  const paquete = paqueteMinimo({});
  const escenario = {nombre: 'escena', conScript: false, origen: 'prueba', animacion: {criatura: {id: 'ns:tercera'}, eventos: []}};
  let resolverVideo;
  let progreso = {activo: true, fase: 'simulacion', hechos: null, total: null};
  const cancelaciones = [];
  const ticks = [];
  const reemplazos = {
    document: dom,
    window: {},
    CustomEvent: class extends Event { constructor(tipo, {detail}) { super(tipo); this.detail = detail; } },
    requestAnimationFrame: () => 1,
    cancelAnimationFrame() {},
    setInterval: (f) => { ticks.push(f); return ticks.length; },
    clearInterval: () => {},
    fetch: async (ruta, opciones) => {
      if (ruta.endsWith('/video/progreso')) return json(progreso);
      if (ruta.endsWith('/video/cancelar')) { cancelaciones.push(opciones.body); return json({cancelado: true}); }
      if (ruta.endsWith('/video')) return new Promise((res) => { resolverVideo = res; });
      if (ruta.endsWith('/criaturas')) return json({grupos: [{addon: 'prueba', criaturas: [{id: 'ns:tercera', pack: 'pack', geometria: true}]}]});
      if (ruta.endsWith('/escenarios')) return json({escenarios: [escenario]});
      return json(paquete);
    },
  };
  const previos = Object.fromEntries(Object.keys(reemplazos).map((k) => [k, globalThis[k]]));
  Object.assign(globalThis, reemplazos);
  t.after(() => Object.assign(globalThis, previos));
  await import(pathToFileURL(resolve('tools/simulador/web/animaciones.js')).href);
  const $ = dom.getElementById;
  $('pestana_animaciones').clic();
  await setImmediate();
  dom.dispatchEvent(Object.assign(new Event('studio:criatura'), {detail: {valor: 'ns:tercera\0pack'}}));
  await setImmediate();
  $('anim_escenario').value = 'escena';
  $('anim_escenario').dispatchEvent(new Event('change'));
  await setImmediate();
  const cancelar = $('anim_exportar_cancelar');
  const texto = () => $('anim_exportado').hijos[0]?.textContent;
  assert.equal(cancelar.hidden, true, 'inactivo: oculto');

  $('anim_exportar').clic();
  assert.equal(cancelar.hidden, false, 'exportando: visible');
  assert.equal(cancelar.disabled, false);
  assert.match(texto(), /Generando vídeo de escena/);
  assert.match(texto(), /la cancelación se aplica al terminar la simulación/);
  await ticks.at(-1)(); await setImmediate();
  assert.match(texto(), /Simulando vídeo de escena/);
  assert.match(texto(), /la cancelación se aplica al terminar la simulación/);
  progreso = {activo: true, fase: 'audio', hechos: 0, total: 4};
  await ticks.at(-1)(); await setImmediate();
  assert.match(texto(), /Preparando el audio vídeo de escena \(0\/4\)/);
  assert.doesNotMatch(texto(), /se aplica al terminar/);
  progreso = {activo: true, fase: 'codificacion', hechos: 3, total: 10};
  await ticks.at(-1)(); await setImmediate();
  assert.match(texto(), /Codificando vídeo de escena \(3\/10\)/);
  assert.equal(cancelar.hidden, false, 'el repintado no oculta el botón');

  cancelar.clic();
  if (!cancelar.disabled) cancelar.clic(); // el navegador real no entrega clics a un botón deshabilitado
  await setImmediate();
  assert.equal(cancelaciones.length, 1, 'el segundo clic llega con el botón deshabilitado y no pide otra vez');
  assert.equal(cancelar.disabled, true);
  await ticks.at(-1)(); await setImmediate();
  assert.equal(cancelar.disabled, true, 'el repintado conserva el estado cancelando');

  resolverVideo(json({error: 'exportación cancelada'}, 410));
  await setImmediate();
  assert.equal(cancelar.hidden, true, '410: oculto');
  assert.equal($('anim_exportado').hijos[0].textContent, 'Exportación cancelada');

  $('anim_exportar').clic();
  assert.equal(cancelar.hidden, false);
  assert.equal(cancelar.disabled, false, 'otra exportación reinicia el estado de cancelar');
  resolverVideo(json({error: 'x'}, 409));
  await setImmediate();
  assert.equal(cancelar.hidden, true, 'error: oculto');
});
