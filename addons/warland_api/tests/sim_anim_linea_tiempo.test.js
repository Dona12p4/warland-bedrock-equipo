// Motor de animación, Task 10: línea de tiempo determinista servidor/cliente y traza.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const imp = (r) => import(pathToFileURL(path.resolve(r)).href);
const L = await imp('tools/simulador/animacion/linea_tiempo.js');
const {simular, validarEventos, registrarTipoEvento, ErrorEscenario} = L;
const {crearInforme} = await imp('tools/simulador/revisor/informe.js');
const {paqueteMinimo, clipGirar} = await imp('tests/helpers/paquetes_animacion.mjs');

const casi = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} no está a ±${tol} de ${b}`);
const PROPS = {'x:p': {tipo: 'int', defecto: 0}, 'x:reveal': {tipo: 'int', defecto: 0}, 'x:go': {tipo: 'int', defecto: 0}};
function paquete(extra = {}, desc = {}) {
  const base = paqueteMinimo();
  return paqueteMinimo({...extra, descripcion: {...base.descripcion, propiedades: PROPS, ...desc}});
}
const ev = (c) => c.eventos;

test('tiempos: sonido con latencia de eventos y propiedad con latencia de propiedades', () => {
  const eventos = [{tick: 20, tipo: 'sonido', id: 's'}, {tick: 20, tipo: 'propiedad', clave: 'x:p', valor: 1}];
  const T = simular({paquete: paquete(), eventos, hastaTick: 60, observar: ["q.property('x:p')"]});
  const c = T.clientes[0];
  casi(ev(c).find((e) => e.tipo === 'sonido').t_s, 1.0, 1e-6);
  casi(ev(c).find((e) => e.tipo === 'propiedad').t_s, 1.1, 1e-6);
  const val = (t) => c.observaciones[0].muestras.find((m) => Math.abs(m[0] - t) < 1e-6)[1];
  assert.equal(val(1.05), 0);
  assert.equal(val(1.1), 1);
  const T2 = simular({paquete: paquete(), eventos, hastaTick: 60, supuestos: {latencia_propiedades_ms: 300, latencia_eventos_ms: 50}});
  casi(ev(T2.clientes[0]).find((e) => e.tipo === 'propiedad').t_s, 1.3, 1e-6);
  casi(ev(T2.clientes[0]).find((e) => e.tipo === 'sonido').t_s, 1.05, 1e-6);
  const T3 = simular({paquete: paquete(), eventos, hastaTick: 60, supuestos: {fps: 30}});
  casi(ev(T3.clientes[0]).find((e) => e.tipo === 'propiedad').t_s, 1.1, 1e-6);   // 33/30 = 1.1 exacto
  const T4 = simular({paquete: paquete(), eventos, hastaTick: 60, supuestos: {fps: 30, latencia_propiedades_ms: 120}});
  casi(ev(T4.clientes[0]).find((e) => e.tipo === 'propiedad').t_s, 1.1333, 1e-3);   // el primer fotograma con t ≥ 1.12
});

test('golpe: fase de v.attack_time según golpe_ticks', () => {
  const fase = (supuestos, t) => {
    const T = simular({paquete: paquete(), eventos: [{tick: 10, tipo: 'golpe'}], hastaTick: 40, supuestos, observar: ['v.attack_time']});
    const m = T.clientes[0].observaciones[0].muestras.find((x) => Math.abs(x[0] - t) < 1e-6);
    return m[1];
  };
  assert.equal(fase({}, 0.45), 0);
  casi(fase({}, 0.65), 0.5, 0.05);
  assert.equal(fase({}, 0.8), 1);
  assert.equal(fase({}, 0.85), 0);
  casi(fase({golpe_ticks: 12}, 0.8), 0.5, 0.05);
  // duracion_ticks del evento manda sobre el supuesto
  const T = simular({paquete: paquete(), eventos: [{tick: 10, tipo: 'golpe', duracion_ticks: 12}], hastaTick: 40, observar: ['v.attack_time']});
  casi(T.clientes[0].observaciones[0].muestras.find((x) => Math.abs(x[0] - 0.8) < 1e-6)[1], 0.5, 0.05);
});

function paqueteRevelar() {
  const ctrl = {initial_state: 'reposo', states: {
    reposo: {transitions: [{revelar: "q.property('x:reveal') == 2"}]},
    revelar: {animations: ['rev'], transitions: [{fin: 'q.anim_time >= 4.15'}]},
    fin: {},
  }};
  return paquete({animaciones: {'animation.rev': clipGirar('rev', 4, 90)}, controladores: {'controller.animation.c': ctrl}},
    {animaciones: {rev: 'animation.rev', c: 'controller.animation.c'}, scripts: {initialize: [], pre_animation: [], animate: ['c']}});
}

test('controlador: reenviar el mismo valor no reinicia; la pista acaba a 4,0 s y el estado sale a 4,15 s', () => {
  const eventos = [{tick: 0, tipo: 'propiedad', clave: 'x:reveal', valor: 2}, {tick: 20, tipo: 'propiedad', clave: 'x:reveal', valor: 2}];
  const T = simular({paquete: paqueteRevelar(), eventos, hastaTick: 120, supuestos: {latencia_propiedades_ms: 0}});
  const c = T.clientes[0];
  assert.equal(c.pistas.filter((p) => p.tipo === 'estado' && p.id === 'revelar').length, 1);
  const anim = c.pistas.find((p) => p.tipo === 'animacion' && p.id === 'animation.rev');
  casi(anim.hasta_s, 4.0, 1 / 60 + 1e-6, 'animación');
  const corte = T.resumen.cortes.find((x) => x.pista === 'revelar');
  assert.ok(corte, JSON.stringify(T.resumen.cortes));
  casi(corte.hasta_s, 4.15, 1 / 60 + 1e-6, 'estado');
  assert.ok(c.pistas[0].pesos.length > 1);
  assert.ok(anim.pesos.every(([t], i, a) => i === 0 || t - a[i - 1][0] >= 0.05 - 1e-6), 'pesos cada 50 ms');
});

test('desfase sonido-animación igual a la latencia de propiedades', () => {
  const p = paquete({animaciones: {'animation.g': {...clipGirar('g', 2, 90), loop: true}}},
    {animaciones: {g: 'animation.g'}, scripts: {initialize: [], pre_animation: [], animate: [{nombre: 'g', condicion: "q.property('x:go')"}]}});
  for (const ms of [100, 200, 300]) {
    const T = simular({paquete: p, hastaTick: 40, supuestos: {latencia_propiedades_ms: ms},
      eventos: [{tick: 0, tipo: 'sonido', id: 's'}, {tick: 0, tipo: 'propiedad', clave: 'x:go', valor: 1}]});
    const d = T.resumen.desfases[0];
    assert.ok(d, `sin desfase para ${ms} ms`);
    casi(d.desfase_s, ms / 1000, 1 / 60 + 1e-6);
    assert.equal(d.sonido, 's');
    assert.equal(d.animacion, 'animation.g');
  }
});

test('espectador tardío: estado vigente al entrar y solo los eventos posteriores', () => {
  const eventos = [
    {tick: 10, tipo: 'propiedad', clave: 'x:reveal', valor: 2},
    {tick: 20, tipo: 'sonido', id: 's1'}, {tick: 30, tipo: 'camara', plano: 'cerca'},
    {tick: 50, tipo: 'sonido', id: 's2'}, {tick: 60, tipo: 'camara', plano: 'lejos'},
  ];
  const T = simular({paquete: paqueteRevelar(), eventos, hastaTick: 100, clientes: [{nombre: 'principal'}, {nombre: 'tarde', entra_tick: 40}], observar: ['q.life_time']});
  const tarde = T.clientes.find((c) => c.nombre === 'tarde');
  assert.deepEqual(ev(tarde).filter((e) => e.tipo === 'sonido' || e.tipo === 'camara').map((e) => e.id ?? e.plano), ['s2', 'lejos']);
  assert.equal(ev(tarde).some((e) => e.tipo === 'propiedad'), false);
  const rev = tarde.pistas.find((p) => p.tipo === 'estado' && p.id === 'revelar');
  casi(rev.desde_s, 2.0, 1e-6);
  assert.deepEqual(tarde.observaciones[0].muestras[0], [2, 0]);
  const principal = T.clientes[0];
  casi(principal.pistas.find((p) => p.tipo === 'estado' && p.id === 'revelar').desde_s, 0.6, 1 / 60 + 1e-6);
});

test('determinismo, incluido math.random con semilla', () => {
  const corre = (semilla) => JSON.stringify(simular({paquete: paquete(), eventos: [{tick: 3, tipo: 'golpe'}], hastaTick: 40, observar: ['math.random()'], supuestos: {semilla_random: semilla}}));
  assert.equal(corre(7), corre(7));
  assert.notEqual(corre(7), corre(8));
  const m = JSON.parse(corre(7)).clientes[0].observaciones[0].muestras.map((x) => x[1]);
  assert.ok(new Set(m).size > 1);
});

test('límites: hastaTick, fotogramas, fps, clientes y eventos', () => {
  const base = {paquete: paquete()};
  for (const h of [0, 12001, 1.5, undefined, '5']) assert.throws(() => simular({...base, hastaTick: h}), ErrorEscenario);
  assert.throws(() => simular({...base, hastaTick: 12000, supuestos: {fps: 240}, clientes: [{nombre: 'a'}, {nombre: 'b'}]}), /fotogramas/);
  assert.throws(() => simular({...base, hastaTick: 100, supuestos: {fps: 1000}}), /fps/);
  assert.throws(() => simular({...base, hastaTick: 100, supuestos: {fps: 0}}), /fps/);
  assert.throws(() => simular({...base, hastaTick: 100, maxFotogramas: 10}), ErrorEscenario);
  assert.throws(() => simular({...base, hastaTick: 100, clientes: [{nombre: 'a'}, {nombre: 'a'}]}), ErrorEscenario);
  assert.throws(() => simular({...base, hastaTick: 100, clientes: [{nombre: 'a', entra_tick: 101}]}), ErrorEscenario);
  assert.throws(() => simular({...base, hastaTick: 10, eventos: [{tick: 2, tipo: 'golpe'}, {tick: -1, tipo: 'golpe'}]}), /eventos\[1\]\.tick/);
  assert.throws(() => simular({...base, hastaTick: 10, eventos: [{tick: 1.5, tipo: 'golpe'}]}), ErrorEscenario);
  assert.throws(() => simular({...base, hastaTick: 10, eventos: [{tick: 1, tipo: 'volar'}]}), /volar/);
  assert.throws(() => simular({...base, hastaTick: 10, eventos: [{tick: 1, tipo: 'propiedad', valor: 1}]}), /clave/);
  assert.throws(() => simular({...base, hastaTick: 10, eventos: [{tick: 1, tipo: 'sonido'}]}), /id/);
  assert.throws(() => simular({...base, hastaTick: 10, eventos: [{tick: 1, tipo: 'animacion'}]}), /nombre/);
  assert.throws(() => simular({...base, hastaTick: 10, eventos: 'x'}), ErrorEscenario);
  const inf = crearInforme();
  const v = validarEventos([{tick: 5, tipo: 'golpe'}, {tick: 1, tipo: 'golpe'}, {tick: 1, tipo: 'camara', plano: 'a'}, {tick: 99, tipo: 'golpe'}], inf, 10);
  assert.deepEqual(v.map((e) => e.tick), [1, 1, 5]);
  assert.equal(v[1].tipo, 'camara');   // orden estable
  assert.ok(inf.resultado().avisos.some((a) => a.includes('hastaTick')));
});

test('extensión: registrarTipoEvento', () => {
  const vistos = [], servidor = [];
  registrarTipoEvento('prueba_custom', {servidor: (e) => servidor.push(e.tick), cliente: (e, c) => vistos.push([e.tick, c.cliente])});
  simular({paquete: paquete(), hastaTick: 10, eventos: [{tick: 3, tipo: 'prueba_custom', origen: 'script'}]});
  assert.deepEqual(vistos, [[3, 'principal']]);
  assert.deepEqual(servidor, [3]);
  assert.throws(() => simular({paquete: paquete(), hastaTick: 10, eventos: [{tick: 3, tipo: 'sin_registrar'}]}), ErrorEscenario);
});

test('sonido: duración real del paquete o aviso si falta', () => {
  const p = paquete({sonidos: {a: {archivos: ['sounds/a'], duraciones_s: [1.5]}, b: {archivos: ['sounds/b'], duraciones_s: [null]}}});
  const T = simular({paquete: p, hastaTick: 20, eventos: [{tick: 1, tipo: 'sonido', id: 'a'}, {tick: 2, tipo: 'sonido', id: 'b'}, {tick: 3, tipo: 'sonido', id: 'c'}]});
  const [a, b, c] = ev(T.clientes[0]);
  assert.equal(a.duracion_s, 1.5);
  assert.equal(a.archivo, 'sounds/a');
  assert.equal(b.duracion_s, undefined);
  assert.equal(c.duracion_s, undefined);
  assert.ok(T.avisos.includes("sonido 'c': sin definición en sound_definitions"));
  assert.ok(T.supuestosAplicados.includes("sonido 'b': duración desconocida"));
});

test('avisoSonido: texto único para vista previa y exportación', () => {
  assert.equal(L.avisoSonido('c', 'sin definición'), "sonido 'c': sin definición en sound_definitions");
});

test('reproducirHasta, fotogramas guardados y eventos de animación/equipar/variable', () => {
  const p = paquete({animaciones: {'animation.g': {...clipGirar('g', 4, 360), loop: true}}}, {animaciones: {g: 'animation.g'}});
  const eventos = [{tick: 0, tipo: 'animacion', nombre: 'g'}, {tick: 5, tipo: 'equipar', objeto: 'x:espada'}, {tick: 5, tipo: 'variable', clave: 'v.k', valor: 3}];
  const T = simular({paquete: p, eventos, hastaTick: 40, observar: ['v.k', 'q.is_item_name_any(0, 0, "x:espada")']});
  const e = T.reproducirHasta(1);
  casi(e.t_s, 1, 1e-6);
  casi(e.pose.huesos.cuerpo.rot[1], 90, 1e-3);
  assert.equal(e.observadas['v.k'], 3);
  assert.equal(JSON.stringify(simular({paquete: p, eventos, hastaTick: 40, guardarFotogramas: true}).clientes[0].fotogramas.length), '121');
  assert.equal(T.clientes[0].fotogramas, undefined);
  assert.equal(Object.hasOwn(JSON.parse(JSON.stringify(T)), 'reproducirHasta'), false);
});

test('efectos de sonido de un clip: la clave corta se resuelve con sound_effects de la descripción y se hallan las duraciones', () => {
  const clip = {animation_length: 1, sound_effects: {'0.0': {effect: 'golpe'}}};
  const p = paquete({animaciones: {'animation.s': clip}, sonidos: {'prueba.golpe': {archivos: ['sounds/golpe'], duraciones_s: [0.75]}}},
    {animaciones: {s: 'animation.s'}, efectosSonido: {golpe: 'prueba.golpe'}, scripts: {initialize: [], pre_animation: [], animate: ['s']}});
  const T = simular({paquete: p, hastaTick: 10, eventos: []});
  const s = ev(T.clientes[0]).find((e) => e.tipo === 'sonido');
  assert.ok(s, 'sin evento de sonido');
  assert.equal(s.id, 'prueba.golpe');
  assert.equal(s.archivo, 'sounds/golpe');
  assert.equal(s.duracion_s, 0.75);
  assert.equal(T.avisos.some((x) => /golpe/.test(x)), false);
});

test('reproducirHasta antes de que entre un cliente tardío devuelve un estado definido "sin entrar"', () => {
  const T = simular({paquete: paqueteRevelar(), eventos: [], hastaTick: 100, clientes: [{nombre: 'principal'}, {nombre: 'tarde', entra_tick: 40}]});
  const r = T.reproducirHasta(1, 'tarde');
  assert.equal(r.sinEntrar, true);
  assert.equal(r.entra_s, 2);
  assert.deepEqual(r.pose, {huesos: {}, visibilidad: {}});
  assert.deepEqual(r.aspectos, []);
  assert.equal(T.reproducirHasta(2.5, 'tarde').sinEntrar, undefined);
  assert.ok(T.reproducirHasta(2.5, 'tarde').pose);
});

test('desfases: el sonido se empareja con la animación de nombre afín, no con la que arranca a la vez', () => {
  const p = paquete({animaciones: {'animation.reposo': {...clipGirar('r', 2, 10), loop: true}, 'animation.x.salida_x': clipGirar('s', 2, 90)}},
    {animaciones: {reposo: 'animation.reposo', salida: 'animation.x.salida_x'},
      scripts: {initialize: [], pre_animation: [], animate: ['reposo', {nombre: 'salida', condicion: "q.property('x:go')"}]}});
  const T = simular({paquete: p, hastaTick: 40, supuestos: {latencia_propiedades_ms: 200},
    eventos: [{tick: 0, tipo: 'sonido', id: 'pack.salida_x'}, {tick: 0, tipo: 'propiedad', clave: 'x:go', valor: 1}]});
  const d = T.resumen.desfases.find((x) => x.animacion === 'animation.x.salida_x');
  assert.ok(d, JSON.stringify(T.resumen.desfases));
  casi(d.desfase_s, 0.2, 1 / 60 + 1e-6);
  assert.equal(T.resumen.desfases.length, 1);
});

test('margenes_corte: el corte fijo del Molang contra el fin real del clip, del sonido y del golpe', () => {
  const p = paquete({
    animaciones: {'animation.rev': clipGirar('rev', 4, 90)}, sonidos: {s: {archivos: ['s.ogg'], duraciones_s: [4]}},
    duracionesFijas: [{valor: 4.15, forma: 'comparacion', query: 'q.life_time'}, {valor: 0.35, forma: 'delta_time', query: 'q.delta_time'}, {valor: 9, forma: 'division', query: 'q.life_time'}],
    controladores: {'controller.animation.c': {initial_state: 'reposo', states: {reposo: {transitions: [{revelar: "q.property('x:reveal') == 2"}]}, revelar: {animations: ['rev'], transitions: [{fin: 'q.anim_time >= 4.15'}]}, fin: {}}}},
  }, {animaciones: {rev: 'animation.rev', c: 'controller.animation.c'}, scripts: {initialize: [], pre_animation: [], animate: ['c']}});
  const T = simular({paquete: p, hastaTick: 140, supuestos: {latencia_propiedades_ms: 100},
    eventos: [{tick: 0, tipo: 'propiedad', clave: 'x:reveal', valor: 2}, {tick: 0, tipo: 'sonido', id: 's'}, {tick: 80, tipo: 'golpe'}]});
  const m = T.resumen.margenes_corte;
  const clip = m.find((x) => x.contra === 'clip' && x.id === 'animation.rev');
  assert.ok(clip, JSON.stringify(m));
  assert.equal(clip.corte_s, 4.15);
  assert.equal(clip.duracion_s, 4);
  casi(clip.margen_s, 0.15, 1e-6);
  casi(clip.fin_s, 4.1, 1 / 60 + 1e-6);
  const son = m.find((x) => x.contra === 'sonido' && x.corte_s === 4.15);
  assert.ok(son);
  casi(son.margen_s, 0.15, 1e-6);
  casi(son.fin_s, 4.0, 1e-6);
  const golpe = m.find((x) => x.contra === 'golpe');
  assert.equal(golpe.corte_s, 0.35);
  casi(golpe.margen_s, 0.05, 1e-6);
  assert.ok(!m.some((x) => x.corte_s === 9), 'un corte lejano no es sospechoso');
  assert.match(clip.texto, /4\.15/);
  // con la misma duración que el golpe no hay margen que informar
  const T2 = simular({paquete: p, hastaTick: 140, supuestos: {golpe_ticks: 7}, eventos: [{tick: 80, tipo: 'golpe'}]});
  assert.ok(!T2.resumen.margenes_corte.some((x) => x.contra === 'golpe'));
});
