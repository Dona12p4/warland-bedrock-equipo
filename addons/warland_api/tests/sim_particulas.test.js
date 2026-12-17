// Calidad juego, Plan B, Task 1: dibujo/particulas.js (definiciones, Molang, emisores en forma cerrada y sistema de cuadros).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const imp = (p) => import(pathToFileURL(path.resolve(p)).href);
const P = await imp('tools/simulador/dibujo/particulas.js');
const {crearAleatorio} = await imp('tools/simulador/animacion/molang.js');

const mezcla = (a, b) => { const h = Math.imul(a ^ Math.imul(b, 0x9E3779B1), 0x85EBCA6B); return (h ^ (h >>> 15)) >>> 0; };
const colector = () => { const avisos = []; return {avisos, aviso: (m) => avisos.push(m), supuesto() {}}; };
const efecto = (comps, extra = {}, material = 'particles_alpha') => ({
  format_version: '1.10.0',
  particle_effect: {description: {identifier: 'wl:p', basic_render_parameters: {material, texture: 'textures/particle/p'}}, components: comps, ...extra},
});
const BASE = {
  'minecraft:emitter_rate_instant': {num_particles: 8},
  'minecraft:emitter_lifetime_once': {active_time: 1},
  'minecraft:emitter_shape_sphere': {radius: 0.5},
  'minecraft:particle_lifetime_expression': {max_lifetime: 1.5},
  'minecraft:particle_appearance_billboard': {size: [0.1, 0.1], facing_camera_mode: 'lookat_xyz', uv: {texture_width: 128, texture_height: 128, uv: [0, 0], uv_size: [16, 16]}},
  'minecraft:particle_appearance_tinting': {color: [1, 0.5, 0, 0.8]},
};
const con = (cambios, extra, material) => efecto({...BASE, ...cambios}, extra, material);
const def = (json, av = colector()) => P.leerParticula(json, {id: 'p', avisos: av});
const frame = (d, eventos, t, {semilla = 7, av = colector(), ancla = [0, 0, 0]} = {}) =>
  P.cuadrosEn(P.crearEmisores({eventos, semilla}), t, {definiciones: {p: d}, anclaDe: () => ancla, avisos: av});
const EV = [{t_s: 0.25, id: 'p'}];

test('(a) instant: tamaño, color, UV y material; antes y después de la vida no hay cuadros y anclaDe es perezoso', () => {
  const av = colector(); const d = def(con({}, {}, 'particles_add'), av);
  let llamadas = 0; const anclaDe = () => { llamadas++; return [0, 0, 0]; };
  const em = P.crearEmisores({eventos: EV, semilla: 3});
  const f = (t) => P.cuadrosEn(em, t, {definiciones: {p: d}, anclaDe, avisos: av});
  assert.equal(f(0.2).length, 0); assert.equal(f(1.75).length, 0); assert.equal(llamadas, 0);
  const c = f(0.75);
  assert.equal(c.length, 8);
  for (const q of c) {
    assert.deepEqual(q.mitad, [1.6, 1.6]); assert.deepEqual(q.color, [1, 0.5, 0, 0.8]);
    assert.deepEqual(q.uv, [0, 0, 0.125, 0.125]); assert.equal(q.material, 'particles_add'); assert.equal(q.textura, 'textures/particle/p');
  }
  assert.deepEqual(av.avisos, []);
});

test('(b) determinismo, semilla y orden de consulta', () => {
  const d = def(con({'minecraft:particle_appearance_billboard': {size: ['math.random(0.1, 0.2)', 0.1]}}));
  assert.deepEqual(frame(d, EV, 0.75), frame(d, EV, 0.75));
  assert.notDeepEqual(frame(d, EV, 0.75, {semilla: 8}).map((c) => c.centro), frame(d, EV, 0.75).map((c) => c.centro));
  const em = P.crearEmisores({eventos: EV, semilla: 7}); const o = {definiciones: {p: d}, anclaDe: () => [0, 0, 0], avisos: colector()};
  P.cuadrosEn(em, 1.2, o);
  assert.deepEqual(P.cuadrosEn(em, 0.5, o), frame(d, EV, 0.5));
  const a = frame(d, EV, 0.5); const b = frame(d, EV, 0.5);
  assert.equal(a[0].mitad[0], b[0].mitad[0]);
});

test('(c) Molang: particle_random, math, ternario; variables ajenas y query', () => {
  const sem = 5; const sE = mezcla(sem, 1); const sP = mezcla(sE, 1);
  const r = crearAleatorio(sP); const r1 = r();
  const rE = crearAleatorio(sE); rE();
  const d = def(con({
    'minecraft:emitter_rate_instant': {num_particles: 1},
    'minecraft:emitter_lifetime_once': {active_time: 3},
    'minecraft:particle_appearance_billboard': {size: ['math.abs(variable.particle_random_1) * 0.5', 'variable.emitter_lifetime > 2 ? 0.25 : 0.5']},
  }));
  const [c] = frame(d, [{t_s: 0, id: 'p'}], 0.5, {semilla: sem});
  assert.ok(Math.abs(c.mitad[0] - r1 * 0.5 * 16) < 1e-9);
  assert.equal(c.mitad[1], 4);
  const av = colector();
  const e = def(con({'minecraft:particle_appearance_billboard': {size: ['variable.wl_otra', 'query.anim_time']}}), av);
  const [q] = frame(e, EV, 0.75, {av});
  assert.deepEqual(q.mitad, [0, 0]);
  assert.equal(av.avisos.filter((m) => m.includes('variable wl_otra no definida')).length, 1);
  assert.equal(av.avisos.filter((m) => m.includes('q.anim_time')).length, 1);
});

test('(d) steady: ritmo, max_particles vivas y topes', () => {
  const st = (rate, max, extra = {}) => def(con({
    'minecraft:emitter_rate_instant': undefined, 'minecraft:emitter_rate_steady': {spawn_rate: rate, max_particles: max},
    'minecraft:emitter_lifetime_once': {active_time: 2}, 'minecraft:particle_lifetime_expression': {max_lifetime: 5}, ...extra,
  }));
  const d = st(10, 5); const ev0 = [{t_s: 0, id: 'p'}];
  assert.equal(frame(d, ev0, 0.35).length, 4);
  for (const t of [0.5, 1, 1.5, 1.99, 3]) assert.ok(frame(d, ev0, t).length <= 5);
  // con el emisor lleno no nacen más: se conservan las más antiguas (índices 0..4), no las más recientes
  assert.deepEqual(frame(d, ev0, 1).map((c) => c.orden % 1e9).sort((x, y) => x - y), [0, 1, 2, 3, 4]);
  // al morir las más antiguas nacen otras: vida 0,5 s, a t = 1,05 viven las nacidas en 0,6..1,0
  const corto = st(10, 5, {'minecraft:particle_lifetime_expression': {max_lifetime: 0.5}});
  assert.deepEqual(frame(corto, ev0, 1.05).map((c) => c.orden % 1e9).sort((x, y) => x - y), [6, 7, 8, 9, 10]);
  assert.equal(frame(st(10, 100), ev0, 4).length, 20); // tras t=2 no nacen más
  const av = colector(); const grande = st(100000, 1000000);
  assert.equal(frame(grande, ev0, 1, {av}).length, 200);
  assert.equal(av.avisos.filter((m) => m.includes('tope')).length, 1);
  const av2 = colector();
  const mil = def(con({'minecraft:emitter_rate_instant': {num_particles: 5000000}}), av2);
  assert.equal(frame(mil, EV, 0.5, {av: av2}).length, 200);
  const muchos = Array.from({length: 20}, () => ({t_s: 0, id: 'p'})); const av3 = colector();
  assert.equal(frame(mil, muchos, 0.5, {av: av3}).length, 2000);
  assert.equal(av3.avisos.filter((m) => m.includes('2000')).length, 1);
});

test('(e) movimiento: aceleración, arrastre, paramétrico y X negada', () => {
  const sinV = def(con({'minecraft:emitter_shape_point': {direction: [0, 0, 0]}, 'minecraft:emitter_shape_sphere': undefined, 'minecraft:emitter_rate_instant': {num_particles: 1}}));
  const base = (mov, extra = {}) => def(con({'minecraft:emitter_shape_sphere': undefined, 'minecraft:emitter_shape_point': {direction: [0, 0, 0]}, 'minecraft:emitter_rate_instant': {num_particles: 1}, ...mov, ...extra}));
  const y = (d, t) => frame(d, [{t_s: 0, id: 'p'}], t)[0].centro;
  assert.ok(sinV);
  const quieta = y(base({}), 1);
  assert.deepEqual(quieta, [0, 0, 0]);
  const acel = base({'minecraft:particle_motion_dynamic': {linear_acceleration: [0, -1, 0]}});
  assert.ok(Math.abs(y(acel, 1)[1] - -0.5 * 16) < 1e-9);
  const k = 1; const arr = base({'minecraft:particle_motion_dynamic': {linear_acceleration: [0, -1, 0], linear_drag_coefficient: k}});
  const t = 1; const esperado = (-1 * t / k + (0 + 1 / k) * (1 - Math.exp(-k * t)) / k) * 16;
  assert.ok(Math.abs(y(arr, t)[1] - esperado) < 1e-9);
  const par = base({'minecraft:particle_motion_parametric': {relative_position: ['0', 'variable.particle_age', '0']}});
  assert.ok(Math.abs(y(par, 0.5)[1] - 0.5 * 16) < 1e-9);
  const vel = base({'minecraft:particle_initial_speed': [1, 0, 0], 'minecraft:particle_motion_dynamic': {}});
  assert.deepEqual(y(base({'minecraft:particle_initial_speed': [1, 0, 0]}), 1), [0, 0, 0]); // R1: sin motion_dynamic queda quieta
  assert.ok(y(vel, 1)[0] < 0 && Math.abs(y(vel, 1)[0] + 16) < 1e-9);
});

test('(f) forma y dirección', () => {
  const unaEn = (comps) => def(con({'minecraft:emitter_shape_sphere': undefined, 'minecraft:emitter_rate_instant': {num_particles: 30}, ...comps}));
  const cs = (d, t = 0.25) => frame(d, [{t_s: 0, id: 'p'}], t);
  for (const q of cs(unaEn({'minecraft:emitter_shape_box': {half_dimensions: [1, 2, 3]}}))) {
    assert.ok(Math.abs(q.centro[0]) <= 16 && Math.abs(q.centro[1]) <= 32 && Math.abs(q.centro[2]) <= 48);
  }
  for (const q of cs(unaEn({'minecraft:emitter_shape_box': {half_dimensions: [1, 2, 3], surface_only: true}}))) {
    const n = [Math.abs(q.centro[0]) / 16, Math.abs(q.centro[1]) / 32, Math.abs(q.centro[2]) / 48];
    assert.ok(Math.max(...n) > 1 - 1e-9);
  }
  for (const q of cs(unaEn({'minecraft:emitter_shape_disc': {radius: 2, plane_normal: 'y', offset: [0, 1, 0]}}))) assert.ok(Math.abs(q.centro[1] - 16) < 1e-9);
  const punto = unaEn({'minecraft:emitter_shape_point': {}, 'minecraft:particle_initial_speed': 2, 'minecraft:particle_motion_dynamic': {}, 'minecraft:particle_lifetime_expression': {max_lifetime: 5}});
  const dist = cs(punto, 1).map((q) => Math.hypot(...q.centro) / 16);
  assert.ok(dist.every((x) => Math.abs(x - 2) < 1e-9));
  assert.ok(new Set(cs(punto, 1).map((q) => q.centro.join())).size > 1);
  const cero = unaEn({'minecraft:emitter_shape_point': {direction: [0, 0, 0]}, 'minecraft:particle_initial_speed': 2, 'minecraft:particle_motion_dynamic': {}});
  assert.ok(cs(cero, 1).every((q) => Math.hypot(...q.centro) === 0));
});

test('(g) apariencia: gradiente, hex, flipbook y orientación', () => {
  const uno = (billboard, tinte) => def(con({
    'minecraft:emitter_rate_instant': {num_particles: 1}, 'minecraft:emitter_shape_sphere': undefined,
    'minecraft:particle_appearance_billboard': {size: [0.1, 0.1], ...billboard}, ...(tinte ? {'minecraft:particle_appearance_tinting': tinte} : {}),
  }));
  const una = (d, t) => frame(d, [{t_s: 0, id: 'p'}], t)[0];
  const grad = uno({}, {color: {interpolant: 'variable.particle_age / variable.particle_lifetime', gradient: {'0.0': '#FF0000', '0.5': '#00FF00', '1.0': '#0000FF'}}});
  assert.deepEqual(una(grad, 0.75).color, [0, 1, 0, 1]);
  const lista = uno({}, {color: {interpolant: 'variable.particle_age / variable.particle_lifetime', gradient: ['#FF0000', '#00FF00', '#0000FF']}});
  assert.deepEqual(una(lista, 0.75).color, [0, 1, 0, 1]);
  assert.ok(Math.abs(una(uno({}, {color: '#80FF0000'}), 0.1).color[3] - 128 / 255) < 1e-9);
  const flip = (loop) => uno({uv: {texture_width: 64, texture_height: 16, flipbook: {base_UV: [0, 0], size_UV: [16, 16], step_UV: [16, 0], frames_per_second: 10, max_frame: 4, loop}}});
  assert.ok(Math.abs(una(flip(false), 0.3).uv[0] - 3 * 16 / 64) < 1e-9);
  assert.ok(Math.abs(una(flip(true), 0.5).uv[0] - 16 / 64) < 1e-9);
  assert.equal(una(uno({facing_camera_mode: 'lookat_y'}), 0.1).orientacion, 'lookat_y');
  assert.equal(una(uno({facing_camera_mode: 'rotate_xyz'}), 0.1).orientacion, 'rotate_xyz');
  const av = colector(); const raro = def(con({'minecraft:particle_appearance_billboard': {size: [1, 1], facing_camera_mode: 'emitter_transform_xz'}}), av);
  assert.ok(av.avisos.some((m) => m.includes('emitter_transform_xz')));
  assert.equal(frame(raro, EV, 0.75)[0].orientacion, 'lookat_xyz');
});

test('(h) avisos por campo, JSON roto y vida no positiva', () => {
  const campos = {
    particle_motion_collision: {}, particle_lifetime_events: {}, emitter_shape_custom: {}, emitter_lifetime_looping: {active_time: 1},
  };
  for (const [k, v] of Object.entries(campos)) {
    const av = colector(); def(con({[`minecraft:${k}`]: v}), av);
    assert.equal(av.avisos.filter((m) => m.includes(k)).length, 1, k);
  }
  const avC = colector(); def(con({}, {curves: {}}), avC);
  assert.equal(avC.avisos.filter((m) => m.includes('curves')).length, 1);
  const av = colector(); def(con({'minecraft:particle_appearance_lighting': {}, 'minecraft:emitter_local_space': {position: true}, 'minecraft:particle_expire_if_in_blocks': ['a']}), av);
  assert.deepEqual(av.avisos, []);
  const roto = colector();
  assert.equal(def({particle_effect: {description: {identifier: 'x'}}}, roto), null);
  assert.equal(def(null, roto), null);
  assert.ok(roto.avisos.every((m) => m === 'partícula p: definición no válida'));
  for (const vida of [0, -1]) {
    const q = frame(def(con({'minecraft:particle_lifetime_expression': {max_lifetime: vida}})), EV, 0.5);
    assert.equal(q.length, 0);
  }
});

test('(i) sistema: textura sin caché, avisos reemitidos, UV en texels y id sin definición', () => {
  const tex = {ancho: 2, alto: 2, rgba: new Uint8Array(16)};
  let n = 0;
  const sis = P.crearSistemaParticulas({
    paquete: {particulas: {'wl:p': con({'minecraft:particle_motion_collision': {}}), }, efectosParticula: {corto: 'wl:p'}},
    eventos: [{t_s: 0, id: 'corto'}, {t_s: 0, id: 'fantasma'}], semilla: 1, anclaDe: () => [0, 0, 0],
    texturaDe: () => (n++ === 0 ? null : tex),
  });
  const a1 = colector(); const c1 = sis.cuadros(0.5, a1);
  assert.equal(c1.length, 8);
  assert.deepEqual(c1[0].textura.rgba, [255, 255, 255, 255]); assert.deepEqual(c1[0].uv, [0, 0, 1, 1]);
  assert.equal(a1.avisos.filter((m) => m.includes('sin textura textures/particle/p')).length, 1);
  const a2 = colector(); const c2 = sis.cuadros(0.5, a2);
  assert.equal(c2[0].textura, tex);
  assert.deepEqual(c2[0].uv, [0, 0, 0.125 * 2, 0.125 * 2]);
  assert.ok(!a2.avisos.some((m) => m.includes('sin textura')));
  for (const a of [a1, a2]) {
    assert.equal(a.avisos.filter((m) => m.includes('particle_motion_collision')).length, 1);
    assert.equal(a.avisos.filter((m) => m.includes('fantasma') && m.includes('sin definición')).length, 1);
  }
  assert.equal(c2.every((q) => q.id === 'corto'), true);
});

test('fix: rotación paramétrica 0, topes, textura, sin emitter_rate y avisos menores', () => {
  const uno = {'minecraft:emitter_rate_instant': {num_particles: 1}, 'minecraft:emitter_shape_sphere': undefined};
  const rot = def(con({...uno, 'minecraft:particle_initial_spin': {rotation_rate: 90}, 'minecraft:particle_motion_parametric': {relative_position: [0, 0, 0], rotation: 0}}));
  assert.equal(frame(rot, [{t_s: 0, id: 'p'}], 0.5)[0].giro, 0);
  // el presupuesto de iteraciones avisa de tope aunque max_particles < 200
  const av = colector(); const ev0 = [{t_s: 0, id: 'p'}];
  const corta = def(con({'minecraft:emitter_rate_instant': undefined, 'minecraft:emitter_rate_steady': {spawn_rate: 1000, max_particles: 50}, 'minecraft:emitter_lifetime_once': {active_time: 10}, 'minecraft:particle_lifetime_expression': {max_lifetime: 0.01}}));
  assert.ok(frame(corta, ev0, 5, {av}).length < 50);
  assert.equal(av.avisos.filter((m) => m.includes('tope')).length, 1);
  // max_particles exacto de 200 que trunca es del efecto, no un tope
  const av2 = colector();
  const dos = def(con({'minecraft:emitter_rate_instant': {num_particles: 500}, 'minecraft:emitter_rate_steady': {spawn_rate: 1000, max_particles: 200}, 'minecraft:emitter_lifetime_once': {active_time: 10}, 'minecraft:particle_lifetime_expression': {max_lifetime: 50}}));
  assert.equal(frame(dos, ev0, 1, {av: av2}).length, 200);
  assert.equal(av2.avisos.filter((m) => m.includes('tope')).length, 0);
  // texture_width <= 0 -> 1 con aviso
  const av3 = colector();
  const tw = def(con({'minecraft:particle_appearance_billboard': {size: [1, 1], uv: {texture_width: 0, texture_height: 8, uv: [0, 0], uv_size: [4, 4]}}}));
  const [q] = frame(tw, EV, 0.5, {av: av3});
  assert.deepEqual(q.uv, [0, 0, 4, 0.5]);
  assert.ok(av3.avisos.some((m) => m.includes('texture_width')));
  // sin emitter_rate: nada y un aviso
  const av4 = colector(); const sin = def(con({'minecraft:emitter_rate_instant': undefined}), av4);
  assert.equal(frame(sin, EV, 0.5).length, 0);
  assert.equal(av4.avisos.filter((m) => m.includes('sin emitter_rate')).length, 1);
  // menores
  const av5 = colector(); def(con({'minecraft:particle_motion_dynamic': {rotation_drag_coefficient: '0'}}), av5); def(con({'minecraft:particle_motion_dynamic': {rotation_drag_coefficient: 0}}), av5);
  assert.deepEqual(av5.avisos, []);
  const av6 = colector(); def(con({'minecraft:particle_appearance_tinting': {color: 'rojo'}}), av6);
  assert.ok(av6.avisos.some((m) => m.includes('particle_appearance_tinting.color')));
  const av7 = colector();
  frame(def(con({'minecraft:particle_motion_dynamic': {linear_acceleration: ['variable.particle_age', 0, 0]}, 'minecraft:particle_motion_parametric': {relative_position: [0, 0, 0]}})), EV, 0.5, {av: av7});
  assert.deepEqual(av7.avisos, []);
});
