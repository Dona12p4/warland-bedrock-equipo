// Plan 3, Task 3: efectos con marca (override de propiedades, sonido, cámara, playAnimation, temporizadores, scriptevent).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const imp = (r) => import(pathToFileURL(path.resolve(r)).href);
const {sim} = await imp('tools/simulador/mc/nucleo.js');
const {avisosNoSimulado} = await imp('tools/simulador/mc/marcas.js');
const S = await imp('tools/simulador/mc/server.js');
const {system, registrarMundo, quitarJugador, emitirScriptEvent, EasingType} = S;

test.beforeEach(() => { sim.reiniciar(); });

const mundo = () => registrarMundo({
  jugadores: [{id: 'j1', nombre: 'Ana', posicion: [0, 0, 0]}],
  entidades: [{id: 'e1', tipo: 'x:mob', posicion: [1, 2, 3]}],
});
const marcas = (tipo) => sim.marcas.filter((m) => m.tipo === tipo);

test('script de juguete: override, cámara, run + playSound dejan marcas en orden', () => {
  const {jugadores, entidades} = mundo();
  const p = jugadores.get('j1');
  const e = entidades.get('e1');
  p.setPropertyOverrideForEntity(e, 'x:p', 2);
  p.camera.setCamera('minecraft:free', {location: {x: 1, y: 2, z: 3}, facingLocation: {x: 0, y: 0, z: 0}, easeOptions: {easeTime: 0.1, easeType: EasingType.Linear}});
  let devuelto = 'sin llamar';
  system.run(() => { devuelto = p.playSound('s.id', {volume: 0.88}); });
  sim.avanzar(3);
  const tipos = sim.marcas.map((m) => m.tipo);
  assert.deepEqual(tipos, ['propiedad_override', 'camara', 'temporizador', 'temporizador', 'sonido']);
  assert.deepEqual(sim.marcas.map((m) => m.orden), [0, 1, 2, 3, 4]);
  assert.deepEqual(sim.marcas[0], {tick: 0, orden: 0, tipo: 'propiedad_override', jugador: 'j1', entidad: 'e1', clave: 'x:p', valor: 2});
  assert.equal(sim.marcas[1].accion, 'set');
  assert.equal(sim.marcas[1].preset, 'minecraft:free');
  assert.equal(sim.marcas[1].ease_ticks, 2);
  assert.deepEqual(sim.marcas[1].ubicacion, {x: 1, y: 2, z: 3});
  assert.deepEqual(sim.marcas[1].mira_a, {x: 0, y: 0, z: 0});
  assert.equal(sim.marcas[1].tick, 0);
  assert.equal(sim.marcas[2].accion, 'programar');
  assert.equal(sim.marcas[2].tick, 0);
  assert.equal(sim.marcas[3].accion, 'ejecutar');
  assert.equal(sim.marcas[3].handle, sim.marcas[2].handle);
  assert.deepEqual(sim.marcas[4], {tick: 1, orden: 4, tipo: 'sonido', jugador: 'j1', id: 's.id', volumen: 0.88, tono: 1});
  assert.equal(devuelto, undefined);
});

test('override y quitar; entidad inválida lanza Error', () => {
  const {jugadores, entidades} = mundo();
  const p = jugadores.get('j1');
  const e = entidades.get('e1');
  p.removePropertyOverrideForEntity(e, 'x:p');
  assert.deepEqual(marcas('propiedad_override_quitar')[0], {tick: 0, orden: 0, tipo: 'propiedad_override_quitar', jugador: 'j1', entidad: 'e1', clave: 'x:p'});
  e.remove();
  assert.throws(() => p.removePropertyOverrideForEntity(e, 'x:p'), Error);
  assert.throws(() => p.setPropertyOverrideForEntity(e, 'x:p', 1), /not valid/);
  assert.throws(() => p.setPropertyOverrideForEntity(undefined, 'x:p', 1), Error);
});

test('Entity.setProperty deja marca propiedad y getProperty lo devuelve', () => {
  const {entidades} = mundo();
  const e = entidades.get('e1');
  e.setProperty('x:fase', 4);
  assert.equal(e.getProperty('x:fase'), 4);
  assert.deepEqual(marcas('propiedad'), [{tick: 0, orden: 0, tipo: 'propiedad', entidad: 'e1', clave: 'x:fase', valor: 4}]);
});

test('camera.clear y fade; setFov no simulado avisa sin romper', () => {
  const {jugadores} = mundo();
  const p = jugadores.get('j1');
  p.camera.clear();
  p.camera.fade({fadeTime: {fadeInTime: 1, holdTime: 0, fadeOutTime: 1}, fadeColor: {red: 0, green: 0, blue: 0}});
  p.camera.setFov({fov: 90});
  const c = marcas('camara');
  assert.equal(c[0].accion, 'clear');
  assert.equal(c[1].accion, 'fade');
  assert.deepEqual(JSON.parse(c[1].detalle).fadeTime, {fadeInTime: 1, holdTime: 0, fadeOutTime: 1});
  assert.ok(avisosNoSimulado().some((a) => a.includes('setFov')), avisosNoSimulado().join('|'));
});

test('playAnimation: opciones, jugadores y lista vacía', () => {
  const {jugadores, entidades} = mundo();
  const p = jugadores.get('j1');
  const e = entidades.get('e1');
  e.playAnimation('a', {controller: 'c', nextState: 's', blendOutTime: 0.2, stopExpression: 'q.x', players: [p]});
  e.playAnimation('b');
  e.playAnimation('c', {players: []});
  const a = marcas('animacion');
  assert.deepEqual(a[0], {tick: 0, orden: 0, tipo: 'animacion', entidad: 'e1', nombre: 'a', controlador: 'c', nextState: 's', blendOutTime: 0.2, stopExpression: 'q.x', jugadores: ['j1']});
  assert.ok(!('jugadores' in a[1]));
  assert.deepEqual(a[2].jugadores, []);
});

test('Dimension.playSound y particula', () => {
  const {entidades} = mundo();
  const d = entidades.get('e1').dimension;
  d.playSound('s.d', {x: 1, y: 2, z: 3}, {pitch: 2});
  d.spawnParticle('x:p', {x: 0, y: 1, z: 0});
  assert.deepEqual(marcas('sonido')[0], {tick: 0, orden: 0, tipo: 'sonido', dimension: 'minecraft:overworld', id: 's.d', ubicacion: {x: 1, y: 2, z: 3}, volumen: 1, tono: 2});
  assert.equal(marcas('particula').length, 1);
});

test('runInterval cada 2 ticks durante 6: 3 ejecuciones; clearRun cancela', () => {
  let n = 0;
  const h = system.runInterval(() => { n++; }, 2);
  assert.equal(marcas('temporizador')[0].accion, 'repetir');
  assert.equal(marcas('temporizador')[0].ticks, 2);
  sim.avanzar(6);
  assert.equal(n, 3);
  assert.equal(marcas('temporizador').filter((m) => m.accion === 'ejecutar').length, 3);
  system.clearRun(h);
  assert.equal(marcas('temporizador').at(-1).accion, 'cancelar');
  assert.equal(marcas('temporizador').at(-1).handle, h);
  sim.avanzar(4);
  assert.equal(n, 3);
});

test('runTimeout deja programar con ticks', () => {
  system.runTimeout(() => {}, 5);
  assert.deepEqual(marcas('temporizador').map((m) => [m.accion, m.ticks]), [['programar', 5]]);
});

test('scriptevent y salida de jugador', () => {
  const {jugadores} = mundo();
  system.sendScriptEvent('x:a', 'hola');
  sim.avanzar(2);
  emitirScriptEvent('x:b', 'm');
  assert.deepEqual(marcas('scriptevent').map((m) => [m.id, m.mensaje]), [['x:a', 'hola'], ['x:b', 'm']]);
  quitarJugador(jugadores.get('j1'));
  assert.deepEqual(marcas('jugador').at(-1), {...marcas('jugador').at(-1), accion: 'sale', jugador: 'j1'});
});

test('Player.playSound con location deja ubicacion en la marca', () => {
  const {jugadores} = mundo();
  jugadores.get('j1').playSound('s.u', {location: {x: 4, y: 5, z: 6}, repetitions: 2});
  const m = marcas('sonido')[0];
  assert.deepEqual(m.ubicacion, {x: 4, y: 5, z: 6});
  assert.equal(m.repeticiones, 2);
});

test('hash_arbol: levelname.txt solo se ignora junto a un mundo; un directorio ausente lanza', async () => {
  const fs = await import('node:fs'); const os = await import('node:os');
  const {hashArbol} = await imp('tests/helpers/hash_arbol.mjs');
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'hash-'));
  try {
    fs.writeFileSync(path.join(d, 'level.dat'), 'a');
    fs.mkdirSync(path.join(d, 'db'));
    fs.writeFileSync(path.join(d, 'db', 'x'), 'a');
    fs.mkdirSync(path.join(d, 'pack'));
    fs.writeFileSync(path.join(d, 'pack', 'levelname.txt'), 'a');
    const h1 = hashArbol(d);
    fs.writeFileSync(path.join(d, 'level.dat'), 'bb');
    fs.writeFileSync(path.join(d, 'db', 'x'), 'bb');
    assert.equal(hashArbol(d), h1);
    fs.writeFileSync(path.join(d, 'pack', 'levelname.txt'), 'bb');
    assert.notEqual(hashArbol(d), h1);
  } finally { fs.rmSync(d, {recursive: true, force: true}); }
  assert.throws(() => hashArbol(path.join(os.tmpdir(), 'no-existe-hash-xyz')), /ENOENT/);
});
