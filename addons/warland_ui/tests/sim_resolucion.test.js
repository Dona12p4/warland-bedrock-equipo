// Simulador F1, Task 5: import map y hook de resolución de Node.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

const {generarImportMap, ESPECIFICADORES} = await import(pathToFileURL(path.resolve('tools/simulador/especificadores.js')).href);
const registro = path.resolve('tools/simulador/node_registro.mjs');
const nucleo = pathToFileURL(path.resolve('tools/simulador/mc/nucleo.js')).href;
const hijo = (codigo, extra = []) => spawnSync(process.execPath, ['--import', registro, ...extra, '--input-type=module', '-e', codigo], {encoding: 'utf8'});

test('generarImportMap con base /sim/', () => {
  assert.deepEqual(generarImportMap('/sim/'), {imports: {'@minecraft/server': '/sim/mc/server.js', '@minecraft/server-ui': '/sim/mc/server-ui.js'}});
  assert.deepEqual(generarImportMap('/sim'), generarImportMap('/sim/'));
  assert.deepEqual(Object.keys(ESPECIFICADORES), ['@minecraft/server', '@minecraft/server-ui']);
});

test('el hook resuelve @minecraft/* y comparte sim con nucleo.js', () => {
  const r = hijo(`
    const s = await import('@minecraft/server');
    const ui = await import('@minecraft/server-ui');
    const {sim} = await import(${JSON.stringify(nucleo)});
    const p = s.crearJugador();
    console.log(JSON.stringify({src: !!s.ScriptEventSource, ui: !!ui.ActionFormData, visto: sim.players.has(p.id)}));
  `);
  assert.equal(r.status, 0, r.stderr);
  const o = JSON.parse(r.stdout.trim());
  assert.equal(o.src, true);
  assert.equal(o.ui, true);
  assert.equal(o.visto, true);
  assert.ok(!r.stderr.includes('DEP0205'), r.stderr);
});

test('doble import de node_registro no falla ni duplica el hook', () => {
  const r = hijo(`
    await import(${JSON.stringify(pathToFileURL(registro).href)});
    await import(${JSON.stringify(pathToFileURL(registro).href + '?otra')});
    const a = await import('@minecraft/server');
    const b = await import('@minecraft/server');
    console.log(a === b);
  `);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout.trim(), 'true');
});

test('especificadores no mapeados resuelven normal', () => {
  const r = hijo(`const p = await import('node:path'); console.log(typeof p.join);`);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout.trim(), 'function');
});
