// Simulador F1, Task 6: escenarios y ejecutor con el coordinador real (BP compilado con tsc).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

const imp = (p) => import(pathToFileURL(path.resolve(p)).href);
const {validarEscenario, cargarEscenario, listarEscenarios, registroEfectivo} = await imp('tools/simulador/escenario.mjs');
const {sim} = await imp('tools/simulador/mc/nucleo.js');
const registro = pathToFileURL(path.resolve('tools/simulador/node_registro.mjs')).href;
const url = (p) => pathToFileURL(path.resolve(p)).href;

const base = {nombre: 'x', jugador: {id: 'j1', name: 'Ana', dimension: 'minecraft:overworld'}, abrir() {}};

test('validarEscenario: campos obligatorios nombran el campo', () => {
  assert.throws(() => validarEscenario({nombre: 'x'}), /jugador/);
  assert.throws(() => validarEscenario({nombre: 'x', jugador: {}, abrir() {}}), /jugador\.id/);
  assert.throws(() => validarEscenario({nombre: 'x', jugador: {id: 'a'}}), /abrir/);
  assert.throws(() => validarEscenario({jugador: {id: 'a'}, abrir() {}}), /nombre/);
});

test('validarEscenario: addon.scripts y addon.rp inexistentes nombran la ruta y el campo', () => {
  const ruta = path.join(os.tmpdir(), 'no_existe_warland_scripts');
  assert.throws(
    () => validarEscenario({...base, addon: {scripts: ruta}}, 'esc.mjs'),
    (e) => e.message.includes('addon.scripts') && e.message.includes(ruta) && e.message.includes('esc.mjs') && /Compila el addon/.test(e.message) && !/undefined is not/.test(e.message),
  );
  const rp = path.join(os.tmpdir(), 'no_existe_warland_rp');
  assert.throws(
    () => validarEscenario({...base, addon: {scripts: os.tmpdir(), rp}}),
    (e) => e.message.includes('addon.rp') && e.message.includes(rp),
  );
  assert.throws(() => validarEscenario({...base, addon: {}}), /addon\.scripts/);
  validarEscenario({...base, addon: {scripts: os.tmpdir(), rp: os.tmpdir()}});
});

test('validarEscenario: solo mundo.faseLunar registra aviso; pantalla y rutas se usan', () => {
  sim.avisos.length = 0;
  validarEscenario({...base, pantalla: {}, rutas: {}, mundo: {faseLunar: 3}});
  assert.equal(sim.avisos.length, 1);
  assert.match(sim.avisos[0].api, /mundo\.faseLunar/);
  sim.avisos.length = 0;
});

test('validarEscenario: pantalla y rutas inválidos lanzan nombrando el campo', () => {
  assert.throws(() => validarEscenario({...base, pantalla: {preset: 'pc-9k'}}), /pantalla\.preset/);
  assert.throws(() => validarEscenario({...base, pantalla: {escalaGui: 9}}), /pantalla\.escalaGui/);
  assert.throws(() => validarEscenario({...base, pantalla: 'x'}), /pantalla/);
  assert.throws(() => validarEscenario({...base, rutas: {consumidores: 3}}), /rutas\.consumidores/);
  assert.throws(() => validarEscenario({...base, rutas: {rp: {a: 1}}}), /rutas\.rp/);
  validarEscenario({...base, pantalla: {preset: 'pc-720p', escalaGui: 2}, rutas: {consumidores: [], rp: {a: '/x'}}});
});

test('registroEfectivo: añade consumidores al final y un addonId repetido lanza con el nombre del escenario', () => {
  const reg = JSON.parse(fs.readFileSync('registro/consumidores.json', 'utf8'));
  const nuevo = {addonId: 'muestra_t7', contractVersion: 1, rpPath: '/tmp/x', interfaces: [{interfaceId: 'menu', design: {kind: 'namespace', control: 'muestra_t7.root'}, legacyTitlePrefixes: []}]};
  const ef = registroEfectivo({registro: reg, escenario: {nombre: 'esc_t7', rutas: {consumidores: [nuevo]}}});
  assert.equal(ef.consumers.at(-1).addonId, 'muestra_t7');
  assert.equal(ef.consumers.length, reg.consumers.length + 1);
  assert.equal(registroEfectivo({registro: reg, escenario: {nombre: 'x'}}), reg);
  assert.throws(
    () => registroEfectivo({registro: reg, escenario: {nombre: 'esc_t7', rutas: {consumidores: [nuevo, nuevo]}}}),
    (e) => e.message.includes('esc_t7') && e.message.includes('muestra_t7'),
  );
});

test('cargarEscenario: inexistente lista los disponibles; listarEscenarios ignora _', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'esc-'));
  fs.writeFileSync(path.join(dir, 'uno.mjs'), `export default {nombre:'uno', jugador:{id:'j'}, abrir(){}};`);
  fs.writeFileSync(path.join(dir, '_plantilla.mjs'), 'export default {};');
  assert.deepEqual(listarEscenarios({dir}), ['uno']);
  await assert.rejects(() => cargarEscenario('no_existe', {dir}), (e) => /no_existe/.test(e.message) && /uno/.test(e.message) && !/_plantilla/.test(e.message));
  await assert.rejects(() => cargarEscenario('../uno', {dir}), /Disponibles/);
  assert.equal((await cargarEscenario('uno', {dir})).nombre, 'uno');
});

test('rutaExterna respeta WARLAND_EXTERNAL_ROOT y rutas.mjs no usa fs', async () => {
  const fuente = fs.readFileSync('tools/simulador/rutas.mjs', 'utf8');
  assert.ok(!/from\s+['"](node:)?fs['"]/.test(fuente));
  const {rutaExterna, DEFAULT_EXTERNAL_ROOT} = await imp('tools/simulador/rutas.mjs');
  const antes = process.env.WARLAND_EXTERNAL_ROOT;
  try {
    process.env.WARLAND_EXTERNAL_ROOT = '/raiz/x/';
    assert.equal(rutaExterna('experiencias/addon'), '/raiz/x/experiencias/addon');
    delete process.env.WARLAND_EXTERNAL_ROOT;
    assert.equal(rutaExterna('a/b'), `${DEFAULT_EXTERNAL_ROOT}/a/b`);
  } finally {
    if (antes === undefined) delete process.env.WARLAND_EXTERNAL_ROOT; else process.env.WARLAND_EXTERNAL_ROOT = antes;
  }
});

test('raíz externa: una sola fuente, relativa al repo y sin ruta personal en el código', async () => {
  const {DEFAULT_EXTERNAL_ROOT} = await imp('tools/simulador/rutas.mjs');
  const router = await imp('tools/router/cli.mjs');
  assert.equal(router.DEFAULT_EXTERNAL_ROOT, DEFAULT_EXTERNAL_ROOT);
  assert.equal(DEFAULT_EXTERNAL_ROOT, path.dirname(path.resolve('.')));
  for (const f of ['tools/simulador/rutas.mjs', 'tools/router/cli.mjs']) {
    assert.ok(!/\/(home|var\/home)\/\w/.test(fs.readFileSync(f, 'utf8')), `${f} no debe llevar rutas absolutas personales`);
  }
});

/** Ejecuta `cuerpo` (módulo ESM) en un proceso hijo con el hook; devuelve {status, stdout, stderr}. */
function hijo(cuerpo) {
  const previo = `
    import {ejecutarEscenario} from ${JSON.stringify(url('tools/simulador/arranque.js'))};
    import {crearEntornoNode} from ${JSON.stringify(url('tools/simulador/escenario.mjs'))};
    const salida = (o) => console.log('@@' + JSON.stringify(o));
  `;
  return spawnSync(process.execPath, ['--import', registro, '--input-type=module', '-e', previo + cuerpo], {encoding: 'utf8', cwd: process.cwd(), timeout: 60000});
}
function resultado(r) {
  assert.equal(r.status, 0, `${r.stderr}\n(¿falta el BP compilado? ejecuta npx tsc)`);
  const l = r.stdout.split('\n').find((x) => x.startsWith('@@'));
  assert.ok(l, r.stdout);
  return JSON.parse(l.slice(2));
}

test('hijo: ejecutarEscenario abre un formulario real con warlandUI', {timeout: 90000}, () => {
  const r = hijo(`
    const esc = {nombre: 'min', jugador: {id: 'j1', name: 'Ana'},
      // El registro va en arranque: el envío real se difiere un tick y con el SDK 0.2.2 open() en el mismo tick se encola.
      async arranque(ctx) {
        const {warlandUI} = await ctx.wlui.importar('sdk/bedrock.js');
        const {ActionFormData} = await import('@minecraft/server-ui');
        const ui = warlandUI('t');
        ui.register(['m']);
        ui.page('m', 'p', () => new ActionFormData().title(ui.title('m', 'Hola')).button('Uno'));
        ui.onSelect('m', 'p', () => {});
        ctx.ui = ui;
      },
      async abrir(ctx) { ctx.abierto = ctx.ui.open(ctx.jugador, 'm', 'p'); }};
    const {jugador, ctx} = await ejecutarEscenario(esc, crearEntornoNode(esc));
    const ui = await import(${JSON.stringify(url('tools/simulador/mc/server-ui.js'))});
    const ok = await ctx.sim.esperarHasta(() => !!ui.formularioAbierto(jugador.id), 60);
    salida({ok, titulo: ui.formularioAbierto(jugador.id)?.titulo, errores: ctx.sim.log.filter((e) => e.tipo === 'error')});
  `);
  const o = resultado(r);
  assert.equal(o.ok, true);
  assert.match(o.titulo, /Hola/);
  assert.deepEqual(o.errores, []);
});

test('hijo: busy exacto con el coordinador real y responder con formId viejo no pulsa el siguiente', {timeout: 90000}, async () => {
  const {TIMEOUTS} = await imp('addon/behavior_packs/scripts/sdk/runtime.js');
  assert.equal(TIMEOUTS.busyRetries, 3);
  assert.equal(TIMEOUTS.busyDelayTicks, 5);
  const r = hijo(`
    const T = ${JSON.stringify(TIMEOUTS)};
    const esc = {nombre: 'busy', jugador: {id: 'j1', name: 'Ana'}, async abrir(ctx) {
      const {warlandUI} = await ctx.wlui.importar('sdk/bedrock.js');
      const {ActionFormData} = await import('@minecraft/server-ui');
      for (const a of ['t', 'u']) {
        const ui = warlandUI(a);
        ui.register(['m']);
        ui.page('m', 'p', () => new ActionFormData().title(ui.title('m', 'Menu ' + a)).button('Uno'));
        ui.onSelect('m', 'p', () => {});
        ctx[a] = ui;
      }
    }};
    const {jugador, ctx} = await ejecutarEscenario(esc, crearEntornoNode(esc));
    const {sim} = ctx;
    const ui = await import(${JSON.stringify(url('tools/simulador/mc/server-ui.js'))});
    await sim.avanzarAsync(T.registerTicks + 2);
    const o1 = ctx.t.open(jugador, 'm', 'p');
    const abierto = await sim.esperarHasta(() => !!ui.formularioAbierto(jugador.id), 60);
    const idT = ui.formularioAbierto(jugador.id).id;
    const t0 = sim.tick;
    let res; ctx.u.open(jugador, 'm', 'p').then((x) => { res = x; });
    const resuelto = await sim.esperarHasta(() => res !== undefined, T.busyRetries * T.busyDelayTicks + T.openTicks + 40);
    const ticks = sim.tick - t0;
    const busy = sim.log.filter((e) => e.tipo === 'formulario_ocupado').length;
    const sigueT = ui.formularioAbierto(jugador.id)?.id === idT;
    // cierra t y reabre u
    ui.cerrar(jugador.id);
    await sim.avanzarAsync(3);
    ctx.t.close(jugador);
    await sim.avanzarAsync(3);
    let res2; ctx.u.open(jugador, 'm', 'p').then((x) => { res2 = x; });
    const abre2 = await sim.esperarHasta(() => !!ui.formularioAbierto(jugador.id), 60);
    const idU = ui.formularioAbierto(jugador.id)?.id;
    const erroresAntes = sim.log.filter((e) => e.tipo === 'error').length;
    ui.responder(jugador.id, 0, idT); // formId de un formulario ya cerrado
    const sigueU = ui.formularioAbierto(jugador.id)?.id === idU;
    const erroresDespues = sim.log.filter((e) => e.tipo === 'error').length;
    salida({abierto, resuelto, res, ticks, busy, sigueT, abre2, res2, idU: !!idU, sigueU, errorAnotado: erroresDespues === erroresAntes + 1});
  `);
  const o = resultado(r);
  assert.equal(o.abierto, true);
  assert.equal(o.resuelto, true);
  assert.deepEqual(o.res, {ok: false, reason: 'user_busy'});
  assert.equal(o.busy, TIMEOUTS.busyRetries);
  assert.ok(o.ticks >= (TIMEOUTS.busyRetries - 1) * TIMEOUTS.busyDelayTicks, `ticks=${o.ticks}`);
  assert.ok(o.ticks <= TIMEOUTS.busyRetries * TIMEOUTS.busyDelayTicks + TIMEOUTS.openTicks, `ticks=${o.ticks}`);
  assert.equal(o.sigueT, true);
  assert.equal(o.abre2, true);
  assert.equal(o.sigueU, true);
  assert.equal(o.errorAnotado, true);
});

test('hijo: ctx.importar con ruta inexistente nombra la ruta y el campo', {timeout: 90000}, () => {
  const r = hijo(`
    const esc = {nombre: 'malo', jugador: {id: 'j1'}, addon: {scripts: ${JSON.stringify(path.resolve('tools'))}}, async abrir(ctx) {
      await ctx.importar('no/existe.js');
    }};
    let msg;
    try { await ejecutarEscenario(esc, crearEntornoNode(esc)); } catch (e) { msg = e.message; }
    const esc2 = {nombre: 'sinaddon', jugador: {id: 'j1'}, async abrir(ctx) { await ctx.importar('x.js'); }};
    let msg2;
    try { await ejecutarEscenario(esc2, crearEntornoNode(esc2)); } catch (e) { msg2 = e.message; }
    salida({msg, msg2});
  `);
  const o = resultado(r);
  assert.match(o.msg, /malo/);
  assert.match(o.msg, /ctx\.importar\("no\/existe\.js"\)/);
  assert.match(o.msg, /no\/existe\.js/);
  assert.doesNotMatch(o.msg, /undefined is not/);
  assert.match(o.msg2, /sinaddon.*ctx\.importar.*addon\.scripts/);
});

test('cierre de fase: plantilla fuera del listado, escenarios reales presentes y plantilla válida', async () => {
  const lista = listarEscenarios();
  assert.ok(!lista.includes('_plantilla'));
  for (const n of ['demo_warland_ui', 'menu_muestra', 'exp_journal']) assert.ok(lista.includes(n), n);
  const plantilla = (await imp('tools/simulador/escenarios/_plantilla.mjs')).default;
  const {addon, ...sinAddon} = plantilla;
  assert.doesNotThrow(() => validarEscenario({...sinAddon}, '_plantilla.mjs'));
});

test('cierre de fase: README y DIFERENCIAS existen y el README documenta los comandos', () => {
  const readme = fs.readFileSync(path.resolve('tools/simulador/README.md'), 'utf8');
  assert.ok(fs.existsSync(path.resolve('tools/simulador/DIFERENCIAS.md')));
  assert.match(readme, /npm run simular/);
  assert.match(readme, /simular:rapido/);
});

test('hijo: ejecutarHeadless retira sus oyentes aunque un paso falle', {timeout: 90000}, () => {
  const r = hijo(`
    const {ejecutarHeadless} = await import(${JSON.stringify(url('tools/simulador/headless.mjs'))});
    const cuenta = () => [process.listenerCount('unhandledRejection'), process.listenerCount('uncaughtException')];
    const antes = cuenta();
    let msg;
    try { await ejecutarHeadless('menu_muestra', {pasos: async () => { throw new Error('paso roto'); }}); } catch (e) { msg = e.message; }
    salida({antes, despues: cuenta(), msg});
  `);
  const o = resultado(r);
  assert.equal(o.msg, 'paso roto');
  assert.deepEqual(o.despues, o.antes);
});

test('cierre de F2: guía de comparación, tabla de diferencias y README de F2', () => {
  const comp = fs.readFileSync(path.resolve('tools/simulador/comparacion/README.md'), 'utf8');
  for (const t of ['menu_muestra', 'demo_warland_ui', 'capturas/', 'DIFERENCIAS.md']) assert.ok(comp.includes(t), t);
  assert.ok(fs.existsSync(path.resolve('tools/simulador/comparacion/capturas/.gitkeep')));
  const dif = fs.readFileSync(path.resolve('tools/simulador/DIFERENCIAS.md'), 'utf8');
  assert.ok(dif.includes('| menú | página | elemento | juego | simulador | causa | decisión |'));
  const readme = fs.readFileSync(path.resolve('tools/simulador/README.md'), 'utf8');
  for (const t of ['--nuevo', 'modo sin cliente', 'WARLAND_BEDROCK_VERSION_DIR', 'Para agentes']) assert.ok(readme.includes(t), t);
  for (const viejo of ['se ignoran con aviso** en F1', 'solo se valida en F1', 'sin JSON UI, sin texturas ni fuentes, sin pantalla', '## Límites de F1']) assert.ok(!readme.includes(viejo), `frase de F1 obsoleta: ${viejo}`);
  assert.ok(readme.includes('node --import ./tools/simulador/node_registro.mjs'));
  assert.ok(!listarEscenarios().includes('_plantilla'));
});
