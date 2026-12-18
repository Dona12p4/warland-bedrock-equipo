// Proyecto 5d, T2: progreso y cancelación de la exportación de vídeo (servicio, servidor y lanzador; generador falso, sin ffmpeg).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import {spawn} from 'node:child_process';
import {pathToFileURL} from 'node:url';

const imp = (p) => import(pathToFileURL(path.resolve(p)).href);
const {crearServidor} = await imp('tools/simulador/servidor.mjs');
const {crearServicioAnimacion} = await imp('tools/simulador/animacion/servicio.mjs');
const {ErrorFfmpeg} = await imp('tools/simulador/animacion/ffmpeg.mjs');
const {packCriatura} = await imp('tests/helpers/packs_prueba.mjs');

const VIDEO = '/api/animacion/video';
const PROGRESO = '/api/animacion/video/progreso';
const CANCELAR = '/api/animacion/video/cancelar';
const raices = [];
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'vid-prog-')); raices.push(d); return d; };
test.after(() => { for (const d of raices) fs.rmSync(d, {recursive: true, force: true}); });

function fixture() {
  const d = tmp();
  const pack = packCriatura(path.join(d, 'pack'), {id: 'oso', addon: 'prueba'});
  const dirEsc = path.join(d, 'esc');
  fs.mkdirSync(dirEsc);
  const base = {criatura: {id: 'prueba:oso'}, hastaTick: 10};
  fs.writeFileSync(path.join(dirEsc, 'plano.mjs'), `export default ${JSON.stringify({nombre: 'plano', animacion: base})};\n`);
  // Se queda esperando la puerta al cargarse (tras `ocupado = true`).
  fs.writeFileSync(path.join(dirEsc, 'retenido.mjs'), `await globalThis.__puertaWl;\nexport default ${JSON.stringify({nombre: 'retenido', animacion: base})};\n`);
  fs.writeFileSync(path.join(dirEsc, 'rompe.mjs'), 'await globalThis.__puertaWl;\nthrow new Error("falla al cargar");\n');
  return {opciones: {packs: [pack], registro: false, cliente: null, escenarios: dirEsc, dirVideos: path.join(d, 'videos')}};
}
const puerta = () => { let abrir; const p = new Promise((r) => { abrir = r; }); return {p, abrir}; };
const esperar = async (cond, ms = 10000) => { for (let t = 0; t < ms / 20 && !(await cond()); t++) await new Promise((r) => setTimeout(r, 20)); assert.ok(await cond(), 'condición no cumplida a tiempo'); };

function pedir(srv, ruta, {metodo = 'GET', cuerpo, crudo, headers = {}} = {}) {
  const u = new URL(srv.url);
  const texto = crudo ?? (cuerpo === undefined ? '' : JSON.stringify(cuerpo));
  const h = metodo === 'GET' ? headers : {Origin: srv.url, 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(texto), ...headers};
  if (h.Origin === null) delete h.Origin; // Origin: null = sin cabecera
  return new Promise((resolve, reject) => {
    const req = http.request({host: u.hostname, port: u.port, path: ruta, method: metodo, headers: h}, (res) => {
      const t = [];
      res.on('data', (c) => t.push(c));
      res.on('end', () => { const buf = Buffer.concat(t).toString('utf8'); let json; try { json = JSON.parse(buf); } catch { /* texto plano */ } resolve({status: res.statusCode, headers: res.headers, texto: buf, json}); });
    });
    req.on('error', reject);
    req.end(metodo === 'GET' ? undefined : texto);
  });
}

/** Servicio con un generador falso controlado por puertas, tras un http.Server mínimo (lo que hace `servidor.mjs` con `manejar`). */
async function conServicio(generador, fn) {
  const f = fixture();
  const servicio = crearServicioAnimacion({animacion: f.opciones, clienteVanilla: () => ({disponible: false}), generador});
  const servidor = http.createServer((req, res) => {
    servicio.manejar(req.url.split('?')[0], new URL(req.url, 'http://127.0.0.1'), req, res, (rs, st, tipo, cuerpo, extra = {}) => { rs.writeHead(st, {'Content-Type': tipo, ...extra}); rs.end(cuerpo); });
  });
  await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
  const srv = {url: `http://127.0.0.1:${servidor.address().port}`};
  try { await fn(srv, f); } finally { globalThis.__puertaWl = undefined; servicio.cerrar(); servidor.close(); }
}
const meta = {video: {duracion_s: 1, ancho: 256}, calidad: {}, avisos: [], supuestos: []};

function generadorControlado() {
  const g = {p0: puerta(), p1: puerta(), p2: puerta(), entro: puerta(), llamadas: 0};
  g.generador = async (o) => {
    g.llamadas++;
    g.entro.abrir();
    await g.p0.p;
    o.alProgreso({fase: 'audio', hechos: 1, total: 4});
    await g.p1.p;
    o.alProgreso({fase: 'codificacion', hechos: 2, total: 10});
    await g.p2.p;
    if (o.signal.aborted) throw new ErrorFfmpeg('vídeo: cancelado');
    fs.writeFileSync(o.salida, 'mp4');
    return {archivo: o.salida, meta};
  };
  return g;
}

test('progreso sin exportación: inactivo con todo nulo', async () => {
  await conServicio(async () => { throw new Error('no debe llamarse'); }, async (srv) => {
    const r = await pedir(srv, PROGRESO);
    assert.equal(r.status, 200);
    assert.deepEqual(r.json, {activo: false, fase: null, hechos: null, total: null, escenario: null, calidad: null, desde_ms: null});
  });
});

test('progreso: simulación indeterminada y contadores crecientes; al acabar vuelve a inactivo y otra exportación va', async () => {
  const g = generadorControlado();
  await conServicio(g.generador, async (srv) => {
    const exp = pedir(srv, VIDEO, {metodo: 'POST', cuerpo: {escenario: 'plano'}});
    await g.entro.p;
    const a = (await pedir(srv, PROGRESO)).json;
    assert.deepEqual({...a, desde_ms: undefined}, {activo: true, fase: 'simulacion', hechos: null, total: null, escenario: 'plano', calidad: 'basica', desde_ms: undefined});
    assert.ok(a.desde_ms >= 0);
    g.p0.abrir();
    await esperar(async () => (await pedir(srv, PROGRESO)).json.fase === 'audio');
    assert.deepEqual(Object.fromEntries(['hechos', 'total'].map((k) => [k, null])), {hechos: null, total: null});
    const b = (await pedir(srv, PROGRESO)).json;
    assert.equal(b.hechos, 1);
    assert.equal(b.total, 4);
    g.p1.abrir();
    await esperar(async () => (await pedir(srv, PROGRESO)).json.fase === 'codificacion');
    const c = (await pedir(srv, PROGRESO)).json;
    assert.ok(c.hechos > b.hechos || c.fase !== b.fase);
    assert.equal(c.hechos, 2);
    assert.equal(c.total, 10);
    g.p2.abrir();
    assert.equal((await exp).status, 200);
    assert.equal((await pedir(srv, PROGRESO)).json.activo, false);
  });
});

test('cancelar: 200 {cancelado: true}, la exportación da 410 y el estado y ocupado quedan libres', async () => {
  const g = generadorControlado();
  await conServicio(g.generador, async (srv) => {
    const exp = pedir(srv, VIDEO, {metodo: 'POST', cuerpo: {escenario: 'plano'}});
    await g.entro.p;
    const c = await pedir(srv, CANCELAR, {metodo: 'POST', cuerpo: {}});
    assert.equal(c.status, 200);
    assert.deepEqual(c.json, {cancelado: true});
    g.p0.abrir(); g.p1.abrir(); g.p2.abrir();
    const r = await exp;
    assert.equal(r.status, 410);
    assert.deepEqual(r.json, {error: 'exportación cancelada'});
    assert.equal((await pedir(srv, PROGRESO)).json.activo, false);
    const otra = await pedir(srv, VIDEO, {metodo: 'POST', cuerpo: {escenario: 'plano'}});
    assert.equal(otra.status, 200, otra.texto);
  });
});

test('409 intacto: una segunda exportación no toca el estado de la primera ni su cancelación', async () => {
  const g = generadorControlado();
  await conServicio(g.generador, async (srv) => {
    const exp = pedir(srv, VIDEO, {metodo: 'POST', cuerpo: {escenario: 'plano'}});
    await g.entro.p;
    g.p0.abrir();
    await esperar(async () => (await pedir(srv, PROGRESO)).json.fase === 'audio');
    assert.equal((await pedir(srv, VIDEO, {metodo: 'POST', cuerpo: {escenario: 'plano', calidad: 'juego'}})).status, 409);
    const p = (await pedir(srv, PROGRESO)).json;
    assert.equal(p.calidad, 'basica');
    assert.equal(p.fase, 'audio');
    assert.equal((await pedir(srv, CANCELAR, {metodo: 'POST', cuerpo: {}})).status, 200);
    g.p1.abrir(); g.p2.abrir();
    assert.equal((await exp).status, 410);
  });
});

test('cancelar da 404 sin exportación y con un script en curso', async () => {
  await conServicio(async () => { throw new Error('no'); }, async (srv) => {
    assert.equal((await pedir(srv, CANCELAR, {metodo: 'POST', cuerpo: {}})).status, 404);
    const puertaEsc = puerta();
    globalThis.__puertaWl = puertaEsc.p;
    const script = pedir(srv, '/api/animacion/script', {metodo: 'POST', cuerpo: {escenario: 'retenido'}});
    await new Promise((r) => setTimeout(r, 150)); // el servicio ya está retenido cargando el escenario
    assert.equal((await pedir(srv, CANCELAR, {metodo: 'POST', cuerpo: {}})).status, 404);
    puertaEsc.abrir();
    await script;
  });
});

test('cancelar temprano (retenido cargando el escenario) vale: 410 y el generador no se llama', async () => {
  const g = generadorControlado();
  await conServicio(g.generador, async (srv) => {
    const puertaEsc = puerta();
    globalThis.__puertaWl = puertaEsc.p;
    const exp = pedir(srv, VIDEO, {metodo: 'POST', cuerpo: {escenario: 'retenido'}});
    await esperar(async () => (await pedir(srv, PROGRESO)).json.activo);
    assert.equal((await pedir(srv, CANCELAR, {metodo: 'POST', cuerpo: {}})).status, 200);
    puertaEsc.abrir();
    // si faltara el chequeo tras ejecutarAnimacion, el generador falso se llamaría y esperaría sus puertas: se corta con un temporizador
    const r = await Promise.race([exp, new Promise((ok) => setTimeout(() => ok('colgado'), 3000))]);
    g.p0.abrir(); g.p1.abrir(); g.p2.abrir();
    assert.equal(g.llamadas, 0, 'el generador no debe llamarse');
    assert.equal(r.status, 410);
  });
});

test('cancelada: un fallo posterior (carga del escenario) también responde 410', async () => {
  await conServicio(async () => { throw new Error('no'); }, async (srv) => {
    const puertaEsc = puerta();
    globalThis.__puertaWl = puertaEsc.p;
    const exp = pedir(srv, VIDEO, {metodo: 'POST', cuerpo: {escenario: 'rompe'}});
    await esperar(async () => (await pedir(srv, PROGRESO)).json.activo);
    assert.equal((await pedir(srv, CANCELAR, {metodo: 'POST', cuerpo: {}})).status, 200);
    puertaEsc.abrir();
    const r = await exp;
    assert.equal(r.status, 410, r.texto);
    assert.deepEqual(r.json, {error: 'exportación cancelada'});
  });
});

test('sin cancelar, el mismo fallo de carga sigue siendo 500', async () => {
  await conServicio(async () => { throw new Error('no'); }, async (srv) => {
    globalThis.__puertaWl = Promise.resolve();
    assert.equal((await pedir(srv, VIDEO, {metodo: 'POST', cuerpo: {escenario: 'rompe'}})).status, 500);
  });
});

test('cancelar conserva Origin propio, Content-Type, objeto JSON y tamaño; método ≠ POST da 405 Allow: POST', async () => {
  const g = generadorControlado();
  await conServicio(g.generador, async (srv) => {
    assert.equal((await pedir(srv, CANCELAR, {metodo: 'POST', cuerpo: {}, headers: {Origin: 'http://ejemplo.test'}})).status, 403);
    assert.equal((await pedir(srv, CANCELAR, {metodo: 'POST', cuerpo: {}, headers: {Host: 'ejemplo.test'}})).status, 403);
    assert.equal((await pedir(srv, CANCELAR, {metodo: 'POST', cuerpo: {}, headers: {'Content-Type': 'text/plain'}})).status, 415);
    const arr = await pedir(srv, CANCELAR, {metodo: 'POST', crudo: '[]'});
    assert.equal(arr.status, 400);
    assert.deepEqual(arr.json, {error: 'se esperaba un objeto JSON'});
    assert.match((await pedir(srv, VIDEO, {metodo: 'POST', crudo: '[]'})).json.error, /\{escenario, origen\?\}/);
    assert.equal((await pedir(srv, CANCELAR, {metodo: 'POST', crudo: '{no'})).status, 400);
    assert.equal((await pedir(srv, CANCELAR, {metodo: 'POST', cuerpo: {relleno: 'x'.repeat(5000)}})).status, 413);
    for (const metodo of ['GET', 'PUT']) {
      const r = await pedir(srv, CANCELAR, {metodo});
      assert.equal(r.status, 405);
      assert.equal(r.headers.allow, 'POST');
    }
    const p = await pedir(srv, PROGRESO, {metodo: 'POST', cuerpo: {}});
    assert.equal(p.status, 405);
    assert.equal(p.headers.allow, 'GET');
  });
});

test('servidor real: acepta las dos rutas (POST cancelar no da el 405 de la lista; POST progreso sí)', async () => {
  const f = fixture();
  const srv = await crearServidor({escenario: {nombre: 'prueba', descripcion: '', jugador: {nombre: 'P'}}, puerto: 0, animacion: f.opciones});
  try {
    const c = await pedir(srv, CANCELAR, {metodo: 'POST', cuerpo: {}});
    assert.equal(c.status, 404);
    assert.match(c.texto, /no hay exportación/);
    const g = await pedir(srv, PROGRESO);
    assert.equal(g.status, 200);
    assert.equal(g.json.activo, false);
    const p = await pedir(srv, PROGRESO, {metodo: 'POST', cuerpo: {}});
    assert.equal(p.status, 405);
    assert.equal(p.headers.allow, 'GET');
    const put = await pedir(srv, CANCELAR, {metodo: 'PUT', cuerpo: {}});
    assert.equal(put.status, 405);
    assert.equal(put.headers.allow, 'POST');
  } finally { await srv.cerrar(); }
});

test('lanzador: progreso atraviesa el proxy y cancelar llega al hijo con los mismos controles (403/415/413)', {timeout: 120000}, async () => {
  const cli = path.resolve('tools/simulador/cli.mjs');
  const d = tmp();
  fs.writeFileSync(path.join(d, 'base.mjs'), "export default {nombre: 'base', descripcion: 'minimo', jugador: {id: 'j', name: 'J'}, abrir() {}};\n");
  const OVERRIDES = {exp: 'tests/fixtures/rps/experiencias', venue: 'tests/fixtures/rps/venue', cajero: 'tests/fixtures/rps/cajero', warland_ui: 'tests/fixtures/rps/warland_ui'};
  const hijo = spawn(process.execPath, [cli, 'base', '--no-abrir', '--puerto', '0', '--escenarios', d], {stdio: ['ignore', 'pipe', 'pipe'], env: {...process.env, WARLAND_SIM_RP_OVERRIDES: JSON.stringify(OVERRIDES)}});
  let salida = '';
  let err = '';
  const pids = [];
  hijo.stdout.on('data', (x) => { salida += x; });
  hijo.stderr.on('data', (x) => { err += x; for (const m of err.matchAll(/hijo (\d+) para/g)) if (!pids.includes(Number(m[1]))) pids.push(Number(m[1])); });
  const salio = new Promise((r) => hijo.once('exit', r));
  try {
    await esperar(() => /Simulador de/.test(salida) || hijo.exitCode !== null, 60000);
    const url = /en (http:\/\/127\.0\.0\.1:\d+)/.exec(salida)?.[1];
    assert.ok(url, `el CLI no arrancó: ${err}`);
    const srv = {url};
    const g = await pedir(srv, PROGRESO);
    assert.equal(g.status, 200);
    assert.equal(g.json.activo, false);
    assert.equal((await pedir(srv, CANCELAR, {metodo: 'POST', cuerpo: {}})).status, 404, 'llegó al hijo');
    const sinOrigin = await pedir(srv, CANCELAR, {metodo: 'POST', cuerpo: {}, headers: {Origin: null}});
    assert.equal(sinOrigin.status, 403);
    assert.equal(sinOrigin.texto, 'Origin requerido\n', 'lo responde el lanzador (texto plano), no el hijo (JSON)');
    const ajeno = await pedir(srv, CANCELAR, {metodo: 'POST', cuerpo: {}, headers: {Origin: 'http://ejemplo.test'}});
    assert.equal(ajeno.status, 403);
    assert.equal(ajeno.texto, 'Origin no permitido\n');
    assert.equal((await pedir(srv, CANCELAR, {metodo: 'POST', cuerpo: {}, headers: {'Content-Type': 'text/plain'}})).status, 415);
    const grande = await pedir(srv, CANCELAR, {metodo: 'POST', cuerpo: {relleno: 'x'.repeat(3000)}});
    assert.equal(grande.status, 413);
    assert.equal(grande.texto, 'Cuerpo demasiado grande\n', 'lo responde el lanzador (texto plano), no el hijo (JSON)');
  } finally {
    if (hijo.exitCode === null && hijo.signalCode === null) { hijo.kill('SIGKILL'); await salio; }
    for (const pid of pids) { try { process.kill(pid, 'SIGKILL'); } catch { /* ya no está */ } }
  }
});
