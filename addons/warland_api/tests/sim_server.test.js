// Simulador F1, Task 3: @minecraft/server simulado + prueba estática de imports.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

const cargar = (p) => import(pathToFileURL(path.resolve(p)).href);
const {DEFAULT_EXTERNAL_ROOT} = await cargar('tools/router/cli.mjs');
const {sim} = await cargar('tools/simulador/mc/nucleo.js');
const S = await cargar('tools/simulador/mc/server.js');
const {world, system, ScriptEventSource, Player, crearJugador, emitirScriptEvent, quitarJugador} = S;

test.beforeEach(() => { sim.reiniciar(); });

test('runTimeout ejecuta tras avanzar y currentTick lee sim.tick', () => {
  const vistos = [];
  system.runTimeout(() => vistos.push(system.currentTick), 2);
  sim.avanzar(1);
  assert.deepEqual(vistos, []);
  sim.avanzar(1);
  assert.deepEqual(vistos, [2]);
});

test('run, runInterval y clearRun', () => {
  const v = [];
  system.run(() => v.push('run'));
  const h = system.runInterval(() => v.push('i'), 2);
  sim.avanzar(4);
  assert.deepEqual(v, ['run', 'i', 'i']);
  system.clearRun(h);
  sim.avanzar(4);
  assert.equal(v.length, 3);
});

test('sendScriptEvent llega con sourceType Server y queda en el log', () => {
  const evs = [];
  system.afterEvents.scriptEventReceive.subscribe((e) => evs.push(e));
  system.sendScriptEvent('warland_ui:x', 'm');
  assert.equal(evs.length, 0);
  sim.avanzar(1);
  assert.equal(evs.length, 1);
  assert.equal(evs[0].id, 'warland_ui:x');
  assert.equal(evs[0].message, 'm');
  assert.equal(evs[0].sourceType, ScriptEventSource.Server);
  assert.ok(sim.log.some((l) => l.tipo === 'scriptevent' && l.id === 'warland_ui:x'));
});

test('sendScriptEvent: orden de envío y sin reentrada en el mismo tick', () => {
  const orden = [];
  system.afterEvents.scriptEventReceive.subscribe((e) => {
    orden.push(`${sim.tick}:${e.id}`);
    if (e.id === 'a') system.sendScriptEvent('c', '');
  });
  system.sendScriptEvent('a', '');
  system.sendScriptEvent('b', '');
  sim.avanzar(1);
  assert.deepEqual(orden, ['1:a', '1:b']);
  sim.avanzar(1);
  assert.deepEqual(orden, ['1:a', '1:b', '2:c']);
});

test('suscribirse a un evento sin emisor deja rastro no simulado; los emitidos no', () => {
  world.afterEvents.playerLeave.subscribe(() => {});
  assert.equal(sim.avisos.length, 0);
  world.afterEvents.playerBreakBlock.subscribe(() => {});
  world.afterEvents.playerBreakBlock.subscribe(() => {});
  assert.equal(sim.avisos.length, 1);
  assert.equal(sim.avisos[0].api, 'world.afterEvents.playerBreakBlock (suscripción sin emisor)');
});

test('startup: sin entrega tardía ni doble', () => {
  let n = 0;
  system.beforeEvents.startup.subscribe(() => n++);
  sim.avanzar(1);
  sim.avanzar(3);
  assert.equal(n, 1);
  let tarde = 0;
  system.beforeEvents.startup.subscribe(() => tarde++);
  sim.avanzar(3);
  assert.equal(tarde, 0);
  assert.ok(sim.log.some((l) => l.tipo === 'startup_tardio'));
});

test('emitirScriptEvent con origen Entity entrega un Player', () => {
  const p = crearJugador({id: 'a', name: 'Ana'});
  const evs = [];
  system.afterEvents.scriptEventReceive.subscribe((e) => evs.push(e));
  emitirScriptEvent('x:y', 'z', {sourceType: ScriptEventSource.Entity, sourceEntity: p});
  assert.equal(evs[0].sourceType, ScriptEventSource.Entity);
  assert.ok(evs[0].sourceEntity instanceof Player);
  assert.ok(sim.log.some((l) => l.tipo === 'scriptevent' && l.sourceType === 'Entity'));
});

test('propiedades dinámicas del jugador y del mundo', () => {
  const p = crearJugador({id: 'a', name: 'Ana'});
  assert.equal(p.getDynamicProperty('k'), undefined);
  p.setDynamicProperty('k', 3);
  assert.equal(p.getDynamicProperty('k'), 3);
  p.setDynamicProperty('k', undefined);
  assert.equal(p.getDynamicProperty('k'), undefined);
  world.setDynamicProperty('w', 'v');
  assert.equal(world.getDynamicProperty('w'), 'v');
  assert.equal(world.getDynamicProperty('nada'), undefined);
});

test('getAllPlayers, getPlayers filtra por nombre y reiniciar los vacía', () => {
  const a = crearJugador({id: 'a', name: 'Ana', propiedades: {x: 1}});
  crearJugador({id: 'b', name: 'Beto'});
  assert.equal(a.getDynamicProperty('x'), 1);
  assert.equal(world.getAllPlayers().length, 2);
  assert.deepEqual(world.getPlayers({name: 'Beto'}).map((p) => p.id), ['b']);
  assert.equal(a.dimension.id, 'minecraft:overworld');
  sim.reiniciar();
  assert.equal(world.getAllPlayers().length, 0);
  assert.equal(a.isValid, false);
});

test('mensajes, actionbar y sonido se registran', () => {
  const p = crearJugador({id: 'a', name: 'Ana'});
  p.sendMessage('hola');
  p.onScreenDisplay.setActionBar('barra');
  p.playSound('random.pop');
  assert.ok(sim.log.some((l) => l.tipo === 'chat' && l.texto === 'hola'));
  assert.ok(sim.log.some((l) => l.tipo === 'actionbar' && l.texto === 'barra'));
  assert.ok(sim.log.some((l) => l.tipo === 'sonido' && l.sonido === 'random.pop'));
});

test('playerLeave: suscribirse no lanza; salir invalida al jugador y emite', () => {
  const salidas = [];
  world.afterEvents.playerLeave.subscribe((e) => salidas.push(e.playerId));
  world.afterEvents.playerDimensionChange.subscribe(() => {});
  world.afterEvents.itemUse.subscribe(() => {});
  const p = crearJugador({id: 'a', name: 'Ana'});
  assert.equal(p.isValid, true);
  quitarJugador(p);
  assert.equal(p.isValid, false);
  assert.deepEqual(salidas, ['a']);
  assert.equal(world.getAllPlayers().length, 0);
});

test('inventario simple', () => {
  const p = crearJugador({id: 'a', name: 'Ana', inventario: [new S.ItemStack('minecraft:apple', 2)]});
  const inv = p.getComponent('minecraft:inventory');
  assert.equal(inv.container.getItem(0).typeId, 'minecraft:apple');
  assert.equal(inv.container.addItem(new S.ItemStack('minecraft:stick')), undefined);
  assert.equal(inv.container.getItem(1).amount, 1);
});

test('beforeEvents.startup entrega registros mínimos tras avanzar(1)', () => {
  let ev;
  system.beforeEvents.startup.subscribe((e) => { ev = e; });
  assert.equal(ev, undefined);
  sim.avanzar(1);
  assert.ok(ev.itemComponentRegistry && ev.customCommandRegistry);
  ev.itemComponentRegistry.registerCustomComponent('a:b', {});
  ev.customCommandRegistry.registerCommand({name: 'a:cmd'}, () => {});
  assert.equal(sim.log.filter((l) => l.tipo === 'registro').length, 2);
});

test('enums con valores de la API real', () => {
  assert.equal(S.GameMode.Survival, 'Survival');
  assert.equal(S.EquipmentSlot.Mainhand, 'Mainhand');
  assert.equal(S.CommandPermissionLevel.Any, 0);
  assert.equal(S.PlayerPermissionLevel.Operator, 2);
});

test('BlockPermutation: resolve, estados y withState inmutable', () => {
  const p = S.BlockPermutation.resolve('minecraft:oak_door', {open_bit: false});
  assert.equal(p.type.id, 'minecraft:oak_door');
  assert.equal(p.getState('open_bit'), false);
  const q = p.withState('open_bit', true);
  assert.equal(q.getState('open_bit'), true);
  assert.equal(p.getState('open_bit'), false);
  assert.deepEqual(q.getAllStates(), {open_bit: true});
  assert.ok(q.matches('minecraft:oak_door', {open_bit: true}));
  assert.ok(!q.matches('minecraft:oak_door', {open_bit: false}));
});

// --- Prueba estática: cada nombre importado de @minecraft/* existe como export simulado ---

function listar(dir, ext) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, {withFileTypes: true})) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...listar(p, ext));
    else if (ext.some((x) => e.name.endsWith(x)) && !e.name.endsWith('.d.ts')) out.push(p);
  }
  return out;
}

/** Nombres importados con llaves por módulo y miembros usados vía `import * as alias`. */
function escanearImports(archivo) {
  const src = fs.readFileSync(archivo, 'utf8');
  const nombrados = [];
  const re = /import\s+(?:type\s+)?\{([^}]*)\}\s*from\s*['"](@minecraft\/[a-z-]+)['"]/g;
  for (const m of src.matchAll(re)) {
    for (let n of m[1].split(',')) {
      n = n.trim();
      if (!n || n.startsWith('type ')) continue;
      nombrados.push({modulo: m[2], simbolo: n.split(/\s+as\s+/)[0].trim()});
    }
  }
  const miembros = [];
  for (const m of src.matchAll(/import\s+\*\s+as\s+(\w+)\s+from\s*['"](@minecraft\/[a-z-]+)['"]/g)) {
    for (const u of src.matchAll(new RegExp(`\\b${m[1]}\\.([A-Za-z_]\\w*)`, 'g'))) {
      miembros.push({modulo: m[2], simbolo: u[1]});
    }
  }
  return {nombrados, miembros};
}

const MODULOS = {
  '@minecraft/server': 'tools/simulador/mc/server.js',
  '@minecraft/server-ui': 'tools/simulador/mc/server-ui.js',
};

async function exportesDe(modulo, cache) {
  if (cache.has(modulo)) return cache.get(modulo);
  const ruta = path.resolve(MODULOS[modulo]);
  const v = fs.existsSync(ruta) ? new Set(Object.keys(await cargar(MODULOS[modulo]))) : null;
  cache.set(modulo, v);
  return v;
}

async function comprobar(t, archivos, raiz) {
  const cache = new Map();
  const faltan = [];
  const sinModulo = new Set();
  const miembrosFaltan = new Set();
  for (const f of archivos) {
    const {nombrados, miembros} = escanearImports(f);
    for (const {modulo, simbolo} of nombrados) {
      const ex = await exportesDe(modulo, cache);
      if (!ex) { sinModulo.add(modulo); continue; }
      if (!ex.has(simbolo)) faltan.push(`${path.relative(raiz, f)}: ${modulo} no exporta '${simbolo}' en el simulador`);
    }
    for (const {modulo, simbolo} of miembros) {
      const ex = await exportesDe(modulo, cache);
      if (ex && !ex.has(simbolo)) miembrosFaltan.add(`${modulo}.${simbolo} (${path.relative(raiz, f)})`);
    }
  }
  for (const m of sinModulo) t.diagnostic(`AVISO: ${MODULOS[m]} aún no existe; imports de ${m} sin comprobar`);
  if (miembrosFaltan.size) t.diagnostic(`AVISO: miembros de 'import * as' sin simular (fallan solo al usarse): ${[...miembrosFaltan].join(', ')}`);
  assert.deepEqual(faltan, [], faltan.join('\n'));
  return archivos.length;
}

test('estático: los imports del BP compilado de Warland API existen en el simulador', async (t) => {
  const raiz = path.resolve('addon/behavior_packs/scripts');
  const archivos = listar(raiz, ['.js']);
  assert.ok(archivos.length > 0, `No hay BP compilado en ${raiz}: ejecuta tsc primero`);
  await comprobar(t, archivos, raiz);
});

const RAIZ_EXTERNA = process.env.WARLAND_EXTERNAL_ROOT ?? DEFAULT_EXTERNAL_ROOT;
const SCRIPTS_EXP = path.join(RAIZ_EXTERNA, 'experiencias/addon/BP/scripts');

test('estático: los imports del addon de Experiencias existen en el simulador', async (t) => {
  if (!fs.existsSync(SCRIPTS_EXP)) {
    console.warn(`AVISO: prueba omitida, no existe ${SCRIPTS_EXP}`);
    return t.skip(`raíz externa ausente: ${SCRIPTS_EXP}`);
  }
  const n = await comprobar(t, listar(SCRIPTS_EXP, ['.js']), SCRIPTS_EXP);
  assert.ok(n > 0);
});

test('el escáner detecta un símbolo ausente (nombra archivo y símbolo)', async (t) => {
  const tmp = fs.mkdtempSync(path.join(process.env.TMPDIR || '/tmp', 'sim-'));
  try {
    const f = path.join(tmp, 'x.js');
    fs.writeFileSync(f, "import { world, Inexistente as Z } from '@minecraft/server';\n");
    await assert.rejects(comprobar(t, [f], tmp), /x\.js.*Inexistente/);
  } finally { fs.rmSync(tmp, {recursive: true, force: true}); }
});

// --- Task 10: miembros que el cuaderno toca fuera de su ruta de navegación ---

test('world.getMoonPhase (ausente) es un no simulado explícito, no un TypeError', () => {
  assert.doesNotThrow(() => world.getMoonPhase);
  assert.ok(sim.avisos.some((a) => a.api === 'server.world.getMoonPhase'));
  assert.throws(() => String(world.getMoonPhase()), /No simulado: server\.world\.getMoonPhase\(\)/);
});

test('importar server.js en un proceso nuevo no deja rastro "no simulado"', () => {
  const r = spawnSync(process.execPath, ['--import', pathToFileURL(path.resolve('tools/simulador/node_registro.mjs')).href, '--input-type=module', '-e',
    `const {sim} = await import(${JSON.stringify(pathToFileURL(path.resolve('tools/simulador/mc/nucleo.js')).href)});
     await import(${JSON.stringify(pathToFileURL(path.resolve('tools/simulador/mc/server.js')).href)});
     console.log('@@' + JSON.stringify(sim.avisos));`], {encoding: 'utf8'});
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout.split('\n').find((x) => x.startsWith('@@')), '@@[]');
});

test('BlockVolume, MolangVariableMap y MoonPhase: usarlos nombra la API', () => {
  assert.throws(() => new S.BlockVolume({x: 0, y: 0, z: 0}, {x: 1, y: 1, z: 1}), /No simulado: server\.BlockVolume/);
  assert.throws(() => new S.MolangVariableMap(), /No simulado: server\.MolangVariableMap/);
  assert.doesNotThrow(() => S.MoonPhase.NewMoon);
  assert.ok(sim.avisos.some((a) => a.api === 'server.MoonPhase.NewMoon' || a.api === 'server.MoonPhase'));
});

test('introspección (JSON.stringify, util.inspect, toString) no genera avisos "no simulado"', async () => {
  const util = await import('node:util');
  const p = crearJugador({id: 'a', name: 'Ana'});
  assert.doesNotThrow(() => JSON.stringify(p));
  util.inspect(p); util.inspect(world); Object.prototype.toString.call(p);
  const malos = sim.avisos.map((a) => a.api).filter((a) => /toJSON|inspect|Symbol|\$\$typeof/.test(a));
  assert.deepEqual(malos, []);
  // no regresión: world.getMoonPhase sigue contando como no simulado (ver la prueba de Task 10 arriba)
});
