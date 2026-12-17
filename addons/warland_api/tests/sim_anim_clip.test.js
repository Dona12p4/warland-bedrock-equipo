// Motor de animación, Task 6: clip de animación.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const imp = (r) => import(pathToFileURL(path.resolve(r)).href);
const {crearClip, muestrearClip, eventosEntre, tiempoDeClip} = await imp('tools/simulador/animacion/clip.js');
const {crearAleatorio} = await imp('tools/simulador/animacion/molang.js');
const {crearInforme} = await imp('tools/simulador/revisor/informe.js');

function nuevo(tabla = {}) {
  const inf = crearInforme();
  const ctx = {
    v: new Map(), t: new Map(), avisos: inf, aleatorio: crearAleatorio(1),
    consulta: (n) => (Object.hasOwn(tabla, n) ? tabla[n] : undefined),
    contexto: () => undefined,
  };
  return {inf, ctx, avisos: () => inf.resultado().avisos};
}
const rot = (def, t, tabla) => {
  const n = nuevo(tabla);
  const clip = crearClip('a', def, n.inf);
  return muestrearClip(clip, t, n.ctx);
};
const BASE = (extra = {}) => ({animation_length: 1, bones: {Cuerpo: {rotation: {'0': [0, 0, 0], '1': [0, 90, 0]}}}, ...extra});

test('lineal, fin y bucles', () => {
  assert.deepEqual(rot(BASE({loop: false}), 0.5).huesos.cuerpo.rot, [0, 45, 0]);
  const fin = rot(BASE({loop: false}), 2);
  assert.deepEqual(fin.huesos.cuerpo.rot, [0, 90, 0]);
  assert.equal(fin.terminado, true);
  assert.deepEqual(rot(BASE({loop: true}), 1.5).huesos.cuerpo.rot, [0, 45, 0]);
  const hold = rot(BASE({loop: 'hold_on_last_frame'}), 5);
  assert.deepEqual(hold.huesos.cuerpo.rot, [0, 90, 0]);
  assert.equal(hold.terminado, false);
  assert.equal(hold.longitud_s, 1);
});

test('step, catmullrom y pre/post', () => {
  const st = {animation_length: 2, bones: {a: {position: {'0': {post: [0, 0, 0], lerp_mode: 'step'}, '1': [10, 0, 0]}}}};
  assert.deepEqual(rot(st, 0.99).huesos.a.pos, [0, 0, 0]);
  const cm = {animation_length: 3, bones: {a: {position: {
    '0': {post: [0, 0, 0], lerp_mode: 'catmullrom'}, '1': {post: [1, 0, 0], lerp_mode: 'catmullrom'},
    '2': {post: [1, 0, 0], lerp_mode: 'catmullrom'}, '3': {post: [0, 0, 0], lerp_mode: 'catmullrom'}}}}};
  assert.ok(Math.abs(rot(cm, 1).huesos.a.pos[0] - 1) < 1e-9);
  assert.ok(Math.abs(rot(cm, 2).huesos.a.pos[0] - 1) < 1e-9);
  const v = rot(cm, 1.5).huesos.a.pos[0];
  assert.ok(v > 1.01 && v < 1.2, `catmullrom en 1.5 = ${v}`);
  const pp = {animation_length: 1, bones: {a: {rotation: {'0.5': {pre: [10, 0, 0], post: [20, 0, 0]}}}}};
  assert.deepEqual(rot(pp, 0.49).huesos.a.rot, [10, 0, 0]);
  assert.deepEqual(rot(pp, 0.5).huesos.a.rot, [20, 0, 0]);
});

test('expresiones, claves como cadena y start_delay', () => {
  const e = {animation_length: 1, bones: {a: {rotation: ['0', 'math.sin(q.anim_time * 90) * 10', 0]}}};
  assert.deepEqual(rot(e, 0, {anim_time: 1}).huesos.a.rot, [0, 10, 0]);
  const orden = {animation_length: 1, bones: {a: {position: {'0.0': [0, 0, 0], '1.0': [100, 0, 0], '0.25': [0, 0, 0], '0.5': [40, 0, 0]}}}};
  assert.deepEqual(rot(orden, 0.5).huesos.a.pos, [40, 0, 0]);
  assert.ok(Math.abs(rot(orden, 0.375).huesos.a.pos[0] - 20) < 1e-9);
  const sd = BASE({start_delay: '0.5'});
  assert.deepEqual(rot(sd, 0.3).huesos.cuerpo.rot, [0, 0, 0]);
  assert.deepEqual(rot(sd, 1.0).huesos.cuerpo.rot, [0, 45, 0]);
});

test('relative_to se conserva; longitud por defecto', () => {
  const n = nuevo();
  const clip = crearClip('a', {bones: {a: {rotation: {'0': {post: [0, 0, 0], relative_to: {rotation: 'entity'}}, '2': [0, 0, 0]}}}}, n.inf);
  const m = muestrearClip(clip, 1, n.ctx);
  assert.equal(m.longitud_s, 2);
  assert.deepEqual(m.huesos.a.relativoA, {rot: 'entity'});
  assert.equal(n.avisos().length, 0);
  crearClip('b', {bones: {a: {rotation: {'0': {post: [0, 0, 0], relative_to: 'world'}}}}}, n.inf);
  assert.ok(n.avisos().some((a) => a.includes('relative_to')));
});

test('eventosEntre', () => {
  const n = nuevo();
  const def = {animation_length: 1, loop: true,
    sound_effects: {'0.5': {effect: 'golpe'}},
    particle_effects: {'0.25': {effect: 'chispa', locator: 'punta'}},
    timeline: {'0.75': ['v.x = 1']}};
  const clip = crearClip('a', def, n.inf);
  const s = (d, h) => eventosEntre(clip, d, h, n.ctx).filter((e) => e.tipo === 'sonido');
  assert.equal(s(0.4, 0.6).length, 1);
  assert.equal(s(0.5, 0.6).length, 0);
  assert.equal(s(1.4, 1.6).length, 1);
  assert.equal(s(1.4, 1.6)[0].t_s, 1.5);
  const p = eventosEntre(clip, 0, 0.3, n.ctx);
  assert.deepEqual(p, [{tipo: 'particula', t_s: 0.25, id: 'chispa', localizador: 'punta'}]);
  const tl = eventosEntre(clip, 0.7, 0.8, n.ctx);
  assert.equal(tl[0].tipo, 'timeline');
  assert.deepEqual(tl[0].expresiones, ['v.x = 1']);
  assert.equal(n.ctx.v.get('x'), 1);
  const sinBucle = crearClip('b', {...def, loop: false}, n.inf);
  assert.equal(eventosEntre(sinBucle, 1.4, 1.6, n.ctx).length, 0);
});

test('tiempoDeClip', () => {
  const n = nuevo({anim_time: 0.3, delta_time: 0.1});
  assert.ok(Math.abs(tiempoDeClip({}, 'q.anim_time + q.delta_time * 2', {tiempo_s: 0.3, dt_s: 0.1}, n.ctx) - 0.5) < 1e-9);
  assert.equal(tiempoDeClip({}, undefined, {tiempo_s: 1, dt_s: 0.25}, n.ctx), 1.25);
  assert.equal(tiempoDeClip({}, '0/0', {tiempo_s: 1, dt_s: 0.25}, n.ctx), 0);
  const b = nuevo();
  assert.equal(tiempoDeClip({}, '-5', {tiempo_s: 1, dt_s: 0.25}, b.ctx), 0);
  assert.ok(b.avisos().length >= 1);
});

test('casos límite sin excepción', () => {
  assert.doesNotThrow(() => rot({animation_length: 0, loop: true, bones: {a: {rotation: [1, 2, 3]}}}, 5));
  assert.deepEqual(rot({animation_length: 0, loop: true, bones: {a: {rotation: [1, 2, 3]}}}, 5).huesos.a.rot, [1, 2, 3]);
  assert.deepEqual(rot({bones: {a: {rotation: {'1': [5, 5, 5]}}}, loop: true}, 0.2).huesos.a.rot, [5, 5, 5]);
  assert.deepEqual(rot({animation_length: 1, bones: {a: {rotation: {'1': [10, 0, 0], '0': [0, 0, 0]}}}}, 0.5).huesos.a.rot, [5, 0, 0]);
  assert.deepEqual(rot({animation_length: 1, loop: true}, 0.5).huesos, {});
  assert.deepEqual(rot(undefined, 0.5).huesos, {});
  assert.deepEqual(eventosEntre(crearClip('a', {loop: true}, nuevo().inf), 0, 10, nuevo().ctx), []);
});

test('valores no soportados avisan y caen al supuesto', () => {
  const n = nuevo();
  crearClip('x', {loop: 'raro', animation_length: -3, bones: {A: {rotation: {'0': {post: [0, 0, 0], lerp_mode: 'bezier'}, '2': [0, 10, 0]}}}}, n.inf);
  const av = n.avisos().join('\n');
  assert.match(av, /lerp_mode 'bezier'/);
  assert.match(av, /loop 'raro'/);
  assert.match(av, /animation_length no válido/);
  const m = nuevo();
  const c = crearClip('y', {loop: 'raro', animation_length: 'x', bones: {A: {rotation: {'0': [0, 0, 0], '2': [0, 10, 0]}}}}, m.inf);
  assert.equal(c.longitud_s, 2);
  assert.equal(c.loop, false);
});

test('eventos en t=0 disparan en el primer tramo que empieza en 0', () => {
  const n = nuevo();
  const clip = crearClip('e', {animation_length: 1, sound_effects: {'0.0': {effect: 'a'}}}, n.inf);
  assert.equal(eventosEntre(clip, 0, 0.1, n.ctx).length, 1);
  assert.equal(eventosEntre(clip, 0.1, 0.2, n.ctx).length, 0);
});

test('tope de vueltas avisa; anim_time_update numérico funciona', () => {
  const n = nuevo();
  const clip = crearClip('b', {animation_length: 0.001, loop: true, sound_effects: {'0.0': {effect: 'a'}}}, n.inf);
  eventosEntre(clip, 0, 1000, n.ctx);
  assert.ok(n.avisos().some((a) => a.includes('vueltas')));
  assert.equal(tiempoDeClip({}, 0, {tiempo_s: 1, dt_s: 0.25}, n.ctx), 0);
  assert.equal(tiempoDeClip({}, 2, {tiempo_s: 1, dt_s: 0.25}, n.ctx), 2);
  assert.equal(tiempoDeClip({}, {}, {tiempo_s: 1, dt_s: 0.25}, n.ctx), 1.25);
  assert.ok(n.avisos().some((a) => a.includes('tipo no soportado')));
});

test('el evento de t=0 no se repite con tramos de dt=0', () => {
  const n = nuevo();
  const clip = crearClip('e', {animation_length: 1, sound_effects: {'0.0': {effect: 'a'}}}, n.inf);
  assert.equal(eventosEntre(clip, 0, 0, n.ctx).length, 0);
  assert.equal(eventosEntre(clip, 0, 0, n.ctx).length, 0);
  assert.equal(eventosEntre(clip, 0, 0.1, n.ctx).length, 1);
});
