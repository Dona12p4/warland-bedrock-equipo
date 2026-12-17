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

// Home falso construido en tiempo de ejecución (nunca el usuario real): con ñ, tildes y un enlace simbólico.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

function conHomeFalso(fn) {
  const base = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'sim-home-')));
  const home = path.join(base, 'home', 'Nuñez_Ángel');
  fs.mkdirSync(path.join(home, 'Diseño'), {recursive: true});
  const enlace = path.join(base, 'enlace');
  fs.symlinkSync(path.join(base, 'home'), enlace);
  const antes = process.env.HOME;
  process.env.HOME = path.join(enlace, 'Nuñez_Ángel'); // el home «oficial» es el enlace; el real queda detrás
  try { return fn({home, enlace: path.join(enlace, 'Nuñez_Ángel')}); } finally {
    process.env.HOME = antes;
    fs.rmSync(base, {recursive: true, force: true});
  }
}

test('genérico: ruta del home con ñ y tildes no deja usuario ni carpeta', () => conHomeFalso(({home, enlace}) => {
  for (const h of [home, enlace]) {
    const m = sinRutas(`ENOENT '${h}/Diseño/a.json'`, {generico: true});
    assert.doesNotMatch(m, /Nu.ez|Ángel|Diseño/);
  }
}));

test('file:// con ruta del home queda como <archivo>', () => conHomeFalso(({home}) => {
  assert.equal(sinRutas(`falla en file://${home}/x/y.mjs:3`), 'falla en <archivo>');
}));

test('el home solo se sustituye en el límite de un segmento', () => {
  const antes = process.env.HOME;
  process.env.HOME = '/srv/fake/ana';
  try {
    assert.equal(sinRutas('a /srv/fake/ana/x y /srv/fake/anabel/x'), 'a ~/x y /srv/fake/anabel/x');
  } finally { process.env.HOME = antes; }
});
