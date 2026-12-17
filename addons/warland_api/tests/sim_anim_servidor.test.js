// Reproductor P2, Task 14: endpoints de recursos de animación del servidor del simulador (packs inventados en directorios temporales).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import http from 'node:http';
import zlib from 'node:zlib';
import {spawn, spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

const imp = (p) => import(pathToFileURL(path.resolve(p)).href);
const {crearServidor} = await imp('tools/simulador/servidor.mjs');
const {packCriatura} = await imp('tests/helpers/packs_prueba.mjs');
const {omitirSinFfmpeg} = await imp('tests/helpers/medios_prueba.mjs');

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'anim-srv-'));
const escObj = {nombre: 'prueba', descripcion: '', jugador: {nombre: 'P'}};

function hashDir(dir) {
  const h = crypto.createHash('sha256');
  const andar = (d) => {
    for (const e of fs.readdirSync(d, {withFileTypes: true}).sort((a, b) => a.name.localeCompare(b.name))) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) andar(p); else { const s = fs.statSync(p); h.update(`${path.relative(dir, p)}\0${s.size}\0${s.mtimeMs}\n`); }
    }
  };
  andar(dir);
  return h.digest('hex');
}

function pedir(url, {method = 'GET', headers} = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(url, {method, headers}, (res) => {
      const trozos = [];
      res.on('data', (c) => trozos.push(c));
      res.on('end', () => resolve({status: res.statusCode, headers: res.headers, cuerpo: Buffer.concat(trozos)}));
    });
    req.on('error', reject);
    req.end();
  });
}
function pedirCrudo(puerto, ruta) {
  return new Promise((resolve, reject) => {
    const req = http.request({host: '127.0.0.1', port: puerto, path: ruta, method: 'GET'}, (res) => { res.resume(); res.on('end', () => resolve(res.statusCode)); });
    req.on('error', reject);
    req.end();
  });
}
const json = (r) => JSON.parse(r.cuerpo.toString('utf8'));

async function conServidor(animacion, fn) {
  const srv = await crearServidor({escenario: escObj, puerto: 0, animacion});
  try { await fn(srv, Number(new URL(srv.url).port)); } finally { await srv.cerrar(); }
}

test('criaturas: lista agrupada por addon, criatura con paquete y 404 para un id inexistente', async () => {
  const pack = packCriatura(tmp(), {id: 'oso', addon: 'prueba', tga: true});
  await conServidor({packs: [pack], registro: false, cliente: null}, async (srv) => {
    const l = await pedir(`${srv.url}/api/animacion/criaturas`);
    assert.equal(l.status, 200);
    assert.equal(l.headers['cache-control'], 'no-store');
    const lista = json(l);
    assert.equal(lista.grupos[0].addon, 'prueba');
    assert.deepEqual(lista.grupos[0].criaturas.map((c) => c.id), ['prueba:oso', 'prueba:oso_arma']);
    assert.ok(Array.isArray(lista.avisos) && Array.isArray(lista.fuentes));
    assert.ok(!JSON.stringify(lista).includes(os.tmpdir()), 'sin rutas absolutas');

    const c = await pedir(`${srv.url}/api/animacion/criatura?id=${encodeURIComponent('prueba:oso')}&pack=${encodeURIComponent(lista.grupos[0].criaturas[0].pack)}`);
    assert.equal(c.status, 200);
    const p = json(c);
    assert.equal(p.id, 'prueba:oso');
    assert.ok(p.geometrias['geometry.prueba.oso']);
    assert.ok(p.texturas['textures/entity/prueba/oso']);

    const z = await pedir(`${srv.url}/api/animacion/criatura?id=prueba:oso`, {headers: {'Accept-Encoding': 'gzip'}});
    assert.equal(z.headers['content-encoding'], 'gzip');
    assert.equal(JSON.parse(zlib.gunzipSync(z.cuerpo).toString()).id, 'prueba:oso');

    const n = await pedir(`${srv.url}/api/animacion/criatura?id=prueba:nada`);
    assert.equal(n.status, 404);
    assert.equal(typeof json(n).error, 'string');
    assert.equal((await pedir(`${srv.url}/api/animacion/criatura`)).status, 404);
  });
});

test('textura: solo rutas del paquete, sin recorrido; un .tga sale como PNG', async () => {
  const pack = packCriatura(tmp(), {id: 'oso', addon: 'prueba', tga: true});
  await conServidor({packs: [pack], registro: false, cliente: null}, async (srv, puerto) => {
    const q = (ruta) => `${srv.url}/api/animacion/textura?id=prueba:oso&ruta=${encodeURIComponent(ruta)}`;
    const png = await pedir(q('textures/entity/prueba/oso'));
    assert.equal(png.status, 200);
    assert.equal(png.headers['content-type'], 'image/png');
    assert.equal(png.cuerpo.subarray(1, 4).toString('latin1'), 'PNG');
    const tga = await pedir(q('textures/entity/prueba/oso_tga'));
    assert.equal(tga.status, 200);
    assert.equal(tga.headers['content-type'], 'image/png');
    assert.equal(tga.cuerpo.subarray(1, 4).toString('latin1'), 'PNG');
    assert.equal(tga.headers['cache-control'], 'no-store');
    assert.equal((await pedir(q('textures/entity/otra/cosa'))).status, 404);
    assert.equal((await pedir(q('../../manifest'))).status, 404);
    assert.equal((await pedir(q('textures/../manifest'))).status, 404);
    assert.equal((await pedir(`${srv.url}/api/animacion/textura?id=prueba:oso&ruta=%2e%2e%2f%2e%2e%2fmanifest`)).status, 404);
    assert.equal(await pedirCrudo(puerto, '/api/animacion/textura?id=prueba:oso&ruta=..%2fmanifest.json'), 404);
    assert.equal((await pedir(`${srv.url}/api/animacion/textura?id=prueba:oso`)).status, 404);
  });
});

test('sonido solo de eventos: con `sonidos=` el paquete trae su duración y el endpoint sirve el .ogg', async () => {
  const pack = packCriatura(tmp(), {id: 'oso', addon: 'prueba'});
  const defs = path.join(pack, 'sounds/sound_definitions.json');
  const j = JSON.parse(fs.readFileSync(defs, 'utf8'));
  j.sound_definitions['prueba.oso.evento'] = {sounds: ['sounds/prueba/oso/golpe']};
  fs.writeFileSync(defs, JSON.stringify(j));
  const ogg = fs.readFileSync(path.join(pack, 'sounds/prueba/oso/golpe.ogg'));
  await conServidor({packs: [pack], registro: false, cliente: null}, async (srv) => {
    const sin = json(await pedir(`${srv.url}/api/animacion/criatura?id=prueba:oso`));
    assert.ok(!sin.sonidos['prueba.oso.evento']);
    assert.equal((await pedir(`${srv.url}/api/animacion/sonido?id=prueba:oso&sonido=prueba.oso.evento&n=0`)).status, 404);
    const con = json(await pedir(`${srv.url}/api/animacion/criatura?id=prueba:oso&sonidos=${encodeURIComponent('prueba.oso.evento,no.existe')}`));
    assert.ok(Math.abs(con.sonidos['prueba.oso.evento'].duraciones_s[0] - 0.5) < 0.01, JSON.stringify(con.sonidos));
    assert.ok(con.avisos.some((a) => a.includes('no.existe')));
    const r = await pedir(`${srv.url}/api/animacion/sonido?id=prueba:oso&sonido=prueba.oso.evento&n=0&sonidos=prueba.oso.evento`);
    assert.equal(r.status, 200);
    assert.deepEqual(r.cuerpo, ogg);
    assert.equal((await pedir(`${srv.url}/api/animacion/sonido?id=prueba:oso&sonido=prueba.oso.evento&n=0&sonidos=otro`)).status, 404);
  });
});

test('sonido: bytes exactos del .ogg y 404 para lo que no existe', async () => {
  const pack = packCriatura(tmp(), {id: 'oso', addon: 'prueba'});
  const ogg = fs.readFileSync(path.join(pack, 'sounds/prueba/oso/golpe.ogg'));
  await conServidor({packs: [pack], registro: false, cliente: null}, async (srv) => {
    const r = await pedir(`${srv.url}/api/animacion/sonido?id=prueba:oso&sonido=${encodeURIComponent('prueba.oso.golpe')}&n=0`);
    assert.equal(r.status, 200);
    assert.match(r.headers['content-type'], /audio\/ogg/);
    assert.deepEqual(r.cuerpo, ogg);
    assert.equal((await pedir(`${srv.url}/api/animacion/sonido?id=prueba:oso&sonido=prueba.oso.golpe&n=3`)).status, 404);
    assert.equal((await pedir(`${srv.url}/api/animacion/sonido?id=prueba:oso&sonido=otro&n=0`)).status, 404);
    assert.equal((await pedir(`${srv.url}/api/animacion/sonido?id=prueba:oso&sonido=prueba.oso.golpe&n=x`)).status, 404);
  });
});

test('escenarios de animación: lista con su contenido', async () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'uno.mjs'), "export default {nombre: 'uno', descripcion: 'Golpe', animacion: {criatura: {id: 'prueba:oso'}, hastaTick: 20, eventos: [{tick: 2, tipo: 'golpe'}]}};\n");
  await conServidor({packs: [], registro: false, cliente: null, escenarios: dir}, async (srv) => {
    const r = await pedir(`${srv.url}/api/animacion/escenarios`);
    assert.equal(r.status, 200);
    const e = json(r).escenarios;
    assert.deepEqual(e.map((x) => x.nombre), ['uno']);
    assert.equal(e[0].animacion.hastaTick, 20);
    assert.equal(e[0].animacion.eventos[0].tipo, 'golpe');
    assert.ok(!('capturas' in e[0].animacion) && !('fuentes' in e[0].animacion));
  });
});

test('escenarios de animación: calidad, luz y fondo llegan a la página cuando el archivo los trae', async () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'uno.mjs'), "export default {nombre: 'uno', animacion: {criatura: {id: 'prueba:oso'}, hastaTick: 20, calidad: 'juego', luz: 'noche', fondo: [1, 2, 3, 255]}};\n");
  fs.writeFileSync(path.join(dir, 'dos.mjs'), "export default {nombre: 'dos', animacion: {criatura: {id: 'prueba:oso'}, hastaTick: 20}};\n");
  await conServidor({packs: [], registro: false, cliente: null, escenarios: dir}, async (srv) => {
    const e = json(await pedir(`${srv.url}/api/animacion/escenarios`)).escenarios;
    const a = e.find((x) => x.nombre === 'uno').animacion;
    assert.deepEqual([a.calidad, a.luz, a.fondo], ['juego', 'noche', [1, 2, 3, 255]]);
    const b = e.find((x) => x.nombre === 'dos').animacion;
    assert.ok(!('calidad' in b) && !('luz' in b) && !('fondo' in b));
  });
});

test('acceso: Host y Origin ajenos 403, POST 405, sin fuentes la lista sale vacía con aviso, y no se escribe en los packs', async () => {
  const pack = packCriatura(tmp(), {id: 'oso', addon: 'prueba'});
  const antes = hashDir(pack);
  await conServidor({packs: [pack], registro: false, cliente: null}, async (srv, puerto) => {
    const u = `${srv.url}/api/animacion/criaturas`;
    assert.equal((await pedir(u, {headers: {Host: 'ejemplo.test'}})).status, 403);
    assert.equal((await pedir(u, {headers: {Origin: 'http://ejemplo.test'}})).status, 403);
    assert.equal((await pedir(u, {headers: {Origin: `http://127.0.0.1:${puerto}`}})).status, 200);
    for (const ruta of ['criaturas', 'criatura?id=prueba:oso', 'textura?id=prueba:oso&ruta=x', 'sonido?id=prueba:oso&sonido=x&n=0', 'escenarios']) {
      const r = await pedir(`${srv.url}/api/animacion/${ruta}`, {method: 'POST'});
      assert.equal(r.status, 405, ruta);
    }
    await pedir(`${srv.url}/api/animacion/criatura?id=prueba:oso`);
  });
  assert.equal(hashDir(pack), antes);
  await conServidor({packs: [], registro: false, cliente: null}, async (srv) => {
    const r = await pedir(`${srv.url}/api/animacion/criaturas`);
    assert.equal(r.status, 200);
    const l = json(r);
    assert.deepEqual(l.grupos, []);
    assert.ok(l.avisos.length >= 1);
  });
});

test('CLI + lanzador: --pack llega al hijo y /api/animacion/* pasa por el proxy; un directorio inexistente da código 1', async () => {
  const pack = packCriatura(tmp(), {id: 'oso', addon: 'prueba'});
  const dirEsc = tmp();
  fs.writeFileSync(path.join(dirEsc, 'base.mjs'), "export default {nombre: 'base', descripcion: 'minimo', jugador: {id: 'j', name: 'J'}, abrir() {}};\n");
  const cli = path.resolve('tools/simulador/cli.mjs');
  const malo = spawnSync(process.execPath, [cli, 'base', '--no-abrir', '--escenarios', dirEsc, '--pack', path.join(dirEsc, 'no_existe')], {encoding: 'utf8'});
  assert.equal(malo.status, 1);
  assert.match(malo.stderr, /no existe el directorio/);
  const hijo = spawn(process.execPath, [cli, 'base', '--no-abrir', '--puerto', '0', '--escenarios', dirEsc, '--pack', pack], {stdio: ['ignore', 'pipe', 'pipe']});
  let salida = '';
  let err = '';
  hijo.stdout.on('data', (d) => { salida += d; });
  hijo.stderr.on('data', (d) => { err += d; });
  try {
    for (let i = 0; i < 600 && !/Simulador de/.test(salida) && hijo.exitCode === null; i++) await new Promise((r) => setTimeout(r, 50));
    const url = /en (http:\/\/127\.0\.0\.1:\d+)/.exec(salida)?.[1];
    assert.ok(url, `el CLI no arrancó: ${err}`);
    const r = await pedir(`${url}/api/animacion/criaturas`);
    assert.equal(r.status, 200);
    const grupos = json(r).grupos;
    assert.ok(grupos.some((g) => g.criaturas.some((c) => c.id === 'prueba:oso')), JSON.stringify(grupos).slice(0, 300));
    const t = await pedir(`${url}/api/animacion/textura?id=prueba:oso&ruta=textures/entity/prueba/oso`);
    assert.equal(t.headers['content-type'], 'image/png');
  } finally {
    const pids = [...err.matchAll(/hijo (\d+) para/g)].map((m) => Number(m[1]));
    hijo.kill('SIGKILL');
    for (const pid of pids) { try { process.kill(pid, 'SIGKILL'); } catch { /* ya no está */ } }
  }
});

// ---- Plan 3, Task 13: POST /api/animacion/script ----
const {crearBpPrueba} = await imp('tests/helpers/bp_prueba.mjs');

const EFECTOS_SRV = `
import {world} from '@minecraft/server';
export function lanzar(e, p) { p.setPropertyOverrideForEntity(e, 'prueba:modo', 7); e.playAnimation('animation.prueba.oso.mover'); p.camera.setCamera('prueba:cerca', {easeOptions: {easeTime: 0.5, easeType: 'Linear'}}); }
export function sonar(p) { p.playSound('prueba.oso.golpe'); }
`;
function escenarioScript(bpDir, extra = {}) {
  return {
    nombre: 'sc',
    animacion: {
      criatura: {id: 'prueba:oso'},
      script: {
        origen: {pack: bpDir},
        mundo: {jugadores: [{id: 'j1', nombre: 'Ana', posicion: [0, 64, 0]}], entidades: [{id: 'e1', tipo: 'prueba:oso', posicion: [1, 64, 1], observada: true}]},
        acciones: [
          {tick: 0, tipo: 'llamada', modulo: 'efectos.js', funcion: 'lanzar', args: [{$entidad: 'e1'}, {$jugador: 'j1'}]},
          {tick: 1, tipo: 'llamada', modulo: 'efectos.js', funcion: 'sonar', args: [{$jugador: 'j1'}]},
        ],
        ticks: 20, observa: 'j1', ...extra,
      },
    },
  };
}
function fixtureScript(extraScript) {
  const d = tmp();
  const pack = packCriatura(path.join(d, 'pack'), {id: 'oso', addon: 'prueba'});
  const bp = crearBpPrueba({'scripts/main.js': '', 'scripts/efectos.js': EFECTOS_SRV});
  const dirEsc = path.join(d, 'esc');
  fs.mkdirSync(dirEsc);
  const escribir = (nombre, obj) => fs.writeFileSync(path.join(dirEsc, `${nombre}.mjs`), `export default ${JSON.stringify(obj)};\n`);
  escribir('sc', escenarioScript(bp.dir, extraScript));
  escribir('plano', {nombre: 'plano', animacion: {criatura: {id: 'prueba:oso'}, hastaTick: 10}});
  return {d, pack, bp, dirEsc, escribir, opciones: {packs: [pack, bp.dir], registro: false, cliente: null, escenarios: dirEsc}, limpiar: () => bp.limpiar()};
}
function enviar(srv, ruta, {cuerpo, headers = {}, crudo} = {}) {
  const puerto = new URL(srv.url).port;
  const texto = crudo ?? (cuerpo === undefined ? '' : JSON.stringify(cuerpo));
  return new Promise((resolve, reject) => {
    const req = http.request({host: '127.0.0.1', port: puerto, path: ruta, method: 'POST', headers: {Origin: srv.url, 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(texto), ...headers}}, (res) => {
      const t = [];
      res.on('data', (c) => t.push(c));
      res.on('end', () => resolve({status: res.statusCode, headers: res.headers, cuerpo: Buffer.concat(t)}));
    });
    req.on('error', reject);
    req.end(texto);
  });
}
const RUTA = '/api/animacion/script';

test('script: POST ejecuta el escenario con script y devuelve las marcas, sin rutas absolutas y con no-store', async () => {
  const f = fixtureScript();
  try {
    await conServidor(f.opciones, async (srv) => {
      const r = await enviar(srv, RUTA, {cuerpo: {escenario: 'sc'}});
      assert.equal(r.status, 200, r.cuerpo.toString());
      assert.equal(r.headers['cache-control'], 'no-store');
      const j = json(r);
      assert.deepEqual(j.errores, []);
      assert.deepEqual(j.marcas.map((m) => m.tipo), ['propiedad_override', 'animacion', 'camara', 'sonido']);
      assert.equal(j.entidadObservada, 'e1');
      assert.deepEqual(j.jugadores.map((x) => x.id), ['j1']);
      assert.equal(j.recortado, false);
      assert.equal(j.cache, false);
      const t = r.cuerpo.toString();
      assert.ok(!t.includes(os.tmpdir()) && !t.includes(f.bp.dir), 'sin rutas absolutas');
      assert.match(t, /"marcas"/);
    });
  } finally { f.limpiar(); }
});

test('script: la lista de escenarios marca los que traen script y no filtra el origen ni el bloque', async () => {
  const f = fixtureScript();
  try {
    await conServidor(f.opciones, async (srv) => {
      const r = json(await pedir(`${srv.url}/api/animacion/escenarios`));
      const sc = r.escenarios.find((e) => e.nombre === 'sc');
      const plano = r.escenarios.find((e) => e.nombre === 'plano');
      assert.equal(sc.conScript, true);
      assert.deepEqual(sc.script, {observa: ['j1'], ticks: 20, posicion_observada: [1, 64, 1]});
      assert.equal(typeof sc.origen, 'string');
      assert.ok(r.origenes.some((o) => o.id === sc.origen));
      assert.equal(plano.conScript, undefined);
      assert.ok(!('script' in sc.animacion));
      const t = JSON.stringify(r);
      assert.ok(!t.includes(os.tmpdir()) && !t.includes(f.bp.dir));
    });
  } finally { f.limpiar(); }
});

test('script: Origin obligatorio y propio (403), Content-Type JSON (415), método (405), cuerpo grande 413, JSON malo 400', async () => {
  const f = fixtureScript();
  try {
    await conServidor(f.opciones, async (srv, puerto) => {
      assert.equal((await enviar(srv, RUTA, {cuerpo: {escenario: 'sc'}, headers: {Origin: 'http://ejemplo.test'}})).status, 403);
      const sinOrigen = await new Promise((res, rej) => {
        const req = http.request({host: '127.0.0.1', port: puerto, path: RUTA, method: 'POST', headers: {'Content-Type': 'application/json'}}, (r) => { r.resume(); r.on('end', () => res(r.statusCode)); });
        req.on('error', rej); req.end('{"escenario":"sc"}');
      });
      assert.equal(sinOrigen, 403);
      assert.equal((await enviar(srv, RUTA, {cuerpo: {escenario: 'sc'}, headers: {Host: 'ejemplo.test'}})).status, 403);
      assert.equal((await enviar(srv, RUTA, {cuerpo: {escenario: 'sc'}, headers: {'Content-Type': 'text/plain'}})).status, 415);
      assert.equal((await enviar(srv, RUTA, {cuerpo: {escenario: 'sc'}, headers: {'Content-Type': 'application/x-www-form-urlencoded'}})).status, 415);
      assert.equal((await pedir(`${srv.url}${RUTA}`)).status, 405);
      assert.equal((await enviar(srv, RUTA, {crudo: '{no es json'})).status, 400);
      assert.equal((await enviar(srv, RUTA, {crudo: '[1]'})).status, 400);
      assert.equal((await enviar(srv, RUTA, {cuerpo: {escenario: 5}})).status, 400);
      assert.equal((await enviar(srv, RUTA, {cuerpo: {escenario: 'sc', relleno: 'x'.repeat(5000)}})).status, 413);
      assert.equal((await enviar(srv, '/api/animacion/escenarios', {cuerpo: {}})).status, 405, 'solo el endpoint del script admite POST');
      assert.equal((await enviar(srv, '/api/escenarios', {cuerpo: {}})).status, 405);
    });
  } finally { f.limpiar(); }
});

test('script: nombre fuera de la lista, con .., NUL, rutas o demasiado largo -> 404; escenario sin script -> 400', async () => {
  const f = fixtureScript();
  try {
    await conServidor(f.opciones, async (srv) => {
      for (const n of ['nada', '../sc', '..', 'sc/../sc', 'sc\0', '/etc/passwd', f.dirEsc, path.join(f.dirEsc, 'sc.mjs'), 'sc.mjs', 'x'.repeat(5000).slice(0, 1500), '_plantilla', '']) {
        const r = await enviar(srv, RUTA, {cuerpo: {escenario: n}});
        assert.equal(r.status, 404, JSON.stringify(n).slice(0, 60));
        assert.ok(!r.cuerpo.toString().includes(os.tmpdir()));
      }
      assert.equal((await enviar(srv, RUTA, {cuerpo: {}})).status, 400);
      const plano = await enviar(srv, RUTA, {cuerpo: {escenario: 'plano'}});
      assert.equal(plano.status, 400);
      assert.match(json(plano).error, /sin bloque|no tiene bloque/);
    });
  } finally { f.limpiar(); }
});

test('script: el servidor nunca importa lo que diga el cliente; el origen es un id de la lista y un origen ajeno no se ejecuta', async () => {
  const f = fixtureScript();
  const otro = crearBpPrueba({'scripts/main.js': '', 'scripts/efectos.js': EFECTOS_SRV});
  try {
    // El escenario apunta a un BP que NO está entre los packs del servidor.
    f.escribir('ajeno', {...escenarioScript(otro.dir), nombre: 'ajeno'});
    await conServidor(f.opciones, async (srv) => {
      const lista = json(await pedir(`${srv.url}/api/animacion/escenarios`));
      assert.equal(lista.escenarios.find((e) => e.nombre === 'ajeno').origen, null);
      const r = await enviar(srv, RUTA, {cuerpo: {escenario: 'ajeno'}});
      assert.equal(r.status, 400, r.cuerpo.toString());
      assert.match(json(r).error, /orígenes del servidor/);
      assert.ok(!r.cuerpo.toString().includes(otro.dir));
      // Ni una ruta, ni un objeto origen, ni un id inventado valen como `origen`.
      for (const o of [otro.dir, f.bp.dir, 'pack:99', 'pack:-1', '../x', 'addon:no_existe', 'mundo:x', {pack: otro.dir}, '']) {
        const q = await enviar(srv, RUTA, {cuerpo: {escenario: 'sc', origen: o}});
        assert.ok([400, 404].includes(q.status), `${JSON.stringify(o)} -> ${q.status}`);
        assert.equal(q.status === 200, false);
        assert.ok(!q.cuerpo.toString().includes('marcas'), `sin marcas para ${JSON.stringify(o)}`);
      }
      // Un id de la lista sí sirve y manda sobre lo que diga el archivo.
      const id = lista.origenes.find((x) => x.id !== lista.escenarios.find((e) => e.nombre === 'sc').origen);
      assert.ok(id, 'hay otro id en la lista');
      const ok = await enviar(srv, RUTA, {cuerpo: {escenario: 'ajeno', origen: lista.escenarios.find((e) => e.nombre === 'sc').origen}});
      assert.equal(ok.status, 200, ok.cuerpo.toString());
      assert.equal(json(ok).marcas.length, 4);
    });
    const codigo = fs.readFileSync(path.resolve('tools/simulador/animacion/servicio.mjs'), 'utf8');
    assert.ok(!/confiarOrigen\s*:\s*true/.test(codigo), 'el servicio no pasa confiarOrigen');
    assert.ok(!/body\.origen|cuerpo\.origen\b.*(import|resolve)/.test(codigo));
  } finally { f.limpiar(); otro.limpiar(); }
});

test('script: segundo POST sin cambios sale del caché; si cambia el archivo se vuelve a ejecutar; forzar recalcula', async () => {
  const f = fixtureScript();
  try {
    await conServidor(f.opciones, async (srv) => {
      const a = json(await enviar(srv, RUTA, {cuerpo: {escenario: 'sc'}}));
      assert.equal(a.cache, false);
      assert.equal(a.marcas.length, 4);
      const b = json(await enviar(srv, RUTA, {cuerpo: {escenario: 'sc'}}));
      assert.equal(b.cache, true);
      assert.deepEqual({...b, cache: undefined}, {...a, cache: undefined});
      const c = json(await enviar(srv, RUTA, {cuerpo: {escenario: 'sc', forzar: true}}));
      assert.equal(c.cache, false);
      // se quita la llamada a `sonar`: otro tamaño de archivo -> otra ejecución
      const esc = escenarioScript(f.bp.dir);
      esc.animacion.script.acciones = esc.animacion.script.acciones.slice(0, 1);
      f.escribir('sc', esc);
      const d = json(await enviar(srv, RUTA, {cuerpo: {escenario: 'sc'}}));
      assert.equal(d.cache, false);
      assert.equal(d.marcas.length, 3);
    });
  } finally { f.limpiar(); }
});

test('script: un script que falla vuelve con `errores` (200) y uno que no termina se corta por limite_ms; una a la vez (409)', async () => {
  const f = fixtureScript();
  const lento = crearBpPrueba({'scripts/main.js': '', 'scripts/efectos.js': 'export function lanzar() { for (;;) {} }'});
  try {
    const esc = escenarioScript(lento.dir, {limite_ms: 1500});
    esc.animacion.script.acciones = [{tick: 0, tipo: 'llamada', modulo: 'efectos.js', funcion: 'lanzar'}];
    f.escribir('lento', {...esc, nombre: 'lento'});
    f.escribir('roto', {...escenarioScript(f.bp.dir), nombre: 'roto', animacion: {...escenarioScript(f.bp.dir).animacion, script: {...escenarioScript(f.bp.dir).animacion.script, acciones: [{tick: 0, tipo: 'llamada', modulo: 'efectos.js', funcion: 'noexiste'}]}}});
    await conServidor({...f.opciones, packs: [f.pack, f.bp.dir, lento.dir]}, async (srv) => {
      const roto = await enviar(srv, RUTA, {cuerpo: {escenario: 'roto'}});
      assert.equal(roto.status, 200);
      assert.ok(json(roto).errores.length >= 1, roto.cuerpo.toString());
      assert.ok(!roto.cuerpo.toString().includes(os.tmpdir()));
      const t0 = Date.now();
      const [uno, dos] = await Promise.all([enviar(srv, RUTA, {cuerpo: {escenario: 'lento'}}), (async () => { await new Promise((r) => setTimeout(r, 300)); return enviar(srv, RUTA, {cuerpo: {escenario: 'sc'}}); })()]);
      assert.equal(dos.status, 409, dos.cuerpo.toString());
      assert.equal(uno.status, 200);
      assert.ok(json(uno).errores.some((e) => /no terminó|1500/.test(e)), uno.cuerpo.toString());
      assert.ok(Date.now() - t0 < 15000);
      // libre otra vez
      assert.equal((await enviar(srv, RUTA, {cuerpo: {escenario: 'sc'}})).status, 200);
    });
  } finally { f.limpiar(); lento.limpiar(); }
});

test('script: a través del lanzador el POST llega al servidor del hijo (Origin y Content-Type exigidos también allí)', async () => {
  const f = fixtureScript();
  const dirMenus = tmp();
  fs.writeFileSync(path.join(dirMenus, 'base.mjs'), "export default {nombre: 'base', descripcion: 'minimo', jugador: {id: 'j', name: 'J'}, abrir() {}};\n");
  const cli = path.resolve('tools/simulador/cli.mjs');
  const env = {...process.env, WARLAND_SIM_ANIM_FUENTES: JSON.stringify({packs: f.opciones.packs, registro: false, cliente: null, escenarios: f.dirEsc, dirVideos: path.join(f.d, 'videos')})};
  const hijo = spawn(process.execPath, [cli, 'base', '--no-abrir', '--puerto', '0', '--escenarios', dirMenus], {stdio: ['ignore', 'pipe', 'pipe'], env});
  let salida = '';
  let err = '';
  hijo.stdout.on('data', (d) => { salida += d; });
  hijo.stderr.on('data', (d) => { err += d; });
  const salio = new Promise((r) => hijo.once('exit', r));
  try {
    for (let i = 0; i < 600 && !/Simulador de/.test(salida) && hijo.exitCode === null; i++) await new Promise((r) => setTimeout(r, 50));
    const url = /en (http:\/\/127\.0\.0\.1:\d+)/.exec(salida)?.[1];
    assert.ok(url, `el CLI no arrancó: ${err}`);
    const srv = {url};
    assert.equal((await pedir(`${url}${RUTA}`)).status, 405);
    assert.equal((await enviar(srv, RUTA, {cuerpo: {escenario: 'sc'}, headers: {Origin: 'http://ejemplo.test'}})).status, 403);
    assert.equal((await enviar(srv, RUTA, {cuerpo: {escenario: 'sc'}, headers: {'Content-Type': 'text/plain'}})).status, 415);
    assert.equal((await enviar(srv, RUTA, {cuerpo: {escenario: '../sc'}})).status, 404);
    const r = await enviar(srv, RUTA, {cuerpo: {escenario: 'sc'}});
    assert.equal(r.status, 200, r.cuerpo.toString());
    assert.equal(json(r).marcas.length, 4);
    assert.equal(r.headers['cache-control'], 'no-store');
    assert.ok(!r.cuerpo.toString().includes(os.tmpdir()));
    // vídeo: mismas reglas en el proxy y en el hijo; la descarga GET llega al hijo sin Origin
    assert.equal((await enviar(srv, VIDEO, {cuerpo: {escenario: 'plano'}, headers: {Origin: 'http://ejemplo.test'}})).status, 403);
    assert.equal((await enviar(srv, VIDEO, {cuerpo: {escenario: 'plano', relleno: 'x'.repeat(3000)}})).status, 413);
    assert.equal((await enviar(srv, VIDEO, {cuerpo: {escenario: 'plano', calidad: 'ultra'}})).status, 400);
    assert.equal((await pedir(`${url}${VIDEO}?archivo=nada.mp4`)).status, 404);
    assert.equal((await pedir(`${url}${VIDEO}`, {method: 'PUT'})).headers.allow, 'GET, POST');
    if (!omitirSinFfmpeg()) { // exporta en el hijo y descarga el MP4 por el proxy genérico, sin Origin
      const x = await enviar(srv, VIDEO, {cuerpo: {escenario: 'plano'}});
      assert.equal(x.status, 200, x.cuerpo.toString());
      const d = await pedir(`${url}${VIDEO}?archivo=${json(x).archivo}`);
      assert.equal(d.status, 200);
      assert.equal(d.headers['content-type'], 'video/mp4');
      assert.ok(d.cuerpo.length > 0);
    }
  } finally {
    const pids = [...err.matchAll(/hijo (\d+) para/g)].map((m) => Number(m[1]));
    if (hijo.exitCode === null && hijo.signalCode === null) { hijo.kill('SIGKILL'); await salio; }
    for (const pid of pids) { try { process.kill(pid, 'SIGKILL'); } catch { /* ya no está */ } }
    fs.rmSync(dirMenus, {recursive: true, force: true});
    f.limpiar();
  }
});

// ---- POST /api/animacion/video y descarga ----
const VIDEO = '/api/animacion/video';
const conVideos = async (fn, extra = {}) => {
  const f = fixtureScript();
  const dirVideos = path.join(tmp(), 'videos');
  try { await conServidor({...f.opciones, dirVideos, ...extra}, (srv) => fn(srv, f, dirVideos)); } finally { f.limpiar(); }
};

test('vídeo: reglas como las del script (Origin, tipo, tamaño, listas, calidad y luz)', async () => {
  await conVideos(async (srv) => {
    const e = (cuerpo, headers) => enviar(srv, VIDEO, {cuerpo, headers}).then((r) => r.status);
    assert.equal(await e({escenario: 'plano'}, {Origin: 'http://ejemplo.test'}), 403);
    assert.equal(await e({escenario: 'plano'}, {'Content-Type': 'text/plain'}), 415);
    assert.equal((await enviar(srv, VIDEO, {cuerpo: {escenario: 'plano', relleno: 'x'.repeat(5000)}})).status, 413);
    assert.equal(await e({escenario: 'nada'}), 404);
    assert.equal(await e({escenario: '../plano'}), 404);
    assert.equal(await e({escenario: 'plano', origen: 'pack:99'}), 404);
    assert.equal(await e({escenario: 'plano', calidad: 'ultra'}), 400);
    assert.equal(await e({escenario: 'plano', luz: 'atardecer'}), 400);
    assert.equal((await pedir(`${srv.url}${VIDEO}`, {method: 'PUT'})).status, 405);
  });
});

test('vídeo: una criatura ausente da 422 sin rutas', async () => {
  const f = fixtureScript();
  f.escribir('fantasma', {nombre: 'fantasma', animacion: {criatura: {id: 'prueba:no_existe'}, hastaTick: 5}});
  try {
    await conServidor(f.opciones, async (srv) => {
      const r = await enviar(srv, VIDEO, {cuerpo: {escenario: 'fantasma'}});
      assert.equal(r.status, 422, r.cuerpo.toString());
      assert.ok(!r.cuerpo.toString().includes(os.tmpdir()));
    });
  } finally { f.limpiar(); }
});

test('vídeo: exporta, descarga sin Origin, no repite nombre y conserva solo los 10 más recientes', {skip: omitirSinFfmpeg(), timeout: 120_000}, async () => {
  await conVideos(async (srv, f, dirVideos) => {
    f.escribir('corto', {nombre: 'corto', animacion: {criatura: {id: 'prueba:oso'}, hastaTick: 2}}); // ~3 fotogramas: el perfil juego dibuja a 1024 px
    fs.mkdirSync(dirVideos, {recursive: true});
    for (let i = 0; i < 11; i++) {
      const base = path.join(dirVideos, `viejo_basica_${i}`);
      fs.writeFileSync(`${base}.mp4`, 'x'); fs.writeFileSync(`${base}.json`, '{}');
      fs.utimesSync(`${base}.mp4`, 1000 + i, 1000 + i);
    }
    const r1 = await enviar(srv, VIDEO, {cuerpo: {escenario: 'plano'}});
    assert.equal(r1.status, 200, r1.cuerpo.toString());
    const j1 = json(r1);
    assert.match(j1.archivo, /^plano_basica_\d{8}-\d{6}-\d{3}(_\d+)?\.mp4$/);
    assert.equal(j1.escenario, 'plano');
    assert.equal(j1.tam, 256, 'tam es el lado en píxeles');
    assert.ok(j1.bytes > 0 && j1.duracion_s > 0);
    assert.ok(!r1.cuerpo.toString().includes(os.tmpdir()));
    const d = await pedir(`${srv.url}${VIDEO}?archivo=${j1.archivo}`);
    assert.equal(d.status, 200);
    assert.equal(d.headers['content-type'], 'video/mp4');
    assert.ok(d.cuerpo.length > 0);
    const r2 = await enviar(srv, VIDEO, {cuerpo: {escenario: 'corto', calidad: 'juego', luz: 'noche'}});
    assert.equal(r2.status, 200, r2.cuerpo.toString());
    const j2 = json(r2);
    assert.notEqual(j2.archivo, j1.archivo);
    assert.equal(j2.calidad, 'juego');
    assert.equal(j2.tam, 1024);
    assert.equal(j2.luz, 'noche');
    const mp4 = fs.readdirSync(dirVideos).filter((n) => n.endsWith('.mp4'));
    assert.equal(mp4.length, 10);
    assert.ok(mp4.includes(j1.archivo) && mp4.includes(j2.archivo));
    assert.ok(!fs.existsSync(path.join(dirVideos, 'viejo_basica_0.json')), 'el .json del borrado también se va');
  });
});

test('vídeo: descarga con nombres manipulados o inexistentes da 404', async () => {
  await conVideos(async (srv, f, dirVideos) => {
    fs.mkdirSync(dirVideos, {recursive: true});
    fs.writeFileSync(path.join(dirVideos, 'x.json'), '{}');
    for (const a of ['../x.mp4', '/etc/passwd', 'x.json', 'noexiste.mp4', '..%2Fx.mp4', 'a/b.mp4']) {
      assert.equal((await pedir(`${srv.url}${VIDEO}?archivo=${a}`)).status, 404, a);
    }
    assert.equal((await pedir(`${srv.url}${VIDEO}`)).status, 404);
  });
});

test('vídeo: sin ffmpeg da 503 en español y el candado se libera; con un script en marcha da 409', async () => {
  const f = fixtureScript();
  const lento = crearBpPrueba({'scripts/main.js': '', 'scripts/efectos.js': 'export function lanzar() { for (;;) {} }'});
  const esc = escenarioScript(lento.dir, {limite_ms: 1500});
  esc.animacion.script.acciones = [{tick: 0, tipo: 'llamada', modulo: 'efectos.js', funcion: 'lanzar'}];
  f.escribir('lento', {...esc, nombre: 'lento'});
  const previo = process.env.WARLAND_FFMPEG;
  process.env.WARLAND_FFMPEG = path.join(tmp(), 'no_hay_ffmpeg');
  try {
    await conServidor({...f.opciones, packs: [f.pack, f.bp.dir, lento.dir], dirVideos: path.join(tmp(), 'v')}, async (srv) => {
      const [uno, dos] = await Promise.all([enviar(srv, RUTA, {cuerpo: {escenario: 'lento'}}), (async () => { await new Promise((r) => setTimeout(r, 300)); return enviar(srv, VIDEO, {cuerpo: {escenario: 'plano'}}); })()]);
      assert.equal(dos.status, 409, dos.cuerpo.toString());
      assert.match(json(dos).error, /otra ejecución en curso/);
      assert.equal(uno.status, 200);
      for (let i = 0; i < 2; i++) { // el fallo no deja el candado cogido
        const r = await enviar(srv, VIDEO, {cuerpo: {escenario: 'plano'}});
        assert.equal(r.status, 503, r.cuerpo.toString());
        assert.match(json(r).error, /ffmpeg no disponible/);
        assert.ok(!r.cuerpo.toString().includes(os.tmpdir()));
      }
    });
  } finally {
    if (previo === undefined) delete process.env.WARLAND_FFMPEG; else process.env.WARLAND_FFMPEG = previo;
    f.limpiar(); lento.limpiar();
  }
});

const hijosFfmpeg = () => spawnSync('pgrep', ['-P', String(process.pid), '-x', 'ffmpeg'], {encoding: 'utf8'}).stdout.split('\n').filter(Boolean);

test('vídeo: con una exportación en marcha el script recibe 409 y cerrar el servidor corta ffmpeg y libera el candado', {skip: omitirSinFfmpeg() || process.platform !== 'linux' && 'pgrep solo en Linux', timeout: 120_000}, async () => {
  const f = fixtureScript();
  f.escribir('largo', {nombre: 'largo', animacion: {criatura: {id: 'prueba:oso'}, hastaTick: 1200}}); // 60 s de clip: tarda en codificarse
  const srv = await crearServidor({escenario: escObj, puerto: 0, animacion: {...f.opciones, dirVideos: path.join(f.d, 'v')}});
  try {
    const exportacion = enviar(srv, VIDEO, {cuerpo: {escenario: 'largo'}}).then((r) => r.status, () => 'cortada');
    for (let i = 0; i < 400 && !hijosFfmpeg().length; i++) await new Promise((r) => setTimeout(r, 50));
    assert.ok(hijosFfmpeg().length >= 1, 'ffmpeg debería estar en marcha');
    assert.equal((await enviar(srv, RUTA, {cuerpo: {escenario: 'sc'}})).status, 409);
    await srv.cerrar();
    await Promise.race([exportacion, new Promise((_, rj) => setTimeout(() => rj(new Error('la exportación no terminó al cerrar')), 10000))]);
    for (let i = 0; i < 100 && hijosFfmpeg().length; i++) await new Promise((r) => setTimeout(r, 50));
    assert.deepEqual(hijosFfmpeg(), [], 'no queda ningún ffmpeg');
    assert.deepEqual(fs.readdirSync(path.join(f.d, 'v')).filter((n) => n.endsWith('.mp4')), [], 'no queda un MP4 a medias');
  } finally { await srv.cerrar(); f.limpiar(); }
});

// ---- carpeta de vídeos: endurecimiento ----
test('vídeo: una carpeta que es un enlace se rechaza (503 en el POST, 404 en el GET) y no se escribe', async () => {
  const f = fixtureScript();
  const real = tmp();
  const enlace = path.join(tmp(), 'videos');
  fs.symlinkSync(real, enlace);
  try {
    await conServidor({...f.opciones, dirVideos: enlace}, async (srv) => {
      const r = await enviar(srv, VIDEO, {cuerpo: {escenario: 'plano'}});
      assert.equal(r.status, 503, r.cuerpo.toString());
      assert.match(json(r).error, /carpeta de vídeos no es segura/);
      assert.ok(!r.cuerpo.toString().includes(os.tmpdir()));
      fs.writeFileSync(path.join(real, 'x.mp4'), 'x');
      assert.equal((await pedir(`${srv.url}${VIDEO}?archivo=x.mp4`)).status, 404);
      assert.deepEqual(fs.readdirSync(real), ['x.mp4']);
    });
  } finally { f.limpiar(); }
});

test('vídeo: un archivo de la carpeta que es un enlace a otro sitio da 404 al descargar', async () => {
  await conVideos(async (srv, f, dirVideos) => {
    fs.mkdirSync(dirVideos, {recursive: true, mode: 0o700});
    const fuera = path.join(tmp(), 'secreto.mp4');
    fs.writeFileSync(fuera, 'secreto');
    fs.symlinkSync(fuera, path.join(dirVideos, 'enlace.mp4'));
    fs.writeFileSync(path.join(dirVideos, 'real.mp4'), 'ok');
    assert.equal((await pedir(`${srv.url}${VIDEO}?archivo=enlace.mp4`)).status, 404);
    assert.equal((await pedir(`${srv.url}${VIDEO}?archivo=real.mp4`)).status, 200);
  });
});

test('vídeo: el POST crea la carpeta con modo 0700, pasa el cliente vanilla del servidor y la poda tolera archivos que desaparecen', {skip: process.platform === 'win32' && 'sin modos POSIX'}, async () => {
  const {crearServicioAnimacion} = await imp('tools/simulador/animacion/servicio.mjs');
  const f = fixtureScript();
  const dirVideos = path.join(tmp(), 'videos');
  const clienteFalso = {disponible: false, marca: 'del-servidor'};
  let recibido;
  const generador = async (o) => { recibido = o; fs.writeFileSync(o.salida, 'mp4'); return {archivo: o.salida, meta: {video: {duracion_s: 1, ancho: 256}, calidad: {}, avisos: [], supuestos: []}}; };
  const servicio = crearServicioAnimacion({animacion: {...f.opciones, dirVideos}, clienteVanilla: () => clienteFalso, generador});
  const servidor = http.createServer((req, res) => {
    servicio.manejar(req.url.split('?')[0], new URL(req.url, 'http://127.0.0.1'), req, res, (rs, st, tipo, cuerpo) => { rs.writeHead(st, {'Content-Type': tipo}); rs.end(cuerpo); });
  });
  await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
  const srv = {url: `http://127.0.0.1:${servidor.address().port}`};
  // 12 vídeos viejos para que la poda borre; uno de ellos será un enlace roto al que `statSync` falla (ENOENT)
  fs.mkdirSync(dirVideos, {recursive: true});
  for (let i = 0; i < 12; i++) fs.writeFileSync(path.join(dirVideos, `v_${i}.mp4`), 'x');
  fs.symlinkSync(path.join(dirVideos, 'no_existe'), path.join(dirVideos, 'roto.mp4'));
  try {
    const r = await enviar(srv, VIDEO, {cuerpo: {escenario: 'plano'}});
    assert.equal(r.status, 200, r.cuerpo.toString());
    assert.equal(recibido.clienteVanilla, clienteFalso);
  } finally { servicio.cerrar(); servidor.close(); f.limpiar(); }
});

test('vídeo: la carpeta por defecto es por usuario y se crea con modo 0700', {skip: process.platform === 'win32' && 'sin modos POSIX'}, async () => {
  const dir = path.join(tmp(), 'v');
  const f = fixtureScript();
  try {
    await conServidor({...f.opciones, dirVideos: dir}, async (srv) => {
      await enviar(srv, VIDEO, {cuerpo: {escenario: 'plano', calidad: 'nula'}}); // 400 antes de crear nada
      assert.ok(!fs.existsSync(dir));
      await enviar(srv, VIDEO, {cuerpo: {escenario: 'plano'}}).catch(() => {});
      assert.equal(fs.statSync(dir).mode & 0o777, 0o700);
    });
  } finally { f.limpiar(); }
  const fuente = fs.readFileSync('tools/simulador/animacion/servicio.mjs', 'utf8');
  assert.match(fuente, /warland-simulador-videos-\$\{process\.getuid\?\.\(\) \?\? 'u'\}/);
});
