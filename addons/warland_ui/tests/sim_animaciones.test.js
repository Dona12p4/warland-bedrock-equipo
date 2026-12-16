import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const imp = (f) => import(pathToFileURL(path.resolve('tools/simulador/render', f)).href);
const {ANIMACIONES_SOPORTADAS, EASINGS, crearReproductor, recorteInset} = await imp('animaciones.js');
const {crearCatalogo} = await imp('catalogo.js');
const {renderizarRaiz} = await imp('motor.js');
const {crearEntornoRender} = await imp('entorno.js');
const {METRICAS_PRUEBA} = await imp('fuente.js');
const {ANIM_TYPES} = await import(pathToFileURL(path.resolve('tools/ui/schema.mjs')).href);

const rep = (defs, refs, op) => crearReproductor(refs ?? ['@t.a'], crearCatalogo([{namespace: 't', ...defs}]), op);
const cerca = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);
const cercaLista = (a, b) => { assert.equal(a.length, b.length); a.forEach((x, i) => cerca(x, b[i])); };

test('ANIMACIONES_SOPORTADAS coincide con ANIM_TYPES', () => {
  assert.deepEqual(ANIMACIONES_SOPORTADAS, ANIM_TYPES);
});

test('EASINGS: familias completas y extremos', () => {
  for (const f of ['quad', 'cubic', 'quart', 'quint', 'sine', 'expo', 'circ', 'back', 'bounce', 'elastic']) {
    for (const p of ['in_', 'out_', 'in_out_']) {
      const fn = EASINGS[p + f];
      assert.equal(typeof fn, 'function', p + f);
      cerca(fn(0), 0);
      cerca(fn(1), 1);
    }
  }
  assert.equal(EASINGS.step(0.5), 0);
  assert.equal(EASINGS.step(1), 1);
  cerca(EASINGS.in_quad(0.5), 0.25);
  cerca(EASINGS.out_quad(0.5), 0.75);
  cerca(EASINGS.in_out_quad(0.25), 0.125);
});

test('alpha 0->1 en 1 s: linear 0.5 y in_quad 0.25 a 500 ms', () => {
  const d = {a: {anim_type: 'alpha', from: 0, to: 1, duration: 1}};
  const r = rep(d);
  cerca(r.muestrear(500).alpha, 0.5);
  assert.equal(r.muestrear(500).terminado, false);
  cerca(r.muestrear(2000).alpha, 1);
  assert.equal(r.muestrear(2000).terminado, true);
  assert.equal(r.muestrear(0).actual, 't.a');
  cerca(rep({a: {...d.a, easing: 'in_quad'}}).muestrear(500).alpha, 0.25);
  assert.deepEqual(r.avisos, []);
});

test('offset [0,0]->[10,"50%"] en caja de 40 de alto da [5,10] a mitad', () => {
  const r = rep({a: {anim_type: 'offset', from: [0, 0], to: [10, '50%'], duration: 1}}, undefined, {caja: {w: 100, h: 40}});
  cercaLista(r.muestrear(500).offset, [5, 10]);
  cercaLista(r.muestrear(500, {w: 100, h: 80}).offset, [5, 20]);
});

test('size ["100%",10]->[20,20]', () => {
  const r = rep({a: {anim_type: 'size', from: ['100%', 10], to: [20, 20], duration: 1}}, undefined, {caja: {w: 60, h: 40}});
  cercaLista(r.muestrear(0).size, [60, 10]);
  cercaLista(r.muestrear(500).size, [40, 15]);
  cercaLista(r.muestrear(1000).size, [20, 20]);
});

test('uv [0,0]->[16,0]', () => {
  const r = rep({a: {anim_type: 'uv', from: [0, 0], to: [16, 0], duration: 1}});
  cercaLista(r.muestrear(500).uv, [8, 0]);
});

test('color [1,0,0]->[0,0,1] da [0.5,0,0.5] a mitad', () => {
  const r = rep({a: {anim_type: 'color', from: [1, 0, 0], to: [0, 0, 1], duration: 1}});
  cercaLista(r.muestrear(500).color, [0.5, 0, 0.5]);
});

test('flip_book: cuadros 0,16,32,48, vuelve a 0 y con looping:false se queda en 48', () => {
  const d = {anim_type: 'flip_book', initial_uv: [0, 0], frame_count: 4, frame_step: 16, fps: 4};
  const r = rep({a: d});
  assert.deepEqual([0, 250, 500, 750, 1000].map((t) => r.muestrear(t).cuadro.u), [0, 16, 32, 48, 0]);
  assert.equal(r.muestrear(1000).cuadro.v, 0);
  const s = rep({a: {...d, looping: false}});
  assert.equal(s.muestrear(1000).cuadro.u, 48);
  assert.equal(s.muestrear(60000).cuadro.u, 48);
  assert.equal(s.muestrear(60000).terminado, true);
  assert.equal(r.muestrear(60000).terminado, false);
});

test('aseprite_flip_book: 100 ms y 300 ms; segundo cuadro a 150, primero a 450', () => {
  const frames = [{x: 0, y: 0, w: 8, h: 8, duracion: 100}, {x: 8, y: 0, w: 8, h: 8, duracion: 300}];
  const pedidas = [];
  const r = rep({a: {anim_type: 'aseprite_flip_book', aseprite: 'textures/x'}}, undefined, {aseprite: (t) => { pedidas.push(t); return {frames}; }});
  assert.equal(r.muestrear(150).cuadro.u, 8);
  assert.equal(r.muestrear(450).cuadro.u, 0);
  assert.equal(r.muestrear(450).cuadro.w, 8);
  assert.equal(pedidas[0], 'textures/x');
  assert.deepEqual(r.avisos, []);
});

test('aseprite sin datos: un cuadro y aviso', () => {
  const r = rep({a: {anim_type: 'aseprite_flip_book', aseprite: 'textures/x'}});
  assert.deepEqual(r.muestrear(5000).cuadro, {u: 0, v: 0});
  assert.ok(r.avisos.some((a) => a.includes('aseprite')));
});

test('wait de 0.5 s seguido por next: alpha empieza a contar en 500 ms', () => {
  const r = rep({
    a: {anim_type: 'wait', duration: 0.5, next: '@t.b'},
    b: {anim_type: 'alpha', from: 0, to: 1, duration: 1},
  });
  assert.equal(r.muestrear(250).alpha, undefined);
  assert.equal(r.muestrear(250).actual, 't.a');
  cerca(r.muestrear(1000).alpha, 0.5);
  assert.equal(r.muestrear(1000).actual, 't.b');
  assert.equal(r.muestrear(1500).terminado, true);
});

test('clip 1->0 con clip_direction left da clipRatio 0.5 a mitad; semántica del recorte', () => {
  const r = rep({a: {anim_type: 'clip', from: 1, to: 0, duration: 1}}, undefined, {clipDireccion: 'left'});
  const e = r.muestrear(500);
  cerca(e.clipRatio, 0.5);
  assert.equal(e.clipDireccion, 'left');
  // clipRatio = fracción OCULTA (0 todo visible, 1 todo oculto), desde el lado que nombra la dirección.
  assert.deepEqual(recorteInset(0.5, 'left'), {top: 0, right: 0, bottom: 0, left: 0.5});
  assert.deepEqual(recorteInset(0.5, 'right'), {top: 0, right: 0.5, bottom: 0, left: 0});
  assert.deepEqual(recorteInset(0.5, 'up'), {top: 0.5, right: 0, bottom: 0, left: 0});
  assert.deepEqual(recorteInset(0.5, 'down'), {top: 0, right: 0, bottom: 0.5, left: 0});
  assert.deepEqual(recorteInset(0.5, 'center'), {top: 0, right: 0.25, bottom: 0, left: 0.25});
  assert.deepEqual(recorteInset(0, 'left'), {top: 0, right: 0, bottom: 0, left: 0});
  assert.deepEqual(recorteInset(1, 'left'), {top: 0, right: 0, bottom: 0, left: 1});
  assert.deepEqual(recorteInset(7, 'left').left, 1);
});

test('cadena cíclica a -> b -> a no termina a 10 s y sigue cíclica', () => {
  const r = rep({
    a: {anim_type: 'alpha', from: 0, to: 1, duration: 1, next: '@t.b'},
    b: {anim_type: 'alpha', from: 1, to: 0, duration: 1, next: '@t.a'},
  });
  const e = r.muestrear(10000);
  assert.equal(e.terminado, false);
  cerca(e.alpha, 0);
  cerca(r.muestrear(10500).alpha, 0.5);
  assert.equal(r.muestrear(11500).actual, 't.b');
});

test('cadena cíclica de duración cero no cuelga y avisa', () => {
  const r = rep({a: {anim_type: 'wait', next: '@t.a'}});
  assert.equal(r.muestrear(1000).terminado, true);
  assert.ok(r.avisos.some((a) => a.includes('duración cero')));
});

test('easing desconocido: aviso y se comporta como linear', () => {
  const r = rep({a: {anim_type: 'alpha', from: 0, to: 1, duration: 1, easing: 'foo'}});
  cerca(r.muestrear(500).alpha, 0.5);
  assert.ok(r.avisos.some((a) => a.includes('foo')));
});

test('spring: aproxima out_elastic con aviso', () => {
  const r = rep({a: {anim_type: 'alpha', from: 0, to: 1, duration: 1, easing: 'spring'}});
  cerca(r.muestrear(300).alpha, EASINGS.out_elastic(0.3));
  assert.ok(r.avisos.some((a) => a.includes('spring')));
});

test('campos desconocidos, tipos no soportados y refs rotas dan aviso sin excepción', () => {
  const r = rep({
    a: {anim_type: 'alpha', from: 0, to: 1, duration: 1, rareza: 3, next: '@t.zzz'},
    c: {anim_type: 'extraño'},
  }, ['@t.a', '@t.c', '@t.nada', 5]);
  r.muestrear(3000);
  for (const frag of ['rareza', 'extraño', 'nada', '5']) assert.ok(r.avisos.some((a) => a.includes(frag)), frag);
});

test('play_event: la pista arranca cuando otra termina con end_event', () => {
  const r = rep({
    a: {anim_type: 'alpha', from: 0, to: 1, duration: 1, end_event: 'fin'},
    b: {anim_type: 'size', from: [0, 0], to: [10, 10], duration: 1, play_event: 'fin'},
  }, ['@t.a', '@t.b']);
  assert.equal(r.muestrear(500).size, undefined);
  cercaLista(r.muestrear(1500).size, [5, 5]);
  const ext = rep({b: {anim_type: 'alpha', from: 0, to: 1, duration: 1, play_event: 'x'}}, ['@t.b'], {eventos: {x: 2000}});
  assert.equal(ext.muestrear(1000).alpha, undefined);
  assert.equal(ext.muestrear(1000).terminado, false);
  cerca(ext.muestrear(2500).alpha, 0.5);
});

test('varias animaciones en paralelo fusionan sus propiedades', () => {
  const r = rep({
    a: {anim_type: 'alpha', from: 0, to: 1, duration: 1},
    b: {anim_type: 'offset', from: [0, 0], to: [4, 4], duration: 1},
  }, ['@t.a', '@t.b']);
  const e = r.muestrear(500);
  cerca(e.alpha, 0.5);
  cercaLista(e.offset, [2, 2]);
});

test('motor: caja con anims lleva datos.anims y los campos no soportados salen en avisos', () => {
  const doc = {namespace: 'm',
    m: {type: 'panel', size: [10, 10], anims: ['@m.m_fade', '@m.m_raro']},
    m_fade: {anim_type: 'alpha', from: 0, to: 1, duration: 1},
    m_raro: {anim_type: 'alpha', from: 0, to: 1, duration: 1, rareza: 1}};
  const env = crearEntornoRender({documentos: [doc], texturas: {}}, METRICAS_PRUEBA);
  const e = renderizarRaiz({catalogo: env.catalogo, ref: 'm.m', form: {botones: []}, pantalla: {w: 50, h: 50}, medirTexto: env.medirTexto, tamanoTextura: env.tamanoTextura});
  assert.deepEqual(e.raiz.datos.anims, ['m.m_fade', 'm.m_raro']);
  assert.ok(e.avisos.some((a) => a.includes('rareza')));
  assert.equal(e.avisos.filter((a) => a.includes('rareza')).length, 1);
});

// ---- Ronda 1 de correcciones ----
const gen = await import(pathToFileURL(path.resolve('tools/ui/generate.mjs')).href);
const fs = await import('node:fs');
const NS_G = 'prueba_catalogo';
const todasCajas = (c, f = []) => { f.push(c); c.hijos.forEach((h) => todasCajas(h, f)); return f; };
function escenaGenerada(editar) {
  const spec = JSON.parse(fs.readFileSync(path.resolve('tests/fixtures/ui/catalogo.ui.json'), 'utf8'));
  editar?.(spec);
  const {doc} = gen.generateUi(spec);
  const env = crearEntornoRender({documentos: [doc], texturas: {}}, METRICAS_PRUEBA);
  const e = renderizarRaiz({catalogo: env.catalogo, ref: `${NS_G}.root`, form: {botones: []}, pantalla: {w: 400, h: 400}, medirTexto: env.medirTexto, tamanoTextura: env.tamanoTextura});
  return {e, env, doc};
}

test('el flipbook de detailCard (uv: @ref) se engancha como animación', () => {
  const {e, env} = escenaGenerada();
  const caja = todasCajas(e.raiz).find((c) => c.nombre === `${NS_G}_ficha_motion`);
  assert.ok(caja, 'caja del flipbook');
  assert.deepEqual(caja.datos.animProps, {uv: `${NS_G}.${NS_G}_ficha_flipbook`});
  const r = crearReproductor(Object.values(caja.datos.animProps), env.catalogo);
  assert.deepEqual(r.avisos, []);
  assert.deepEqual([0, 167, 334, 1000].map((t) => r.muestrear(t).cuadro.u), [0, 102, 204, 612]);
  assert.equal(r.muestrear(20 / 6 * 1000 + 10).cuadro.u, 0, 'loop true: vuelve al principio');
});

test('detailCard con loop false: sin next y con looping false; el simulador la reproduce una sola vez', () => {
  const {env} = escenaGenerada((s) => {
    const p = JSON.stringify(s);
    assert.ok(p.includes('"loop"'));
    const rec = (o) => { if (o && typeof o === 'object') { if ('flipbook' in o && o.flipbook) o.flipbook.loop = false; Object.values(o).forEach(rec); } };
    rec(s);
  });
  const r = crearReproductor([`${NS_G}.${NS_G}_ficha_flipbook`], env.catalogo);
  assert.equal(env.catalogo.definicion(`${NS_G}.${NS_G}_ficha_flipbook`).next, undefined);
  assert.equal(env.catalogo.definicion(`${NS_G}.${NS_G}_ficha_flipbook`).looping, false);
  assert.equal(r.muestrear(60000).terminado, true, 'con looping:false el flip_book termina');
});

test('reset_on_end en el último segmento: el valor vuelve a no definido', () => {
  const r = rep({a: {anim_type: 'alpha', from: 0, to: 1, duration: 1, reset_on_end: true}});
  cerca(r.muestrear(500).alpha, 0.5);
  const fin = r.muestrear(2000);
  assert.equal(fin.alpha, undefined);
  assert.equal(fin.terminado, true);
});

test('persistencia del valor final tras next (hold -> tween)', () => {
  const r = rep({
    a: {anim_type: 'alpha', from: 0, to: 0, duration: 1, next: '@t.b'},
    b: {anim_type: 'offset', from: [0, 0], to: [8, 8], duration: 1},
  });
  const e = r.muestrear(1500);
  assert.equal(e.alpha, 0);
  cercaLista(e.offset, [4, 4]);
  cerca(r.muestrear(9000).alpha, 0);
  const sin = rep({
    a: {anim_type: 'alpha', from: 0.2, to: 0.7, duration: 1, reset_on_end: true, next: '@t.b'},
    b: {anim_type: 'wait', duration: 1},
  });
  assert.equal(sin.muestrear(1500).alpha, undefined);
});

test('color admite RGB y RGBA', () => {
  const r = rep({a: {anim_type: 'color', from: [0, 0, 0, 1], to: [1, 1, 1, 0], duration: 1}});
  cercaLista(r.muestrear(500).color, [0.5, 0.5, 0.5, 0.5]);
  assert.deepEqual(r.avisos, []);
});

test('$variables en from/to/duration se resuelven con el ámbito del catálogo', () => {
  const r = rep({a: {anim_type: 'alpha', 'duration': '$d', from: '$f', to: 1, '$d|default': 2, '$f|default': 0.5}});
  cerca(r.muestrear(1000).alpha, 0.75);
  assert.deepEqual(r.avisos, []);
});

test('clip center/up/down por el reproductor', () => {
  for (const dir of ['center', 'up', 'down']) {
    const r = rep({a: {anim_type: 'clip', from: 0, to: 1, duration: 1}}, undefined, {clipDireccion: dir});
    const e = r.muestrear(500);
    cerca(e.clipRatio, 0.5);
    assert.equal(e.clipDireccion, dir);
  }
  const mala = rep({a: {anim_type: 'clip', from: 0, to: 1, duration: 1}}, undefined, {clipDireccion: 'diag'});
  assert.equal(mala.muestrear(0).clipDireccion, 'left');
  assert.ok(mala.avisos.some((a) => a.includes('diag')));
});

test('looping:false seguido de next: encadena al terminar los cuadros', () => {
  const r = rep({
    a: {anim_type: 'flip_book', initial_uv: [0, 0], frame_count: 2, frame_step: 8, fps: 2, looping: false, next: '@t.b'},
    b: {anim_type: 'alpha', from: 0, to: 1, duration: 1},
  });
  assert.equal(r.muestrear(900).cuadro.u, 8);
  assert.equal(r.muestrear(900).actual, 't.a');
  cerca(r.muestrear(1500).alpha, 0.5);
  assert.equal(r.muestrear(1500).cuadro.u, 8, 'el último cuadro persiste');
});

test('motor: aseprite sin proveedor avisa una vez (un solo cuadro), válido no avisa, ramas ocultas no avisan, initial_uv de aseprite se acepta', () => {
  const doc = {namespace: 'm',
    m: {type: 'panel', size: [10, 10], controls: [
      {v: {type: 'panel', anims: ['@m.m_ase']}},
      {oculto: {type: 'panel', visible: false, anims: ['@m.m_raro']}},
    ]},
    m_ase: {anim_type: 'aseprite_flip_book', aseprite: 'textures/x', initial_uv: [0, 0]},
    m_raro: {anim_type: 'alpha', from: 0, to: 1, duration: 1, rareza: 1}};
  const env = crearEntornoRender({documentos: [doc], texturas: {}}, METRICAS_PRUEBA);
  const base = {catalogo: env.catalogo, ref: 'm.m', form: {botones: []}, pantalla: {w: 50, h: 50}, medirTexto: env.medirTexto, tamanoTextura: env.tamanoTextura};
  const e = renderizarRaiz(base);
  assert.equal(e.avisos.length, 1);
  assert.match(e.avisos[0], /m\.m_ase: aseprite_flip_book: un solo cuadro en el simulador/);
  const con = renderizarRaiz({...base, aseprite: () => undefined});
  assert.ok(con.avisos.some((a) => a.includes('aseprite')));
  const ok = renderizarRaiz({...base, aseprite: () => ({frames: [{x: 0, y: 0, w: 1, h: 1, duracion: 100}]})});
  assert.deepEqual(ok.avisos, []);
});
