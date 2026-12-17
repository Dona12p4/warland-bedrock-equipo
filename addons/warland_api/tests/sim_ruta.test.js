// Simulador F2, Task 7: recursos de los RP y ruta elegida por el motor = ruta de explainTitle.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const imp = (p) => import(pathToFileURL(path.resolve(p)).href);
const {cargarRecursosUi, destinoPermitido, RAICES_EXTERNAS_ADDONS} = await imp('tools/simulador/render/recursos.mjs');
const {crearEntornoRender} = await imp('tools/simulador/render/entorno.js');
const {renderizarFormulario, cajasVisibles} = await imp('tools/simulador/render/motor.js');
const {METRICAS_PRUEBA} = await imp('tools/simulador/render/fuente.js');
const {espacioUi} = await imp('tools/simulador/render/pantalla.js');
const {generateUi, serializeUi} = await imp('tools/ui/generate.mjs');
const {explainTitle} = await imp('tools/router/explain.mjs');
const {loadRegistry} = await imp('tools/router/registry.mjs');

const SIN_CLIENTE = {disponible: false, motivo: 'prueba'};

function rpMuestra() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rp-muestra-'));
  const spec = JSON.parse(fs.readFileSync(path.resolve('tools/simulador/muestras/menu_muestra.ui.json'), 'utf8'));
  const g = generateUi(spec);
  fs.mkdirSync(path.join(dir, 'ui'), {recursive: true});
  fs.writeFileSync(path.join(dir, g.path), serializeUi(g.doc));
  fs.writeFileSync(path.join(dir, 'ui/_ui_defs.json'), JSON.stringify({ui_defs: [g.uiDefsEntry]}));
  return {dir, ns: spec.namespace, control: 'root'};
}

function escenarioMuestra(dir, ns) {
  return {
    nombre: 'ruta_t7',
    rutas: {consumidores: [{
      addonId: 'muestra', contractVersion: 1, rpPath: dir,
      interfaces: [{interfaceId: 'menu', design: {kind: 'namespace', control: `${ns}.root`}, legacyTitlePrefixes: []}],
    }]},
  };
}

const router = {
  registro: 'registro/consumidores.json',
  overrides: {exp: 'tests/fixtures/rps/experiencias', venue: 'tests/fixtures/rps/venue', cajero: 'tests/fixtures/rps/cajero', warland_ui: 'tests/fixtures/rps/warland_ui'},
};

test('la ruta que elige el motor es la de explainTitle y la sonda se dibuja aparte', async () => {
  const escenario = (await imp('tools/simulador/escenarios/menu_muestra.mjs')).default;
  assert.equal(escenario.rutas.consumidores[0].rpPath, 'tools/simulador/muestras/rp');
  const r = cargarRecursosUi({escenario, router, cliente: SIN_CLIENTE});
  assert.ok(r.avisos.some((a) => a.includes('modo sin cliente: fidelidad reducida')), r.avisos.join('|'));
  assert.equal(r.vanilla.disponible, false);
  const env = crearEntornoRender({documentos: r.documentos, variablesGlobales: r.variablesGlobales, texturas: r.texturas}, METRICAS_PRUEBA);
  const p = espacioUi('pc-1080p');
  const titulos = [
    '[WLUI1|muestra|menu]Menú de muestra', '[WLUI1|muestra|menu]Detalle', '[WLUI1|warland_ui|demo]Demo', '[WLUI1|exp|journal]Portada',
    'Cuaderno de pesca · Guía', '[WLUI1|venue|agenda]Agenda', 'Hola', '', '[WLUI1|nadie|x]T', '[WLUI1|muestra|menu][WLUI1|exp|journal]', 'WLUI-SONDA Demo',
  ];
  for (const t of titulos) {
    const escena = renderizarFormulario({
      catalogo: env.catalogo, form: {titulo: t, cuerpo: 'c', botones: [{texto: 'Uno'}]}, pantalla: {w: p.w, h: p.h},
      medirTexto: env.medirTexto, tamanoTextura: env.tamanoTextura,
    });
    const ganadoras = explainTitle(r.registro, t).winners;
    assert.equal(ganadoras.length, 1, `${JSON.stringify(t)}: ${ganadoras}`);
    assert.equal(escena.ruta, ganadoras[0], JSON.stringify(t));
    if (t.includes('WLUI-SONDA')) assert.ok(cajasVisibles(escena).some((c) => c.nombre === 'warland_ui_sonda'));
  }
});

test('cargarRecursosUi: documentos en orden, índice de texturas del RP sin rutas del disco', () => {
  const {dir, ns} = rpMuestra();
  fs.mkdirSync(path.join(dir, 'textures/ui'), {recursive: true});
  const png = Buffer.alloc(33);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(png);
  png.writeUInt32BE(13, 8); png.write('IHDR', 12, 'ascii'); png.writeUInt32BE(16, 16); png.writeUInt32BE(8, 20);
  fs.writeFileSync(path.join(dir, 'textures/ui/x.png'), png);
  fs.writeFileSync(path.join(dir, 'textures/ui/nota.txt'), 'no');
  const r = cargarRecursosUi({escenario: escenarioMuestra(dir, ns), router, cliente: SIN_CLIENTE});
  assert.deepEqual(r.texturas['textures/ui/x'], {url: '/rp/muestra/textures/ui/x.png', ancho: 16, alto: 8});
  assert.equal(Object.keys(r.texturas).filter((k) => k.includes('nota')).length, 0);
  assert.ok(!JSON.stringify([r.texturas, r.avisos, r.vanilla]).includes(os.tmpdir()), 'el índice o los avisos contienen rutas del disco');
  assert.equal(r.documentos.at(-1).namespace, 'server_form');
  assert.ok(r.documentos.some((d) => d.namespace === ns));
  assert.ok(!r.documentos.slice(0, -1).some((d) => d.namespace === 'server_form'));
  assert.match(r.huella, /^[0-9a-f]{64}$/);
});

test('destinoPermitido: rechaza RP del registro efectivo y raíces externas, acepta lo demás', () => {
  const registro = loadRegistry('registro/consumidores.json');
  const externalRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'ext-'));
  const opc = {registro, externalRoot, overrides: {}};
  assert.ok(RAICES_EXTERNAS_ADDONS.includes('experiencias'));
  assert.equal(destinoPermitido(path.join(externalRoot, 'experiencias/addon/RP/ui/x.json'), opc).ok, false);
  assert.equal(destinoPermitido(path.join(externalRoot, 'venue'), opc).ok, false);
  assert.match(destinoPermitido(path.resolve('addon/resource_packs/ui/x.json'), opc).regla, /warland_ui/);
  assert.equal(destinoPermitido(path.join(os.tmpdir(), 'libre/x.json'), opc).ok, true);
  assert.equal(destinoPermitido('tools/simulador/escenarios/nuevo.mjs', opc).ok, true);
  const con = {...opc, overrides: {exp: path.join(os.tmpdir(), 'rp-exp-o')}};
  assert.equal(destinoPermitido(path.join(os.tmpdir(), 'rp-exp-o/ui/a.json'), con).ok, false);
});

test('cargarRecursosUi: un brarchive ilegible no deja rutas del disco en los avisos', { skip: process.getuid?.() === 0 }, () => {
  const {dir, ns} = rpMuestra();
  const base = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'sim-home-')));
  const home = path.join(base, 'Nuñez_Ángel');
  const archivo = path.join(home, 'cliente', '__brarchive', 'ui.brarchive');
  fs.mkdirSync(path.dirname(archivo), {recursive: true});
  fs.writeFileSync(archivo, 'x');
  fs.chmodSync(archivo, 0);
  const antes = process.env.HOME;
  process.env.HOME = home;
  try {
    const cliente = {disponible: true, version: 'v', dirVersion: path.join(home, 'cliente'), dirVanilla: path.join(home, 'cliente'), dirVanillaBase: path.join(home, 'cliente'), archivos: [archivo]};
    const r = cargarRecursosUi({escenario: escenarioMuestra(dir, ns), router, cliente});
    assert.ok(r.avisos.some((a) => a.includes('ui.brarchive')), r.avisos.join('|'));
    assert.doesNotMatch(r.avisos.join('|'), /Nu.ez|Ángel|sim-home/);
  } finally {
    process.env.HOME = antes;
    fs.chmodSync(archivo, 0o600);
    fs.rmSync(base, {recursive: true, force: true});
  }
});
