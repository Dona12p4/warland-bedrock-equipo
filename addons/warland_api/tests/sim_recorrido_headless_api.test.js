// Recorridos, Task 2: cambios mínimos de la API headless (tick, formularioActual, huella, retornos, via, pantalla forzada).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

const url = (p) => pathToFileURL(path.resolve(p)).href;
const registro = pathToFileURL(path.resolve('tools/simulador/node_registro.mjs')).href;
const DIR = path.resolve('tests/fixtures/sim/scroll/escenarios');
const OVERRIDES = {
  exp: 'tests/fixtures/rps/experiencias', venue: 'tests/fixtures/rps/venue', cajero: 'tests/fixtures/rps/cajero', warland_ui: 'tests/fixtures/rps/warland_ui',
};
const ENV = {...process.env, WARLAND_SIM_RP_OVERRIDES: JSON.stringify(OVERRIDES)};
const {localizarCliente} = await import(url('tools/simulador/render/cliente_vanilla.mjs'));

/** Ejecuta un escenario en un hijo; devuelve {status, stderr, salida, errores}. */
function hijoCrudo(nombre, pasos, {pantalla} = {}) {
  const codigo = `
    process.on('unhandledRejection', (e) => { console.error('unhandledRejection: ' + (e && e.stack || e)); process.exit(3); });
    import {ejecutarHeadless} from ${JSON.stringify(url('tools/simulador/headless.mjs'))};
    let salida;
    const traza = await ejecutarHeadless(${JSON.stringify(nombre)}, {dir: ${JSON.stringify(DIR)}, ${pantalla ? `pantalla: ${JSON.stringify(pantalla)}, ` : ''}pasos: async (api) => { salida = await (async () => {${pasos}})(); }});
    console.log('@@' + JSON.stringify({salida, errores: traza.errores}));
  `;
  const r = spawnSync(process.execPath, ['--import', registro, '--input-type=module', '-e', codigo], {encoding: 'utf8', cwd: process.cwd(), timeout: 120000, env: ENV});
  const l = r.stdout.split('\n').find((x) => x.startsWith('@@'));
  return {status: r.status, stderr: r.stderr, ...(l ? JSON.parse(l.slice(2)) : {})};
}
function hijo(pasos, opciones) {
  const r = hijoCrudo('lista_larga', pasos, opciones);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(r.errores, []);
  return r.salida;
}

test('tick avanza con avanzar y con activar', () => {
  assert.deepEqual(hijo(`
    await api.formulario();
    const b = api.tick(); await api.avanzar(3); const c = api.tick();
    await api.clic(365, 234); return [b, c, api.tick()];
  `), [1, 4, 6]);
});

test('formularioActual no espera ni avanza', () => {
  const s = hijo(`
    await api.formulario();
    const abierto = api.formularioActual();
    await api.cerrar();
    const t = api.tick(); const cerrado = api.formularioActual();
    return {abierto, cerrado, mismoTick: api.tick() === t};
  `);
  assert.equal(typeof s.abierto.id, 'string');
  assert.equal(s.abierto.titulo, '[WLUI1|scrollfix|lista]Lista larga');
  assert.equal(s.cerrado, null);
  assert.equal(s.mismoTick, true);
});

test('pulsar y cerrar devuelven resultado; pulsar sin formulario lanza', () => {
  const s = hijo(`
    await api.formulario();
    const p = await api.pulsar(2); const abierto = api.formularioActual() !== null;
    const c1 = await api.cerrar(); const tras = api.formularioActual();
    const c2 = await api.cerrar();
    let err; try { await api.pulsar(2); } catch (e) { err = e.message; }
    return {p, abierto, c1, tras, c2, err};
  `);
  assert.deepEqual(s.p, {indice: 2});
  assert.equal(s.abierto, true);
  assert.deepEqual(s.c1, {cerrado: true});
  assert.equal(s.tras, null);
  assert.deepEqual(s.c2, {cerrado: false});
  assert.equal(s.err, 'pulsar(2): no hay formulario abierto para sim-1');
});

test('desplazamiento da null sin formulario', () => {
  const s = hijo(`
    await api.formulario();
    const d = api.desplazamiento(); await api.cerrar();
    return {n: d.length, yMax: d[0].yMax, tras: api.desplazamiento()};
  `);
  assert.equal(s.n, 1);
  assert.equal(s.yMax, 80);
  assert.equal(s.tras, null);
});

test('arrastrar con via: ida y vuelta no es clic', () => {
  const s = hijo(`
    await api.formulario();
    await api.rueda(2.75, {x: 365, y: 253}); const previo = api.desplazamiento()[0].y;
    const con = await api.arrastrar([365, 253], [365, 254], {via: [365, 260]});
    const y1 = api.desplazamiento()[0].y;
    await api.rueda(-10, {x: 365, y: 253});
    const y0 = api.desplazamiento()[0].y;
    const sin = await api.arrastrar([365, 253], [365, 254]);
    const conTope = await api.arrastrar([365, 253], [365, 254], {via: [365, 260]});
    return {previo, con, y1, y0, sin, conTope, y2: api.desplazamiento()[0].y};
  `);
  assert.equal(s.previo, 44);
  assert.deepEqual(s.con, {x: 365, y: 254, destino: null, causa: 'arrastre'});
  assert.equal(s.y1, 43);
  assert.equal(s.y0, 0);
  assert.equal(s.sin.causa, 'ok');
  assert.equal(s.sin.destino, 2);
  assert.equal(s.conTope.causa, 'arrastre');
  assert.equal(s.y2, 0);
});

test('pantalla forzada pisa el escenario', () => {
  const vista = (pantalla) => hijo('await api.formulario(); return api.desplazamiento()[0].vista;', {pantalla});
  assert.deepEqual(vista(), {x: 335, y: 233, w: 60, h: 40});
  assert.deepEqual(vista({preset: 'pc-1080p', escalaGui: 2}), {x: 495, y: 323, w: 60, h: 40});
  const r = hijoCrudo('lista_larga', 'await api.formulario(); return api.desplazamiento();', {pantalla: {preset: 'nada', escalaGui: 3}});
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /pantalla\.preset desconocido: nada/);
});

test('huella: hex de 64, estable y sensible al preset', () => {
  const h = (pantalla) => hijo('await api.formulario(); api.desplazamiento(); return api.huella();', {pantalla});
  const a = h({preset: 'pc-1080p', escalaGui: 3});
  assert.match(a, /^[0-9a-f]{64}$/);
  assert.equal(h({preset: 'pc-1080p', escalaGui: 3}), a);
  assert.notEqual(h({preset: 'pc-720p', escalaGui: 3}), a);
});

test('CLI de headless: salida idéntica al dorado previo', (t) => {
  const dorado = JSON.parse(fs.readFileSync('tests/fixtures/sim/recorrido/headless_lista_larga.json', 'utf8'));
  if (localizarCliente().disponible !== dorado.vanilla) {
    console.warn('AVISO: dorado de la CLI omitido: el cliente vanilla no coincide con el de la generación');
    t.skip('cliente vanilla distinto');
    return;
  }
  const r = spawnSync(process.execPath, ['tools/simulador/headless.mjs', 'lista_larga', '--escenarios', DIR], {encoding: 'utf8', env: ENV, cwd: process.cwd()});
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(JSON.parse(r.stdout), dorado.salida);
});
