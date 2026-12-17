// sinRutas en modo genérico: rutas con espacios y rutas que siguen a una marca de raíz.
import test from 'node:test';
import assert from 'node:assert/strict';
import {sinRutas} from '../tools/simulador/sin_rutas.mjs';
import {rutaExterna} from '../tools/simulador/rutas.mjs';

test('genérico: un mundo con espacios bajo la raíz externa no se parte en pedazos', () => {
  const m = sinRutas(`mundo ${rutaExterna('servidor/worlds/Mi Mundo Pruebas')}: no existe`, {generico: true});
  assert.equal(m, 'mundo <raíz externa>/servidor/worlds/Mi Mundo Pruebas: no existe');
});

test('genérico: directorios con espacios en una ruta desconocida', () => {
  assert.equal(sinRutas('pack /opt/mis packs/otro dir/a.json falla', {generico: true}), 'pack <ruta>/a.json falla');
});

test('genérico: dos rutas separadas por texto siguen siendo dos rutas', () => {
  assert.equal(sinRutas('ver /var/tmp/a.json y /var/tmp/b', {generico: true}), 'ver <ruta>/a.json y <ruta>/b');
});
