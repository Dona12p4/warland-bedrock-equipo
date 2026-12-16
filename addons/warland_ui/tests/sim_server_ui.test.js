// Simulador F1, Task 4: @minecraft/server-ui simulado.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const cargar = (p) => import(pathToFileURL(path.resolve(p)).href);
const {sim} = await cargar('tools/simulador/mc/nucleo.js');
const {crearJugador} = await cargar('tools/simulador/mc/server.js');
const UI = await cargar('tools/simulador/mc/server-ui.js');
const {ActionFormData, MessageFormData, ModalFormData, FormCancelationReason, uiManager, responder, cerrar, formularioAbierto} = UI;

test.beforeEach(() => { sim.reiniciar(); sim.forms.alAbrir = undefined; });

const pendiente = (p) => { const s = {}; p.then((r) => { s.r = r; s.n = (s.n || 0) + 1; }); return s; };
const tick = () => new Promise((r) => setImmediate(r));
const nuevo = () => new ActionFormData().title('T').body('B').button('a').button('b');

test('show queda pendiente hasta responder', async () => {
  const p = crearJugador();
  const s = pendiente(nuevo().show(p));
  await tick();
  assert.equal(s.n, undefined);
  assert.equal(formularioAbierto(p.id).titulo, 'T');
  responder(p.id, 1);
  await tick();
  assert.deepEqual(s.r, {canceled: false, selection: 1});
  assert.equal(formularioAbierto(p.id), undefined);
});

test('cerrar y closeAllForms resuelven UserClosed', async () => {
  const p = crearJugador();
  const a = pendiente(nuevo().show(p));
  cerrar(p.id);
  const b = pendiente(nuevo().show(p));
  uiManager.closeAllForms(p);
  await tick();
  assert.deepEqual(a.r, {canceled: true, cancelationReason: FormCancelationReason.UserClosed});
  assert.deepEqual(b.r, {canceled: true, cancelationReason: 'UserClosed'});
});

test('segundo show con uno abierto resuelve UserBusy y no sustituye', async () => {
  const p = crearJugador();
  const a = pendiente(nuevo().show(p));
  const id = formularioAbierto(p.id).id;
  const b = pendiente(nuevo().show(p));
  await tick();
  assert.deepEqual(b.r, {canceled: true, cancelationReason: 'UserBusy'});
  assert.equal(a.n, undefined);
  assert.equal(formularioAbierto(p.id).id, id);
});

test('responder dos veces no re-resuelve y registra error', async () => {
  const p = crearJugador();
  const s = pendiente(nuevo().show(p));
  responder(p.id, 0);
  responder(p.id, 1);
  await tick();
  assert.equal(s.n, 1);
  assert.deepEqual(s.r, {canceled: false, selection: 0});
  assert.ok(sim.log.some((e) => e.tipo === 'error'));
});

test('formId distinto no resuelve y registra error', async () => {
  const p = crearJugador();
  const s = pendiente(nuevo().show(p));
  responder(p.id, 0, 'otro-id');
  await tick();
  assert.equal(s.n, undefined);
  assert.ok(sim.log.some((e) => e.tipo === 'error'));
  responder(p.id, 0, formularioAbierto(p.id).id);
  await tick();
  assert.equal(s.n, 1);
});

test('índice fuera de rango lanza RangeError y el formulario sigue abierto', () => {
  const p = crearJugador();
  nuevo().show(p);
  assert.throws(() => responder(p.id, 9), RangeError);
  assert.ok(formularioAbierto(p.id));
});

test('sim.reiniciar con show pendiente resuelve UserClosed una sola vez', async () => {
  const p = crearJugador();
  const s = pendiente(nuevo().show(p));
  sim.reiniciar();
  await tick();
  assert.equal(s.n, 1);
  assert.deepEqual(s.r, {canceled: true, cancelationReason: 'UserClosed'});
  assert.equal(sim.forms.abierto.size, 0);
  cerrar(p.id);
  await tick();
  assert.equal(s.n, 1);
});

test('icono, RawMessage y alAbrir', () => {
  const p = crearJugador();
  const vistos = [];
  sim.forms.alAbrir = (f) => vistos.push(f);
  new ActionFormData()
    .title({rawtext: [{text: 'a'}, {translate: 'k'}]})
    .body({text: 'cuerpo'})
    .button('x', 'textures/a')
    .button({translate: 'btn'})
    .show(p);
  assert.equal(vistos.length, 1);
  const f = formularioAbierto(p.id);
  assert.equal(f.titulo, 'ak');
  assert.equal(f.cuerpo, 'cuerpo');
  assert.deepEqual(f.botones, [{texto: 'x', icono: 'textures/a'}, {texto: 'btn', icono: undefined}]);
  assert.ok(sim.log.some((e) => e.tipo === 'formulario'));
});

test('MessageFormData y ModalFormData lanzan No simulado', () => {
  assert.throws(() => new MessageFormData().show(crearJugador()), /No simulado/);
  assert.throws(() => new ModalFormData().show(crearJugador()), /No simulado/);
});

test('MessageFormData/ModalFormData encadenan y show nombra la API', () => {
  const m = new MessageFormData().title('t').body('b').button1('x').button2('y');
  assert.throws(() => m.show(crearJugador()), /No simulado: server-ui\.MessageFormData\.show \(F3\)/);
  assert.throws(() => new ModalFormData().title('t').toggle('a').slider('s', 0, 1, 1).show(crearJugador()), /No simulado: server-ui\.ModalFormData\.show/);
});

test('UserBusy queda en sim.log con jugador y título', () => {
  const p = crearJugador();
  nuevo().show(p);
  new ActionFormData().title('Otro').button('z').show(p);
  const e = sim.log.find((x) => x.tipo === 'formulario_ocupado');
  assert.ok(e);
  assert.equal(e.jugador, p.name);
  assert.equal(e.titulo, 'Otro');
});

test('RawMessage reducido avisa una sola vez por clave', () => {
  const p = crearJugador();
  const f = () => new ActionFormData().title({translate: 'k', with: ['a']}).body({rawtext: [{text: 'x'}]}).button({translate: 'k'});
  f().show(p); cerrar(p.id); f().show(p);
  const av = sim.log.filter((x) => x.tipo === 'aviso');
  assert.equal(av.length, 2);
  assert.ok(av.some((x) => /translate "k"/.test(x.mensaje) && /with/.test(x.mensaje)));
  assert.ok(av.some((x) => /rawtext/.test(x.mensaje)));
});
