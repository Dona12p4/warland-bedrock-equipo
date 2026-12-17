// Motor de animación, Task 4: queries y contexto del juego.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const imp = (r) => import(pathToFileURL(path.resolve(r)).href);
const {crearEstadoCliente, crearContexto, CONSULTAS, variablesDelMotor, registrarGolpe, registrarEquipar} =
  await imp('tools/simulador/animacion/consultas.js');
const {compilarMolang, evaluar, crearAleatorio} = await imp('tools/simulador/animacion/molang.js');
const {combinarSupuestos} = await imp('tools/simulador/animacion/supuestos.js');
const {crearInforme} = await imp('tools/simulador/revisor/informe.js');

function nuevo({sup = {}, propiedades = {}, vista = 'tercera', variante, extra = {}} = {}) {
  const inf = crearInforme();
  const supuestos = combinarSupuestos(sup, inf);
  const estado = crearEstadoCliente({supuestos, propiedades, variante, vista, avisos: inf});
  const ctx = crearContexto(estado, {v: new Map(), t: new Map(), avisos: inf, aleatorio: crearAleatorio(1), ...extra});
  return {inf, estado, ctx, ev: (x) => evaluar(compilarMolang(x, inf), ctx), avisos: () => inf.resultado().avisos};
}
const poner = (estado, t, dt = 0.016) => { estado.t_s = t; estado.dt_s = dt; };

test('attack_time lineal con golpe_ticks 6', () => {
  const {estado} = nuevo();
  registrarGolpe(estado, 1);
  const at = (t) => { poner(estado, t); return variablesDelMotor(estado).attack_time; };
  assert.equal(at(0.9), 0);
  assert.ok(Math.abs(at(1.15) - 0.5) < 1e-9);
  assert.equal(at(1.3), 1);
  assert.equal(at(1.31), 0);
});

test('attack_time con golpe_ticks 12: el medio está en 1,3', () => {
  const {estado} = nuevo({sup: {golpe_ticks: 12}});
  registrarGolpe(estado, 1);
  poner(estado, 1.3);
  assert.ok(Math.abs(variablesDelMotor(estado).attack_time - 0.5) < 1e-9);
});

test('variables del motor: vista primera y las no soportadas no se inventan', () => {
  const a = nuevo({vista: 'primera'});
  const v = variablesDelMotor(a.estado);
  assert.equal(v.is_first_person, 1);
  assert.equal(v.is_in_water, 0);
  assert.equal(v.is_sneaking, 0);
  assert.equal(v.is_sprinting, 0);
  assert.deepEqual(Object.keys(v).sort(), ['attack_time', 'is_first_person', 'is_in_water', 'is_sneaking', 'is_sprinting']);
  assert.equal(variablesDelMotor(nuevo().estado).is_first_person, 0);
});

test('q.property: valor, booleano, ausente con aviso', () => {
  const {ev, avisos} = nuevo({propiedades: {'a:b': 2, 'a:on': true, 'a:off': false, 'a:s': 'x'}});
  assert.equal(ev("q.property('a:b')"), 2);
  assert.equal(ev("q.property('a:b') == 2"), 1);
  assert.equal(ev("q.property('a:on')"), 1);
  assert.equal(ev("q.property('a:off')"), 0);
  assert.equal(avisos().length, 0);
  assert.equal(ev("q.property('no:esta')"), 0);
  assert.ok(avisos().some((a) => a.includes('propiedad no definida: no:esta')));
});

test('life_time, delta_time y time_stamp', () => {
  const {estado, ev} = nuevo();
  estado.t_s = 10; estado.dt_s = 0.02; estado.vida_s = 2.5;
  assert.equal(ev('q.life_time'), 2.5);
  assert.equal(ev('q.delta_time'), 0.02);
  assert.equal(ev('q.time_stamp'), 200);
});

test('cámara: camera_rotation, rotation_to_camera y distance_from_camera salen del supuesto', () => {
  const {ev} = nuevo({sup: {camara_rotacion: [20, 130], camara_distancia: 7}});
  assert.equal(ev('q.camera_rotation(0)'), 20);
  assert.equal(ev('q.camera_rotation(1)'), 130);
  assert.equal(ev('q.rotation_to_camera(0)'), 20);
  assert.equal(ev('q.rotation_to_camera(1)'), 130);
  assert.equal(ev('q.distance_from_camera'), 7);
  const b = nuevo({sup: {camara_rotacion: [0, 270]}});
  assert.equal(b.ev('q.rotation_to_camera(1)'), -90);
});

test('cooldown_time_remaining tras un golpe y después', () => {
  const {estado, ev} = nuevo();
  registrarGolpe(estado, 1);
  poner(estado, 1.1);
  assert.ok(ev("q.cooldown_time_remaining('x')") > 0);
  poner(estado, 1.4);
  assert.equal(ev("q.cooldown_time_remaining('x')"), 0);
});

test('equipar: is_item_equipped, is_item_name_any, item_slot_to_bone_name', () => {
  const {estado, ev, ctx} = nuevo();
  assert.equal(ev('q.is_item_equipped(0)'), 0);
  registrarEquipar(estado, 'warland:espada', 0);
  assert.equal(ev('q.is_item_equipped(0)'), 1);
  assert.equal(ev("q.is_item_name_any('slot.weapon.mainhand', 0, 'warland:espada', 'otro')"), 1);
  assert.equal(ev("q.is_item_name_any('slot.weapon.mainhand', 0, 'otro')"), 0);
  assert.equal(CONSULTAS.item_slot_to_bone_name(estado, [0]), 'rightitem');
  assert.equal(CONSULTAS.item_slot_to_bone_name(estado, [1]), 'leftitem');
  assert.equal(ctx.consulta('item_slot_to_bone_name', [1]), 'leftitem');
});

test('anim_time y las de controlador vienen de extra', () => {
  const a = nuevo({extra: {animTime: 1.25, todasAnimacionesTerminadas: () => 1, algunaAnimacionTerminada: () => 0}});
  assert.equal(a.ev('q.anim_time'), 1.25);
  assert.equal(a.ev('q.all_animations_finished'), 1);
  assert.equal(a.ev('q.any_animation_finished'), 0);
  let n = 3;
  const b = nuevo({extra: {animTime: () => n}});
  assert.equal(b.ev('q.anim_time'), 3);
  n = 4;
  assert.equal(b.ev('q.anim_time'), 4);
});

test('contexto c.*', () => {
  const t = nuevo({vista: 'tercera'});
  assert.equal(t.ev('c.owning_entity'), 0);
  assert.equal(t.ev('c.is_first_person'), 0);
  assert.equal(t.ev('c.item_slot'), 0);
  assert.equal(nuevo({vista: 'primera'}).ev('c.is_first_person'), 1);
  assert.equal(t.ctx.contexto('no_existe'), undefined);
});

const INVENTARIO = ['property', 'delta_time', 'life_time', 'cooldown_time_remaining', 'rotation_to_camera', 'distance_from_camera',
  'modified_move_speed', 'anim_time', 'camera_rotation', 'variant', 'swell_amount', 'ground_speed', 'time_stamp',
  'modified_distance_moved', 'is_alive', 'is_powered', 'all_animations_finished', 'target_x_rotation', 'target_y_rotation',
  'frame_alpha', 'item_slot_to_bone_name', 'is_enchanted', 'is_on_ground', 'is_item_name_any', 'health', 'is_item_equipped',
  'body_y_rotation', 'head_x_rotation', 'position', 'any_animation_finished', 'main_hand_item_use_duration',
  'main_hand_item_max_duration', 'ticks_since_last_kinetic_weapon_hit', 'has_target'];

test('las 34 queries del inventario están registradas y dan un valor finito', () => {
  assert.equal(INVENTARIO.length, 34);
  const {ctx, estado, avisos} = nuevo();
  for (const n of INVENTARIO) {
    assert.ok(Object.hasOwn(CONSULTAS, n), `falta ${n}`);
    const r = ctx.consulta(n, n === 'property' ? ['x'] : [0]);
    if (n === 'item_slot_to_bone_name') assert.equal(typeof r, 'string');
    else assert.ok(Number.isFinite(r), `${n} -> ${r}`);
  }
  assert.ok(avisos().some((a) => a.includes('swell_amount')), 'las no simuladas avisan nombrándose');
  assert.equal(avisos().filter((a) => a.includes('swell_amount')).length, 1);
  assert.equal(estado.propiedades.size, 0);
});

test('query fuera del registro sigue siendo undefined; nombres de prototipo no se cuelan', () => {
  const {ctx} = nuevo();
  assert.equal(ctx.consulta('no_existe', []), undefined);
  assert.equal(ctx.consulta('constructor', []), undefined);
  assert.equal(ctx.consulta('__proto__', []), undefined);
});

test('supuestos de ground_speed y variante', () => {
  const {ev} = nuevo({sup: {ground_speed: 2}, variante: 3});
  assert.equal(ev('q.ground_speed'), 2);
  assert.equal(ev('q.variant'), 3);
  assert.equal(nuevo().ev('q.variant'), 0);
});

test('los valores fijos y supuestos entran una vez en supuestos', () => {
  const n = nuevo();
  for (const q of ['modified_move_speed', 'modified_distance_moved', 'is_alive', 'is_on_ground', 'frame_alpha', 'health',
    'item_slot_to_bone_name', 'cooldown_time_remaining', 'rotation_to_camera']) {
    n.ctx.consulta(q, [0]); n.ctx.consulta(q, [1]);
  }
  n.ctx.consulta('property', ['no_hay']);
  n.ctx.consulta('anim_time', []);
  const sup = n.inf.resultado().supuestos;
  for (const q of ['modified_move_speed', 'modified_distance_moved', 'is_alive', 'is_on_ground', 'frame_alpha', 'health',
    'item_slot_to_bone_name', 'cooldown_time_remaining', 'rotation_to_camera', 'property', 'anim_time']) {
    assert.equal(sup.filter((x) => x.includes(`q.${q}`)).length, 1, q);
  }
  assert.ok(n.avisos().some((a) => a.includes('anim_time')), 'anim_time sin animTime avisa');
});

test('equipar por nombre de slot: is_item_equipped(off_hand) e is_item_name_any sin índice', () => {
  const {estado, ev} = nuevo();
  registrarEquipar(estado, 'warland:daga', 0);
  assert.equal(ev("q.is_item_equipped('off_hand')"), 0);
  assert.equal(ev("q.is_item_equipped('main_hand')"), 1);
  assert.equal(ev("q.is_item_name_any('slot.weapon.mainhand', 'warland:daga')"), 1);
  assert.equal(ev("q.is_item_name_any('slot.weapon.mainhand', 'otra')"), 0);
  assert.equal(ev("q.is_item_name_any('slot.weapon.offhand', 'warland:daga')"), 0);
  registrarEquipar(estado, 'warland:daga', 1);
  assert.equal(ev("q.is_item_equipped('off_hand')"), 1);
  assert.equal(ev("q.is_item_name_any('slot.weapon.offhand', 'warland:daga')"), 1);
});

test('contexto: variableDueno solo ofrece las variables del motor', () => {
  const {ctx} = nuevo();
  assert.equal(ctx.variableDueno('attack_time'), 0);
  assert.equal(ctx.variableDueno('inventada'), undefined);
});

test('is_item_equipped con un slot que no es una mano: aviso y supuesto, nunca un 1 silencioso', () => {
  const {estado, ev, inf} = nuevo();
  assert.equal(ev("q.is_item_equipped('slot.armor.head')"), 0, 'sin objeto equipado no hay nada que suponer');
  registrarEquipar(estado, 'warland:casco', 0);
  assert.equal(ev("q.is_item_equipped('slot.armor.head')"), 1);
  const r = inf.resultado();
  assert.ok(r.avisos.some((a) => /is_item_equipped/.test(a) && /no es una mano/.test(a)), r.avisos.join('\n'));
  assert.ok(r.supuestos.some((a) => /is_item_equipped/.test(a)), r.supuestos.join('\n'));
});
