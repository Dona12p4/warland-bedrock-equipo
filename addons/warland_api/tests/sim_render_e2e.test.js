// Simulador F2, Task 11: menú de muestra dibujado con sus texturas propias y dibujo en headless.
// Cada escenario corre en un proceso hijo (el singleton `sim` no se reejecuta en el mismo proceso).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

const url = (p) => pathToFileURL(path.resolve(p)).href;
const imp = (p) => import(url(p));
const registro = pathToFileURL(path.resolve('tools/simulador/node_registro.mjs')).href;
const {pngSolido} = await imp('tools/simulador/muestras/png.mjs');
const {medirImagen} = await imp('tools/simulador/render/imagen.js');

const OVERRIDES = {
  exp: 'tests/fixtures/rps/experiencias', venue: 'tests/fixtures/rps/venue', cajero: 'tests/fixtures/rps/cajero', warland_ui: 'tests/fixtures/rps/warland_ui',
};
const ENTORNO = {...process.env, WARLAND_SIM_RP_OVERRIDES: JSON.stringify(OVERRIDES)};

function gitEstado() {
  return spawnSync('git', ['status', '--porcelain', '--', '.'], {encoding: 'utf8'}).stdout;
}

test('pngSolido genera un PNG RGBA válido que medirImagen lee', () => {
  const png = pngSolido(4, 4, [255, 0, 0, 255]);
  assert.deepEqual([...png.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.deepEqual(medirImagen(new Uint8Array(png)), {ancho: 4, alto: 4});
  assert.deepEqual(medirImagen(new Uint8Array(pngSolido(220, 20, [1, 2, 3, 255], {grosor: 1, rgba: [0, 0, 0, 255]}))), {ancho: 220, alto: 20});
  assert.throws(() => pngSolido(0, 4, [0, 0, 0, 255]));
  assert.throws(() => pngSolido(4, 4, [0, 0, 0]));
});

test('el RP de muestra está al día y sus texturas existen', () => {
  const r = spawnSync(process.execPath, ['tools/ui/cli.mjs', '--spec', 'tools/simulador/muestras/menu_muestra.ui.json', '--rp', 'tools/simulador/muestras/rp', '--check', '--check-textures'], {encoding: 'utf8'});
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

test('ejecutarHeadless: dibujo() del menú de muestra en inicio y detalle', () => {
  const codigo = `
    import {ejecutarHeadless} from ${JSON.stringify(url('tools/simulador/headless.mjs'))};
    const traza = await ejecutarHeadless('menu_muestra', {router: {overrides: ${JSON.stringify(OVERRIDES)}}, pasos: async (api) => {
      const f1 = await api.formulario();
      const d1 = await api.dibujo();
      await api.pulsar(0);
      const f2 = await api.formulario();
      const d2 = await api.dibujo();
      await api.pulsar(1);
      const f3 = await api.formulario();
      console.log('@@' + JSON.stringify({f1: f1.titulo, f2: f2.titulo, f3: f3.titulo, d1, d2}));
    }});
    console.log('##' + JSON.stringify(traza.dibujos.length));
  `;
  const r = spawnSync(process.execPath, ['--import', registro, '--input-type=module', '-e', codigo], {encoding: 'utf8', timeout: 90000});
  assert.equal(r.status, 0, r.stderr);
  const sal = JSON.parse(r.stdout.split('\n').find((x) => x.startsWith('@@')).slice(2));
  assert.equal(r.stdout.split('\n').find((x) => x.startsWith('##')), '##2');
  const {d1, d2} = sal;
  assert.equal(d1.ruta, 'muestra_menu');
  for (const d of [d1, d2]) {
    assert.deepEqual(d.noSoportados, []);
    assert.deepEqual(d.propiedadesIgnoradas, []);
    assert.deepEqual(d.texturasAusentes, []);
  }
  assert.ok(d1.textos.includes('Menú de muestra'), d1.textos.join('|'));
  assert.ok(!d1.textos.some((t) => t.includes('WLUI1')));
  assert.ok(d1.textos.includes('Ver detalle'));
  assert.deepEqual(d1.botones, [0, 1], 'solo hay filas para los botones enviados');
  assert.deepEqual(d2.botones, [0, 1]);
  assert.ok(d2.textos.includes('Detalle') && d2.textos.includes('Información') && d2.textos.includes('Volver'), d2.textos.join('|'));
  assert.match(sal.f1, /\[WLUI1\|muestra\|menu\]Menú de muestra/);
  assert.equal(sal.f3, sal.f1, 'tras pulsar Volver regresa a inicio');
});

function porCli(args, entorno = ENTORNO) {
  const r = spawnSync(process.execPath, args, {encoding: 'utf8', env: entorno, timeout: 90000});
  let traza;
  try { traza = JSON.parse(r.stdout); } catch { traza = undefined; }
  return {...r, traza};
}

test('cli --headless y headless.mjs directo dibujan el menú de muestra', () => {
  const antes = gitEstado();
  const a = porCli(['tools/simulador/cli.mjs', '--headless', 'menu_muestra']);
  assert.equal(a.status, 0, a.stderr);
  assert.ok(a.traza.dibujos.length >= 1);
  assert.ok(a.traza.dibujos.some((d) => d.ruta === 'muestra_menu' && d.noSoportados.length === 0));
  const b = porCli(['--import', registro, 'tools/simulador/headless.mjs', 'menu_muestra']);
  assert.equal(b.status, 0, b.stderr);
  assert.ok(b.traza.dibujos.some((d) => d.noSoportados.length === 0 && d.texturasAusentes.length === 0));
  assert.equal(gitEstado(), antes, 'ejecutar el escenario no debe cambiar el árbol de trabajo');
});

test('--escenarios <dir>: un escenario copiado a un directorio temporal también se ejecuta', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'esc-t11-'));
  const origen = fs.readFileSync(path.resolve('tools/simulador/escenarios/menu_muestra.mjs'), 'utf8');
  fs.writeFileSync(path.join(tmp, 'copia.mjs'), origen.replace("nombre: 'menu_muestra'", "nombre: 'copia'"));
  const a = porCli(['tools/simulador/cli.mjs', '--headless', '--escenarios', tmp, 'copia']);
  assert.equal(a.status, 0, a.stderr);
  assert.ok(a.traza.dibujos.some((d) => d.ruta === 'muestra_menu' && d.noSoportados.length === 0));
  const b = porCli(['--import', registro, 'tools/simulador/headless.mjs', '--escenarios', tmp, 'copia']);
  assert.equal(b.status, 0, b.stderr);
  const c = porCli(['tools/simulador/cli.mjs', '--headless', '--escenarios', tmp, 'menu_muestra']);
  assert.equal(c.status, 1, 'el escenario se busca en el directorio indicado');
  const d = porCli(['--import', registro, 'tools/simulador/headless.mjs', 'copia'], {...ENTORNO, WARLAND_SIM_RP_OVERRIDES: '{no'});
  assert.equal(d.status, 1);
  assert.match(d.stderr, /WARLAND_SIM_RP_OVERRIDES/);
  for (const malo of ['5', '[]', '"x"', 'null', '{"exp": 3}']) {
    const e = porCli(['--import', registro, 'tools/simulador/headless.mjs', 'copia', '--escenarios', tmp], {...ENTORNO, WARLAND_SIM_RP_OVERRIDES: malo});
    assert.equal(e.status, 1, malo);
    assert.match(e.stderr, /WARLAND_SIM_RP_OVERRIDES debe ser un objeto/, malo);
  }
});

test('motor: una lista de 5 filas que recibe 2 botones dibuja solo 2 (la guarda de existencia actúa)', async () => {
  const {cargarRecursosUi} = await imp('tools/simulador/render/recursos.mjs');
  const {crearEntornoRender} = await imp('tools/simulador/render/entorno.js');
  const {renderizarFormulario, cajasVisibles} = await imp('tools/simulador/render/motor.js');
  const {METRICAS_PRUEBA} = await imp('tools/simulador/render/fuente.js');
  const {espacioUi} = await imp('tools/simulador/render/pantalla.js');
  const {generateUi, serializeUi} = await imp('tools/ui/generate.mjs');
  const spec = JSON.parse(fs.readFileSync(path.resolve('tools/simulador/muestras/menu_muestra.ui.json'), 'utf8'));
  const lista = spec.tree.children.find((c) => c.type === 'buttonList');
  lista.pageSize = 5;
  lista.size = [220, 110];
  spec.tree.children.find((c) => c.type === 'backBar').buttons[0].buttonIndex = 5; // sin solape con las filas
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rp-5filas-'));
  const g = generateUi(spec);
  fs.mkdirSync(path.join(dir, 'ui'), {recursive: true});
  fs.writeFileSync(path.join(dir, g.path), serializeUi(g.doc));
  fs.writeFileSync(path.join(dir, 'ui/_ui_defs.json'), JSON.stringify({ui_defs: [g.uiDefsEntry]}));
  const escenario = {
    nombre: 'cinco_filas',
    rutas: {consumidores: [{addonId: 'muestra', contractVersion: 1, rpPath: dir, interfaces: [{interfaceId: 'menu', design: {kind: 'namespace', control: 'muestra_menu.root'}}]}]},
  };
  const r = cargarRecursosUi({escenario, router: {registro: 'registro/consumidores.json', overrides: OVERRIDES}, cliente: {disponible: false, motivo: 'prueba'}});
  const env = crearEntornoRender({documentos: r.documentos, variablesGlobales: r.variablesGlobales, texturas: r.texturas}, METRICAS_PRUEBA);
  const p = espacioUi('pc-1080p');
  const escena = renderizarFormulario({
    catalogo: env.catalogo, form: {titulo: '[WLUI1|muestra|menu]Cinco', cuerpo: '', botones: [{texto: 'Uno'}, {texto: 'Dos'}]},
    pantalla: {w: p.w, h: p.h}, medirTexto: env.medirTexto, tamanoTextura: env.tamanoTextura,
  });
  assert.equal(escena.ruta, 'muestra_menu');
  const visibles = new Set(cajasVisibles(escena));
  const filas = (condicion) => escena.botones.filter((b) => condicion(b) && /_row_\d+_button$/.test(b.nombre));
  assert.deepEqual(filas((b) => visibles.has(b.caja)).map((b) => b.indice).sort(), [0, 1]);
  const paneles = cajasVisibles(escena).filter((c) => /_row_\d+$/.test(c.nombre));
  assert.deepEqual(paneles.map((c) => c.nombre.match(/_row_(\d+)$/)[1]), ['0', '1']);
});

test('motor: botones con rol fuera de rango no se dibujan (5 casillas, 2 botones; el rol solo con su marcador)', async () => {
  const {cargarRecursosUi} = await imp('tools/simulador/render/recursos.mjs');
  const {crearEntornoRender} = await imp('tools/simulador/render/entorno.js');
  const {renderizarFormulario, cajasVisibles} = await imp('tools/simulador/render/motor.js');
  const {METRICAS_PRUEBA} = await imp('tools/simulador/render/fuente.js');
  const {espacioUi} = await imp('tools/simulador/render/pantalla.js');
  const {generateUi, serializeUi} = await imp('tools/ui/generate.mjs');
  const spec = JSON.parse(fs.readFileSync(path.resolve('tests/fixtures/ui/catalogo.ui.json'), 'utf8'));
  const piezas = [];
  (function buscar(x) {
    if (Array.isArray(x)) x.forEach(buscar);
    else if (x && typeof x === 'object') { if (x.type === 'slotGrid') piezas.push(x); else Object.values(x).forEach(buscar); }
  })(spec.tree);
  const grid = piezas[0];
  grid.firstIndex = 0; grid.count = 5; grid.columns = 5;
  grid.actions[0].buttonIndex = 5; grid.actions[1].buttonIndex = 6;
  grid.actions = grid.actions.slice(0, 2);
  spec.tree.children = [grid];
  spec.animations = {};
  delete spec.tree.anim;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rp-roles-'));
  const g = generateUi(spec);
  fs.mkdirSync(path.join(dir, 'ui'), {recursive: true});
  fs.writeFileSync(path.join(dir, g.path), serializeUi(g.doc));
  fs.writeFileSync(path.join(dir, 'ui/_ui_defs.json'), JSON.stringify({ui_defs: [g.uiDefsEntry]}));
  const escenario = {
    nombre: 'roles',
    rutas: {consumidores: [{addonId: spec.addonId, contractVersion: 1, rpPath: dir, interfaces: [{interfaceId: spec.interfaceId, design: {kind: 'namespace', control: `${spec.namespace}.root`}}]}]},
  };
  const r = cargarRecursosUi({escenario, router: {registro: 'registro/consumidores.json', overrides: OVERRIDES}, cliente: {disponible: false, motivo: 'prueba'}});
  const env = crearEntornoRender({documentos: r.documentos, variablesGlobales: r.variablesGlobales, texturas: r.texturas}, METRICAS_PRUEBA);
  const p = espacioUi('pc-1080p');
  const dibujar = (botones) => {
    const escena = renderizarFormulario({
      catalogo: env.catalogo, form: {titulo: `[WLUI1|${spec.addonId}|${spec.interfaceId}]T`, cuerpo: '', botones: botones.map((texto) => ({texto}))},
      pantalla: {w: p.w, h: p.h}, medirTexto: env.medirTexto, tamanoTextura: env.tamanoTextura,
    });
    assert.equal(escena.ruta, spec.namespace);
    return cajasVisibles(escena).filter((c) => /_action_[a-z]+$/.test(c.nombre)).map((c) => c.nombre.replace(/^.*_action_/, ''));
  };
  assert.deepEqual(dibujar(['1', '2']), [], 'con 2 botones ningún rol existe: ninguno se dibuja');
  assert.deepEqual(dibujar(['1', '2', '3', '4', '5', '[wl:back]Volver']), ['back'], 'solo el rol cuyo marcador llega se dibuja');
});
