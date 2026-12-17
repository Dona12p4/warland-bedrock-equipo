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
