// Simulador F1, revisión final: política "no simulado" de punta a punta (Player, consola, rechazos, Message/Modal),
// mundo.tick sin modo degradado y "Disparar" del panel como jugador. Todo en procesos hijos.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

const url = (p) => pathToFileURL(path.resolve(p)).href;
const registro = pathToFileURL(path.resolve('tools/simulador/node_registro.mjs')).href;

function hijo(cuerpo) {
  const previo = `
    import {ejecutarEscenario} from ${JSON.stringify(url('tools/simulador/arranque.js'))};
    import {crearEntornoNode} from ${JSON.stringify(url('tools/simulador/escenario.mjs'))};
    const salida = (o) => console.log('@@' + JSON.stringify(o));
  `;
  const r = spawnSync(process.execPath, ['--import', registro, '--input-type=module', '-e', previo + cuerpo], {encoding: 'utf8', cwd: process.cwd(), timeout: 60000});
  assert.equal(r.status, 0, `${r.stderr}\n(¿falta el BP compilado? ejecuta npx tsc)`);
  const l = r.stdout.split('\n').find((x) => x.startsWith('@@'));
  assert.ok(l, r.stdout);
  return JSON.parse(l.slice(2));
}

test('Player y dimension: un miembro ausente es un "no simulado" nombrado aunque el addon capture el error', {timeout: 90000}, () => {
  const o = hijo(`
    const esc = {nombre: 'p', jugador: {id: 'j1', name: 'Ana'}, async abrir() {}};
    const {jugador, ctx} = await ejecutarEscenario(esc, crearEntornoNode(esc));
    const S = await import('@minecraft/server');
    let msg;
    try { String(jugador.getSpawnPoint()); } catch (e) { msg = e.message; }   // el addon "se traga" el error al usar el resultado
    const loc = typeof jugador.isInWater;                          // propiedad ausente: ya no undefined mudo
    const dim = typeof jugador.dimension.getTopmostBlock;
    salida({msg, loc, dim, instancia: jugador instanceof S.Player, id: jugador.id, dimId: jugador.dimension.id,
      avisos: ctx.sim.avisos.map((a) => a.api)});
  `);
  assert.match(o.msg, /No simulado: server\.Player\.getSpawnPoint/);
  assert.equal(o.instancia, true);
  assert.equal(o.id, 'j1');
  assert.equal(o.dimId, 'minecraft:overworld');
  assert.ok(o.avisos.includes('server.Player.getSpawnPoint'), o.avisos.join());
  assert.ok(o.avisos.includes('server.Player.isInWater'), o.avisos.join());
  assert.ok(o.avisos.includes('server.Dimension.getTopmostBlock'), o.avisos.join());
});

test('console.warn/error del addon quedan en el log (y se siguen delegando); rechazos de show() de Message/Modal se cuentan', {timeout: 90000}, () => {
  const o = hijo(`
    const esc = {nombre: 'c', jugador: {id: 'j1'}, async abrir() {}};
    const {ctx} = await ejecutarEscenario(esc, crearEntornoNode(esc));
    const UI = await import('@minecraft/server-ui');
    console.warn('aviso del addon', {a: 1});
    console.error(new Error('fallo del addon'));
    try { new UI.MessageFormData().title('t').show({}); } catch {}   // el addon captura el error
    try { new UI.ModalFormData().show({}); } catch {}
    salida({consola: ctx.sim.log.filter((e) => e.tipo === 'consola'), avisos: ctx.sim.avisos.map((a) => a.api)});
  `);
  assert.equal(o.consola.length, 2);
  assert.equal(o.consola[0].nivel, 'warn');
  assert.match(o.consola[0].mensaje, /aviso del addon/);
  assert.equal(o.consola[1].nivel, 'error');
  assert.match(o.consola[1].mensaje, /fallo del addon/);
  assert.ok(o.avisos.includes('server-ui.MessageFormData.show'));
  assert.ok(o.avisos.includes('server-ui.ModalFormData.show'));
});

test('mundo.tick: 6000 no deja al SDK en modo degradado y el coordinador sigue arbitrando', {timeout: 90000}, () => {
  const o = hijo(`
    const esc = {nombre: 't', jugador: {id: 'j1', name: 'Ana'}, mundo: {tick: 6000},
      async arranque(ctx) {
        const {warlandUI} = await ctx.wlui.importar('sdk/bedrock.js');
        const {ActionFormData} = await import('@minecraft/server-ui');
        const ui = warlandUI('t');
        ui.register(['m']);
        ui.page('m', 'p', () => new ActionFormData().title(ui.title('m', 'Hola')).button('Uno'));
        ui.onSelect('m', 'p', () => {});
        ctx.ui = ui;
      },
      async abrir(ctx) { ctx.ui.open(ctx.jugador, 'm', 'p'); }};
    const {jugador, ctx} = await ejecutarEscenario(esc, crearEntornoNode(esc));
    const S = await import('@minecraft/server');
    const UI = await import('./../../../../tools/simulador/mc/server-ui.js').catch(() => null);
    const ui = await import(${JSON.stringify(url('tools/simulador/mc/server-ui.js'))});
    const ok = await ctx.sim.esperarHasta(() => !!ui.formularioAbierto(jugador.id), 60);
    salida({ok, tick: S.system.currentTick, consola: ctx.sim.log.filter((e) => e.tipo === 'consola').map((e) => e.mensaje),
      ticksLog: ctx.sim.log.map((e) => e.tick)});
  `);
  assert.equal(o.ok, true);
  assert.ok(o.tick >= 6000, `currentTick=${o.tick}`);
  assert.ok(o.ticksLog.every((t) => t >= 6000), 'el log usa el reloj visible');
  assert.deepEqual(o.consola.filter((m) => /degradado|no disponible/i.test(m)), []);
});

test('"Disparar" del panel: scriptevent con sourceType Entity reabre la demo y no permite forjar mensajes de protocolo', {timeout: 90000}, () => {
  const o = hijo(`
    const esc = (await import(${JSON.stringify(url('tools/simulador/escenarios/demo_warland_ui.mjs'))})).default;
    const {jugador, ctx} = await ejecutarEscenario(esc, crearEntornoNode(esc));
    const ui = await import(${JSON.stringify(url('tools/simulador/mc/server-ui.js'))});
    const {emitirScriptEvent, ScriptEventSource} = await import(${JSON.stringify(url('tools/simulador/mc/server.js'))});
    const abierto1 = !!ui.formularioAbierto(jugador.id);
    ui.cerrar(jugador.id);
    await ctx.sim.avanzarAsync(5);
    const cerrado = !ui.formularioAbierto(jugador.id);
    // exactamente lo que hace el botón Disparar de web/app.js
    emitirScriptEvent('warland_ui:test', 'abrir player 0', {sourceType: ScriptEventSource.Entity, sourceEntity: jugador});
    const reabre = await ctx.sim.esperarHasta(() => !!ui.formularioAbierto(jugador.id), 60);
    salida({abierto1, cerrado, reabre});
  `);
  assert.deepEqual(o, {abierto1: true, cerrado: true, reabre: true});
});

test('un ack o revoke forjado desde el panel (sourceType Entity) se rechaza; el mismo revoke con origen Server sí revoca', {timeout: 90000}, () => {
  const o = hijo(`
    const esc = {nombre: 'f', jugador: {id: 'j1', name: 'Ana'},
      async arranque(ctx) {
        const {warlandUI} = await ctx.wlui.importar('sdk/bedrock.js');
        const muestra = await ctx.simulador.importar('muestras/menu_muestra.js');
        const ui = warlandUI('muestra');
        ctx.revocados = 0;
        ui.onRevoked(() => { ctx.revocados++; });
        muestra.registrarMenuMuestra(ui);
        ctx.ui = ui; ctx.muestra = muestra;
      },
      async abrir(ctx) { ctx.muestra.abrirMenuMuestra(ctx.jugador, ctx.ui); }};
    const {jugador, ctx} = await ejecutarEscenario(esc, crearEntornoNode(esc));
    const ui = await import(${JSON.stringify(url('tools/simulador/mc/server-ui.js'))});
    const {emitirScriptEvent, ScriptEventSource, system} = await import(${JSON.stringify(url('tools/simulador/mc/server.js'))});
    const {encodeMessage, decodeMessage} = await ctx.wlui.importar('sdk/protocol.js');
    await ctx.sim.esperarHasta(() => !!ui.formularioAbierto(jugador.id), 60);
    const acks = ctx.sim.log.filter((e) => e.tipo === 'scriptevent' && e.id === 'warland_ui:ack');
    const ack = decodeMessage('ack', acks[acks.length - 1].message).msg;
    const revoke = encodeMessage({protocolVersion: ack.protocolVersion, requestId: 'forjado1', addonId: 'muestra',
      interfaceId: 'menu', playerId: ack.playerId, sessionId: ack.sessionId, generation: ack.generation});
    const forja = {sourceType: ScriptEventSource.Entity, sourceEntity: jugador};
    emitirScriptEvent('warland_ui:revoke', revoke, forja);
    emitirScriptEvent('warland_ui:ack', encodeMessage(ack), forja);
    await ctx.sim.avanzarAsync(3);
    const tras = {revocados: ctx.revocados, abierto: !!ui.formularioAbierto(jugador.id)};
    ui.responder(jugador.id, 0, ui.formularioAbierto(jugador.id).id);
    await ctx.sim.avanzarAsync(3);
    const pagina = ui.formularioAbierto(jugador.id) && ui.formularioAbierto(jugador.id).titulo;
    system.sendScriptEvent('warland_ui:revoke', revoke);
    await ctx.sim.avanzarAsync(3);
    salida({tras, pagina, ctrl: ctx.revocados});
  `);
  assert.deepEqual(o.tras, {revocados: 0, abierto: true});
  assert.match(String(o.pagina), /Detalle/);
  assert.equal(o.ctrl, 1);
});

