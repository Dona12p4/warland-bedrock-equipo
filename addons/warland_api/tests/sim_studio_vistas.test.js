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
  desplazamientos = 0;
  scrollIntoView() { this.desplazamientos += 1; }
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
    animacion: {criatura: {id: 'ns:tercera'}, eventos: [{tick: 2, tipo: 'sonido', id: 's'}, {tick: 4, tipo: 'camara', plano: 'plano_a'}]},
  };
  let sonidosIniciados = 0;
  let sonidosDetenidos = 0;
  const cuadros = new Map();
  let cuadro = 0;
  let resolverLista;
  let resolverPrimera;
  let resolverTercera;
  let resolverReintento;
  let resolverVideo;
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
      if (ruta.endsWith('/video')) return new Promise((res) => { resolverVideo = res; });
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
  assert.deepEqual($('anim_calidad').querySelectorAll('option').map((o) => o.value), ['basica', 'juego']);
  assert.deepEqual($('anim_luz').querySelectorAll('option').map((o) => o.value), ['escenario', 'dia', 'noche', 'cueva']);
  assert.equal($('anim_luz').padre.hidden, true, 'la luz solo se ofrece con calidad juego');
  $('anim_calidad').value = 'juego';
  $('anim_calidad').dispatchEvent(new Event('change'));
  assert.equal($('anim_luz').padre.hidden, false);
  $('anim_calidad').value = 'basica';
  $('anim_calidad').dispatchEvent(new Event('change'));
  assert.equal($('anim_luz').padre.hidden, true);
  assert.equal($('anim_exportar').textContent, 'Exportar vídeo');
  assert.equal($('anim_exportar').disabled, true, 'sin escenario no se exporta');
  assert.equal($('anim_exportar_sin').hidden, false, 'una línea explica por qué');
  assert.match($('anim_exportar_nota').textContent, /con la calidad elegida \(y la luz, en calidad juego\); no incluye los cambios hechos en la pestaña/);
  assert.equal($('anim_exportar').padre.hijos.includes($('anim_jugar')), true, 'el botón va en la fila de Reproducir');

  emitir('studio:criatura', {valor: valor('primera')});
  await Promise.resolve();
  resolverLista(json({grupos: [{addon: 'prueba', criaturas: ['primera', 'segunda', 'tercera'].map((id) => ({
    id: `ns:${id}`, pack: 'pack', geometria: true,
  }))}]}));
  await setImmediate();
  // Sin criatura cargada: botones apagados y una línea de estado en cada sección vacía.
  for (const id of ['anim_jugar', 'anim_golpe', 'anim_limpiar']) assert.equal($(id).disabled, true, `${id} sin criatura`);
  assert.equal($('anim_animacion').hijos[0].textContent, '(ninguna)');
  for (const id of ['anim_avisos', 'anim_desfases', 'anim_aplicados']) assert.equal($(id).hijos[0]?.tagName, 'li', id);
  for (const id of ['anim_supuestos', 'anim_propiedades', 'anim_marcas']) {
    assert.equal($(id).hijos[0]?.tagName, 'p', id);
    assert.equal($(id).hijos[0].className, 'nota', id);
  }
  assert.equal($('anim_supuestos').hijos[0].textContent, 'Elige una criatura para ver los supuestos');
  assert.ok($('anim_criatura').querySelectorAll('option').filter((o) => o.value).every((o) => o.title === o.value.split('\0')[0]), 'cada opción lleva el id completo');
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
  for (const id of ['anim_jugar', 'anim_golpe', 'anim_limpiar']) assert.equal($(id).disabled, true, `${id}: sin criatura y con la selección asentada`);

  assert.equal(cuadros.size, 1);
  // cambiar la calidad o la luz pide un cuadro nuevo (vuelve a dibujar)
  for (const id of ['anim_calidad', 'anim_luz']) {
    const [n, f] = [...cuadros][0];
    cuadros.delete(n);
    f(0);
    assert.equal(cuadros.size, 0, 'el cuadro pendiente se consumió');
    $(id).value = id === 'anim_calidad' ? 'basica' : 'noche';
    $(id).dispatchEvent(new Event('change'));
    assert.equal(cuadros.size, 1, `${id} vuelve a dibujar`);
  }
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
  for (const id of ['anim_jugar', 'anim_golpe']) assert.equal($(id).disabled, false, `${id} con criatura`);
  assert.equal($('anim_criatura').title, 'ns:tercera');
  const marcaCamara = $('anim_lineas').buscar((n) => n.className === 'marca' && /cámara/.test(n.title));
  assert.equal(marcaCamara.length, 1, 'la marca de cámara dice cámara');
  assert.doesNotMatch(marcaCamara[0].title, /camara/);
  const detalles = $('anim_supuestos_detalles');
  assert.equal(detalles.tagName, 'details');
  assert.equal(detalles.open, undefined, 'Supuestos nace cerrado');
  const campos = $('anim_supuestos').buscar((n) => n.tagName === 'label');
  const filaGolpe = campos.find((n) => n.textContent === 'Duración del golpe (ticks)');
  assert.ok(filaGolpe, 'etiqueta humana en un label');
  assert.equal(filaGolpe.padre.buscar((n) => n.tagName === 'small')[0].textContent, 'golpe_ticks');
  const mezcla = campos.find((n) => n.textContent === 'Mezcla entre animaciones');
  assert.deepEqual(mezcla.padre.buscar((n) => n.tagName === 'output').map((h) => h.textContent), ['lineal']);
  const filaFps = campos.find((n) => n.textContent === 'Fotogramas por segundo');
  const fps = filaFps.querySelectorAll('input')[0];
  fps.value = '0';
  fps.dispatchEvent(new Event('change'));
  assert.ok(avisosPublicados.at(-1).some((aviso) => aviso.includes('supuesto fps')));
  assert.ok(!$('studio_anim_error').hijos.some((li) => li.textContent.includes('supuesto fps')));
  const corregido = $('anim_supuestos').buscar((n) => n.tagName === 'label' && n.textContent.startsWith('Fotogramas por segundo'))[0].querySelectorAll('input')[0];
  corregido.value = '30';
  corregido.dispatchEvent(new Event('change'));
  assert.ok(!avisosPublicados.at(-1).some((aviso) => aviso.includes('supuesto fps')));
  const leyenda = $('anim_lineas').buscar((n) => n.className === 'etiqueta').map((n) => n.textContent).join(' ');
  assert.match(leyenda, /cámara/);
  assert.match(leyenda, /animación/);
  assert.doesNotMatch(leyenda, /camara|animacion/);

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
  assert.equal($('anim_jugar').disabled, true, 'mientras prepara el audio');
  await setImmediate();
  assert.equal($('anim_jugar').textContent, 'Pausa');
  assert.equal($('anim_jugar').disabled, false, 'reproduciendo se puede pausar');
  assert.equal(sonidosIniciados, 1, JSON.stringify({solicitudes, errores: $("studio_anim_error").hijos.map((li) => li.textContent)}));
  emitir('studio:visibilidad', {activa: false});
  assert.equal($('anim_jugar').textContent, 'Reproducir');
  assert.equal(sonidosDetenidos, 1);
  assert.equal($('anim_jugar').disabled, false, 'tras pausar se puede reproducir');
  assert.equal(cuadros.size, 0);
  emitir('studio:visibilidad', {activa: true});
  assert.equal(solicitudes.filter((s) => s.opciones?.method === 'POST').length, 3);
  assert.equal($('anim_escenario').value, 'escena');
  $('anim_golpe').clic();
  assert.equal($('anim_limpiar').disabled, false, 'con un evento añadido se puede quitar');
  $('anim_limpiar').clic();
  assert.equal($('anim_limpiar').disabled, true);
  // Exportar vídeo: se desactiva mientras dura y muestra el clip, el enlace de descarga y los avisos.
  const exportar = $('anim_exportar');
  assert.equal($('anim_limpiar').disabled, true, 'sin eventos añadidos no hay nada que quitar');
  assert.equal(exportar.disabled, false);
  assert.equal($('anim_exportar_sin').hidden, true);
  $('anim_luz').value = 'noche'; // con calidad básica la luz no se envía aunque el selector oculto la conserve
  exportar.clic();
  assert.equal(exportar.disabled, true);
  assert.equal(exportar.textContent, 'Exportando…');
  assert.match($('anim_exportado').hijos[0].textContent, /Generando vídeo de escena… con calidad juego puede tardar un par de minutos/);
  const pedidoVideo = solicitudes.at(-1);
  assert.equal(pedidoVideo.ruta, '/api/animacion/video');
  assert.deepEqual(JSON.parse(pedidoVideo.opciones.body), {escenario: 'escena', origen: 'prueba', calidad: 'basica'});
  resolverVideo(json({archivo: 'v1.mp4', escenario: 'escena', calidad: 'basica', luz: null, duracion_s: 5, tam: 256, bytes: 10, avisos: ['aviso del vídeo'], supuestos: []}));
  await setImmediate();
  assert.equal(exportar.disabled, false);
  assert.equal(exportar.textContent, 'Exportar vídeo');
  const cont = $('anim_exportado').padre.hijos;
  assert.ok(cont.indexOf($('anim_exportado')) > cont.indexOf($('anim_lienzo')), 'el resultado va después de la vista previa');
  const [clip, enlace, etiqueta, avisoVideo] = $('anim_exportado').hijos;
  assert.equal(clip.tagName, 'video');
  assert.equal(clip.src, '/api/animacion/video?archivo=v1.mp4');
  assert.equal(enlace.hijos[0].download, 'v1.mp4');
  assert.equal(enlace.hijos[0].textContent, 'Descargar vídeo');
  assert.equal(etiqueta.textContent, 'escena · Básica · 5 s · 256 px');
  assert.equal(avisoVideo.textContent, 'aviso del vídeo');
  assert.equal(enlace.hijos[0].className, 'boton');
  assert.ok($('anim_exportado').desplazamientos >= 2, 'estado y resultado se desplazan a la vista');
  $('anim_exportado_cerrar').clic();
  assert.deepEqual($('anim_exportado').hijos, [], 'Cerrar limpia el resultado');
  // Un aviso que ya sale en el panel de avisos no se repite bajo el vídeo.
  const duplicado = $('anim_avisos').hijos[0]?.textContent;
  exportar.clic();
  resolverVideo(json({archivo: 'v1.mp4', escenario: 'escena', calidad: 'basica', luz: null, duracion_s: 5, tam: 256, bytes: 10, avisos: [...(duplicado ? [duplicado] : []), 'aviso nuevo'], supuestos: []}));
  await setImmediate();
  assert.deepEqual($('anim_exportado').hijos.slice(3).map((h) => h.textContent), ['aviso nuevo']);
  // 409: el mensaje del servidor se muestra y el botón se reactiva.
  exportar.clic();
  resolverVideo(json({error: 'x'}, 409));
  await setImmediate();
  assert.equal($('anim_exportado').hijos[0].textContent, 'Ya hay otra ejecución en curso');
  assert.match($('anim_exportado').hijos[0].className, /\berror\b/, 'el error de exportación tiene estilo de error');
  assert.equal(exportar.disabled, false);
  $('anim_exportado_cerrar').clic();
  assert.deepEqual($('anim_exportado').hijos, [], 'Cerrar también quita el error sin dejar hueco');
  // Un error de exportación desaparece al cambiar de escenario.
  exportar.clic();
  resolverVideo(json({error: 'x'}, 409));
  await setImmediate();
  assert.equal($('anim_exportado').hijos.length > 0, true);
  $('anim_escenario').value = '';
  $('anim_escenario').dispatchEvent(new Event('change'));
  await setImmediate();
  assert.deepEqual($('anim_exportado').hijos, []);
  elegirEscena();
  await setImmediate();
  // Si el escenario cambia mientras se exporta, el resultado tardío no se pinta.
  exportar.clic();
  const desplazadoAlExportar = $('anim_exportado').desplazamientos;
  $('anim_escenario').value = '';
  $('anim_escenario').dispatchEvent(new Event('change'));
  await setImmediate();
  assert.equal($('anim_exportado').desplazamientos, desplazadoAlExportar, 'cambiar de selección durante la exportación no desplaza la página');
  assert.equal(exportar.disabled, true, 'mientras exporta sigue desactivado');
  assert.equal($('anim_exportado').hijos.length, 1, 'cambiar de escenario limpia el resultado y deja el estado');
  assert.match($('anim_exportado').hijos[0].textContent, /Generando vídeo de escena…/);
  assert.equal($('anim_exportar_sin').hidden, false);
  resolverVideo(json({archivo: 'v2.mp4', escenario: 'escena', calidad: 'basica', luz: 'dia', duracion_s: 5, tam: 256}));
  await setImmediate();
  assert.deepEqual($('anim_exportado').hijos, []);
  assert.equal(exportar.disabled, true, 'sin escenario vuelve a desactivarse');
  elegirEscena();
  assert.equal(exportar.disabled, true, 'con la selección pendiente no se exporta');
  await setImmediate();
  assert.equal(exportar.disabled, false);
  // Con criatura cargada pero una selección nueva pendiente, los botones se apagan; al fallar la carga vuelven.
  emitir('studio:criatura', {valor: valor('primera')});
  for (const id of ['anim_jugar', 'anim_golpe', 'anim_limpiar']) assert.equal($(id).disabled, true, `${id}: selección pendiente`);
  await setImmediate();
  resolverPrimera(json({error: 'primera falló'}, 404));
  await setImmediate();
  for (const id of ['anim_jugar', 'anim_golpe']) assert.equal($(id).disabled, false, `${id}: criatura anterior conservada`);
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
  assert.equal($('anim_exportar').disabled, true, 'un escenario que no se aplicó no se exporta');
  assert.equal($('anim_exportar_sin').hidden, false);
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
  // la página es isomórfica: ningún web/*.js importa node:* ni un .mjs, ni un módulo local que use node:*
  const especificadores = /^\s*(?:import|export)\b[^'"]*?from\s*['"]([^'"]+)['"]|^\s*import\s*['"]([^'"]+)['"]/gm;
  for (const archivo of readdirSync('tools/simulador/web').filter((nombre) => nombre.endsWith('.js'))) {
    for (const m of fuente(archivo).matchAll(especificadores)) {
      const destino = m[1] ?? m[2];
      assert.ok(!destino.startsWith('node:'), `${archivo} importa ${destino}`);
      assert.ok(!destino.endsWith('.mjs'), `${archivo} importa ${destino}`);
      if (destino.startsWith('.')) assert.doesNotMatch(readFileSync(resolve('tools/simulador/web', destino), 'utf8'), /from ['"]node:/, `${archivo} → ${destino} usa node:*`);
    }
  }
  assert.doesNotMatch(readFileSync('tools/simulador/animacion/calidad.js', 'utf8'), /from ['"]node:/, 'calidad.js debe ser isomórfico');
  assert.match(app, /addEventListener\('studio:visibilidad'/);
  for (const id of ['escenario', 'crear_relleno', 'preset', 'escala', 'modo']) assert.ok(app.includes(`$('${id}')`));
});

test('la página engancha el sonido de los menús en el único oyente del simulador', () => {
  const app = readFileSync('tools/simulador/web/app.js', 'utf8');
  const html = readFileSync('tools/simulador/web/index.html', 'utf8');
  assert.match(html, /<input type="checkbox" id="sonido_activo" checked> Sonido/);
  assert.match(html, /id="sonido_msg" aria-live=/);
  assert.match(app, /from '\/sim\/web\/sonido\.js'/);
  assert.doesNotMatch(app, /aviso_sonido/);
  assert.ok(app.includes("$('sonido_activo')"));
  assert.equal(app.match(/sim\.alRegistrar =/g).length, 1);
  assert.match(app, /entrada\.tipo === 'sonido'/);
  assert.match(app, /avisosMenu = new Set\(avisos\)/);
  assert.match(app, /lista\(\$\('avisos'\), avisos,/);
  assert.match(app, /\.\.\.ui\.avisosSonido\]/);
});
