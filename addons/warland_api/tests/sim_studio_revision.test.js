import assert from 'node:assert/strict';
import test from 'node:test';
import {accionEscape} from '../tools/simulador/web/studio_modelo.js';
import {clasificarAviso, modeloPanel} from '../tools/simulador/web/panel.js';

const escape = {key: 'Escape'};

test('Escape en biblioteca limpia la búsqueda antes de volver al estudio', () => {
  assert.equal(accionEscape('biblioteca', escape, 'pesca'), 'limpiar');
  assert.equal(accionEscape('biblioteca', escape, ''), 'volver');
});

test('Escape respeta los campos editables en estudio y presentación', () => {
  for (const vista of ['estudio', 'presentacion']) {
    for (const tagName of ['INPUT', 'TEXTAREA', 'SELECT']) {
      assert.equal(accionEscape(vista, {...escape, target: {tagName}}), undefined);
    }
    assert.equal(accionEscape(vista, {...escape, target: {isContentEditable: true}}), undefined);
  }
});

test('Escape sobre un botón conserva la acción del formulario', () => {
  const enBoton = {...escape, target: {tagName: 'BUTTON'}};
  assert.equal(accionEscape('estudio', enBoton), 'formulario');
  assert.equal(accionEscape('presentacion', enBoton), 'formulario');
});

test('Escape repetido, consumido o durante una composición no activa acciones', () => {
  for (const propiedad of ['repeat', 'isComposing', 'defaultPrevented']) {
    const evento = {...escape, [propiedad]: true};
    for (const vista of ['biblioteca', 'estudio', 'presentacion']) {
      assert.equal(accionEscape(vista, evento, 'pesca'), undefined, `${vista}: ${propiedad}`);
    }
  }
});

test('el panel y el registro incremental clasifican avisos con el mismo texto', () => {
  const ocupado = {tick: 12, tipo: 'formulario_ocupado', titulo: 'Pesca'};
  const aviso = {tick: 13, tipo: 'aviso', mensaje: 'Aviso de prueba\ncon detalle'};
  const error = {tick: 13, tipo: 'error', mensaje: 'Error del addon'};
  const chat = {tick: 14, tipo: 'chat', texto: 'Mensaje'};
  assert.equal(clasificarAviso(ocupado), '[12] formulario_ocupado: Pesca');
  assert.equal(clasificarAviso(aviso), '[13] aviso: Aviso de prueba\ncon detalle');
  assert.equal(clasificarAviso(error), undefined);
  assert.equal(clasificarAviso(chat), undefined);
  assert.deepEqual(modeloPanel({log: [ocupado, aviso, error, chat, {...ocupado}]}).avisos, [
    '[12] formulario_ocupado: Pesca',
    '[13] aviso: Aviso de prueba\ncon detalle',
  ]);
});

test('clasificarAviso: una entrada marca no es un aviso', () => {
  assert.equal(clasificarAviso({tick: 100, tipo: 'marca', marca: {tick: 100, orden: 17, tipo: 'temporizador', accion: 'ejecutar', handle: 1}}), undefined);
});

test('modeloPanel: 60 ticks con el intervalo del coordinador no generan avisos', () => {
  const log = [20, 40, 60].map((tick, i) => ({tick, tipo: 'marca', marca: {tick, orden: i + 1, tipo: 'temporizador', accion: 'ejecutar', handle: 1}}));
  assert.deepEqual(modeloPanel({log}).avisos, []);
});

test('clasificarAviso: una marca aviso sigue siendo aviso, con su texto y sin tick', () => {
  const marca = (tick) => ({tick, tipo: 'marca', marca: {tick, orden: tick, tipo: 'aviso', api: 'registro', texto: 'registro de comando "x" anotado'}});
  assert.equal(clasificarAviso(marca(5)), 'aviso: registro de comando "x" anotado');
  assert.deepEqual(modeloPanel({log: [marca(5), marca(25)]}).avisos, ['aviso: registro de comando "x" anotado']);
  assert.equal(clasificarAviso({tick: 20, tipo: 'marca', marca: {tick: 20, orden: 1, tipo: 'temporizador'}}), undefined);
});

test('clasificarAviso: comando_no_simulado se muestra como aviso, sin tick y deduplicado', () => {
  const marca = (tick) => ({tick, tipo: 'marca', marca: {tick, orden: tick, tipo: 'comando_no_simulado', comando: 'playsound', motivo: 'volumenMin se ignora'}});
  assert.equal(clasificarAviso(marca(5)), 'no simulado: playsound: volumenMin se ignora');
  assert.deepEqual(modeloPanel({log: [marca(5), marca(25)]}).avisos, ['no simulado: playsound: volumenMin se ignora']);
});
