// Plan 3, Task 10: playAnimation en el cliente (controlador implícito, stopExpression, blendOutTime, controlador con nextState).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const imp = (r) => import(pathToFileURL(path.resolve(r)).href);
const {simular} = await imp('tools/simulador/animacion/linea_tiempo.js');
const {paqueteMinimo, clipGirar} = await imp('tests/helpers/paquetes_animacion.mjs');

const casi = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} no está a ±${tol} de ${b}`);
const TOL = 0.04;   // dos fotogramas a 60 fps

function paquete({loop = false, controladores = {}, extraDesc = {}} = {}) {
  const base = paqueteMinimo();
  return paqueteMinimo({
    animaciones: {
      'animation.g': {...clipGirar('g', 1, 90), ...(loop ? {loop: true} : {})},
      'animation.h': {...clipGirar('h', 1, 45)},
    },
    controladores,
    descripcion: {...base.descripcion, propiedades: {'x:p': {tipo: 'int', defecto: 0}}, animaciones: {g: 'animation.g', h: 'animation.h', ...extraDesc}},
  });
}
const pistasDe = (T, id) => T.clientes[0].pistas.filter((p) => p.id === id);
const pesoEn = (pista, t) => {
  let w = null;
  for (const [tt, ww] of pista.pesos) if (tt <= t + 1e-9) w = ww;
  return w;
};

test('(a) sin opciones: una pista de 0 a 1,0 s con peso 1 y origen playAnimation', () => {
  const T = simular({paquete: paquete(), eventos: [{tick: 0, tipo: 'animacion', nombre: 'g'}], hastaTick: 60});
  const ps = pistasDe(T, 'animation.g');
  assert.equal(ps.length, 1);
  assert.equal(ps[0].origen, 'playAnimation');
  casi(ps[0].desde_s, 0, TOL); casi(ps[0].hasta_s, 1, TOL);
  assert.equal(ps[0].pesos[0][1], 1);
  assert.deepEqual(T.errores, []);
  assert.ok(T.supuestosAplicados.some((s) => s.includes('__runtime_controller')));
  assert.ok(T.supuestosAplicados.some((s) => s.includes('any_animation_finished')));
  assert.deepEqual(T.resumen.cortes, []);
});

test('(b) blendOutTime: la pista termina 0,5 s después con peso lineal 1 a 0', () => {
  const T = simular({paquete: paquete(), eventos: [{tick: 0, tipo: 'animacion', nombre: 'g', blendOutTime: 0.5}], hastaTick: 80});
  const [p] = pistasDe(T, 'animation.g');
  casi(p.hasta_s, 1.5, TOL);
  casi(pesoEn(p, 0.9), 1, 1e-6);
  casi(pesoEn(p, 1.25), 0.5, 0.06);
  casi(pesoEn(p, 1.4), 0.2, 0.08);
  assert.ok(T.supuestosAplicados.some((s) => s.includes("'lineal'")));
});

test('(c) stopExpression con una propiedad que llega con latencia retrasa la parada', () => {
  const eventos = [
    {tick: 0, tipo: 'animacion', nombre: 'g', stopExpression: "q.property('x:p') == 1"},
    {tick: 20, tipo: 'propiedad', clave: 'x:p', valor: 1},
  ];
  const T = simular({paquete: paquete({loop: true}), eventos, hastaTick: 80});
  const [p] = pistasDe(T, 'animation.g');
  casi(p.hasta_s, 1.1, TOL);   // tick 20 = 1,0 s + 100 ms de latencia de propiedades
  const T2 = simular({paquete: paquete({loop: true}), eventos, hastaTick: 80, supuestos: {latencia_propiedades_ms: 300}});
  casi(pistasDe(T2, 'animation.g')[0].hasta_s, 1.3, TOL);
});

test('(d) un segundo playAnimation reemplaza al primero en el controlador implícito', () => {
  const eventos = [{tick: 0, tipo: 'animacion', nombre: 'g', blendOutTime: 0.25}, {tick: 10, tipo: 'animacion', nombre: 'h'}];
  const T = simular({paquete: paquete({loop: true}), eventos, hastaTick: 60});
  const [g] = pistasDe(T, 'animation.g');
  const [h] = pistasDe(T, 'animation.h');
  casi(h.desde_s, 0.5, TOL);
  casi(g.hasta_s, 0.75, TOL);   // 0,5 s + su blendOutTime
  assert.ok(g.hasta_s >= h.desde_s);
  casi(pesoEn(g, 0.6), 0.6, 0.12);
});

const controladorC = () => ({'controller.animation.c': {initial_state: 'default', states: {default: {}, reposo: {}}}});

test('(e) controlador existente: tras el clip pasa a nextState y deja una transición', () => {
  const T = simular({
    paquete: paquete({controladores: controladorC(), extraDesc: {c: 'controller.animation.c'}}),
    eventos: [{tick: 0, tipo: 'animacion', nombre: 'g', controlador: 'c', nextState: 'reposo'}], hastaTick: 80, observar: [],
  });
  const c = T.clientes[0];
  const trans = c.eventos.filter((e) => e.tipo === 'transicion');
  assert.equal(trans.length, 2);
  assert.equal(trans[0].estado, '__playAnimation');
  assert.equal(trans[1].estado, 'reposo');
  casi(trans[1].t_s, 1.0, 0.1);
  const [g] = pistasDe(T, 'animation.g');
  assert.equal(g.origen, 'playAnimation');
  casi(g.hasta_s, 1.0, 0.1);
  assert.ok(pistasDe(T, 'reposo').length === 1);
  assert.deepEqual(T.errores, []);
});

test('(e3) controlador con blendOutTime o stopExpression: aviso visible, nunca en silencio', () => {
  const mk = (extra) => simular({
    paquete: paquete({controladores: controladorC(), extraDesc: {c: 'controller.animation.c'}}),
    eventos: [{tick: 0, tipo: 'animacion', nombre: 'g', controlador: 'c', nextState: 'reposo', ...extra}], hastaTick: 40, observar: [],
  });
  assert.ok(mk({blendOutTime: 0.5}).avisos.some((a) => /blendOutTime no se aplican/.test(a)));
  assert.ok(mk({stopExpression: '1'}).avisos.some((a) => /stopExpression no se aplican/.test(a)));
  assert.ok(!mk({}).avisos.some((a) => /no se aplican/.test(a)));
});

test('(e2) nextState inexistente o ausente: aviso o supuesto y estado default', () => {
  const mk = (extra) => simular({
    paquete: paquete({controladores: controladorC(), extraDesc: {c: 'controller.animation.c'}}),
    eventos: [{tick: 0, tipo: 'animacion', nombre: 'g', controlador: 'c', ...extra}], hastaTick: 80,
  });
  const T = mk({nextState: 'nada'});
  assert.ok(T.avisos.some((a) => a.includes("nextState 'nada'")));
  assert.equal(T.clientes[0].eventos.filter((e) => e.tipo === 'transicion').at(-1).estado, 'default');
  const T2 = mk({});
  assert.ok(T2.supuestosAplicados.some((s) => s.includes("'default'")));
  assert.equal(T2.clientes[0].eventos.filter((e) => e.tipo === 'transicion').at(-1).estado, 'default');
});

test('(f) animación desconocida: aviso y sin pista; controlador desconocido: aviso y cae al implícito', () => {
  const T = simular({paquete: paquete(), eventos: [{tick: 0, tipo: 'animacion', nombre: 'nada'}], hastaTick: 40});
  assert.ok(T.avisos.some((a) => a === 'playAnimation: animación desconocida nada'));
  assert.deepEqual(T.clientes[0].pistas, []);
  assert.deepEqual(T.errores, []);
  const T2 = simular({paquete: paquete(), eventos: [{tick: 0, tipo: 'animacion', nombre: 'g', controlador: 'no_existe'}], hastaTick: 40});
  assert.ok(T2.avisos.some((a) => a.includes('controlador desconocido no_existe')));
  assert.equal(pistasDe(T2, 'animation.g').length, 1);
  const T3 = simular({paquete: paquete(), eventos: [{tick: 0, tipo: 'animacion', nombre: 'nada', controlador: 'no_existe'}], hastaTick: 40});
  assert.deepEqual(T3.clientes[0].pistas, []);
  assert.deepEqual(T3.errores, []);
});

test('(g) el mismo escenario dos veces da la misma traza', () => {
  const eventos = [{tick: 0, tipo: 'animacion', nombre: 'g', blendOutTime: 0.5}, {tick: 5, tipo: 'animacion', nombre: 'h', controlador: 'c', nextState: 'reposo'}];
  const una = () => JSON.stringify(simular({paquete: paquete({controladores: controladorC(), extraDesc: {c: 'controller.animation.c'}}), eventos, hastaTick: 80}));
  assert.equal(una(), una());
});
