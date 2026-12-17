// Motor de animación, Task 7: controlador de animación.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const imp = (r) => import(pathToFileURL(path.resolve(r)).href);
const {crearControlador, avanzarControlador, reiniciarControlador} = await imp('tools/simulador/animacion/controlador.js');
const {crearAleatorio} = await imp('tools/simulador/animacion/molang.js');
const {crearInforme} = await imp('tools/simulador/revisor/informe.js');
const {SUPUESTOS_POR_DEFECTO} = await imp('tools/simulador/animacion/supuestos.js');

function nuevo(tabla = {}, extra = {}) {
  const inf = crearInforme();
  const ctx = {
    v: new Map(), t: new Map(), avisos: inf, aleatorio: crearAleatorio(1),
    consulta: (n) => (Object.hasOwn(tabla, n) ? tabla[n] : undefined),
    contexto: () => undefined, ...extra,
  };
  return {inf, ctx, tabla, avisos: () => inf.resultado().avisos};
}
const S = SUPUESTOS_POR_DEFECTO;
const IDLE_WALK = (idle = {}, walk = {}) => ({
  initial_state: 'idle',
  states: {
    idle: {animations: ['idle_anim'], transitions: [{walk: 'q.ground_speed > 0.1'}], ...idle},
    walk: {animations: ['walk_anim'], transitions: [{idle: 'q.ground_speed <= 0.1'}], ...walk},
  },
});
const pesos = (r) => Object.fromEntries(r.animaciones.map((a) => [a.nombre, a.peso]));

test('idle a walk reinicia el tiempo; la misma condición no reinicia', () => {
  const n = nuevo({ground_speed: 0});
  const c = crearControlador('c', IDLE_WALK(), n.inf);
  let r = avanzarControlador(c, 0.5, n.ctx, S);
  assert.equal(r.estado, 'idle');
  assert.equal(r.tiempoEnEstado_s, 0.5);
  n.tabla.ground_speed = 1;
  r = avanzarControlador(c, 0.5, n.ctx, S);
  assert.equal(r.estado, 'walk');
  assert.equal(r.tiempoEnEstado_s, 0);
  r = avanzarControlador(c, 0.5, n.ctx, S);
  assert.equal(r.estado, 'walk');
  assert.equal(r.tiempoEnEstado_s, 0.5);
  assert.deepEqual(n.avisos(), []);
});

for (const bt of [0.5, {'0.0': 1.0, '0.5': 0.0}]) {
  test(`blend_transition ${JSON.stringify(bt)}: fundido lineal`, () => {
    const n = nuevo({ground_speed: 0});
    const c = crearControlador('c', IDLE_WALK({blend_transition: bt}), n.inf);
    avanzarControlador(c, 0.1, n.ctx, S);
    n.tabla.ground_speed = 1;
    let r = avanzarControlador(c, 0, n.ctx, S);
    assert.deepEqual(pesos(r), {idle_anim: 1, walk_anim: 0});
    r = avanzarControlador(c, 0.25, n.ctx, S);
    assert.deepEqual(pesos(r), {idle_anim: 0.5, walk_anim: 0.5});
    r = avanzarControlador(c, 0.25, n.ctx, S);
    assert.deepEqual(pesos(r), {walk_anim: 1});
  });
}

test('on_entry y on_exit escriben en ctx.v', () => {
  const n = nuevo({ground_speed: 0});
  const c = crearControlador('c', IDLE_WALK({on_exit: ['v.salio = 7'], on_entry: ['v.x = 1']}, {on_entry: ['v.x = 5']}), n.inf);
  avanzarControlador(c, 0.1, n.ctx, S);
  assert.equal(n.ctx.v.get('x'), 1);
  n.tabla.ground_speed = 1;
  const r = avanzarControlador(c, 0.1, n.ctx, S);
  assert.equal(n.ctx.v.get('x'), 5);
  assert.equal(n.ctx.v.get('salio'), 7);
  assert.deepEqual(r.eventos.map((e) => e.tipo), ['salida', 'transicion', 'entrada']);
});

test('ciclo de transiciones inmediatas: 8 y un aviso, sin colgar', () => {
  const n = nuevo();
  const c = crearControlador('c', {initial_state: 'a', states: {a: {transitions: [{b: '1'}]}, b: {transitions: [{a: '1'}]}}}, n.inf);
  const r = avanzarControlador(c, 0.05, n.ctx, S);
  assert.equal(r.eventos.filter((e) => e.tipo === 'transicion').length, 8);
  assert.equal(n.avisos().filter((a) => a.includes('ciclo de transiciones inmediatas')).length, 1);
});

test('peso por expresión con q.anim_time', () => {
  const n = nuevo();
  const c = crearControlador('c', {initial_state: 's', states: {s: {animations: [{giro: 'q.anim_time < 1'}, 'fija']}}}, n.inf);
  assert.deepEqual(pesos(avanzarControlador(c, 0.5, n.ctx, S)), {giro: 1, fija: 1});
  assert.deepEqual(pesos(avanzarControlador(c, 1, n.ctx, S)), {giro: 0, fija: 1});
});

test('todasTerminadas y anim_time del controlador llegan a las queries', () => {
  const n = nuevo({}, {todasAnimacionesTerminadas: true});
  const c = crearControlador('c', {initial_state: 's', states: {s: {transitions: [{fin: 'q.all_animations_finished'}]}, fin: {}}}, n.inf);
  const r = avanzarControlador(c, 0.1, n.ctx, S);
  assert.equal(r.estado, 'fin');
  assert.equal(r.todasTerminadas, true);
  const m = nuevo({}, {todasAnimacionesTerminadas: () => false});
  const c2 = crearControlador('c', {initial_state: 's', states: {s: {transitions: [{fin: 'q.all_animations_finished'}]}, fin: {}}}, m.inf);
  assert.equal(avanzarControlador(c2, 0.1, m.ctx, S).estado, 's');
  const k = nuevo();
  const c3 = crearControlador('c', {initial_state: 's', states: {s: {transitions: [{fin: 'q.anim_time >= 1'}]}, fin: {}}}, k.inf);
  assert.equal(avanzarControlador(c3, 0.9, k.ctx, S).estado, 's');
  assert.equal(avanzarControlador(c3, 0.2, k.ctx, S).estado, 'fin');
});

test('sin reinicio, anim_time es el tiempo total', () => {
  const n = nuevo({ground_speed: 0});
  const c = crearControlador('c', {initial_state: 'a', states: {a: {transitions: [{b: 'q.ground_speed > 0'}]}, b: {animations: [{x: 'q.anim_time'}]}}}, n.inf);
  avanzarControlador(c, 1, n.ctx, {...S, reinicio_anim_time_en_estado: false});
  n.tabla.ground_speed = 1;
  const r = avanzarControlador(c, 0.5, n.ctx, {...S, reinicio_anim_time_en_estado: false});
  assert.equal(r.animaciones[0].peso, 1.5);
});

test('variables con remap_curve', () => {
  const n = nuevo({ground_speed: 0.5});
  const c = crearControlador('c', {initial_state: 's', states: {s: {variables: {mezcla: {input: 'q.ground_speed', remap_curve: {'0.0': 0, '1.0': 10}}}}}}, n.inf);
  const r = avanzarControlador(c, 0.1, n.ctx, S);
  assert.equal(r.variables.mezcla, 5);
  assert.equal(n.ctx.v.get('mezcla'), 5);
});

test('estado inicial inexistente y transición a estado inexistente avisan', () => {
  const n = nuevo();
  const c = crearControlador('c', {initial_state: 'nada', states: {a: {transitions: [{fantasma: '1'}]}}}, n.inf);
  const r = avanzarControlador(c, 0.1, n.ctx, S);
  assert.equal(r.estado, 'a');
  const av = n.avisos();
  assert.ok(av.some((a) => a.includes("estado inicial 'nada'")));
  assert.ok(av.some((a) => a.includes("'fantasma'")));
});

test('reiniciar, dt inválido y definición vacía no lanzan', () => {
  const n = nuevo({ground_speed: 1});
  const c = crearControlador('c', IDLE_WALK(), n.inf);
  assert.equal(avanzarControlador(c, 0.1, n.ctx, S).estado, 'walk');
  reiniciarControlador(c);
  assert.equal(avanzarControlador(c, NaN, n.ctx, S).tiempoEnEstado_s, 0);
  const v = crearControlador('v', null, n.inf);
  assert.equal(avanzarControlador(v, 0.1, n.ctx, S).estado, '');
});

test('con crearContexto real: all_animations_finished sale de todasAnimacionesTerminadas', async () => {
  const {crearContexto, crearEstadoCliente} = await imp('tools/simulador/animacion/consultas.js');
  const inf = crearInforme();
  const estado = crearEstadoCliente({supuestos: S, avisos: inf});
  let fin = false;
  const ctx = crearContexto(estado, {v: new Map(), t: new Map(), avisos: inf, aleatorio: crearAleatorio(1), todasAnimacionesTerminadas: () => fin});
  const c = crearControlador('c', {initial_state: 's', states: {s: {transitions: [{fin: 'q.all_animations_finished'}]}, fin: {}}}, inf);
  assert.equal(avanzarControlador(c, 0.1, ctx, S).estado, 's');
  fin = true;
  assert.equal(avanzarControlador(c, 0.1, ctx, S).estado, 'fin');
});

test('la primera transicion verdadera gana; NaN cuenta como falso', () => {
  const n = nuevo({ground_speed: 1});
  const def = {initial_state: 'a', states: {a: {transitions: [{b: '0/0'}, {c: 'math.sqrt(-1)'}, {d: '1'}, {c: '1'}]}, b: {}, c: {}, d: {}}};
  assert.equal(avanzarControlador(crearControlador('c', def, n.inf), 0.1, n.ctx, S).estado, 'd');
});

test('animacion repetida entre estado saliente y entrante sale una vez con pesos sumados', () => {
  const n = nuevo({ground_speed: 0});
  const c = crearControlador('c', {initial_state: 'idle', states: {
    idle: {animations: ['comun'], blend_transition: 1, transitions: [{walk: 'q.ground_speed > 0.1'}]},
    walk: {animations: ['comun'], transitions: []}}}, n.inf);
  avanzarControlador(c, 0.1, n.ctx, S);
  n.tabla.ground_speed = 1;
  const r = avanzarControlador(c, 0.5, n.ctx, S);
  assert.equal(r.animaciones.length, 1);
  assert.ok(Math.abs(r.animaciones[0].peso - 1) < 1e-9);
});

test('sound_effects y particle_effects de estado salen como eventos al entrar; blend_via_shortest_path avisa', () => {
  const n = nuevo({ground_speed: 0});
  const c = crearControlador('c', {initial_state: 'a', states: {
    a: {sound_effects: [{effect: 'snd'}], particle_effects: [{effect: 'par', locator: 'loc'}], blend_via_shortest_path: true, transitions: []}}}, n.inf);
  const r = avanzarControlador(c, 0.1, n.ctx, S);
  assert.deepEqual(r.eventos.filter((e) => e.tipo === 'sonido' || e.tipo === 'particula'),
    [{tipo: 'sonido', id: 'snd', estado: 'a', t_s: 0}, {tipo: 'particula', id: 'par', localizador: 'loc', estado: 'a', t_s: 0}]);
  assert.ok(n.avisos().some((a) => /blend_via_shortest_path/.test(a)));
});

test('blend_transition en mapa cuyo último peso no es 0: aviso', () => {
  const n = nuevo({ground_speed: 0});
  crearControlador('c', IDLE_WALK({blend_transition: {'0.0': 1.0, '0.5': 0.4}}), n.inf);
  assert.ok(n.avisos().some((a) => /blend_transition termina con peso 0\.4/.test(a)), n.avisos().join('\n'));
  const m = nuevo({ground_speed: 0});
  crearControlador('c', IDLE_WALK({blend_transition: {'0.0': 1.0, '0.5': 0}}), m.inf);
  assert.ok(!m.avisos().some((a) => /blend_transition termina/.test(a)));
});
