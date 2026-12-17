// Plan 1, Task 10: lanzador con un proceso hijo por escenario.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import {spawn} from 'node:child_process';
import {comprobarAcceso} from '../tools/simulador/servidor.mjs';

const cli = path.resolve('tools/simulador/cli.mjs');
const OVERRIDES = {
  exp: 'tests/fixtures/rps/experiencias', venue: 'tests/fixtures/rps/venue', cajero: 'tests/fixtures/rps/cajero', warland_ui: 'tests/fixtures/rps/warland_ui',
};
const env = {...process.env, WARLAND_SIM_RP_OVERRIDES: JSON.stringify(OVERRIDES)};
const vivo = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code !== 'ESRCH'; } };
const esperar = async (cond, ms = 15000) => { for (let t = 0; t < ms / 50 && !(await cond()); t++) await new Promise((r) => setTimeout(r, 50)); };
const escenarioMin = (nombre) => `export default {nombre: ${JSON.stringify(nombre)}, descripcion: 'minimo', jugador: {id: 'j', name: 'J'}, abrir() {}};\n`;

/** Lanza el CLI en modo navegador sobre un directorio temporal con escenarios mínimos. */
async function lanzar(envExtra = {}) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sim-lanzador-'));
  fs.writeFileSync(path.join(tmp, 'base.mjs'), escenarioMin('base'));
  fs.writeFileSync(path.join(tmp, 'otro.mjs'), escenarioMin('otro'));
  fs.writeFileSync(path.join(tmp, 'roto.mjs'), "export default {nombre: 'roto', descripcion: 'sin jugador ni abrir'};\n");
  fs.writeFileSync(path.join(tmp, 'importa.mjs'), "import './nada.mjs';\nexport default {};\n");
  const hijo = spawn(process.execPath, [cli, 'base', '--no-abrir', '--puerto', '0', '--escenarios', tmp], {stdio: ['ignore', 'pipe', 'pipe'], env: {...env, ...envExtra}});
  const estado = {tmp, hijo, salida: '', err: '', pids: [], url: undefined};
  hijo.stdout.on('data', (d) => { estado.salida += d; });
  hijo.stderr.on('data', (d) => { estado.err += d; estado.pids = [...estado.err.matchAll(/hijo (\d+) para (\S+)/g)].map((m) => ({pid: Number(m[1]), nombre: m[2]})); });
  estado.salio = new Promise((r) => hijo.once('exit', (c, s) => r({c, s})));
  await esperar(() => /Simulador de/.test(estado.salida) || hijo.exitCode !== null, 30000);
  estado.url = /en (http:\/\/127\.0\.0\.1:\d+)/.exec(estado.salida)?.[1];
  assert.ok(estado.url, `el CLI no arrancó: ${estado.err}`);
  estado.limpiar = async () => {
    if (hijo.exitCode === null && hijo.signalCode === null) { hijo.kill('SIGKILL'); await estado.salio; }
    for (const {pid} of estado.pids) if (vivo(pid)) { try { process.kill(pid, 'SIGKILL'); } catch { /* ya no está */ } }
    fs.rmSync(tmp, {recursive: true, force: true});
  };
  return estado;
}

function pedir(url, {metodo = 'GET', ruta = '/', cabeceras = {}, cuerpo, origen = url} = {}) {
  const u = new URL(url);
  const h = {...cabeceras};
  if (origen) h.origin = h.origin ?? origen;
  if (cuerpo !== undefined) h['content-type'] = h['content-type'] ?? 'application/json';
  return new Promise((resolve, reject) => {
    const r = http.request({host: u.hostname, port: u.port, method: metodo, path: ruta, headers: h}, (res) => {
      const t = []; res.on('data', (d) => t.push(d));
      res.on('end', () => { const buf = Buffer.concat(t); resolve({estado: res.statusCode, cabeceras: res.headers, buf, texto: buf.toString('utf8')}); });
    });
    r.on('error', reject);
    r.end(cuerpo === undefined ? undefined : (typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo)));
  });
}
const cambiar0 = (e, nombre) => pedir(e.url, {metodo: 'POST', ruta: '/api/cambiar', cuerpo: {nombre}});
const nombreActual = async (e) => JSON.parse((await pedir(e.url, {ruta: '/api/escenario', origen: null})).texto).nombre;

test('comprobarAcceso: mismas reglas de Host y Origin que el servidor', () => {
  const req = (host, origin, url = '/api/x') => ({headers: {host, ...(origin ? {origin} : {})}, url});
  assert.equal(comprobarAcceso(req('127.0.0.1:80'), 80), null);
  assert.equal(comprobarAcceso(req('localhost:80', 'http://localhost:80'), 80), null);
  assert.equal(comprobarAcceso(req('evil.com:80'), 80).estado, 403);
  assert.equal(comprobarAcceso(req('127.0.0.1:80', 'http://evil.com'), 80).estado, 403);
  assert.equal(comprobarAcceso(req('127.0.0.1:80', 'http://evil.com', '/'), 80), null, 'el Origin solo se mira en /api, /rp y /vanilla');
});

test('lanzador: servir, catálogo, cambiar, seguridad y fallos', {timeout: 240000}, async () => {
  const e = await lanzar();
  try {
    assert.equal(await nombreActual(e), 'base');
    const cat = JSON.parse((await pedir(e.url, {ruta: '/api/catalogo', origen: null})).texto);
    assert.equal(cat.actual, 'base');
    assert.ok(Array.isArray(cat.sinEscenario));
    assert.deepEqual(cat.escenarios.map((x) => x.nombre), ['base', 'importa', 'otro', 'roto']);
    assert.ok(cat.escenarios.find((x) => x.nombre === 'roto').error);
    assert.ok(cat.escenarios.find((x) => x.nombre === 'importa').error, 'el import roto sale con su error');
    assert.ok(!JSON.stringify(cat).includes(e.tmp), 'el catálogo no lleva rutas absolutas');
    assert.ok(!JSON.stringify(cat).includes(os.tmpdir()), 'ni el directorio temporal');
    const imp = await cambiar0(e, 'importa');
    assert.equal(imp.estado, 502);
    assert.ok(!imp.texto.includes(e.tmp), imp.texto);
    assert.equal(await nombreActual(e), 'base', 'un cambio fallido deja sirviendo al hijo anterior');
    const gz = await pedir(e.url, {ruta: '/api/ui', origen: null, cabeceras: {'accept-encoding': 'gzip'}});
    assert.equal(gz.estado, 200);
    assert.equal(gz.cabeceras['content-encoding'], 'gzip');
    assert.equal(gz.cabeceras['cache-control'], 'no-store');

    // Seguridad.
    const cambiar = (o) => pedir(e.url, {metodo: 'POST', ruta: '/api/cambiar', cuerpo: {nombre: 'otro'}, ...o});
    assert.equal((await cambiar({origen: null})).estado, 403, 'sin Origin');
    assert.equal((await cambiar({origen: 'http://evil.com'})).estado, 403, 'Origin ajeno');
    assert.equal((await cambiar({cabeceras: {host: 'evil.com'}})).estado, 403, 'Host ajeno');
    assert.equal((await cambiar({cabeceras: {'content-type': 'text/plain'}})).estado, 415);
    assert.equal((await pedir(e.url, {ruta: '/api/cambiar', origen: null})).estado, 405);
    const get405 = await pedir(e.url, {ruta: '/api/cambiar', origen: null});
    assert.equal(get405.cabeceras.allow, 'GET, POST');
    const post405 = await pedir(e.url, {metodo: 'POST', ruta: '/api/escenario'});
    assert.equal(post405.estado, 405);
    assert.equal(post405.cabeceras.allow, 'GET');
    assert.equal((await cambiar({cuerpo: {nombre: '../x'}})).estado, 404);
    assert.equal((await cambiar({cuerpo: {nombre: 'nada'}})).estado, 404);
    assert.equal((await cambiar({cuerpo: 'x'.repeat(2000)})).estado, 413);
    assert.equal((await cambiar({cuerpo: '{no es json'})).estado, 400);
    assert.equal(await nombreActual(e), 'base', 'los rechazos no cambian el escenario');

    // Cambio normal: el hijo anterior desaparece antes de responder.
    const vivos = e.pids.filter((p) => vivo(p.pid));
    assert.equal(vivos.length, 1, 'un solo hijo vivo');
    const antes = vivos[0].pid;
    const ok = await cambiar({});
    assert.equal(ok.estado, 200, ok.texto);
    assert.equal(await nombreActual(e), 'otro');
    assert.equal(vivo(antes), false, 'el hijo anterior terminó');
    assert.equal(JSON.parse((await pedir(e.url, {ruta: '/api/catalogo', origen: null})).texto).actual, 'otro');

    // Dos cambios simultáneos: uno 200 y otro 409.
    const dos = await Promise.all([cambiar({cuerpo: {nombre: 'base'}}), cambiar({cuerpo: {nombre: 'base'}})]);
    assert.deepEqual(dos.map((r) => r.estado).sort(), [200, 409]);
    assert.equal(await nombreActual(e), 'base');

    // Escenario que no carga: 502 con el motivo y el anterior sigue sirviendo.
    const roto = await cambiar({cuerpo: {nombre: 'roto'}});
    assert.equal(roto.estado, 502);
    assert.match(JSON.parse(roto.texto).error, /jugador|abrir|roto/);
    assert.ok(!roto.texto.includes(e.tmp));
    assert.equal(await nombreActual(e), 'base');

    // Hijo muerto: 502; cambiar al mismo nombre lo recupera.
    process.kill(e.pids.filter((p) => vivo(p.pid)).at(-1).pid, 'SIGKILL');
    await esperar(async () => (await pedir(e.url, {ruta: '/api/escenario', origen: null})).estado === 502);
    const muerto = await pedir(e.url, {ruta: '/api/escenario', origen: null});
    assert.equal(muerto.estado, 502);
    assert.ok(JSON.parse(muerto.texto).error);
    assert.equal((await cambiar({cuerpo: {nombre: 'base'}})).estado, 200);
    assert.equal(await nombreActual(e), 'base');

    // Relleno: escribe en el directorio de escenarios del lanzador y no sobrescribe.
    const rel = (cuerpo) => pedir(e.url, {metodo: 'POST', ruta: '/api/relleno', cuerpo});
    const r1 = await rel({addonId: 'venue', interfaceId: 'agenda'});
    assert.equal(r1.estado, 200, r1.texto);
    assert.deepEqual(JSON.parse(r1.texto), {nombre: 'venue_agenda_relleno'});
    assert.ok(fs.existsSync(path.join(e.tmp, 'venue_agenda_relleno.mjs')));
    assert.equal((await rel({addonId: 'venue', interfaceId: 'agenda'})).estado, 409);
    assert.equal((await rel({addonId: 'venue', interfaceId: 'no_existe'})).estado, 400);
    assert.equal((await rel({addonId: '../x', interfaceId: 'a'})).estado, 400);
    assert.equal((await pedir(e.url, {metodo: 'POST', ruta: '/api/relleno', cuerpo: {addonId: 'venue', interfaceId: 'agenda'}, origen: null})).estado, 403);
    assert.equal((await cambiar({cuerpo: {nombre: 'venue_agenda_relleno'}})).estado, 200);

    // SIGINT: sale y no queda ningún hijo.
    const todos = e.pids.map((p) => p.pid);
    e.hijo.kill('SIGINT');
    const fin = await e.salio;
    assert.equal(fin.c, 0);
    await esperar(() => todos.every((p) => !vivo(p)), 5000);
    assert.deepEqual(todos.filter(vivo), []);
  } finally { await e.limpiar(); }
});

test('lanzador: si el primer escenario no carga, el CLI sale con 1 y el motivo', {timeout: 60000}, async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sim-lanzador-'));
  try {
    fs.writeFileSync(path.join(tmp, 'roto.mjs'), "export default {nombre: 'roto'};\n");
    const hijo = spawn(process.execPath, [cli, 'roto', '--no-abrir', '--escenarios', tmp], {stdio: ['ignore', 'pipe', 'pipe'], env});
    let err = '';
    hijo.stderr.on('data', (d) => { err += d; });
    const fin = await new Promise((r) => hijo.once('exit', (c) => r(c)));
    assert.equal(fin, 1);
    assert.match(err, /roto/);
    assert.ok(!err.includes(tmp));
    const pid = /hijo (\d+) para/.exec(err)?.[1];
    if (pid) assert.equal(vivo(Number(pid)), false);
  } finally { fs.rmSync(tmp, {recursive: true, force: true}); }
});

test('un error del hijo con ruta del home no llega a la página con ruta ni usuario', {timeout: 60000}, async () => {
  const base = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'sim-home-')));
  const home = path.join(base, 'Nuñez_Ángel');
  fs.mkdirSync(home);
  const e = await lanzar({HOME: home});
  try {
    // Se escribe después de arrancar: el listado inicial no lo toca y el cambio sí lo carga (y falla con la ruta).
    fs.writeFileSync(path.join(e.tmp, 'ruta_home.mjs'), `throw new Error("ENOENT '" + process.env.HOME + "/Diseño/a.json'");\n`);
    const r = await pedir(e.url, {metodo: 'POST', ruta: '/api/cambiar', cuerpo: {nombre: 'ruta_home'}});
    assert.equal(r.estado, 502, r.texto);
    assert.match(JSON.parse(r.texto).error, /ENOENT/);
    assert.doesNotMatch(r.texto, /Nu.ez|Ángel|Diseño|\/tmp\//);
  } finally { await e.limpiar(); fs.rmSync(base, {recursive: true, force: true}); }
});
