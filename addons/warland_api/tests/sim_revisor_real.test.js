// Reproductor P1, Task 8: aceptación contra los packs reales (solo lectura; se omite con AVISO si faltan).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {hashArbol} from './helpers/hash_arbol.mjs';
const hashDir = (d) => hashArbol(d, {ignorar: ['node_modules']});
import path from 'node:path';
import crypto from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

const {rutaExterna} = await import(pathToFileURL(path.resolve('tools/simulador/rutas.mjs')).href);
const cli = path.resolve('tools/simulador/revisor/cli.mjs');
const VENUE = rutaExterna('venue/addon/resource_packs');
const VENUE_BP = rutaExterna('venue/addon/behavior_packs');
const EXP = rutaExterna('experiencias/addon/RP');

function omitir(ruta, etiqueta) {
  if (fs.existsSync(ruta)) return false;
  console.warn(`AVISO: no existe ${etiqueta} bajo la raíz externa; se omite la prueba contra los packs reales`);
  return true;
}


const ejecutar = (args) => spawnSync(process.execPath, [cli, ...args], {encoding: 'utf8', timeout: 180000, maxBuffer: 256 * 1024 * 1024});

test('Venue real: coloso 4,15 s, dagas 0,35 s y reenvío de warland_venue:reveal', {skip: omitir(VENUE, 'venue/addon/resource_packs')}, () => {
  const antes = [hashDir(VENUE), fs.existsSync(VENUE_BP) ? hashDir(VENUE_BP) : ''];
  const r = ejecutar(['--pack', VENUE, '--solo', 'tiempos', '--json']);
  assert.equal(r.status, 2, r.stderr);
  const j = JSON.parse(r.stdout);

  const coloso = j.hallazgos.find((h) => h.tipo === 'duracion_cercana' && h.id === 'warland_meteor:geode_colossus' && h.datos.valor === 4.15);
  assert.ok(coloso, 'duracion_cercana del coloso');
  assert.ok(coloso.datos.clips.some((c) => c.id === 'animation.warland_venue.exit_geode_colossus' && c.longitud === 4));
  assert.ok(coloso.datos.sonidos.some((s) => s.nombre === 'warland_venue.exit_geode_colossus' && s.segundos >= 3.99 && s.segundos <= 4.01));

  const dagas = j.hallazgos.find((h) => h.tipo === 'golpe_fijo' && h.id === 'warland_meteor:shadow_daggers' && h.datos.valor === 0.35);
  assert.ok(dagas, 'golpe_fijo de las dagas');

  const reenvio = j.hallazgos.find((h) => h.tipo === 'reenvio_mismo_valor' && h.id === 'warland_meteor:geode_colossus' && h.datos.propiedad === 'warland_venue:reveal');
  assert.ok(reenvio, 'reenvio_mismo_valor de reveal');
  assert.ok(Array.isArray(reenvio.datos.scripts) && reenvio.datos.scripts.length > 0, 'BP hermano encontrado');

  assert.ok(!j.packs.some((p) => path.isAbsolute(p.ruta)));
  assert.deepEqual([hashDir(VENUE), fs.existsSync(VENUE_BP) ? hashDir(VENUE_BP) : ''], antes);
});

test('Experiencias real: el revisor completo termina con 0 o 2 y JSON válido', {skip: omitir(EXP, 'experiencias/addon/RP')}, () => {
  const r = ejecutar(['--pack', EXP, '--json']);
  assert.ok([0, 2].includes(r.status), r.stderr);
  const j = JSON.parse(r.stdout);
  assert.ok(Array.isArray(j.hallazgos) && j.resumen);
});
