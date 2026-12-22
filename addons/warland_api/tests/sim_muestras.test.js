// Simulador F1, Task 9: escenarios de la demo de Warland API y del menú de muestra.
// Cada escenario corre en su propio proceso hijo (el singleton `sim` no se reejecuta).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

const imp = (p) => import(pathToFileURL(path.resolve(p)).href);
const url = (p) => pathToFileURL(path.resolve(p)).href;
const registro = pathToFileURL(path.resolve('tools/simulador/node_registro.mjs')).href;

function hijo(nombre, pasos) {
  const codigo = `
    import {ejecutarHeadless} from ${JSON.stringify(url('tools/simulador/headless.mjs'))};
    const traza = await ejecutarHeadless(${JSON.stringify(nombre)}, {pasos: async (api) => {${pasos}}});
    console.log('@@' + JSON.stringify(traza));
  `;
  const r = spawnSync(process.execPath, ['--import', registro, '--input-type=module', '-e', codigo], {encoding: 'utf8', cwd: process.cwd(), timeout: 90000});
  assert.equal(r.status, 0, `${r.stderr}\n(¿falta el BP compilado? ejecuta npx tsc)`);
  const l = r.stdout.split('\n').find((x) => x.startsWith('@@'));
  assert.ok(l, r.stdout);
  return JSON.parse(l.slice(2));
}

function tipos(nodo, acc = new Set()) {
  acc.add(nodo.type);
  for (const h of nodo.children || []) tipos(h, acc);
  for (const p of Object.values(nodo.panels || {})) tipos(p, acc);
  return acc;
}

test('menu_muestra.ui.json valida con el esquema y tiene page, buttonList y backBar', async () => {
  const {validateSpec} = await imp('tools/ui/schema.mjs');
  const {generateUi, serializeUi} = await imp('tools/ui/generate.mjs');
  const doc = JSON.parse(fs.readFileSync('tools/simulador/muestras/menu_muestra.ui.json', 'utf8'));
  validateSpec(doc);
  const t = tipos(doc.tree);
  for (const x of ['page', 'buttonList', 'backBar']) assert.ok(t.has(x), `falta ${x}`);
  assert.equal(doc.addonId, 'muestra');
  assert.equal(doc.interfaceId, 'menu');
  assert.equal(doc.namespace, 'muestra_menu');
  // El generador de piezas produce salida sin errores a partir del documento.
  const gen = generateUi(doc);
  assert.equal(gen.path, 'ui/muestra_menu.json');
  assert.ok(serializeUi(gen.doc).length > 0);
  assert.ok(gen.doc.namespace === 'muestra_menu');
});

test('hijo: demo_warland_ui abre la demo y Cerrar la cierra', {timeout: 120000}, () => {
  const t = hijo('demo_warland_ui', `
    const f = await api.formulario();
    if (!f.titulo.includes('Demo de Warland UI')) throw new Error('título inesperado: ' + f.titulo);
    if (f.botones.length !== 1 || f.botones[0].texto !== 'Cerrar') throw new Error('botones: ' + JSON.stringify(f.botones));
    await api.pulsar(0);
  `);
  assert.equal(t.formularios.length, 1);
  assert.match(t.formularios[0].titulo, /Demo de Warland UI/);
  assert.equal(t.formularios[0].botones.length, 1);
  assert.deepEqual(t.errores, []);
  assert.deepEqual(t.noSimulado, []);
});

test('hijo: menu_muestra navega inicio, detalle y vuelve', {timeout: 120000}, () => {
  // El índice de "volver" sale del backBar del documento del generador; el comportamiento observado lo confirma.
  const doc = JSON.parse(fs.readFileSync('tools/simulador/muestras/menu_muestra.ui.json', 'utf8'));
  const barra = doc.tree.children.find((c) => c.type === 'backBar');
  const volver = barra.buttons.find((b) => b.role === 'back').buttonIndex;
  const VOLVER = {indice: volver, texto: 'Volver'};
  const t = hijo('menu_muestra', `
    await api.formulario();
    await api.pulsar(0);
    await api.formulario();
    await api.pulsar(${VOLVER.indice});
    await api.formulario();
    await api.cerrar();
  `);
  const titulos = t.formularios.map((f) => f.titulo);
  assert.equal(t.formularios.length, 3, JSON.stringify(titulos));
  assert.match(titulos[0], /Menú de muestra/);
  assert.match(titulos[1], /Detalle/);
  assert.match(titulos[2], /Menú de muestra/);
  assert.equal(t.formularios[0].botones[0].texto, 'Ver detalle');
  assert.equal(t.formularios[1].botones[VOLVER.indice].texto, VOLVER.texto);
  assert.deepEqual(t.errores, []);
  assert.deepEqual(t.noSimulado, []);
});
