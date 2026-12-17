// Motor de animación, Task 9: entidad en ejecución (scripts, animate, composición de pose).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const imp = (r) => import(pathToFileURL(path.resolve(r)).href);
const {crearEntidad} = await imp('tools/simulador/animacion/entidad.js');
const {crearInforme} = await imp('tools/simulador/revisor/informe.js');
const {SUPUESTOS_POR_DEFECTO: S} = await imp('tools/simulador/animacion/supuestos.js');
const {paqueteMinimo, clipGirar} = await imp('tests/helpers/paquetes_animacion.mjs');

const ENTRADA = {propiedades: {}, golpe: false, equipado: null, animacionesExtra: []};
function nueva(paqueteExtra = {}, desc = {}, opciones = {}) {
  const base = paqueteMinimo();
  const paquete = paqueteMinimo({...paqueteExtra, descripcion: {...base.descripcion, ...desc}});
  const inf = crearInforme();
  const e = crearEntidad({paquete, supuestos: S, avisos: inf, ...opciones});
  return {e, inf, avisos: () => inf.resultado().avisos};
}
const rotCuerpo = (r) => r.pose.huesos.cuerpo?.rot;

test('animate: un clip gira el hueso con el tiempo', () => {
  const n = nueva({animaciones: {'animation.giro': clipGirar('giro', 1, 90)}},
    {animaciones: {giro: 'animation.giro'}, scripts: {initialize: [], pre_animation: [], animate: [{nombre: 'giro'}]}});
  n.e.inicializar();
  assert.deepEqual(rotCuerpo(n.e.fotograma(0, 0, ENTRADA)), [0, 0, 0]);   // primera muestra en el tiempo 0
  const r = n.e.fotograma(0.5, 0.5, ENTRADA);
  assert.deepEqual(rotCuerpo(r).map((x) => +x.toFixed(6)), [0, 45, 0]);
  assert.deepEqual(r.pose.huesos.cuerpo.esc, [1, 1, 1]);
  assert.equal(r.pistas[0].tipo, 'animacion');
  assert.deepEqual(n.avisos(), []);
});

test('animate con condicion: no actúa hasta que la propiedad vale 1', () => {
  const n = nueva({animaciones: {'animation.giro': clipGirar('giro', 1, 90)}},
    {animaciones: {giro: 'animation.giro'}, scripts: {initialize: [], pre_animation: [], animate: [{nombre: 'giro', condicion: "q.property('x:on') == 1"}]}},
    {propiedades: {'x:on': 0}});
  n.e.inicializar();
  let r = n.e.fotograma(0.5, 0.5, {...ENTRADA, propiedades: {'x:on': 0}});
  assert.equal(r.pose.huesos.cuerpo, undefined);
  r = n.e.fotograma(1, 0.5, {...ENTRADA, propiedades: {'x:on': 1}});
  r = n.e.fotograma(1.5, 0.5, ENTRADA);
  assert.equal(rotCuerpo(r)[1], 45);
  assert.equal(r.pistas.length, 1);
});

test('pesos: suma, override_previous_animation y blend_weight', () => {
  const anims = {
    'animation.a': clipGirar('a', 1, 90),
    'animation.b': clipGirar('b', 1, 90),
    'animation.o': {...clipGirar('o', 1, 90), override_previous_animation: true},
    'animation.m': {...clipGirar('m', 1, 90), blend_weight: '0.5'},
  };
  const mk = (...nombres) => nueva({animaciones: anims},
    {animaciones: {a: 'animation.a', b: 'animation.b', o: 'animation.o', m: 'animation.m'},
      scripts: {initialize: [], pre_animation: [], animate: nombres.map((nombre) => ({nombre}))}});
  const y = (n) => { n.e.inicializar(); n.e.fotograma(0, 0, ENTRADA); return rotCuerpo(n.e.fotograma(1, 1, ENTRADA))[1]; };
  assert.equal(y(mk('a', 'b')), 180);
  assert.equal(y(mk('a', 'o')), 90);
  assert.equal(y(mk('m')), 45);
});

test('scripts: initialize corre una vez, pre_animation cada fotograma y los clips ven v.', () => {
  const clip = {animation_length: 1, bones: {cuerpo: {position: ['v.t0', 0, 0]}}};
  const n = nueva({animaciones: {'animation.c': clip}},
    {animaciones: {c: 'animation.c'}, scripts: {initialize: ['v.n = 3'], pre_animation: ['v.t0 = q.life_time', 'v.n = v.n + 1'], animate: ['c']}});
  n.e.inicializar();
  n.e.observar(['v.n']);
  let r;
  for (let i = 1; i <= 4; i++) r = n.e.fotograma(i * 0.25, 0.25, ENTRADA);
  assert.equal(r.observadas['v.n'], 7);
  assert.equal(r.pose.huesos.cuerpo.pos[0], 0.75);
  n.e.inicializar();
  r = n.e.fotograma(1.25, 0.25, ENTRADA);
  assert.equal(r.observadas['v.n'], 8);
});

test('controlador en animate: pista de estado con fundido', () => {
  const ctrl = {initial_state: 'a', states: {
    a: {animations: ['giro'], transitions: [{b: 'q.property(\'x:on\') == 1'}], blend_transition: 1},
    b: {animations: ['giro']},
  }};
  const n = nueva({animaciones: {'animation.giro': clipGirar('giro', 1, 90)}, controladores: {'controller.animation.c': ctrl}},
    {animaciones: {giro: 'animation.giro', c: 'controller.animation.c'}, scripts: {initialize: [], pre_animation: [], animate: ['c']}});
  n.e.inicializar();
  let r = n.e.fotograma(0.5, 0.5, ENTRADA);
  assert.deepEqual(r.pistas.filter((p) => p.tipo === 'estado').map((p) => [p.id, p.peso]), [['a', 1]]);
  r = n.e.fotograma(1, 0.5, {...ENTRADA, propiedades: {'x:on': 1}});
  const est = r.pistas.filter((p) => p.tipo === 'estado');
  assert.deepEqual(est.map((p) => p.id).sort(), ['a', 'b']);
  assert.ok(Math.abs(est.reduce((s, p) => s + p.peso, 0) - 1) < 1e-9);
});

test('observar devuelve expresiones por fotograma', () => {
  const n = nueva({}, {scripts: {initialize: [], pre_animation: ['v.x = q.delta_time * 2'], animate: []}});
  n.e.inicializar();
  n.e.observar(['v.x']);
  assert.equal(n.e.fotograma(0.5, 0.5, ENTRADA).observadas['v.x'], 1);
});

test('rig: binding que resuelve se enlaza y uno inexistente avisa', () => {
  const rig = paqueteMinimo({id: 'prueba:rig', geometrias: {'geometry.prueba': {description: {identifier: 'geometry.prueba', texture_width: 16, texture_height: 16},
    bones: [{name: 'cuerpo', pivot: [0, 0, 0]}, {name: 'RightItem', parent: 'cuerpo', pivot: [0, 0, 0]}]}}});
  const geo = (binding) => ({'geometry.prueba': {description: {identifier: 'geometry.prueba', texture_width: 16, texture_height: 16},
    bones: [{name: 'arma', binding, pivot: [0, 0, 0], cubes: [{origin: [0, 0, 0], size: [1, 1, 1], uv: [0, 0]}]}]}});
  let n = nueva({rig, geometrias: geo('q.item_slot_to_bone_name(c.item_slot)')});
  n.e.inicializar();
  let r = n.e.fotograma(0, 0, ENTRADA);
  assert.deepEqual(r.pose.enlaces, {arma: 'rig:rightitem'});
  assert.deepEqual(n.avisos(), []);
  n = nueva({rig, geometrias: geo("'noexiste'")});
  n.e.inicializar();
  r = n.e.fotograma(0, 0, ENTRADA);
  assert.equal(r.pose.enlaces?.arma, undefined);
  assert.ok(n.avisos().some((a) => a.includes('noexiste')));
});

test('animación inexistente en animate avisa; sin render_controllers no hay aspectos', () => {
  const n = nueva({}, {render_controllers: [], scripts: {initialize: [], pre_animation: [], animate: ['fantasma']}});
  n.e.inicializar();
  const r = n.e.fotograma(0, 0.05, ENTRADA);
  assert.deepEqual(r.aspectos, []);
  const av = n.avisos().join('\n');
  assert.match(av, /fantasma/);
  assert.match(av, /render_controller/i);
});

test('animacionesExtra: peso 1, parada por stopExpression con fundido de salida', () => {
  const n = nueva({animaciones: {'animation.giro': {...clipGirar('giro', 4, 360), loop: true}}}, {animaciones: {giro: 'animation.giro'}});
  n.e.inicializar();
  const extra = [{nombre: 'giro', tick: 0, blendOutTime: 1, stopExpression: "q.property('x:stop') == 1"}];
  const peso = (r) => r.pistas.find((p) => p.id === 'animation.giro')?.peso;
  let r = n.e.fotograma(1, 1, {...ENTRADA, animacionesExtra: extra});
  assert.deepEqual(rotCuerpo(r).map((x) => +x.toFixed(6)), [0, 0, 0]);
  assert.equal(peso(r), 1);
  r = n.e.fotograma(2, 1, {...ENTRADA, propiedades: {'x:stop': 1}, animacionesExtra: extra});
  assert.equal(peso(r), 1);
  r = n.e.fotograma(2.5, 0.5, {...ENTRADA, animacionesExtra: extra});
  assert.equal(peso(r), 0.5);
  r = n.e.fotograma(3, 0.5, {...ENTRADA, animacionesExtra: extra});
  assert.equal(peso(r), undefined);
  assert.equal(r.pose.huesos.cuerpo, undefined);
});

test('animacionesExtra con un controlador desconocido avisa y reproduce el clip en el implícito', () => {
  const n = nueva({animaciones: {'animation.giro': clipGirar('giro', 1, 90)}}, {animaciones: {giro: 'animation.giro'}});
  n.e.inicializar();
  const extra = [{nombre: 'giro', tick: 0, controlador: 'x'}];
  n.e.fotograma(0, 0, {...ENTRADA, animacionesExtra: extra});
  const r = n.e.fotograma(0.5, 0.5, {...ENTRADA, animacionesExtra: extra});
  assert.equal(rotCuerpo(r)[1], 45);
  assert.ok(n.avisos().some((a) => a.includes('playAnimation: controlador desconocido x')));
});

test('eventos de clip y determinismo', () => {
  const clip = {...clipGirar('s', 1, 90), sound_effects: {'0.0': {effect: 'pop'}}};
  const corre = () => {
    const n = nueva({animaciones: {'animation.s': clip}}, {animaciones: {s: 'animation.s'}, scripts: {initialize: [], pre_animation: [], animate: ['s']}});
    n.e.inicializar();
    return [0.25, 0.5, 0.75].map((t) => n.e.fotograma(t, 0.25, ENTRADA));
  };
  const a = corre();
  assert.deepEqual(a, corre());
  assert.equal(a[0].eventos.filter((x) => x.tipo === 'sonido').length, 1);
  assert.equal(a[1].eventos.filter((x) => x.tipo === 'sonido').length, 0);
});

test('animate: la expresión es el peso numérico; negativo o NaN vale 0 con aviso', () => {
  const anims = {'animation.a': clipGirar('a', 1, 90)};
  const mk = (cond) => nueva({animaciones: anims}, {animaciones: {a: 'animation.a'}, scripts: {initialize: [], pre_animation: [], animate: [{nombre: 'a', condicion: cond}]}});
  const y = (n) => { n.e.inicializar(); n.e.fotograma(0, 0, ENTRADA); return n.e.fotograma(1, 1, ENTRADA); };
  assert.equal(rotCuerpo(y(mk('0.5')))[1], 45);
  assert.equal(rotCuerpo(y(mk('2')))[1], 180);
  const neg = mk('-1');
  assert.equal(y(neg).pose.huesos.cuerpo, undefined);
  assert.ok(neg.avisos().some((a) => a.includes('peso no válido')));
});

test('scripts.scale se aplica a la raíz de la pose; claves desconocidas avisan', () => {
  const n = nueva({}, {scripts: {initialize: [], pre_animation: [], animate: [], scale: '1.5', scaleY: '2', should_update_bones_and_effects_offscreen: 'true'}});
  n.e.inicializar();
  const r = n.e.fotograma(0, 0, ENTRADA);
  assert.deepEqual(r.pose.escala, [1.5, 2, 1.5]);
  assert.ok(n.avisos().some((a) => a.includes('should_update_bones_and_effects_offscreen')));
  assert.equal(nueva().e.fotograma(0, 0, ENTRADA).pose.escala, undefined);
});

test('scripts.variables se evalúa cada fotograma; initialize ve el estado del primer fotograma', () => {
  const n = nueva({}, {scripts: {initialize: ["v.i = q.property('x:p')"], variables: {k: '2 * 3'}, pre_animation: [], animate: []}}, {propiedades: {'x:p': 0}});
  n.e.inicializar();
  n.e.observar(['v.i', 'v.k']);
  const r = n.e.fotograma(0, 0, {...ENTRADA, propiedades: {'x:p': 7}});
  assert.equal(r.observadas['v.i'], 7);
  assert.equal(r.observadas['v.k'], 6);
});

test('un clip listado dos veces no avanza dos veces por fotograma', () => {
  const n = nueva({animaciones: {'animation.a': clipGirar('a', 4, 360)}}, {animaciones: {a: 'animation.a'}, scripts: {initialize: [], pre_animation: [], animate: ['a', 'a']}});
  n.e.inicializar();
  n.e.fotograma(0, 0, ENTRADA);
  const r = n.e.fotograma(1, 1, ENTRADA);
  assert.deepEqual(r.pistas.map((p) => p.tiempo_s), [1, 1]);
});
