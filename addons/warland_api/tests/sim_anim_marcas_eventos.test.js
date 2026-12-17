// Plan 3, Task 9: marcas de script (escritas a mano) → línea de eventos por jugador y evento `para`.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const imp = (r) => import(pathToFileURL(path.resolve(r)).href);
const {marcasAEventos} = await imp('tools/simulador/animacion/marcas_a_eventos.js');
const {simular, validarEventos, ErrorEscenario} = await imp('tools/simulador/animacion/linea_tiempo.js');
const {crearInforme} = await imp('tools/simulador/revisor/informe.js');
const {paqueteMinimo, clipGirar} = await imp('tests/helpers/paquetes_animacion.mjs');

const casi = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} no está a ±${tol} de ${b}`);
const E = 'ent1';
const JUG = [{id: 'j1', nombre: 'Uno', entra_tick: 0}, {id: 'j2', nombre: 'Dos', entra_tick: 0}];
const res = (marcas, jugadores = JUG, entidadObservada = E) => ({marcas, jugadores, entidadObservada, ticks: 100});
const conv = (marcas, opciones = {}, jugadores) => {
  const informe = crearInforme();
  const r = marcasAEventos(res(marcas, jugadores), {observa: ['j1', 'j2'], avisos: informe, ...opciones});
  return {...r, informe: informe.resultado()};
};
const paqueteGo = () => {
  const base = paqueteMinimo();
  return paqueteMinimo({
    animaciones: {'animation.g': {...clipGirar('g', 2, 90), loop: true}},
    descripcion: {...base.descripcion, propiedades: {'x:go': {tipo: 'int', defecto: 0}, 'x:p': {tipo: 'int', defecto: 0}},
      animaciones: {g: 'animation.g'}, scripts: {initialize: [], pre_animation: [], animate: [{nombre: 'g', condicion: "q.property('x:go')"}]}},
  });
};
const sonidosDe = (c) => c.eventos.filter((e) => e.tipo === 'sonido');

test('(a) eventos con para; solo j1 los recibe', () => {
  const {eventos, clientes} = conv([
    {tick: 0, orden: 0, tipo: 'propiedad_override', jugador: 'j1', entidad: E, clave: 'x:go', valor: 1},
    {tick: 1, orden: 1, tipo: 'sonido', jugador: 'j1', id: 's'},
    {tick: 0, orden: 2, tipo: 'camara', jugador: 'j1', accion: 'set', preset: 'minecraft:free', ease_ticks: 4, ubicacion: {x: 1, y: 2, z: 3}, mira_a: {x: 0, y: 0, z: 0}},
  ]);
  assert.deepEqual(clientes, [{nombre: 'j1', entra_tick: 0}, {nombre: 'j2', entra_tick: 0}]);
  assert.equal(eventos.length, 3);
  assert.ok(eventos.every((e) => e.origen === 'script' && Array.isArray(e.para) && e.para[0] === 'j1' && e.para.length === 1));
  assert.deepEqual(eventos.map((e) => e.marca), [0, 2, 1]);
  const cam = eventos.find((e) => e.tipo === 'camara');
  assert.equal(cam.plano, 'minecraft:free'); assert.equal(cam.duracion_ticks, 4); assert.deepEqual(cam.ubicacion, [1, 2, 3]); assert.deepEqual(cam.mira_a, [0, 0, 0]); // las marcas llevan {x, y, z}; el evento, [x, y, z]
  const T = simular({paquete: paqueteGo(), eventos, clientes, hastaTick: 40});
  const [c1, c2] = T.clientes;
  assert.equal(sonidosDe(c1).length, 1);
  assert.equal(sonidosDe(c2).length, 0);
  assert.equal(c2.eventos.some((e) => e.tipo === 'camara' || e.tipo === 'propiedad'), false);
  assert.equal(c1.eventos.find((e) => e.tipo === 'sonido').origen, 'script');
  assert.equal(c1.eventos.find((e) => e.tipo === 'sonido').marca, 1);
  assert.equal(c1.eventos.find((e) => e.tipo === 'camara').accion, 'set');
});

test('(b) desfase sonido-animación = latencia − 0,05 s con el sonido un tick por detrás', () => {
  for (const ms of [100, 200, 300]) {
    const {eventos, clientes} = conv([
      {tick: 0, orden: 0, tipo: 'propiedad_override', jugador: 'j1', entidad: E, clave: 'x:go', valor: 1},
      {tick: 1, orden: 1, tipo: 'sonido', jugador: 'j1', id: 's'},
    ]);
    const T = simular({paquete: paqueteGo(), eventos, clientes: [{nombre: 'j1'}], hastaTick: 40, supuestos: {latencia_propiedades_ms: ms}});
    const d = T.resumen.desfases[0];
    assert.ok(d, `sin desfase a ${ms} ms`);
    casi(d.desfase_s, ms / 1000 - 0.05, 1 / 60 + 1e-6);
  }
});

test('(c) override quitado restaura el valor global anterior; sin valor, aviso', () => {
  const r = conv([
    {tick: 0, orden: 0, tipo: 'propiedad', entidad: E, clave: 'x:p', valor: 3},
    {tick: 2, orden: 1, tipo: 'propiedad_override', jugador: 'j1', entidad: E, clave: 'x:p', valor: 9},
    {tick: 4, orden: 2, tipo: 'propiedad_override_quitar', jugador: 'j1', entidad: E, clave: 'x:p'},
    {tick: 5, orden: 3, tipo: 'propiedad_override_quitar', jugador: 'j1', entidad: E, clave: 'x:otra'},
  ]);
  assert.equal(r.eventos.length, 3);
  assert.deepEqual(r.eventos[2], {tick: 4, tipo: 'propiedad', clave: 'x:p', valor: 3, para: ['j1'], origen: 'script', marca: 2});
  assert.equal(r.marcasAnotadas[3].convertida, false);
  assert.equal(r.marcasAnotadas[3].motivo, 'sin valor global conocido');
  assert.ok(r.informe.avisos.some((a) => a.includes('x:otra') && a.includes('sin valor global')));
  assert.ok(r.informe.supuestos.some((s) => s.includes('propiedad_override_quitar')));
  // el valor inicial del escenario cuenta como global conocido
  const r2 = conv([{tick: 1, orden: 0, tipo: 'propiedad_override_quitar', jugador: 'j1', entidad: E, clave: 'x:q'}], {propiedadesIniciales: {'x:q': 7}});
  assert.equal(r2.eventos[0].valor, 7);
});

test('(d) sonido de dimensión llega a los observados presentes y deja el supuesto', () => {
  const jug = [{id: 'j1', entra_tick: 0, dimension: 'overworld'}, {id: 'j2', entra_tick: 0, dimension: 'nether'}, {id: 'j3', entra_tick: 10, dimension: 'overworld'}];
  const informe = crearInforme();
  const r = marcasAEventos(res([{tick: 2, orden: 0, tipo: 'sonido', dimension: 'overworld', id: 'amb', ubicacion: [0, 0, 0]}], jug),
    {observa: ['j1', 'j2', 'j3'], avisos: informe});
  assert.deepEqual(r.eventos[0].para, ['j1']);
  assert.ok(!('ubicacion' in r.eventos[0]));
  assert.equal(r.marcasAnotadas[0].ubicacion.length, 3);
  assert.ok(r.marcasAnotadas[0].motivo.includes('j2'));
  assert.ok(informe.resultado().supuestos.some((s) => s.includes('sin atenuación por distancia')));
  // sin jugadores de esa dimensión: no hay evento
  const r2 = marcasAEventos(res([{tick: 2, orden: 0, tipo: 'sonido', dimension: 'end', id: 'amb'}], jug), {observa: ['j1', 'j2']});
  assert.equal(r2.eventos.length, 0);
  assert.equal(r2.marcasAnotadas[0].convertida, false);
});

test('(e) animación con players vacío no genera evento; con lista, para = intersección', () => {
  const r = conv([
    {tick: 0, orden: 0, tipo: 'animacion', entidad: E, nombre: 'a', jugadores: []},
    {tick: 1, orden: 1, tipo: 'animacion', entidad: E, nombre: 'b', jugadores: ['j2', 'zz'], nextState: 'fin', blendOutTime: 0.2, stopExpression: '1', controlador: 'c'},
    {tick: 2, orden: 2, tipo: 'animacion', entidad: E, nombre: 'c'},
    {tick: 3, orden: 3, tipo: 'animacion', entidad: E, nombre: 'd', jugadores: ['zz']},
  ]);
  assert.equal(r.eventos.length, 2);
  assert.equal(r.marcasAnotadas[0].motivo, 'players vacío');
  assert.deepEqual(r.eventos[0], {tick: 1, tipo: 'animacion', nombre: 'b', controlador: 'c', nextState: 'fin', blendOutTime: 0.2, stopExpression: '1', para: ['j2'], origen: 'script', marca: 1});
  assert.ok(!('para' in r.eventos[1]));
  assert.equal(r.marcasAnotadas[3].convertida, false);
});

test('(f) destinatarios raros: motivo en cada marca y avisos agrupados', () => {
  const jug = [{id: 'j1', entra_tick: 5}, {id: 'j2', entra_tick: 0}];
  const informe = crearInforme();
  const r = marcasAEventos(res([
    {tick: 6, orden: 0, tipo: 'propiedad_override', jugador: 'j1', entidad: 'otra', clave: 'k', valor: 1},
    {tick: 6, orden: 1, tipo: 'sonido', jugador: 'fantasma', id: 's'},
    {tick: 6, orden: 2, tipo: 'sonido', jugador: 'fantasma', id: 's'},
    {tick: 2, orden: 3, tipo: 'sonido', jugador: 'j1', id: 's'},
    {tick: 7, orden: 4, tipo: 'jugador', accion: 'sale', jugador: 'j2'},
    {tick: 8, orden: 5, tipo: 'camara', jugador: 'j2', accion: 'clear'},
    {tick: 8, orden: 6, tipo: 'temporizador', accion: 'programar', handle: 1, ticks: 4},
    {tick: 8, orden: 7, tipo: 'particula', dimension: 'd', id: 'p', ubicacion: [0, 0, 0]},
    {tick: 8, orden: 8, tipo: 'rarisimo'},
  ], jug), {observa: ['j1', 'j2'], avisos: informe});
  assert.equal(r.eventos.length, 0);
  assert.ok(r.marcasAnotadas.every((m) => m.convertida === false && typeof m.motivo === 'string' && m.motivo));
  const por = Object.fromEntries(r.marcasAnotadas.map((m) => [m.orden, m.motivo]));
  assert.equal(por[0], 'entidad no observada');
  assert.equal(por[1], 'jugador no observado');
  assert.equal(por[3], 'previa a la entrada del jugador');
  assert.equal(por[5], 'el jugador ya había salido del mundo');
  assert.match(por[6], /servidor/); assert.match(por[7], /partículas/);
  const avisos = informe.resultado().avisos;
  assert.equal(avisos.filter((a) => a.includes('jugador no observado')).length, 1);
  assert.ok(avisos.some((a) => a.startsWith('2 marca(s)') && a.includes('jugador no observado')));
  assert.ok(avisos.some((a) => a.includes('tipo de marca desconocido')));
  // observado inexistente
  assert.throws(() => marcasAEventos(res([]), {observa: ['nadie']}), /nadie/);
  assert.throws(() => marcasAEventos(res([]), {observa: []}), Error);
});

test('(g) mano antes que script en el mismo tick; sin marcas = traza del Plan 2', () => {
  const mano = [{tick: 0, tipo: 'sonido', id: 'mano'}];
  const {eventos} = conv([{tick: 0, orden: 0, tipo: 'sonido', jugador: 'j1', id: 'script'}]);
  const T = simular({paquete: paqueteGo(), eventos: [...mano, ...eventos], clientes: [{nombre: 'j1'}, {nombre: 'j2'}], hastaTick: 10});
  assert.deepEqual(T.servidor.eventos.map((e) => e.id), ['mano', 'script']);
  assert.deepEqual(sonidosDe(T.clientes[0]).map((e) => e.id), ['mano', 'script']);
  assert.deepEqual(sonidosDe(T.clientes[1]).map((e) => e.id), ['mano']);
  assert.equal(sonidosDe(T.clientes[0])[0].origen, undefined);
  const vacio = conv([]);
  assert.deepEqual(vacio.eventos, []);
  const a = JSON.stringify(simular({paquete: paqueteGo(), eventos: mano, hastaTick: 20}));
  const b = JSON.stringify(simular({paquete: paqueteGo(), eventos: [...mano, ...vacio.eventos], hastaTick: 20}));
  assert.equal(a, b);
  assert.equal(a.includes('"origen"'), false);
});

test('(h) cliente tardío: estado vigente global sí; con para para otro, no', () => {
  const eventos = [
    {tick: 2, tipo: 'propiedad', clave: 'x:p', valor: 5},
    {tick: 3, tipo: 'propiedad', clave: 'x:go', valor: 1, para: ['j1']},
  ];
  const T = simular({paquete: paqueteGo(), eventos, clientes: [{nombre: 'j1'}, {nombre: 'tarde', entra_tick: 10}], hastaTick: 30, observar: ["q.property('x:p')", "q.property('x:go')"]});
  const tarde = T.clientes[1];
  assert.equal(tarde.observaciones[0].muestras[0][1], 5);
  assert.equal(tarde.observaciones[1].muestras[0][1], 0);
  assert.equal(T.clientes[0].observaciones[1].muestras.at(-1)[1], 1);
});

test('para: validación y nombres que no son clientes', () => {
  assert.throws(() => validarEventos([{tick: 0, tipo: 'golpe', para: []}]), ErrorEscenario);
  assert.throws(() => validarEventos([{tick: 0, tipo: 'golpe', para: 'j1'}]), ErrorEscenario);
  const informe = crearInforme();
  const original = {tick: 0, tipo: 'golpe', para: ['a', 'zz']};
  const v = validarEventos([original], informe, 10, new Set(['a']));
  assert.deepEqual(v[0].para, ['a']);
  assert.deepEqual(original.para, ['a', 'zz']);
  assert.ok(informe.resultado().avisos.some((x) => x.includes("'zz'")));
  const i2 = crearInforme();
  simular({paquete: paqueteGo(), eventos: [{tick: 0, tipo: 'sonido', id: 's', para: ['nadie']}], hastaTick: 5, avisos: i2});
  assert.ok(i2.resultado().avisos.some((x) => x.includes("'nadie'")));
});

// ---- Fix wave Plan 3 (I3): un vector de cámara mal formado no se pierde en silencio ----
test('I3: ubicacion/mira_a no finitos o mal formados dejan motivo en la marca y un aviso agrupado', () => {
  const {eventos, marcasAnotadas, informe} = conv([
    {tick: 0, orden: 0, tipo: 'camara', jugador: 'j1', accion: 'set', preset: 'minecraft:free', ubicacion: {x: 1, y: null, z: 3}, mira_a: [0, 0]},
    {tick: 1, orden: 1, tipo: 'camara', jugador: 'j1', accion: 'set', preset: 'minecraft:free', ubicacion: [1, NaN, 3]},
    {tick: 2, orden: 2, tipo: 'camara', jugador: 'j1', accion: 'set', preset: 'minecraft:free', ubicacion: [1, 2, 3], mira_a: {x: 0, y: 0, z: 0}},
  ]);
  assert.equal(eventos.length, 3, 'la cámara se emite igual, sin el vector roto');
  assert.ok(!('ubicacion' in eventos[0]) && !('mira_a' in eventos[0]) && !('ubicacion' in eventos[1]));
  assert.match(marcasAnotadas[0].motivo, /ubicacion.*mira_a|ubicacion/);
  assert.match(marcasAnotadas[0].motivo, /mira_a/);
  assert.match(marcasAnotadas[1].motivo, /ubicacion/);
  assert.equal(marcasAnotadas[2].motivo, undefined);
  assert.ok(marcasAnotadas.every((n) => n.convertida === true));
  const av = informe.avisos.filter((a) => /vector/.test(a));
  assert.equal(av.length, 2, informe.avisos.join('|'));
  assert.match(av.find((a) => /ubicacion/.test(a)), /^2 marca/);
  assert.match(av.find((a) => /mira_a/.test(a)), /^1 marca/);
});
