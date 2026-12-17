// Plan 1, Task 9: catálogo de escenarios, interfaces sin escenario y escenario de relleno.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {catalogo, describirEscenarios, sinRutas} from '../tools/simulador/catalogo_escenarios.mjs';
import {validarEscenario} from '../tools/simulador/escenario.mjs';
import {crearEscenarioRelleno} from '../tools/simulador/relleno.mjs';

const cli = path.resolve('tools/simulador/cli.mjs');
const OVERRIDES = {
  exp: 'tests/fixtures/rps/experiencias', venue: 'tests/fixtures/rps/venue', cajero: 'tests/fixtures/rps/cajero', warland_ui: 'tests/fixtures/rps/warland_ui',
};
const crearTmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'sim-catalogo-'));
const gitEstado = () => spawnSync('git', ['status', '--porcelain', '--', 'addon', 'tests/fixtures', 'tools/simulador/nuevos', 'tools/simulador/escenarios'], {encoding: 'utf8'}).stdout;
const valido = {nombre: 'x', jugador: {id: 'j'}, abrir() {}};

test('catalogo() cubre interfaces por campo y por rutas; solo exp/hogar y venue/agenda quedan sin escenario', async () => {
  const c = await catalogo();
  const por = Object.fromEntries(c.escenarios.map((e) => [e.nombre, e]));
  assert.ok(por.menu_muestra.interfaces.includes('muestra/menu'));
  assert.ok(por.demo_warland_ui.interfaces.includes('warland_ui/demo'));
  // exp/hogar (Experiencias 0.15.3) aún no tiene escenario de simulador.
  assert.deepEqual(c.sinEscenario, [{addonId: 'exp', interfaceId: 'hogar'}, {addonId: 'venue', interfaceId: 'agenda'}]);
});

test('un escenario que no importa o no valida sale con error y no rompe la lista', async () => {
  const tmp = crearTmp();
  try {
    fs.writeFileSync(path.join(tmp, 'roto.mjs'), 'export default {');
    fs.writeFileSync(path.join(tmp, 'malo.mjs'), "export default {nombre: 'malo', jugador: {id: 'j'}, interfaces: ['a/b']};");
    fs.writeFileSync(path.join(tmp, 'bueno.mjs'), "export default {nombre: 'bueno', descripcion: 'ok', jugador: {id: 'j'}, abrir() {}};");
    const lista = await describirEscenarios({dir: tmp});
    const por = Object.fromEntries(lista.map((e) => [e.nombre, e]));
    assert.deepEqual(lista.map((e) => e.nombre), ['bueno', 'malo', 'roto']);
    assert.ok(por.roto.error);
    assert.match(por.malo.error, /abrir/);
    assert.deepEqual(por.malo.interfaces, ['a/b'], 'las interfaces se leen aunque no valide');
    assert.equal(por.bueno.error, undefined);
    assert.equal(por.bueno.descripcion, 'ok');
    for (const e of lista) if (e.error) assert.ok(!e.error.includes(tmp), `sin ruta absoluta: ${e.error}`);
    // Un archivo editado se relee.
    fs.writeFileSync(path.join(tmp, 'roto.mjs'), "export default {nombre: 'roto', jugador: {id: 'j'}, abrir() {}};");
    fs.utimesSync(path.join(tmp, 'roto.mjs'), new Date(), new Date(Date.now() + 5000));
    assert.equal((await describirEscenarios({dir: tmp})).find((e) => e.nombre === 'roto').error, undefined);
  } finally { fs.rmSync(tmp, {recursive: true, force: true}); }
});

test('validarEscenario comprueba interfaces nombrando el campo', () => {
  assert.doesNotThrow(() => validarEscenario({...valido, interfaces: ['venue/agenda']}));
  assert.throws(() => validarEscenario({...valido, interfaces: ['Venue/x']}), /interfaces/);
  assert.throws(() => validarEscenario({...valido, interfaces: ['solo']}), /interfaces/);
  assert.throws(() => validarEscenario({...valido, interfaces: 'venue/agenda'}), /interfaces/);
});

test('crearEscenarioRelleno crea, no sobrescribe, exige registro y respeta la regla de destino', () => {
  const tmp = crearTmp();
  const antesGit = gitEstado();
  try {
    const r = crearEscenarioRelleno({addonId: 'venue', interfaceId: 'agenda', dirEscenarios: tmp});
    assert.equal(r.nombre, 'venue_agenda_relleno');
    assert.equal(r.escenario, path.join(tmp, 'venue_agenda_relleno.mjs'));
    assert.deepEqual(fs.readdirSync(tmp), ['venue_agenda_relleno.mjs'], 'sin temporales');
    assert.throws(() => crearEscenarioRelleno({addonId: 'venue', interfaceId: 'agenda', dirEscenarios: tmp}), /ya existe/);
    assert.throws(() => crearEscenarioRelleno({addonId: 'venue', interfaceId: 'nada', dirEscenarios: tmp}), /registro/);
    assert.deepEqual(fs.readdirSync(tmp), ['venue_agenda_relleno.mjs']);

    const dentro = path.resolve('tests/fixtures/rps/venue/escenarios_prueba');
    assert.throws(
      () => crearEscenarioRelleno({addonId: 'venue', interfaceId: 'agenda', dirEscenarios: dentro, overrides: {venue: 'tests/fixtures/rps/venue'}}),
      /dentro del RP/,
    );
    assert.equal(fs.existsSync(dentro), false);
  } finally { fs.rmSync(tmp, {recursive: true, force: true}); }
  assert.equal(gitEstado(), antesGit);
});

test('el relleno se abre en headless con tres botones y --listar imprime el catálogo', () => {
  const tmp = crearTmp();
  const antesGit = gitEstado();
  const env = {...process.env, WARLAND_SIM_RP_OVERRIDES: JSON.stringify(OVERRIDES)};
  try {
    crearEscenarioRelleno({addonId: 'venue', interfaceId: 'agenda', dirEscenarios: tmp});
    const r = spawnSync(process.execPath, [cli, '--headless', '--escenarios', tmp, 'venue_agenda_relleno'], {encoding: 'utf8', timeout: 90000, env});
    assert.equal(r.status, 0, r.stderr);
    const traza = JSON.parse(r.stdout);
    assert.equal(traza.formularios.length, 1);
    assert.match(String(traza.formularios[0].titulo), /Relleno/);
    assert.equal(traza.formularios[0].botones.length, 3);

    const l = spawnSync(process.execPath, [cli, '--listar'], {encoding: 'utf8', timeout: 90000, env});
    assert.equal(l.status, 0, l.stderr);
    const cat = JSON.parse(l.stdout);
    assert.ok(Array.isArray(cat.escenarios) && Array.isArray(cat.sinEscenario));

    const n = spawnSync(process.execPath, [cli, '--headless', '--escenarios', tmp, '--relleno', 'venue/agenda'], {encoding: 'utf8', timeout: 90000, env});
    assert.equal(n.status, 1);
    assert.match(n.stderr, /ya existe/);
  } finally { fs.rmSync(tmp, {recursive: true, force: true}); }
  assert.equal(gitEstado(), antesGit);
});

test('sinRutas quita URL file:// y rutas del proyecto; ningún error de escenario deja una ruta absoluta', async () => {
  assert.equal(sinRutas('falla en file:///var/tmp/x/roto.mjs:3 al cargar'), 'falla en <archivo> al cargar');
  assert.ok(!sinRutas(`Error en ${path.resolve('tools/simulador/x.mjs')}`).includes(process.cwd()));
  const tmp = crearTmp();
  try {
    fs.writeFileSync(path.join(tmp, 'url.mjs'), "throw new Error(`no carga: ${import.meta.url}`);");
    const [e] = await describirEscenarios({dir: tmp});
    assert.ok(e.error);
    assert.ok(!e.error.includes('file:'), e.error);
    assert.ok(!e.error.includes(tmp), e.error);
  } finally { fs.rmSync(tmp, {recursive: true, force: true}); }
});

test('catalogo() resuelve registro y escenarios desde el módulo, no desde process.cwd()', () => {
  const otro = fs.mkdtempSync(path.join(os.tmpdir(), 'sim-cwd-'));
  try {
    const modulo = path.resolve('tools/simulador/catalogo_escenarios.mjs');
    const r = spawnSync(process.execPath, ['--input-type=module', '-e', `const {catalogo} = await import(${JSON.stringify(modulo)}); console.log(JSON.stringify(await catalogo()));`], {cwd: otro, encoding: 'utf8', timeout: 90000});
    assert.equal(r.status, 0, r.stderr);
    const c = JSON.parse(r.stdout);
    assert.ok(c.escenarios.some((e) => e.nombre === 'menu_muestra'));
    assert.ok(Array.isArray(c.sinEscenario));
  } finally { fs.rmSync(otro, {recursive: true, force: true}); }
});

test('cli: --listar rechaza combinaciones y --relleno rechaza argumentos mal formados', () => {
  const salida = (...args) => spawnSync(process.execPath, [cli, ...args], {encoding: 'utf8', timeout: 90000});
  for (const args of [['--listar', 'menu_muestra'], ['--listar', '--headless'], ['--listar', '--no-abrir'], ['--listar', '--nuevo', 'a/b'], ['--listar', '--relleno', 'a/b']]) {
    const r = salida(...args);
    assert.equal(r.status, 1, args.join(' '));
    assert.match(r.stderr, /--listar no se combina/);
    assert.equal(r.stdout, '');
  }
  for (const rel of ['venue', 'a/b/c', 'venue/']) {
    const r = salida('--relleno', rel);
    assert.equal(r.status, 1, rel);
    assert.match(r.stderr, /--relleno/);
  }
  assert.equal(salida('--relleno').status, 1);
  assert.equal(salida('--relleno', '--headless').status, 1);
});
