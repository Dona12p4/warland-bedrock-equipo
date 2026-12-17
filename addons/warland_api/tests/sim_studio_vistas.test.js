import assert from 'node:assert/strict';
import {readdirSync, readFileSync} from 'node:fs';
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
}

const json = (cuerpo, status = 200) => ({status, json: async () => cuerpo});

test('Animaciones carga bajo demanda y conserva solo los diagnósticos de la selección vigente', async (t) => {
  const dom = new Nodo('document');
  dom.createElement = (tag) => new Nodo(tag);
  dom.getElementById = (id) => dom.buscar((n) => n.id === id)[0];
  for (const id of ['vista_menus', 'vista_animaciones', 'pestana_menus', 'pestana_animaciones', 'studio_anim_error']) {
    const n = new Nodo('div');
    n.id = id;
    n.hidden = id === 'vista_animaciones' || id === 'studio_anim_error';
    dom.append(n);
  }
  const eventos = [];
  dom.addEventListener('studio:visibilidad', (e) => eventos.push(e.detail.activa));
  const solicitudes = [];
  const avisosPublicados = [];
  dom.addEventListener('studio:avisos', (e) => avisosPublicados.push(e.detail.avisos));
  const {paqueteMinimo} = await import(pathToFileURL(resolve('tests/helpers/paquetes_animacion.mjs')).href);
  const paquete = paqueteMinimo({sonidos: {s: {archivos: ['sounds/s.ogg'], duraciones_s: [0.5]}}});
  const escenario = {
    nombre: 'escena', conScript: true, origen: 'prueba', script: {observa: ['j1']},
    animacion: {criatura: {id: 'ns:tercera'}, eventos: [{tick: 2, tipo: 'sonido', id: 's'}]},
  };
  let sonidosIniciados = 0;
  let sonidosDetenidos = 0;
  const cuadros = new Map();
  let cuadro = 0;
  let resolverLista;
  let resolverPrimera;
  let resolverTercera;
  let resolverReintento;
  let reintentoCorrecto = false;
  const resultadoScript = {
    marcas: [],
    jugadores: [{id: 'j1', nombre: 'Ana', entra_tick: 0, dimension: 'minecraft:overworld'}],
    avisos: ['aviso del script'],
    errores: ['detalle completo de script'],
  };
  const reemplazos = {
    document: dom,
    window: {AudioContext: class {
      state = 'running';
      currentTime = 0;
      async resume() {}
      async decodeAudioData() { return {}; }
      createBufferSource() {
        return {
          connect() {},
          start() { sonidosIniciados += 1; },
          stop() { sonidosDetenidos += 1; },
        };
      }
    }},
    CustomEvent: class extends Event {
      constructor(tipo, {detail}) { super(tipo); this.detail = detail; }
    },
    requestAnimationFrame: (f) => { cuadros.set(++cuadro, f); return cuadro; },
    cancelAnimationFrame: (id) => cuadros.delete(id),
    fetch: async (ruta, opciones) => {
      solicitudes.push({ruta, opciones});
      if (ruta.endsWith('/criaturas')) return new Promise((res) => { resolverLista = res; });
      if (ruta.endsWith('/escenarios')) return json({escenarios: [escenario]});
      if (ruta.endsWith('/script')) {
        if (JSON.parse(opciones.body).forzar && !reintentoCorrecto) return new Promise((res) => { resolverReintento = res; });
        return json({...resultadoScript, errores: reintentoCorrecto ? [] : resultadoScript.errores});
      }
      if (ruta.includes('/sonido?')) return {ok: true, arrayBuffer: async () => new ArrayBuffer(0)};
      if (ruta.includes('id=ns%3Atercera')) {
        if (!resolverTercera) return new Promise((res) => { resolverTercera = res; });
        return json(paquete);
      }
      if (ruta.includes('id=ns%3Aprimera')) return new Promise((res) => { resolverPrimera = res; });
      return json({error: 'error completo <b>del servidor</b>'}, 503);
    },
  };
  const previos = Object.fromEntries(Object.keys(reemplazos).map((k) => [k, globalThis[k]]));
  Object.assign(globalThis, reemplazos);
  t.after(() => Object.assign(globalThis, previos));

  await import(pathToFileURL(resolve('tools/simulador/web/animaciones.js')).href);
  const $ = dom.getElementById;
  const emitir = (tipo, detail) => dom.dispatchEvent(new CustomEvent(tipo, {detail}));
  const valor = (id) => `ns:${id}\0pack`;
  assert.deepEqual(solicitudes, []);
  assert.equal($('pestana_menus').tabIndex, 0);
  assert.equal($('pestana_animaciones').tabIndex, -1);
  assert.equal($('pestana_menus').teclado('ArrowRight'), true);
  assert.equal(dom.activeElement, $('pestana_animaciones'));
  assert.equal($('pestana_animaciones').tabIndex, 0);
  assert.equal($('pestana_menus').tabIndex, -1);
  assert.equal($('vista_animaciones').hidden, false);
  assert.deepEqual(eventos, [true]);
  for (const id of ['anim_desfases', 'anim_aplicados', 'anim_lineas']) assert.equal($(id).padre.id, 'anim_centro');
  assert.equal($('anim_marcas').padre.id, 'anim_der');

  emitir('studio:criatura', {valor: valor('primera')});
  await Promise.resolve();
  resolverLista(json({grupos: [{addon: 'prueba', criaturas: ['primera', 'segunda', 'tercera'].map((id) => ({
    id: `ns:${id}`, pack: 'pack', geometria: true,
  }))}]}));
  await setImmediate();
  assert.ok(resolverPrimera);
  emitir('studio:criatura', {valor: valor('segunda')});
  resolverPrimera(json({error: 'primera falló'}, 404));
  await setImmediate();
  assert.equal($('anim_criatura').value, valor('segunda'));
  assert.equal($('studio_anim_error').hidden, false);
  assert.ok($('studio_anim_error').hijos.some((li) => li.textContent.includes('error completo <b>del servidor</b>')));
  assert.ok(!$('studio_anim_error').hijos.some((li) => li.textContent.includes('primera falló')));
  assert.ok(!avisosPublicados.at(-1).some((aviso) => aviso.includes('error completo')));
  assert.equal(solicitudes.filter((s) => s.opciones?.method === 'POST').length, 0);

  assert.equal(cuadros.size, 1);
  emitir('studio:visibilidad', {activa: false});
  assert.equal(cuadros.size, 0);
  assert.equal($('studio_anim_error').hidden, false);
  emitir('studio:visibilidad', {activa: true});
  assert.equal(cuadros.size, 1);
  assert.equal($('anim_criatura').value, valor('segunda'));
  assert.equal($('pestana_animaciones').teclado('ArrowLeft'), true);
  assert.equal(dom.activeElement, $('pestana_menus'));
  assert.equal($('vista_menus').hidden, false);
  assert.equal(cuadros.size, 0);

  emitir('studio:visibilidad', {activa: false});
  $('pestana_animaciones').clic();
  assert.equal(cuadros.size, 0);
  emitir('studio:visibilidad', {activa: true});
  const elegirEscena = () => {
    $('anim_escenario').value = 'escena';
    $('anim_escenario').dispatchEvent(new Event('change'));
  };
  elegirEscena();
  await setImmediate();
  emitir('studio:visibilidad', {activa: false});
  resolverTercera(json(paquete));
  await setImmediate();
  assert.equal(solicitudes.filter((s) => s.opciones?.method === 'POST').length, 0);
  emitir('studio:visibilidad', {activa: true});
  elegirEscena();
  await setImmediate();
  assert.equal($('anim_criatura').value, valor('tercera'));
  assert.equal(solicitudes.filter((s) => s.opciones?.method === 'POST').length, 1);
  assert.ok($('studio_anim_error').hijos.some((li) => li.textContent.includes('detalle completo de script')));

  assert.ok($('anim_avisos').hijos.some((li) => li.textContent === 'aviso del script'));
  assert.deepEqual(avisosPublicados.at(-1).filter((a) => a.includes('script')), ['aviso del script']);
  assert.ok(!$('studio_anim_error').hijos.some((li) => li.textContent.includes('servidor')));
  const campos = $('anim_supuestos').buscar((n) => n.tagName === 'label');
  const mezcla = campos.find((n) => n.textContent.startsWith('blend'));
  assert.deepEqual(mezcla.hijos.filter((h) => h instanceof Nodo).map((h) => h.textContent), ['lineal']);
  const fps = campos.find((n) => n.textContent.startsWith('fps')).querySelectorAll('input')[0];
  fps.value = '0';
  fps.dispatchEvent(new Event('change'));
  assert.ok(avisosPublicados.at(-1).some((aviso) => aviso.includes('supuesto fps')));
  assert.ok(!$('studio_anim_error').hijos.some((li) => li.textContent.includes('supuesto fps')));
  const corregido = $('anim_supuestos').buscar((n) => n.tagName === 'label' && n.textContent.startsWith('fps'))[0].querySelectorAll('input')[0];
  corregido.value = '30';
  corregido.dispatchEvent(new Event('change'));
  assert.ok(!avisosPublicados.at(-1).some((aviso) => aviso.includes('supuesto fps')));

  const duracion = $('anim_ticks');
  duracion.value = '0';
  duracion.dispatchEvent(new Event('change'));
  assert.ok(avisosPublicados.at(-1).some((aviso) => aviso.includes('hastaTick')));
  duracion.value = '100';
  duracion.dispatchEvent(new Event('change'));
  assert.ok(!avisosPublicados.at(-1).some((aviso) => aviso.includes('hastaTick')));

  $('anim_recargar_script').clic();
  assert.equal($('studio_anim_error').hidden, true);
  assert.deepEqual($('studio_anim_error').hijos, []);
  await setImmediate();
  resolverReintento(json(resultadoScript));
  await setImmediate();
  assert.equal($('studio_anim_error').hijos.length, 1, 'el mismo error vuelve a aparecer en el mismo escenario');
  reintentoCorrecto = true;
  $('anim_recargar_script').clic();
  await setImmediate();
  assert.equal($('studio_anim_error').hidden, true);

  $('anim_jugar').clic();
  await setImmediate();
  assert.equal($('anim_jugar').textContent, 'Pausa');
  assert.equal(sonidosIniciados, 1, JSON.stringify({solicitudes, errores: $("studio_anim_error").hijos.map((li) => li.textContent)}));
  emitir('studio:visibilidad', {activa: false});
  assert.equal($('anim_jugar').textContent, 'Reproducir');
  assert.equal(sonidosDetenidos, 1);
  assert.equal(cuadros.size, 0);
  emitir('studio:visibilidad', {activa: true});
  assert.equal(solicitudes.filter((s) => s.opciones?.method === 'POST').length, 3);
  assert.equal($('anim_escenario').value, 'escena');
  reintentoCorrecto = false;
  $('anim_recargar_script').clic();
  await setImmediate();
  $('anim_escenario').value = '';
  $('anim_escenario').dispatchEvent(new Event('change'));
  resolverReintento(json({error: 'respuesta tardía'}, 500));
  await setImmediate();
  assert.equal($('studio_anim_error').hidden, true);
  assert.deepEqual($('studio_anim_error').hijos, []);
  assert.ok(!avisosPublicados.at(-1).includes('aviso del script'));
  $('anim_escenario').value = 'escenario ausente';
  $('anim_escenario').dispatchEvent(new Event('change'));
  await setImmediate();
  assert.match($('studio_anim_error').hijos[0].textContent, /escenario ausente/);
  emitir('studio:criatura', {valor: ''});
  assert.equal($('studio_anim_error').hidden, true);
  assert.deepEqual($('studio_anim_error').hijos, []);
  await setImmediate();
});

test('las vistas del Studio construyen nodos seguros y conservan los controles del simulador', () => {
  const fuente = (nombre) => readFileSync(`tools/simulador/web/${nombre}`, 'utf8');
  const app = fuente('app.js');
  for (const archivo of readdirSync('tools/simulador/web').filter((nombre) => nombre.endsWith('.js'))) {
    assert.doesNotMatch(fuente(archivo), /\b(?:innerHTML|outerHTML|cssText|insertAdjacentHTML)\b/, archivo);
  }
  assert.match(app, /addEventListener\('studio:visibilidad'/);
  for (const id of ['escenario', 'crear_relleno', 'preset', 'escala', 'modo']) assert.ok(app.includes(`$('${id}')`));
});
