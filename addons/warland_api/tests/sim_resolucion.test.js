// Simulador F1, Task 5: import map y hook de resolución de Node.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

const {generarImportMap, ESPECIFICADORES} = await import(pathToFileURL(path.resolve('tools/simulador/especificadores.js')).href);
const registro = pathToFileURL(path.resolve('tools/simulador/node_registro.mjs')).href;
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

test('typings ausentes: se conserva la resolución simulada y queda un aviso que sobrevive a sim.reiniciar', () => {
  const vacio = fs.mkdtempSync(path.join(os.tmpdir(), 'sin-typings-'));
  try {
    const r = spawnSync(process.execPath, ['--import', registro, '--input-type=module', '-e', `
      const s = await import('@minecraft/server');
      const {sim} = await import(${JSON.stringify(nucleo)});
      sim.reiniciar();
      console.log(JSON.stringify({gm: !!s.GameMode, avisos: sim.avisos.map((a) => a.api)}));
    `], {encoding: 'utf8', env: {...process.env, WARLAND_TYPINGS_RAIZ: vacio}});
    assert.equal(r.status, 0, r.stderr);
    const o = JSON.parse(r.stdout.trim());
    assert.equal(o.gm, true);
    assert.deepEqual(o.avisos, ['typings de @minecraft/server ausentes: los exports sin simular no existen']);
  } finally { fs.rmSync(vacio, {recursive: true, force: true}); }
});

// Exports sin simular servidos por el hook a partir de typings (aquí, un directorio escrito a mano; nada real).
function typingsDePrueba() {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'typings-'));
  for (const [paquete, texto] of [
    ['server', 'export enum Falso {\n    Uno = 1,\n    Dos = 2,\n    Tres,\n}\nexport const enum Cte {\n    A = 0,\n}\nexport class ClaseFalsa {}\nexport function funFalsa(): void;\nexport class Player {}\nexport interface NoValor {}\nexport const ConstFalsa = 3;\n'],
    ['server-ui', 'export enum FalsoUi {\n    X,\n    Y,\n}\nexport class FormFalso {}\nexport class ActionFormData {}\n'],
  ]) {
    fs.mkdirSync(path.join(raiz, '@minecraft', paquete), {recursive: true});
    fs.writeFileSync(path.join(raiz, '@minecraft', paquete, 'index.d.ts'), texto);
  }
  return raiz;
}

test('exports sin simular: carga sin aviso, aviso solo al usarlos, enumeraciones estables y lo simulado no se tapa', () => {
  const raiz = typingsDePrueba();
  try {
    const r = spawnSync(process.execPath, ['--import', registro, '--input-type=module', '-e', `
      const s = await import('@minecraft/server');
      const ui = await import('@minecraft/server-ui');
      const {sim} = await import(${JSON.stringify(nucleo)});
      const {Falso, Cte, ClaseFalsa, funFalsa, ConstFalsa, Player} = s;
      const {FalsoUi, FormFalso, ActionFormData} = ui;
      const alImportar = sim.avisos.map((a) => a.api);
      const estable = Falso.Uno === Falso.Uno && Falso.Uno === 'Uno';
      const tras = sim.avisos.map((a) => a.api);
      sim.avisos.length = 0;
      const claves = Object.keys(Falso);
      const avisoClaves = sim.avisos.map((a) => a.api);
      sim.avisos.length = 0;
      const dentro = ['Dos' in Falso, 'Nada' in Falso];
      const valores = Object.values(Falso);
      const bucle = []; for (const k in Falso) bucle.push(k);
      sim.avisos.length = 0;
      let lanza = false; try { new ClaseFalsa(); } catch { lanza = true; }
      console.log(JSON.stringify({alImportar, estable, tras, claves, avisoClaves, dentro, valores, bucle,
        ui: FalsoUi.Y, avisosUi: sim.avisos.map((a) => a.api), lanza, simuladoIntacto: Player === s.Player && typeof Player === 'function' && Player.name === 'Player',
        formUiSimulado: typeof ActionFormData === 'function' && ActionFormData.name === 'ActionFormData', constLoad: typeof ConstFalsa, cte: Object.keys(Cte)}));
    `], {encoding: 'utf8', env: {...process.env, WARLAND_TYPINGS_RAIZ: raiz}});
    assert.equal(r.status, 0, r.stderr);
    const o = JSON.parse(r.stdout.trim());
    assert.deepEqual(o.alImportar, [], 'importar no deja aviso');
    assert.equal(o.estable, true);
    assert.deepEqual(o.tras, ['server.Falso']);
    assert.deepEqual(o.claves, ['Uno', 'Dos', 'Tres']);
    assert.deepEqual(o.avisoClaves, ['server.Falso'], 'Object.keys deja aviso');
    assert.deepEqual(o.dentro, [true, false]);
    assert.deepEqual(o.valores, ['Uno', 'Dos', 'Tres']);
    assert.deepEqual(o.bucle, ['Uno', 'Dos', 'Tres']);
    assert.equal(o.ui, 'Y');
    assert.ok(o.avisosUi.includes('server-ui.FalsoUi') || o.avisosUi.some((a) => a.includes('FalsoUi')), JSON.stringify(o.avisosUi));
    assert.equal(o.lanza, true);
    assert.equal(o.simuladoIntacto, true);
    assert.equal(o.formUiSimulado, true);
    assert.deepEqual(o.cte, ['A']);
  } finally { fs.rmSync(raiz, {recursive: true, force: true}); }
});

test('clase y función sin simular: nada al importar ni al leer el export; aviso al usarlas', () => {
  const raiz = typingsDePrueba();
  try {
    const r = spawnSync(process.execPath, ['--import', registro, '--input-type=module', '-e', `
      const {ClaseFalsa, funFalsa} = await import('@minecraft/server');
      const {sim} = await import(${JSON.stringify(nucleo)});
      const antes = sim.avisos.length;
      let l1 = false, l2 = false;
      try { new ClaseFalsa(); } catch { l1 = true; }
      try { funFalsa(); } catch { l2 = true; }
      console.log(JSON.stringify({antes, despues: sim.avisos.map((a) => a.api), l1, l2}));
    `], {encoding: 'utf8', env: {...process.env, WARLAND_TYPINGS_RAIZ: raiz}});
    assert.equal(r.status, 0, r.stderr);
    const o = JSON.parse(r.stdout.trim());
    assert.equal(o.antes, 0);
    assert.ok(o.despues.some((a) => a.includes('ClaseFalsa')) && o.despues.some((a) => a.includes('funFalsa')), JSON.stringify(o.despues));
  } finally { fs.rmSync(raiz, {recursive: true, force: true}); }
});
