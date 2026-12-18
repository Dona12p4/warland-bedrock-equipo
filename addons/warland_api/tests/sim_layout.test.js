import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const imp = (f) => import(pathToFileURL(path.resolve('tools/simulador/render', f)).href);
const {PRESETS, espacioUi, variablesPlataforma} = await imp('pantalla.js');
const {parsearDimension, calcularLayout} = await imp('layout.js');
const {METRICAS_PRUEBA, segmentosFormato, medirTexto, cargarMetricas} = await imp('fuente.js');

const nodo = (nombre, tipo, props = {}, hijos = []) => ({nombre, ref: nombre, tipo, props, hijos, problemas: []});
const ctx = {
  medirTexto: (t, e, a) => medirTexto(t, e, METRICAS_PRUEBA, a),
  tamanoTextura: (r) => (r === 'tex/32x16' ? {w: 32, h: 16} : undefined),
};
const raiz = (n) => calcularLayout(n, {x: 0, y: 0, w: 100, h: 50}, ctx);

test('pantalla: espacio de UI y escalas', () => {
  assert.deepEqual(espacioUi('pc-1080p'), {w: 640, h: 360, escalaGui: 3});
  assert.deepEqual(espacioUi('pc-1080p', 4), {w: 480, h: 270, escalaGui: 4});
  assert.equal(PRESETS['pc-720p'].escalaGui, 2);
  assert.throws(() => espacioUi('pc-1080p', 5));
  assert.throws(() => espacioUi('pc-1080p', 0));
  assert.throws(() => espacioUi('xx'), /pc-1080p.*pc-720p/);
  assert.equal(variablesPlataforma('pc-720p').$touch, false);
  assert.equal(variablesPlataforma('pc-1080p').$desktop_screen, true);
  assert.deepEqual(espacioUi('movil-horizontal'), {w: 800, h: 360, escalaGui: 3});
  assert.deepEqual(PRESETS['movil-horizontal'], {ancho: 2400, alto: 1080, escalaGui: 3});
  assert.deepEqual(PRESETS['pc-1080p'], {ancho: 1920, alto: 1080, escalaGui: 3});
  assert.deepEqual(PRESETS['pc-720p'], {ancho: 1280, alto: 720, escalaGui: 2});
  assert.deepEqual(variablesPlataforma('movil-horizontal'), {$touch: true, $pocket_screen: true, $desktop_screen: false, $is_ps4: false, $is_xbox: false, $is_switch: false, $is_console: false, $is_pregame: false, $is_holographic: false});
});

test('parsearDimension', () => {
  assert.deepEqual(parsearDimension('100% - 4px'), {pct: 100, px: -4});
  assert.deepEqual(parsearDimension('100% + 4px'), {pct: 100, px: 4});
  assert.deepEqual(parsearDimension('50%'), {pct: 50, px: 0});
  assert.deepEqual(parsearDimension(12), {pct: 0, px: 12});
  assert.deepEqual(parsearDimension('12px'), {pct: 0, px: 12});
  assert.deepEqual(parsearDimension('fill'), {especial: 'fill'});
  assert.deepEqual(parsearDimension('default'), {especial: 'default'});
  assert.deepEqual(parsearDimension('100%c'), {especial: 'hijos'});
  assert.throws(() => parsearDimension('10em'), /dimensión no soportada: 10em/);
});

test('los 9 anclajes con offset', () => {
  const tabla = {
    top_left: [0, 0], top_middle: [45, 0], top_right: [90, 0],
    left_middle: [0, 20], center: [45, 20], right_middle: [90, 20],
    bottom_left: [0, 40], bottom_middle: [45, 40], bottom_right: [90, 40],
  };
  for (const [a, [x, y]] of Object.entries(tabla)) {
    const r = raiz(nodo('r', 'panel', {size: [100, 50]}, [nodo('h', 'panel', {size: [10, 10], anchor_from: a, offset: [2, 3]})]));
    const h = r.hijos[0];
    assert.deepEqual([h.x, h.y], [x + 2, y + 3], a);
  }
  // anchor_to explícito alinea el punto del hijo
  const r = raiz(nodo('r', 'panel', {}, [nodo('h', 'panel', {size: [10, 10], anchor_from: 'top_right', anchor_to: 'top_left'})]));
  assert.deepEqual([r.hijos[0].x, r.hijos[0].y], [100, 0]);
});

test('stack_panel vertical, invisibles y fill', () => {
  const h = (n, p = {}) => nodo(n, 'panel', {size: [10, 10], anchor_from: 'top_left', ...p});
  const r = raiz(nodo('s', 'stack_panel', {size: [100, 50]}, [h('a'), h('b', {visible: false}), h('c'), h('d')]));
  assert.deepEqual(r.hijos.map((c) => c.y), [0, 0, 10, 20]);
  assert.equal(r.hijos[1].visible, false);

  const hz = raiz(nodo('s', 'stack_panel', {size: [100, 50], orientation: 'horizontal'}, [
    nodo('a', 'panel', {size: [30, 10]}), nodo('f', 'panel', {size: ['fill', 10]}), nodo('b', 'panel', {size: [20, 10]}),
  ]));
  assert.equal(hz.hijos[1].w, 50);
  assert.deepEqual(hz.hijos.map((c) => c.x), [0, 30, 80]);
  const fuera = raiz(nodo('p', 'panel', {size: [100, 50]}, [nodo('f', 'panel', {size: ['fill', 'fill']})]));
  assert.deepEqual([fuera.hijos[0].w, fuera.hijos[0].h], [100, 50]);
});

test('capas, recorte, keep_ratio y tamaño de los hijos', () => {
  const r = raiz(nodo('r', 'panel', {layer: 2, clips_children: true}, [nodo('a', 'panel', {layer: 3}, [nodo('b', 'panel', {layer: 1})])]));
  assert.equal(r.capa, 2);
  assert.equal(r.hijos[0].capa, 5);
  assert.equal(r.hijos[0].hijos[0].capa, 6);
  assert.equal(r.recorta, true);
  assert.equal(r.hijos[0].recorta, false);

  const k = calcularLayout(nodo('i', 'image', {size: [100, 100], texture: 'tex/32x16', keep_ratio: true}), {x: 0, y: 0, w: 100, h: 100}, ctx);
  assert.deepEqual([k.x, k.y, k.w, k.h], [0, 25, 100, 50]);

  const c = raiz(nodo('s', 'stack_panel', {size: ['100%c', '100%c']}, [nodo('a', 'panel', {size: [10, 7]}), nodo('b', 'panel', {size: [14, 8]})]));
  assert.deepEqual([c.w, c.h], [14, 15]);
});

test('label: medición, partido de líneas y códigos', () => {
  const l = raiz(nodo('t', 'label', {text: 'Hola', size: ['default', 'default']}));
  assert.equal(l.w, 24);
  assert.equal(l.h, 10);
  const cod = raiz(nodo('t', 'label', {text: '§cHo§rla', size: ['default', 'default']}));
  assert.equal(cod.w, 24);
  const f = raiz(nodo('t', 'label', {text: 'uno dos tres', size: [30, 'default']}));
  assert.ok(f.lineas.length >= 2);
  assert.ok(f.lineas.every((x) => medirTexto(x, 1, METRICAS_PRUEBA).w <= 30));
  const largo = raiz(nodo('t', 'label', {text: 'abcdefghijklmnop', size: [30, 'default']}));
  assert.ok(largo.lineas.length >= 3);
  assert.ok(largo.lineas.every((x) => medirTexto(x, 1, METRICAS_PRUEBA).w <= 30));
  const mx = raiz(nodo('t', 'label', {text: 'uno dos tres cuatro', size: ['default', 'default'], max_size: [40, 100]}));
  assert.ok(mx.w <= 40 && mx.lineas.length >= 2);
});

test('scroll_view: viewport recortado y contenido arriba', () => {
  const r = raiz(nodo('sv', 'scroll_view', {size: [100, 50]}, [
    nodo('scroll_content', 'panel', {size: [100, 200]}),
  ]));
  assert.equal(r.recorta, true);
  assert.deepEqual([r.w, r.h], [100, 50]);
  assert.deepEqual([r.hijos[0].y, r.hijos[0].h], [0, 200]);
});

test('ids únicos, datos vacíos y dimensión no soportada sin romper', () => {
  const r = raiz(nodo('r', 'panel', {size: [100, 50]}, [
    nodo('x', 'panel', {size: [10, '10em']}), nodo('x', 'panel', {size: [10, 10]}, [nodo('x', 'panel')]),
  ]));
  const todas = [];
  (function rec(c) { todas.push(c); c.hijos.forEach(rec); })(r);
  assert.equal(new Set(todas.map((c) => c.id)).size, todas.length);
  assert.equal(r.hijos[1].hijos[0].id, 'r/1:x/0:x');
  assert.ok(todas.every((c) => Object.keys(c.datos).length === 0));
  assert.match(r.hijos[0].avisos[0], /dimensión no soportada: 10em/);
});

test('segmentosFormato y cargarMetricas', () => {
  assert.deepEqual(segmentosFormato('§cRojo§r y §lN'), [{texto: 'Rojo', color: '#FF5555'}, {texto: ' y '}, {texto: 'N', negrita: true}]);
  assert.deepEqual(segmentosFormato('§4§r'), []);
  assert.deepEqual(segmentosFormato('§z'), []);
  assert.deepEqual(segmentosFormato('a§zb'), [{texto: 'ab'}]);
  assert.equal(cargarMetricas(METRICAS_PRUEBA).avance.defecto, 6);
  assert.throws(() => cargarMetricas({}));
});

test('keep_ratio vale true por defecto y false lo desactiva', () => {
  const p = {x: 0, y: 0, w: 100, h: 100};
  const d = calcularLayout(nodo('i', 'image', {size: ['100%', '100%'], texture: 'tex/32x16'}), p, ctx);
  assert.deepEqual([d.w, d.h, d.y], [100, 50, 25]);
  const f = calcularLayout(nodo('i', 'image', {size: ['100%', '100%'], texture: 'tex/32x16', keep_ratio: false}), p, ctx);
  assert.deepEqual([f.w, f.h], [100, 100]);
  const sin = calcularLayout(nodo('i', 'image', {size: ['100%', '100%'], texture: 'desconocida'}), p, ctx);
  assert.deepEqual([sin.w, sin.h], [100, 100]);
});

test('100%c horizontal y anidado, una sola pasada', () => {
  const h = raiz(nodo('s', 'stack_panel', {size: ['100%c', 20], orientation: 'horizontal'}, [
    nodo('a', 'panel', {size: [10, 5]}), nodo('b', 'panel', {size: [15, 5]}),
  ]));
  assert.deepEqual([h.w, h.h], [25, 20]);
  let medidas = 0;
  const c = {...ctx, medirTexto: (...a) => { medidas++; return ctx.medirTexto(...a); }};
  let n = nodo('t', 'label', {text: 'x', size: ['default', 'default']});
  for (let i = 0; i < 12; i++) n = nodo(`p${i}`, 'panel', {size: ['100%c', '100%c']}, [n]);
  const r = calcularLayout(n, {x: 0, y: 0, w: 100, h: 50}, c);
  assert.equal(r.w, 6);
  assert.ok(medidas <= 4, `medidas: ${medidas}`);
});

test('anclajes en el eje transversal de un stack_panel', () => {
  const r = raiz(nodo('s', 'stack_panel', {size: [100, 50]}, [
    nodo('a', 'panel', {size: [10, 10], anchor_from: 'top_left'}),
    nodo('b', 'panel', {size: [10, 10], anchor_from: 'top_right'}),
    nodo('c', 'panel', {size: [10, 10]}),
  ]));
  assert.deepEqual(r.hijos.map((c) => [c.x, c.y]), [[0, 0], [90, 10], [45, 20]]);
});

test('min_size, max_size y offsets porcentuales', () => {
  const r = raiz(nodo('r', 'panel', {size: [100, 50]}, [
    nodo('a', 'panel', {size: ['100%', '100%'], max_size: [60, 20], anchor_from: 'top_left'}),
    nodo('b', 'panel', {size: [5, 5], min_size: [8, 9], anchor_from: 'top_left'}),
    nodo('c', 'panel', {size: [10, 10], anchor_from: 'top_left', offset: ['10%', '50% - 5px']}),
  ]));
  assert.deepEqual([r.hijos[0].w, r.hijos[0].h], [60, 20]);
  assert.deepEqual([r.hijos[1].w, r.hijos[1].h], [8, 9]);
  assert.deepEqual([r.hijos[2].x, r.hijos[2].y], [10, 20]);
});

test('avisos: ancla desconocida, offset fill y max_size inválido una vez', () => {
  const r = raiz(nodo('r', 'panel', {size: [100, 50]}, [
    nodo('a', 'panel', {size: [10, 10], anchor_from: 'arriba'}),
    nodo('b', 'panel', {size: [10, 10], offset: ['fill', 0]}),
    nodo('t', 'label', {text: 'x', max_size: ['10em', 5]}),
  ]));
  assert.match(r.hijos[0].avisos[0], /ancla no soportada: arriba/);
  assert.match(r.hijos[1].avisos[0], /offset no soportado: fill/);
  assert.equal(r.hijos[2].avisos.filter((x) => /10em/.test(x)).length, 1);
});

test('contenido de scroll_view se resuelve por props.scroll_content', () => {
  const r = raiz(nodo('sv', 'scroll_view', {size: [100, 50], scroll_content: 'lista_content'}, [
    nodo('lista_content', 'panel', {size: [100, 200]}, [nodo('x', 'panel', {size: [10, 10]})]),
  ]));
  assert.equal(r.hijos[0].y, 0);
  assert.deepEqual([r.hijos[0].hijos[0].x, r.hijos[0].hijos[0].y], [0, 0]);
  const fuera = raiz(nodo('p', 'panel', {size: [100, 50]}, [nodo('scroll_content', 'panel', {size: [100, 20]})]));
  assert.equal(fuera.hijos[0].y, 15);
});

test('imagen sin size mide 100% del padre, no el tamaño nativo de la textura (close_button_image)', () => {
  const p = {x: 0, y: 0, w: 19, h: 19};
  const c = {...ctx, tamanoTextura: (r) => (r === 'tex/cerrar' ? {w: 54, h: 54} : undefined)};
  const r = calcularLayout(nodo('i', 'image', {texture: 'tex/cerrar'}), p, c);
  assert.equal(r.w, 19);
  assert.equal(r.h, 19);
});
