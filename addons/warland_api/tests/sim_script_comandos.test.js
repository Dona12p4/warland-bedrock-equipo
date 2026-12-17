// Plan 3, Task 5: runCommand / runCommandAsync acotados.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const imp = (r) => import(pathToFileURL(path.resolve(r)).href);
const {sim} = await imp('tools/simulador/mc/nucleo.js');
const S = await imp('tools/simulador/mc/server.js');
const {world, system, registrarMundo, indexarEntidadesBp, configurarEntidadesBp} = S;

test.beforeEach(() => { sim.reiniciar(); });

const marcas = (tipo) => sim.marcas.filter((m) => m.tipo === tipo);
const montar = (events = {}, props = {'x:p': {type: 'int', default: 0, range: [0, 10]}}) => {
  const defs = indexarEntidadesBp([{nombre: 'm.json', json: {'minecraft:entity': {description: {identifier: 'x:mob', properties: props}, events}}}], []);
  configurarEntidadesBp(defs);
  const m = registrarMundo({
    jugadores: [{id: 'j1', nombre: 'Ana', posicion: [0, 0, 0]}, {id: 'j2', nombre: 'Beto', posicion: [5, 0, 0]}],
    entidades: [{id: 'e1', tipo: 'x:mob', posicion: [0, 0, 0]}, {id: 'e2', tipo: 'x:otro', posicion: [50, 0, 0], etiquetas: ['t']}],
  });
  return {e: m.entidades.get('e1'), e2: m.entidades.get('e2'), j1: m.jugadores.get('j1'), j2: m.jugadores.get('j2'), dim: world.getDimension('overworld')};
};

test('playanimation con todos los argumentos deja la marca de la API con via comando', () => {
  const {e} = montar();
  const r = e.runCommand('playanimation @s a.b.c x 0.2 "q.any_animation_finished" ctl');
  assert.deepEqual(r, {successCount: 1});
  const m = marcas('animacion')[0];
  assert.deepEqual({entidad: m.entidad, nombre: m.nombre, nextState: m.nextState, blendOutTime: m.blendOutTime,
    stopExpression: m.stopExpression, controlador: m.controlador, via: m.via, jugadores: m.jugadores},
  {entidad: 'e1', nombre: 'a.b.c', nextState: 'x', blendOutTime: 0.2, stopExpression: 'q.any_animation_finished', controlador: 'ctl', via: 'comando', jugadores: undefined});
});

test('playsound de dimensión a @a: una marca por jugador; con barra inicial y posición', () => {
  const {dim} = montar();
  assert.deepEqual(dim.runCommand('/playsound s.id @a'), {successCount: 2});
  const m = marcas('sonido');
  assert.deepEqual(m.map((x) => [x.jugador, x.id, x.via]), [['j1', 's.id', 'comando'], ['j2', 's.id', 'comando']]);
  sim.marcas.length = 0;
  dim.runCommand('playsound s.id Ana 1 2 3 0.5 1.5');
  assert.deepEqual({u: marcas('sonido')[0].ubicacion, v: marcas('sonido')[0].volumen, t: marcas('sonido')[0].tono}, {u: {x: 1, y: 2, z: 3}, v: 0.5, t: 1.5});
});

test('camera: set con ease, clear y fade', () => {
  const {dim, j1} = montar();
  assert.deepEqual(dim.runCommand('camera @a set minecraft:free ease 0.5 linear'), {successCount: 2});
  const set = marcas('camara')[0];
  assert.deepEqual({accion: set.accion, preset: set.preset, ease: set.ease_ticks, via: set.via}, {accion: 'set', preset: 'minecraft:free', ease: 10, via: 'comando'});
  assert.equal(JSON.parse(set.detalle).easeType, 'Linear');
  sim.marcas.length = 0;
  assert.deepEqual(j1.runCommand('camera @s clear'), {successCount: 1});
  assert.deepEqual(j1.runCommand('camera @s fade time 0.1 1 0.2 color 0 0 0'), {successCount: 1});
  assert.deepEqual(j1.runCommand('camera @s fade color 255 51 0'), {successCount: 1});
  const [clear, fade, fade2] = marcas('camara');
  assert.deepEqual([clear.accion, clear.jugador], ['clear', 'j1']);
  assert.deepEqual(JSON.parse(fade.detalle), {fadeTime: {fadeInTime: 0.1, holdTime: 1, fadeOutTime: 0.2}, fadeColor: {red: 0, green: 0, blue: 0}});
  assert.deepEqual(JSON.parse(fade2.detalle).fadeColor, {red: 1, green: 0.2, blue: 0});
});

test('camera fade: el comando y la API dejan la misma marca (salvo via)', () => {
  const {j1} = montar();
  sim.marcas.length = 0;
  j1.runCommand('camera @s fade time 0.1 1 0.2 color 255 51 0');
  j1.camera.fade({fadeTime: {fadeInTime: 0.1, holdTime: 1, fadeOutTime: 0.2}, fadeColor: {red: 1, green: 0.2, blue: 0}});
  const [a, b] = marcas('camara').map(({via, orden, ...resto}) => resto);
  assert.deepEqual(a, b);
  assert.equal(marcas('camara')[0].via, 'comando');
  assert.equal(marcas('camara')[1].via, undefined);
  sim.marcas.length = 0;
  assert.deepEqual(j1.runCommand('camera @s fade color 256 0 0'), {successCount: 0});
  assert.equal(marcas('camara').length, 0);
});

test('runCommandAsync deja un aviso de ejecución síncrona, una sola vez', async () => {
  const {e} = montar();
  sim.marcas.length = 0;
  await e.runCommandAsync('tag @s add a');
  await e.runCommandAsync('tag @s add b');
  const avisos = marcas('aviso').filter((m) => /runCommandAsync/.test(m.texto));
  assert.equal(avisos.length, 1);
});

test('event entity equivale a triggerEvent con origen comando y efecto en la propiedad', () => {
  const {e} = montar({'x:a': {set_property: {'x:p': 3}}});
  assert.deepEqual(e.runCommand('event entity @s x:a'), {successCount: 1});
  assert.equal(e.getProperty('x:p'), 3);
  assert.equal(marcas('evento')[0].origen, 'comando');
  assert.equal(marcas('propiedad')[0].valor, 3);
});

test('event inexistente o en ciclo: sin excepción, tope de profundidad', () => {
  const {e} = montar({'x:ciclo': {run_command: {command: ['event entity @s x:ciclo']}}});
  assert.deepEqual(e.runCommand('event entity @s x:nada'), {successCount: 0});
  e.triggerEvent('x:ciclo'); // run_command → event entity → x:ciclo … hasta el tope
  assert.ok(marcas('evento').length <= 10);
  assert.ok(marcas('comando_no_simulado').some((m) => /profundidad/.test(m.motivo)));
});

test('scriptevent llega a un suscriptor, con mensaje con espacios y sourceEntity', () => {
  const {e} = montar();
  const vistos = [];
  system.afterEvents.scriptEventReceive.subscribe((ev) => vistos.push([ev.id, ev.message, ev.sourceType, ev.sourceEntity?.id]));
  assert.deepEqual(e.runCommand('scriptevent x:ir hola "mundo grande"'), {successCount: 1});
  assert.deepEqual(vistos, []);
  sim.avanzar(1);
  assert.deepEqual(vistos, [['x:ir', 'hola mundo grande', 'Entity', 'e1']]);
  assert.equal(marcas('scriptevent')[0].via, 'comando');
});

test('tag add y remove', () => {
  const {e} = montar();
  assert.deepEqual(e.runCommand('tag @s add t1'), {successCount: 1});
  assert.equal(e.hasTag('t1'), true);
  assert.deepEqual({accion: marcas('etiqueta')[0].accion, nombre: marcas('etiqueta')[0].nombre, via: marcas('etiqueta')[0].via}, {accion: 'añadir', nombre: 't1', via: 'comando'});
  e.runCommand('tag @s remove t1');
  assert.equal(e.hasTag('t1'), false);
  assert.equal(marcas('etiqueta')[1].accion, 'quitar');
});

test('selectores: @e con type, tag y r; @p; @a', () => {
  const {e, dim} = montar();
  assert.deepEqual(e.runCommand('tag @e[type=x:otro,tag=t] add visto'), {successCount: 1});
  assert.equal(marcas('etiqueta')[0].entidad, 'e2');
  assert.deepEqual(e.runCommand('tag @e[r=10] add cerca'), {successCount: 3}); // e1, j1 y j2 (a 5)
  assert.deepEqual(e.runCommand('tag @p add yo'), {successCount: 1});
  assert.equal(marcas('etiqueta').at(-1).entidad, 'j1');
  assert.deepEqual(dim.runCommand('tag @s add z'), {successCount: 0});
});

test('Review Focus 5: comandos torcidos no lanzan y dejan una marca cada uno', () => {
  const {e} = montar();
  const casos = ['give @s diamond', 'playanimation @s', 'tag @s add "sin cerrar', 'tag @e[scores={x=1}] add a',
    `say ${'x'.repeat(10000)}`, `tag @s add ${Array.from({length: 100}, (_, i) => `a${i}`).join(' ')}`, 'tag @e[tag=!x] add a', 'camera @s fade color 1 2'];
  for (const c of casos) assert.deepEqual(e.runCommand(c), {successCount: 0}, c.slice(0, 40));
  const m = marcas('comando_no_simulado');
  assert.equal(m.length, casos.length);
  assert.ok(m.every((x) => x.comando.length <= 120 && x.motivo));
  assert.ok(m.some((x) => x.motivo === 'demasiado largo'));
  e.runCommand('give @s diamond');
  const avisos = marcas('aviso').map((x) => x.texto);
  assert.equal(avisos.length, new Set(avisos).size);
  assert.equal(avisos.filter((t) => t.includes('give')).length, 1);
});

test('runCommandAsync resuelve al mismo resultado', async () => {
  const {e, dim, j1} = montar();
  const p = e.runCommandAsync('tag @s add a');
  assert.ok(p instanceof Promise);
  assert.deepEqual(await p, {successCount: 1});
  assert.deepEqual(await dim.runCommandAsync('playsound s @a'), {successCount: 2});
  assert.deepEqual(await j1.runCommandAsync('give'), {successCount: 0});
});

test('queue_command de un evento del BP usa el intérprete (Task 4)', () => {
  const {e} = montar({'x:a': {queue_command: {command: ['playsound s.id @a', 'event entity @s x:b']}, }, 'x:b': {set_property: {'x:p': 7}}});
  e.triggerEvent('x:a');
  assert.equal(e.getProperty('x:p'), 7);
  assert.equal(marcas('sonido').length, 2);
});
