// Sonido en menús, T2: rutas sonido_ui del servidor del simulador y lectura vanilla con contención (solo datos inventados).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import http from 'node:http';
import zlib from 'node:zlib';
import {pathToFileURL} from 'node:url';

const imp = (p) => import(pathToFileURL(path.resolve(p)).href);
const {crearServidor} = await imp('tools/simulador/servidor.mjs');
const {packCriatura} = await imp('tests/helpers/packs_prueba.mjs');
const {leerArchivoVanilla, existeArchivoVanilla, localizarCliente} = await imp('tools/simulador/render/cliente_vanilla.mjs');

const FIX_RP = 'tests/fixtures/sim/regresion/sonidos/rp';
const creados = [];
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'sonido-srv-')); creados.push(d); return d; };
test.after(() => { for (const d of creados) fs.rmSync(d, {recursive: true, force: true}); });
const escenarioDe = (rpPath) => ({nombre: 'sonidos', descripcion: '', jugador: {nombre: 'P'}, rutas: {consumidores: [{addonId: 'regr', contractVersion: 1, rpPath, interfaces: [{interfaceId: 'sonidos', design: {kind: 'namespace', control: 'regr_sonidos.principal'}}]}]}});
const ESC = escenarioDe(FIX_RP);
const OGG = fs.readFileSync(path.join(FIX_RP, 'sounds/regr/pulsar.ogg'));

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
const json = (r) => JSON.parse(r.cuerpo.toString('utf8'));

async function conServidor(fn, {escenario = ESC, animacion = {registro: false, cliente: null}, router} = {}) {
  const srv = await crearServidor({escenario, puerto: 0, animacion, cliente: {disponible: false}, ...(router ? {router} : {})});
  try { await fn(srv.url.replace(/\/$/, '')); } finally { await srv.cerrar(); }
}
const ui = (base, id) => pedir(`${base}/api/animacion/sonido_ui?id=${id}`);
const arch = (base, q) => pedir(`${base}/api/animacion/sonido_ui/archivo?${q}`);

// Pack temporal: `defs` = sound_definitions; `archivos` = {ruta relativa: bytes}.
function packTemporal(defs, archivos) {
  const raiz = tmp();
  fs.mkdirSync(path.join(raiz, 'sounds'), {recursive: true});
  fs.writeFileSync(path.join(raiz, 'sounds/sound_definitions.json'), JSON.stringify({format_version: '1.14.0', sound_definitions: defs}));
  for (const [r, b] of Object.entries(archivos)) { fs.mkdirSync(path.dirname(path.join(raiz, r)), {recursive: true}); fs.writeFileSync(path.join(raiz, r), b); }
  return raiz;
}

test('sonido_ui: resolución, motivos y avisos de los ids del fixture', async () => {
  await conServidor(async (base) => {
    const pulsar = await ui(base, 'regr.pulsar');
    assert.equal(pulsar.status, 200);
    assert.match(pulsar.headers['content-type'], /^application\/json; charset=utf-8/);
    assert.equal(pulsar.headers['x-content-type-options'], 'nosniff');
    const p = json(pulsar);
    assert.equal(p.ok, true);
    assert.equal(p.motivo, undefined);
    assert.equal(p.aviso, undefined);
    assert.equal(p.archivos.length, 1);
    const v = json(await ui(base, 'regr.variado'));
    assert.deepEqual(v.archivos.map((a) => a.peso), [3, 1]);
    const grave = json(await ui(base, 'regr.grave'));
    assert.deepEqual([grave.ok, grave.motivo, grave.archivos], [false, 'sin definición', []]);
    assert.equal(grave.aviso, "sonido 'regr.grave': sin definición en sound_definitions");
    assert.equal(json(await ui(base, 'regr.suave')).aviso, "sonido 'regr.suave': sin archivo");
    assert.equal(json(await ui(base, 'regr.agudo')).aviso, "sonido 'regr.agudo': formato no reproducible");
    const parcial = json(await ui(base, 'regr.parcial'));
    assert.equal(parcial.ok, true);
    assert.equal(parcial.aviso, "sonido 'regr.parcial': sin archivo");
    assert.equal(json(await ui(base, '..%2f..%2fx')).motivo, 'sin definición');
    for (const q of ['', '?id=regr.pulsar%00']) {
      const r = await pedir(`${base}/api/animacion/sonido_ui${q}`);
      assert.equal(r.status, 404);
      assert.deepEqual(json(r), {error: 'falta el id del sonido'});
    }
  });
});

test('sonido_ui/archivo: bytes, índices y errores', async () => {
  await conServidor(async (base) => {
    for (const q of ['id=regr.pulsar&n=0', 'id=regr.pulsar', 'id=regr.variado&n=1', 'id=regr.parcial&n=0', 'id=regr.invertido&n=1']) {
      const r = await arch(base, q);
      assert.equal(r.status, 200, q);
      assert.equal(r.headers['content-type'], 'audio/ogg');
    }
    const r = await arch(base, 'id=regr.pulsar&n=0');
    assert.equal(r.cuerpo.length, 106);
    assert.equal(crypto.createHash('sha256').update(r.cuerpo).digest('hex').slice(0, 8), '2f15e9ab');
    assert.deepEqual(r.cuerpo, OGG);
    for (const q of ['id=regr.parcial&n=1', 'id=regr.invertido&n=0', 'id=regr.variado&n=2', 'id=regr.agudo&n=0', 'id=regr.suave&n=0', 'id=regr.grave&n=0']) {
      const e = await arch(base, q);
      assert.equal(e.status, 404, q);
      assert.deepEqual(json(e), {error: 'el sonido no tiene ese archivo reproducible'}, q);
    }
    for (const n of ['-1', '00001', '1a', '0%00']) {
      const e = await arch(base, `id=regr.pulsar&n=${n}`);
      assert.equal(e.status, 404, n);
      assert.deepEqual(json(e), {error: 'faltan id o n válidos'}, n);
    }
  });
});

test('definiciones hostiles: nada fuera de sounds/ sale por la ruta', async () => {
  const absoluta = path.join(tmp(), 'fuera');
  const raiz = packTemporal({
    'h.textura': {category: 'ui', sounds: ['textures/x']},
    'h.sube': {category: 'ui', sounds: ['../x']},
    'h.abs': {category: 'ui', sounds: [absoluta]},
  }, {'textures/x.ogg': OGG, 'x.ogg': OGG});
  fs.writeFileSync(`${absoluta}.ogg`, OGG);
  await conServidor(async (base) => {
    for (const id of ['h.textura', 'h.sube', 'h.abs']) {
      const e = await arch(base, `id=${id}&n=0`);
      assert.equal(e.status, 404, id);
      assert.deepEqual(json(e), {error: 'el sonido no tiene ese archivo reproducible'}, id);
      assert.equal(json(await ui(base, id)).ok, false, id);
    }
  }, {escenario: escenarioDe(path.relative(process.cwd(), raiz))});
});

test('un .wav se sirve como audio/wav con sus bytes exactos', async () => {
  const wav = Buffer.from('RIFF....WAVEfmt ');
  const raiz = packTemporal({'r.onda': {category: 'ui', sounds: ['sounds/r/onda']}}, {'sounds/r/onda.wav': wav});
  await conServidor(async (base) => {
    const r = await arch(base, 'id=r.onda&n=0');
    assert.equal(r.status, 200);
    assert.equal(r.headers['content-type'], 'audio/wav');
    assert.deepEqual(r.cuerpo, wav);
  }, {escenario: escenarioDe(path.relative(process.cwd(), raiz))});
});

test('seguridad genérica: Host y Origin ajenos 403, POST 405, gzip', async () => {
  await conServidor(async (base) => {
    const u = `${base}/api/animacion/sonido_ui?id=regr.pulsar`;
    assert.equal((await pedir(u, {headers: {Host: 'ejemplo.com'}})).status, 403);
    assert.equal((await pedir(u, {headers: {Origin: 'http://ejemplo.com'}})).status, 403);
    assert.equal((await pedir(`${base}/api/animacion/sonido_ui/archivo?id=regr.pulsar`, {headers: {Origin: 'http://ejemplo.com'}})).status, 403);
    assert.equal((await pedir(u, {method: 'POST'})).status, 405);
    assert.equal((await pedir(`${base}/api/animacion/sonido_ui/archivo?id=regr.pulsar`, {method: 'POST'})).status, 405);
    const z = await pedir(u, {headers: {'Accept-Encoding': 'gzip'}});
    assert.equal(z.headers['content-encoding'], 'gzip');
    assert.deepEqual(JSON.parse(zlib.gunzipSync(z.cuerpo)), json(await pedir(u)));
  });
});

test('con el cliente vanilla real, random.click es .fsb: formato no reproducible', {skip: !localizarCliente().disponible}, async () => {
  const srv = await crearServidor({escenario: ESC, puerto: 0, animacion: {registro: false}});
  try {
    const r = json(await ui(srv.url.replace(/\/$/, ''), 'random.click'));
    assert.equal(r.ok, false);
    assert.equal(r.motivo, 'formato no reproducible');
  } finally { await srv.cerrar(); }
});

test('los RP del escenario mandan sobre los de la animación; la ruta de criatura no cambia', async () => {
  const pack = packCriatura(tmp(), {id: 'oso', addon: 'prueba', tga: true});
  await conServidor(async (base) => {
    assert.equal(json(await ui(base, 'prueba.oso.golpe')).motivo, 'sin definición');
    const r = await pedir(`${base}/api/animacion/sonido?id=prueba:oso&sonido=prueba.oso.golpe&n=0`);
    assert.equal(r.status, 200);
    assert.equal(r.headers['content-type'], 'audio/ogg');
  }, {animacion: {packs: [pack], registro: false, cliente: null}});
});

test('registro roto: 500 sin rutas absolutas; RP externo ausente: 200', async () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'registro.json'), '{no es json');
  await conServidor(async (base) => {
    const r = await ui(base, 'regr.pulsar');
    assert.equal(r.status, 500);
    assert.ok(!json(r).error.includes(dir), json(r).error);
  }, {router: {registro: path.join(dir, 'registro.json')}});
  await conServidor(async (base) => {
    assert.equal((await ui(base, 'regr.pulsar')).status, 200);
  }, {escenario: {...ESC, rutas: {consumidores: [...ESC.rutas.consumidores, {addonId: 'otro', contractVersion: 1, rpPath: 'no/existe/rp', interfaces: []}]}}});
});

test('vanilla: el archivo suelto debe quedar bajo la raíz (realpath) y sin NUL', () => {
  const fuera = tmp();
  fs.writeFileSync(path.join(fuera, 'secreto.ogg'), 'SECRETO');
  const base = tmp();
  const raiz = path.join(base, 'vanilla_base');
  fs.mkdirSync(path.join(raiz, 'sounds'), {recursive: true});
  fs.writeFileSync(path.join(raiz, 'sounds/ok.ogg'), 'OK');
  fs.symlinkSync(path.join(fuera, 'secreto.ogg'), path.join(raiz, 'sounds/enlace.ogg'));
  fs.symlinkSync(path.join(raiz, 'sounds/ok.ogg'), path.join(raiz, 'sounds/interno.ogg'));
  const c = {disponible: true, dirVanilla: raiz};
  assert.equal(Buffer.from(leerArchivoVanilla(c, 'sounds/ok.ogg')).toString(), 'OK');
  assert.equal(leerArchivoVanilla(c, 'sounds/enlace.ogg'), undefined);
  assert.equal(existeArchivoVanilla(c, 'sounds/enlace.ogg'), false);
  assert.equal(Buffer.from(leerArchivoVanilla(c, 'sounds/interno.ogg')).toString(), 'OK');
  assert.equal(leerArchivoVanilla(c, 'sounds/a\0b.ogg'), undefined);
  assert.equal(existeArchivoVanilla(c, 'sounds/ok.ogg\0'), false);
  // directorio sounds/ entero enlazado hacia fuera
  const raiz2 = path.join(base, 'otra');
  fs.mkdirSync(raiz2);
  fs.copyFileSync(path.join(fuera, 'secreto.ogg'), path.join(fuera, 'ok.ogg'));
  fs.symlinkSync(fuera, path.join(raiz2, 'sounds'));
  assert.equal(leerArchivoVanilla({dirVanilla: raiz2}, 'sounds/ok.ogg'), undefined);
  // raíz que es un enlace a otra raíz (vanilla → vanilla_base): se lee
  const enlazada = path.join(base, 'vanilla');
  fs.symlinkSync(raiz, enlazada);
  assert.equal(Buffer.from(leerArchivoVanilla({dirVanilla: enlazada}, 'sounds/ok.ogg')).toString(), 'OK');
});
