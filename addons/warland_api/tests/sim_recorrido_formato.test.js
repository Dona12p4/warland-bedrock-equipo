// Recorridos, Task 1: formato y validación.
import test from 'node:test';
import assert from 'node:assert/strict';
import {validarRecorrido, parsearRecorrido, serializarRecorrido, bytesRecorrido, MAX_PASOS} from '../tools/simulador/recorrido/formato.js';

const base = () => ({version: 1, escenario: 'menu_muestra', pantalla: {preset: 'pc-1080p', escalaGui: 3},
  pasos: [{tipo: 'clic', tick: 12, x: 120.5, y: 80, objetivo: {indice: 3}, ms: 812}]});
const con = (paso, extra = {}) => ({...base(), ...extra, pasos: [paso]});
const clic = (o = {}) => ({tipo: 'clic', tick: 0, x: 1, y: 2, objetivo: null, ...o});
const err = (r, texto) => { const v = validarRecorrido(r); assert.equal(v.ok, false); assert.equal(v.error, texto); };

test('base válida, pasos vacíos y ida y vuelta', () => {
  assert.equal(validarRecorrido(base()).ok, true);
  assert.equal(validarRecorrido({...base(), pasos: []}).ok, true);
  const s = serializarRecorrido(base());
  assert.ok(s.startsWith('{\n  "version": 1,\n  "escenario": "menu_muestra",'));
  assert.deepEqual(parsearRecorrido(s).recorrido, base());
  assert.equal(bytesRecorrido(base()), new TextEncoder().encode(s).length);
});

test('un ejemplo válido de cada tipo', () => {
  for (const p of [
    {tipo: 'rueda', tick: 0, x: 365, y: 253, muescas: 1.5, scroll: 'a/b'},
    {tipo: 'arrastrar', tick: 0, desde: [1, 2], hasta: [1, 30], via: [1, 10], scroll: null},
    {tipo: 'tecla', tick: 0, nombre: 'Home', scroll: 'a/b'},
    {tipo: 'pulsar', tick: 0, indice: 2}, {tipo: 'cerrar', tick: 0}, clic(),
  ]) assert.equal(validarRecorrido(con(p)).ok, true, p.tipo);
});

test('errores exactos de la cabecera', () => {
  err({...base(), version: 2}, 'versión de recorrido no soportada: 2');
  for (const e of ['a/b', '', 'x'.repeat(129)].map((escenario) => ({...base(), escenario}))) err(e, 'escenario inválido');
  for (const pantalla of [{preset: 'nada', escalaGui: 3}, {preset: 'pc-1080p', escalaGui: 5}, {preset: 'pc-1080p', escalaGui: 0},
    {preset: 'pc-1080p', escalaGui: 2.5}, {preset: 'pc-1080p', escalaGui: 3, z: 1}]) err({...base(), pantalla}, 'pantalla inválida');
  err({...base(), pasos: {}}, '"pasos" debe ser un array');
  err({...base(), zz: 1}, 'recorrido inválido');
  for (const v of [null, [], 3]) err(v, 'recorrido inválido');
  const sin = base(); delete sin.pantalla; err(sin, 'recorrido inválido');
});

test('errores exactos de los pasos', () => {
  err(con({tipo: 'x', tick: 0}), 'paso 0: tipo desconocido: "x"');
  err(con({tipo: 'clic', tick: 0, x: 1, objetivo: null}), 'paso 0: falta el campo "y"');
  err(con(clic({zz: 1})), 'paso 0: campo sobrante "zz"');
  for (const x of [NaN, Infinity, '1']) err(con(clic({x})), 'paso 0: "x" debe ser un número finito');
  err(con({tipo: 'rueda', tick: 0, x: 1, y: 1, muescas: 0, scroll: 'a'}), 'paso 0: "muescas" debe ser un número finito distinto de 0');
  const arr = (o) => ({tipo: 'arrastrar', tick: 0, desde: [1, 2], hasta: [1, 3], via: [1, 2], scroll: null, ...o});
  err(con(arr({desde: [1]})), 'paso 0: "desde" debe ser un par [x, y]');
  err(con(arr({desde: [1, NaN]})), 'paso 0: "desde" debe ser un par [x, y]');
  for (const tick of [72001, -1, 1.5]) err(con(clic({tick})), 'paso 0: "tick" fuera de rango (0-72000)');
  err({...base(), pasos: [clic({tick: 7}), clic({tick: 5})]}, 'paso 1: "tick" decrece (5 < 7)');
  for (const indice of [-1, 1.5]) err(con({tipo: 'pulsar', tick: 0, indice}), 'paso 0: "indice" debe ser un entero >= 0');
  err(con(clic({ms: -1})), 'paso 0: "ms" debe ser un número finito >= 0');
  for (const nombre of ['', 'n'.repeat(33)]) err(con({tipo: 'tecla', tick: 0, nombre, scroll: 'a'}), 'paso 0: "nombre" debe tener de 1 a 32 caracteres');
  for (const scroll of ['', 's'.repeat(513), null]) err(con({tipo: 'rueda', tick: 0, x: 1, y: 1, muescas: 1, scroll}), 'paso 0: "scroll" debe ser una cadena de 1 a 512 caracteres');
  for (const objetivo of [{indice: 1, zz: 1}, 3]) err(con(clic({objetivo})), 'paso 0: "objetivo" debe ser null o {indice}');
});

test('serialización canónica sin importar el orden de inserción', () => {
  const desorden = {pasos: [{ms: 5, objetivo: {indice: 3}, y: 80, x: 120.5, tick: 12, tipo: 'clic'}], pantalla: {escalaGui: 3, preset: 'pc-1080p'}, escenario: 'menu_muestra', version: 1};
  const b = base(); b.pasos[0].ms = 5;
  assert.equal(serializarRecorrido(desorden), serializarRecorrido(b));
  assert.equal(bytesRecorrido(desorden), bytesRecorrido(b));
});

test('más casos de error', () => {
  for (const ms of [NaN, Infinity, '5']) err(con(clic({ms})), 'paso 0: "ms" debe ser un número finito >= 0');
  err(con(clic({objetivo: {indice: -1}})), 'paso 0: "objetivo" debe ser null o {indice}');
  err(con({tipo: 'arrastrar', tick: 0, desde: [1, 2], hasta: [1, 3], via: null, scroll: null}), 'paso 0: "via" debe ser un par [x, y]');
  err({...base(), version: '1'}, 'versión de recorrido no soportada: "1"');
});

test('límite de pasos y de bytes', () => {
  const cerrar = (n) => ({...base(), pasos: Array.from({length: n}, () => ({tipo: 'cerrar', tick: 0}))});
  err(cerrar(MAX_PASOS + 1), 'el recorrido supera 5000 pasos');
  assert.equal(validarRecorrido(cerrar(MAX_PASOS)).ok, true);
  assert.equal(parsearRecorrido('{').error, 'JSON inválido');
  const roto = (bytes) => '{' + 'é'.repeat((bytes - 1) / 2) + (bytes % 2 ? '' : 'a');
  const justo = roto(1048576); assert.equal(new TextEncoder().encode(justo).length, 1048576);
  assert.equal(parsearRecorrido(justo).error, 'JSON inválido');
  const pasado = roto(1048577); assert.equal(new TextEncoder().encode(pasado).length, 1048577);
  assert.ok(pasado.length < 1048577);
  assert.equal(parsearRecorrido(pasado).error, 'el archivo supera 1 MiB');
  // Válido pero serializado por encima de 1 MiB (scroll largo repetido): lo detecta validarRecorrido.
  const grande = {...base(), pasos: Array.from({length: 3000}, () => ({tipo: 'tecla', tick: 0, nombre: 'a', scroll: 'é'.repeat(512)}))};
  err(grande, 'el archivo supera 1 MiB');
});
