// Simulador F1, Task 7: servidor local, CLI, headless y enrutador en memoria.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import http from 'node:http';
import net from 'node:net';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

const imp = (p) => import(pathToFileURL(path.resolve(p)).href);
const {resolverRuta, crearServidor} = await imp('tools/simulador/servidor.mjs');
const {FIXTURE_RPS} = await imp('tests/helpers/fixture_rps.mjs');
const registro = pathToFileURL(path.resolve('tools/simulador/node_registro.mjs')).href;

const tmp = (p) => fs.mkdtempSync(path.join(os.tmpdir(), p));
const raicesReales = (extra = {}) => ({sim: path.resolve('tools/simulador'), wlui: path.resolve('addon/behavior_packs/scripts'), ...extra});

function hashDir(dir) {
  const lista = [];
  const rec = (d) => {
    for (const e of fs.readdirSync(d, {withFileTypes: true}).sort((a, b) => a.name.localeCompare(b.name))) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) rec(p);
      else { const s = fs.statSync(p); lista.push(`${p}|${s.size}|${s.mtimeMs}`); }
    }
  };
  rec(dir);
  return crypto.createHash('sha256').update(lista.join('\n')).digest('hex');
}

function pedir(url, {method = 'GET', headers} = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(url, {method, headers}, (res) => {
      let cuerpo = '';
      res.setEncoding('utf8');
      res.on('data', (c) => { cuerpo += c; });
      res.on('end', () => resolve({status: res.statusCode, headers: res.headers, cuerpo}));
    });
    req.on('error', reject);
    req.end();
  });
}
/** Petición con la ruta cruda, sin que el cliente la normalice. */
function pedirCrudo(puerto, ruta) {
  return new Promise((resolve, reject) => {
    const req = http.request({host: '127.0.0.1', port: puerto, path: ruta, method: 'GET'}, (res) => {
      res.resume();
      res.on('end', () => resolve(res.statusCode));
    });
    req.on('error', reject);
    req.end();
  });
}

test('resolverRuta: sirve /sim/ con tipo JavaScript dentro de tools/simulador', () => {
  const r = resolverRuta('/sim/mc/server.js', raicesReales());
  assert.match(r.tipo, /javascript/);
  assert.ok(r.archivo.startsWith(path.resolve('tools/simulador') + path.sep));
  assert.ok(resolverRuta('/sim/node_hooks.mjs', raicesReales()));
  assert.equal(resolverRuta('/sim/README.md', raicesReales()), null);
  assert.ok(resolverRuta('/', raicesReales()).archivo.endsWith(path.join('web', 'index.html')));
  assert.ok(resolverRuta('/index.html', raicesReales()));
  assert.ok(resolverRuta('/wlui/src/main.js', raicesReales()), 'falta el BP compilado: ejecuta npx tsc');
});

test('resolverRuta: recorrido de directorios, absolutas, vacíos, barra invertida y NUL dan null', () => {
  const addon = tmp('addon-');
  fs.writeFileSync(path.join(addon, 'a.js'), '1');
  const raices = raicesReales({addon});
  assert.ok(resolverRuta('/addon/a.js', raices));
  for (const ruta of [
    '/sim/../../package.json', '/sim/%2e%2e/%2e%2e/package.json', '/sim/%2E%2E/package.json', '/addon/../x', '/addon/%2e%2e/x',
    '/addon//etc/passwd', '/addon/./a.js', '/addon/a\\b', '/addon/%5Ca.js', '/sim/mc/server.js%00.png', '/sim/mc/server.js\0',
    '/sim//mc/server.js', '/sim/mc//server.js', '/addon/%2fetc/passwd', '/addon/%E0%A4%A', '/sim/mc/', '/sim', '/addon/',
    '/etc/passwd', '/sim/mc/%2e%2e/%2e%2e/%2e%2e/etc/passwd',
  ]) {
    assert.equal(resolverRuta(ruta, raices), null, ruta);
  }
  // sin raíz de addon, /addon/* no resuelve
  assert.equal(resolverRuta('/addon/a.js', raicesReales()), null);
});

test('resolverRuta: un enlace simbólico que sale de la raíz da null; uno interno se sirve', () => {
  const fuera = tmp('fuera-');
  fs.writeFileSync(path.join(fuera, 'secreto.js'), 'secreto');
  fs.mkdirSync(path.join(fuera, 'dir'));
  fs.writeFileSync(path.join(fuera, 'dir', 'x.js'), 'x');
  const addon = tmp('addon-');
  fs.writeFileSync(path.join(addon, 'ok.js'), 'ok');
  fs.symlinkSync(path.join(fuera, 'secreto.js'), path.join(addon, 'enlace.js'));
  fs.symlinkSync(fuera, path.join(addon, 'enlace_dir'));
  fs.symlinkSync(path.join(addon, 'ok.js'), path.join(addon, 'interno.js'));
  const raices = raicesReales({addon});
  assert.equal(resolverRuta('/addon/enlace.js', raices), null);
  assert.equal(resolverRuta('/addon/enlace_dir/dir/x.js', raices), null);
  assert.ok(resolverRuta('/addon/interno.js', raices));
  assert.equal(resolverRuta('/addon/no_existe.js', raices), null);
});

function escenarioTemporal() {
  const dir = tmp('escenarios-');
  fs.writeFileSync(path.join(dir, 'prueba_t7.mjs'), `export default {nombre:'prueba_t7', jugador:{id:'j'}, abrir(){}};`);
  return dir;
}
const escObj = {nombre: 'prueba_t7', descripcion: 'desc', jugador: {id: 'j', name: 'Ana'}, abrir() {}};

test('crearServidor: página con import map, escenarios, 405, 404 y solo 127.0.0.1', async () => {
  const srv = await crearServidor({escenario: escObj, puerto: 0, raices: {escenarios: escenarioTemporal()}});
  try {
    assert.equal(srv.direccion, '127.0.0.1');
    const raiz = await pedir(`${srv.url}/`);
    assert.equal(raiz.status, 200);
    assert.match(raiz.cuerpo, /importmap/);
    assert.match(raiz.cuerpo, /\/sim\/mc\/server\.js/);
    assert.match(raiz.cuerpo, /\/sim\/mc\/server-ui\.js/);
    const lista = JSON.parse((await pedir(`${srv.url}/api/escenarios`)).cuerpo);
    assert.ok(lista.includes('prueba_t7'));
    const esc = JSON.parse((await pedir(`${srv.url}/api/escenario`)).cuerpo);
    assert.equal(esc.nombre, 'prueba_t7');
    assert.deepEqual(esc.jugador, {id: 'j', name: 'Ana'});
    assert.equal(esc.urlWlui, '/wlui/');
    assert.equal(esc.urlAddon, undefined);
    assert.equal((await pedir(`${srv.url}/`, {method: 'POST'})).status, 405);
    assert.equal((await pedir(`${srv.url}/nada`)).status, 404);
    assert.equal((await pedir(`${srv.url}/favicon.ico`)).status, 204);
    const js = await pedir(`${srv.url}/sim/mc/server.js`);
    assert.equal(js.status, 200);
    assert.match(js.headers['content-type'], /javascript/);
    const puerto = new URL(srv.url).port;
    for (const ruta of ['/sim/../../package.json', '/sim/%2e%2e/%2e%2e/package.json', '/addon//etc/passwd', '/sim/mc/server.js%00.png', '/sim/a\\b']) {
      assert.equal(await pedirCrudo(puerto, ruta), 404, ruta);
    }
  } finally { await srv.cerrar(); }
});

function entornoRouter() {
  const base = tmp('router-');
  const rps = {};
  for (const [id, origen] of Object.entries(FIXTURE_RPS)) {
    rps[id] = path.join(base, id);
    fs.cpSync(origen, rps[id], {recursive: true});
  }
  const reg = path.join(base, 'consumidores.json');
  fs.copyFileSync(path.resolve('registro/consumidores.json'), reg);
  return {base, rps, reg};
}

test('GET /api/router: en memoria, fresco ante cambios en RP y registro, 500 si falta un RP, sin escribir', async () => {
  const {rps, reg} = entornoRouter();
  const antes = hashDir(path.resolve('addon/resource_packs/ui'));
  const srv = await crearServidor({escenario: escObj, puerto: 0, raices: {escenarios: escenarioTemporal()}, router: {registro: reg, overrides: rps}});
  try {
    const r1 = await pedir(`${srv.url}/api/router`);
    assert.equal(r1.status, 200, r1.cuerpo);
    const d1 = JSON.parse(r1.cuerpo);
    assert.match(d1.huella, /^[0-9a-f]{64}$/);
    assert.equal(typeof d1.json, 'string');
    assert.equal(crypto.createHash('sha256').update(d1.json).digest('hex'), d1.huella);
    assert.equal(JSON.parse(JSON.parse(r1.cuerpo).json).namespace, 'server_form');
    // sin cambios: misma huella
    assert.equal(JSON.parse((await pedir(`${srv.url}/api/router`)).cuerpo).huella, d1.huella);
    // cambio en el registro
    const r = JSON.parse(fs.readFileSync(reg, 'utf8'));
    r.consumers.find((c) => c.addonId === 'exp').interfaces[0].legacyTitlePrefixes = ['Otro prefijo · '];
    fs.writeFileSync(reg, JSON.stringify(r));
    const d3 = JSON.parse((await pedir(`${srv.url}/api/router`)).cuerpo);
    assert.notEqual(d3.huella, d1.huella);
    // RP desaparecido: 500 con mensaje
    fs.rmSync(rps.cajero, {recursive: true});
    const caido = await pedir(`${srv.url}/api/router`);
    assert.equal(caido.status, 500);
    assert.ok(JSON.parse(caido.cuerpo).error.length > 0);
    // el servidor sigue vivo
    assert.equal((await pedir(`${srv.url}/api/escenario`)).status, 200);
  } finally { await srv.cerrar(); }
  assert.equal(hashDir(path.resolve('addon/resource_packs/ui')), antes, 'el servidor escribió en addon/resource_packs/ui');
});

test('GET /api/router: un cambio en un RP que el enrutador copia cambia la huella sin reiniciar', async () => {
  const {rps, reg} = entornoRouter();
  const srv = await crearServidor({escenario: escObj, puerto: 0, raices: {escenarios: escenarioTemporal()}, router: {registro: reg, overrides: rps}});
  try {
    const h1 = JSON.parse((await pedir(`${srv.url}/api/router`)).cuerpo).huella;
    const venue = path.join(rps.venue, 'ui/server_form.json');
    const texto = fs.readFileSync(venue, 'utf8');
    // cambia un valor de tamaño dentro del panel inline de Venue
    const nuevo = texto.replace(/"size":\s*\[\s*(\d+)/, (m, n) => m.replace(n, String(Number(n) + 1)));
    assert.notEqual(nuevo, texto);
    fs.writeFileSync(venue, nuevo);
    const h2 = JSON.parse((await pedir(`${srv.url}/api/router`)).cuerpo).huella;
    assert.notEqual(h2, h1);
  } finally { await srv.cerrar(); }
});

test('GET /api/router: con la raíz externa real que aún no trae el espacio de nombres responde un error claro', async () => {
  const srv = await crearServidor({escenario: escObj, puerto: 0, raices: {escenarios: escenarioTemporal()}, router: {externalRoot: tmp('vacio-')}});
  try {
    const r = await pedir(`${srv.url}/api/router`);
    assert.equal(r.status, 500);
    assert.match(JSON.parse(r.cuerpo).error, /\S/);
  } finally { await srv.cerrar(); }
});

test('errores de /api/router y /api/ui no filtran el home (ni file:// ni rutas absolutas)', async () => {
  // Home falso con ñ, creado en tiempo de ejecución; el HOME apunta a un enlace y la raíz externa vive detrás de él.
  const base = fs.realpathSync(tmp('home-falso-'));
  const real = path.join(base, 'home', 'Nuñez_Ángel');
  fs.mkdirSync(path.join(real, 'Diseño', 'vacio'), {recursive: true});
  fs.symlinkSync(path.join(base, 'home'), path.join(base, 'enlace'));
  const antes = process.env.HOME;
  process.env.HOME = path.join(base, 'enlace', 'Nuñez_Ángel');
  const srv = await crearServidor({escenario: escObj, puerto: 0, raices: {escenarios: escenarioTemporal()}, router: {externalRoot: path.join(real, 'Diseño', 'vacio')}});
  try {
    for (const ruta of ['/api/router', '/api/ui']) {
      const r = await pedir(`${srv.url}${ruta}`);
      assert.equal(r.status, 500, `${ruta}: ${r.cuerpo}`);
      const error = JSON.parse(r.cuerpo).error;
      assert.match(error, /\S/);
      assert.doesNotMatch(error, /Nu.ez|Ángel|Diseño|file:\/\//, ruta);
      assert.doesNotMatch(error, /(^|[\s'"(])\/[\w.-]+\/[\w.-]+/, ruta);
    }
  } finally {
    await srv.cerrar();
    process.env.HOME = antes;
    fs.rmSync(base, {recursive: true, force: true});
  }
});

function hijo(args, extra = {}) {
  return spawnSync(process.execPath, args, {encoding: 'utf8', cwd: process.cwd(), timeout: 60000, ...extra});
}

test('cli: sin escenario o desconocido lista y sale con 1', () => {
  const a = hijo(['--import', registro, 'tools/simulador/cli.mjs']);
  assert.equal(a.status, 1);
  const b = hijo(['--import', registro, 'tools/simulador/cli.mjs', 'no_existe_t7']);
  assert.equal(b.status, 1);
  assert.match(b.stderr + b.stdout, /no_existe_t7/);
});

test('headless: ejecuta un escenario en un hijo y devuelve la traza', {timeout: 90000}, () => {
  const dir = tmp('esc-headless-');
  fs.writeFileSync(path.join(dir, 'hl_t7.mjs'), `
    export default {nombre: 'hl_t7', jugador: {id: 'j1', name: 'Ana'},
      async arranque(ctx) {
        const {warlandUI} = await ctx.wlui.importar('sdk/bedrock.js');
        const {ActionFormData} = await import('@minecraft/server-ui');
        const ui = warlandUI('t');
        ui.register(['m']);
        ui.page('m', 'p', () => new ActionFormData().title(ui.title('m', 'Hola')).body('cuerpo').button('Uno').button('Dos'));
        ui.onSelect('m', 'p', () => {});
        ctx.ui = ui;
      },
      async abrir(ctx) { ctx.ui.open(ctx.jugador, 'm', 'p'); }};`);
  const guion = `
    import {ejecutarHeadless} from ${JSON.stringify(pathToFileURL(path.resolve('tools/simulador/headless.mjs')).href)};
    const traza = await ejecutarHeadless('hl_t7', {dir: ${JSON.stringify(dir)}, async pasos(api) {
      const f = await api.formulario();
      await api.pulsar(1);
      await api.avanzar(2);
    }});
    console.log('@@' + JSON.stringify(traza));
  `;
  const r = hijo(['--import', registro, '--input-type=module', '-e', guion]);
  assert.equal(r.status, 0, `${r.stderr}\n(¿falta el BP compilado? ejecuta npx tsc)`);
  const traza = JSON.parse(r.stdout.split('\n').find((l) => l.startsWith('@@')).slice(2));
  assert.equal(traza.formularios.length, 1);
  assert.match(traza.formularios[0].titulo, /Hola/);
  assert.equal(traza.formularios[0].cuerpo, 'cuerpo');
  assert.equal(traza.formularios[0].botones.length, 2);
  assert.deepEqual(traza.errores, []);
  assert.ok(Array.isArray(traza.noSimulado) && Array.isArray(traza.log));
});

test('headless: si no aparece formulario lanza con las últimas entradas del log', {timeout: 90000}, () => {
  const dir = tmp('esc-headless-');
  fs.writeFileSync(path.join(dir, 'vacio_t7.mjs'), `export default {nombre: 'vacio_t7', jugador: {id: 'j1'}, abrir() {}};`);
  const guion = `
    import {ejecutarHeadless} from ${JSON.stringify(pathToFileURL(path.resolve('tools/simulador/headless.mjs')).href)};
    try { await ejecutarHeadless('vacio_t7', {dir: ${JSON.stringify(dir)}, pasos: (api) => api.formulario()}); console.log('@@ok'); }
    catch (e) { console.log('@@' + e.message); }
  `;
  const r = hijo(['--import', registro, '--input-type=module', '-e', guion]);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /no apareció formulario en 60 ticks/);
});

test('crearServidor: Host y Origin ajenos dan 403 (DNS rebinding)', async () => {
  const srv = await crearServidor({escenario: escObj, puerto: 0, raices: {escenarios: escenarioTemporal()}});
  try {
    const puerto = new URL(srv.url).port;
    assert.equal((await pedir(`${srv.url}/sim/mc/server.js`, {headers: {Host: `evil.example:${puerto}`}})).status, 403);
    assert.equal((await pedir(`${srv.url}/sim/mc/server.js`, {headers: {Host: '127.0.0.1:1'}})).status, 403);
    assert.equal((await pedir(`${srv.url}/sim/mc/server.js`, {headers: {Host: `localhost:${puerto}`}})).status, 200);
    assert.equal((await pedir(`${srv.url}/sim/mc/server.js`)).status, 200);
    const sinHost = await new Promise((resolve, reject) => {
      const s = net.connect(Number(puerto), '127.0.0.1', () => s.write('GET /sim/mc/server.js HTTP/1.0\r\n\r\n'));
      let d = '';
      s.on('data', (c) => { d += c; });
      s.on('end', () => resolve(d));
      s.on('error', reject);
    });
    assert.match(sinHost, /^HTTP\/1\.1 403/);
    const api = `${srv.url}/api/escenarios`;
    assert.equal((await pedir(api, {headers: {Origin: 'http://evil.example'}})).status, 403);
    assert.equal((await pedir(api, {headers: {Origin: `http://127.0.0.1:${puerto}`}})).status, 200);
    assert.equal((await pedir(`${srv.url}/api/router`, {headers: {Origin: 'http://evil.example'}})).status, 403);
  } finally { await srv.cerrar(); }
});

test('headless: pulsar sin formulario abierto lanza un error claro', {timeout: 90000}, () => {
  const dir = tmp('esc-headless-');
  fs.writeFileSync(path.join(dir, 'vacio_t7.mjs'), `export default {nombre: 'vacio_t7', jugador: {id: 'j1'}, abrir() {}};`);
  const guion = `
    import {ejecutarHeadless} from ${JSON.stringify(pathToFileURL(path.resolve('tools/simulador/headless.mjs')).href)};
    try { await ejecutarHeadless('vacio_t7', {dir: ${JSON.stringify(dir)}, pasos: (api) => api.pulsar(0)}); console.log('@@ok'); }
    catch (e) { console.log('@@' + e.message); }
  `;
  const r = hijo(['--import', registro, '--input-type=module', '-e', guion]);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /pulsar\(0\): no hay formulario abierto/);
});

// ---- Task 7 (F2): /api/ui, /rp/ y /vanilla/ ----
const {generateUi, serializeUi} = await imp('tools/ui/generate.mjs');
const {localizarCliente} = await imp('tools/simulador/render/cliente_vanilla.mjs');
const {cargarRecursosUi} = await imp('tools/simulador/render/recursos.mjs');

function brarchive(entradas) {
  const datos = entradas.map(([, b]) => Buffer.from(b));
  const out = Buffer.alloc(16 + 256 * entradas.length + datos.reduce((s, d) => s + d.length, 0));
  Buffer.from([0x7d, 0x27, 0x25, 0xb1, 0xa0, 0x52, 0x70, 0x26]).copy(out, 0);
  out.writeUInt32LE(entradas.length, 8);
  out.writeUInt32LE(1, 12);
  let off = 0;
  entradas.forEach(([nombre], i) => {
    const base = 16 + 256 * i;
    const nb = Buffer.from(nombre);
    out.writeUInt8(nb.length, base); nb.copy(out, base + 1);
    out.writeUInt32LE(off, base + 248); out.writeUInt32LE(datos[i].length, base + 252);
    datos[i].copy(out, 16 + 256 * entradas.length + off);
    off += datos[i].length;
  });
  return out;
}
function png(w, h) {
  const b = Buffer.alloc(33);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(b);
  b.writeUInt32BE(13, 8); b.write('IHDR', 12, 'ascii'); b.writeUInt32BE(w, 16); b.writeUInt32BE(h, 20);
  return b;
}
/** Cliente inventado: ui.brarchive vacío de JSON y textures/ui.brarchive con white.png (+ metadatos) y, opcional, uno corrupto. */
function clienteInventado({corrupto = false} = {}) {
  const raiz = tmp('cliente-');
  const dirVersion = path.join(raiz, '1.2.3.4');
  for (const rp of ['vanilla_base', 'vanilla']) {
    const b = path.join(dirVersion, 'data/resource_packs', rp, '__brarchive');
    fs.mkdirSync(path.join(b, 'textures'), {recursive: true});
    fs.writeFileSync(path.join(b, 'ui.brarchive'), brarchive([['a.json', '{"namespace":"a"}']]));
  }
  const b = path.join(dirVersion, 'data/resource_packs/vanilla/__brarchive/textures');
  fs.writeFileSync(path.join(b, 'ui.brarchive'), brarchive([['white.png', png(4, 4)], ['white.json', '{"nineslice_size":1,"base_size":[4,4]}']]));
  if (corrupto) fs.mkdirSync(path.join(b, 'ui'), {recursive: true}), fs.writeFileSync(path.join(b, 'ui/roto.brarchive'), Buffer.from('basura que no es un brarchive'));
  return localizarCliente({env: {WARLAND_BEDROCK_VERSION_DIR: dirVersion}});
}

function escenarioConRp(textura) {
  const dir = tmp('rp-ui-');
  const spec = JSON.parse(fs.readFileSync(path.resolve('tools/simulador/muestras/menu_muestra.ui.json'), 'utf8'));
  const g = generateUi(spec);
  fs.mkdirSync(path.join(dir, 'ui'), {recursive: true});
  const doc = JSON.parse(serializeUi(g.doc));
  if (textura) doc.extra_t7 = {type: 'image', texture: textura};
  fs.writeFileSync(path.join(dir, g.path), JSON.stringify(doc));
  fs.writeFileSync(path.join(dir, 'ui/_ui_defs.json'), JSON.stringify({ui_defs: [g.uiDefsEntry]}));
  fs.mkdirSync(path.join(dir, 'textures'), {recursive: true});
  fs.writeFileSync(path.join(dir, 'textures/x.png'), png(8, 8));
  fs.writeFileSync(path.join(dir, 'textures/a.js'), 'x');
  const escenario = {
    nombre: 'ui_t7', jugador: {id: 'j'}, abrir() {},
    rutas: {consumidores: [{addonId: 'muestra', contractVersion: 1, rpPath: dir, interfaces: [{interfaceId: 'menu', design: {kind: 'namespace', control: `${spec.namespace}.root`}, legacyTitlePrefixes: []}]}]},
  };
  return {dir, escenario};
}
const routerFx = () => ({registro: 'registro/consumidores.json', overrides: {exp: 'tests/fixtures/rps/experiencias', venue: 'tests/fixtures/rps/venue', cajero: 'tests/fixtures/rps/cajero', warland_ui: 'tests/fixtures/rps/warland_ui'}});
const pedirBin = (url) => new Promise((resolve, reject) => {
  http.get(url, (res) => { const t = []; res.on('data', (c) => t.push(c)); res.on('end', () => resolve({status: res.statusCode, headers: res.headers, cuerpo: Buffer.concat(t)})); }).on('error', reject);
});

test('/api/ui, /rp/ y /vanilla/: recursos, tipos, no-store, sin rutas del disco y sin escribir', async () => {
  const {dir, escenario} = escenarioConRp('textures/ui/White');
  const antesUi = hashDir(path.resolve('addon/resource_packs/ui'));
  const antesRp = hashDir(dir);
  const srv = await crearServidor({escenario, puerto: 0, raices: {escenarios: escenarioTemporal()}, router: routerFx(), cliente: clienteInventado()});
  try {
    const ui = await pedir(`${srv.url}/api/ui`);
    assert.equal(ui.status, 200, ui.cuerpo);
    assert.equal(ui.headers['cache-control'], 'no-store');
    const d = JSON.parse(ui.cuerpo);
    assert.ok(Array.isArray(d.documentos) && d.documentos.length > 1);
    assert.equal(d.vanilla.disponible, true);
    assert.deepEqual(d.texturas['textures/x'], {url: '/rp/muestra/textures/x.png', ancho: 8, alto: 8});
    assert.deepEqual(d.texturas['textures/ui/White'], {url: '/vanilla/textures/ui/White', ancho: 4, alto: 4, nineslice: {nineslice_size: 1, base_size: [4, 4]}});
    for (const t of Object.values(d.texturas)) assert.ok(!('archivo' in t) && !t.url.includes(os.tmpdir()));
    assert.ok(!ui.cuerpo.includes(os.tmpdir()) && !ui.cuerpo.includes(dir), '/api/ui expone rutas del disco');
    assert.ok(!('registro' in d));
    assert.equal(d.origenes.length, d.documentos.length);
    assert.equal(d.origenes.at(-1), 'generado');
    assert.ok(d.origenes.includes('vanilla:a.json') && d.origenes.some((o) => /^muestra:ui\/[^/\\.][^/\\]*\.json$/.test(o)));
    for (const o of d.origenes) assert.ok(!o.includes(os.tmpdir()) && !o.includes(dir) && !o.startsWith('/'), o);
    assert.equal(JSON.parse((await pedir(`${srv.url}/api/ui`)).cuerpo).huella, d.huella);

    const x = await pedirBin(`${srv.url}/rp/muestra/textures/x.png`);
    assert.equal(x.status, 200);
    assert.equal(x.headers['content-type'], 'image/png');
    assert.equal(x.headers['cache-control'], 'no-store');
    assert.deepEqual(x.cuerpo, png(8, 8));
    const v = await pedirBin(`${srv.url}/vanilla/textures/ui/White`);
    assert.equal(v.status, 200);
    assert.equal(v.headers['content-type'], 'image/png');
    assert.equal(v.headers['cache-control'], 'no-store');
    assert.deepEqual(v.cuerpo, png(4, 4));

    const puerto = new URL(srv.url).port;
    for (const ruta of ['/rp/muestra/../ui/_ui_defs.json', '/rp/muestra/%2e%2e/ui/_ui_defs.json', '/rp/nadie/x.png', '/rp/muestra/textures/a.js', '/rp/muestra/textures/no.png',
      '/vanilla/../x', '/vanilla/%2e%2e/%2e%2e/etc/passwd', '/vanilla/textures/ui/../../x', '/vanilla/textures//White', '/vanilla/textures/ui/White%00', '/vanilla/textures\\ui', '/vanilla/textures/ui/NoExiste', '/vanilla/solo']) {
      assert.equal(await pedirCrudo(puerto, ruta), 404, ruta);
    }
    // las mismas defensas de Host y Origin
    const mal = await pedir(`${srv.url}/api/ui`, {headers: {Origin: 'http://evil.example'}});
    assert.equal(mal.status, 403);
  } finally { await srv.cerrar(); }
  assert.equal(hashDir(path.resolve('addon/resource_packs/ui')), antesUi);
  assert.equal(hashDir(dir), antesRp);
});

test('/vanilla/ sin cliente es 404 y /api/ui avisa del modo sin cliente', async () => {
  const {escenario} = escenarioConRp();
  const srv = await crearServidor({escenario, puerto: 0, raices: {escenarios: escenarioTemporal()}, router: routerFx(), cliente: {disponible: false, motivo: 'prueba'}});
  try {
    assert.equal((await pedir(`${srv.url}/vanilla/textures/ui/White`)).status, 404);
    const d = JSON.parse((await pedir(`${srv.url}/api/ui`)).cuerpo);
    assert.ok(d.avisos.some((a) => a.includes('modo sin cliente: fidelidad reducida')));
    assert.equal(d.origenes.length, d.documentos.length);
    assert.equal(d.origenes.at(-1), 'generado');
    assert.ok(d.origenes.some((o) => o.startsWith('muestra:')));
    assert.ok(d.origenes.every((o) => o === 'generado' || /^[\w-]+:ui\/[^\\]+\.json$/.test(o) && !o.includes('..')), JSON.stringify(d.origenes));
  } finally { await srv.cerrar(); }
});

test('cargarRecursosUi: rutasExtra indexa sin documento y un brarchive corrupto sale como aviso una sola vez', () => {
  const {escenario} = escenarioConRp();
  const cliente = clienteInventado({corrupto: true});
  const a = cargarRecursosUi({escenario, router: routerFx(), cliente, rutasExtra: ['textures/ui/White', 'textures/ui/roto/algo']});
  assert.equal(a.texturas['textures/ui/White'].url, '/vanilla/textures/ui/White');
  const rotos = a.avisos.filter((x) => x.includes('roto.brarchive'));
  assert.equal(rotos.length, 1, a.avisos.join('|'));
  assert.ok(!rotos[0].includes(os.tmpdir()), 'el aviso expone la ruta absoluta');
  const b = cargarRecursosUi({escenario, router: routerFx(), cliente, rutasExtra: ['textures/ui/roto/algo']});
  assert.equal(b.avisos.filter((x) => x.includes('roto.brarchive')).length, 1);
});

test('resolverRuta: /sim/web/fuente admite fuentes y .txt; el resto de /sim no', () => {
  const sim = tmp('sim-');
  fs.mkdirSync(path.join(sim, 'web/fuente'), {recursive: true});
  for (const f of ['a.ttf', 'a.otf', 'a.woff2', 'LICENCIA.txt']) fs.writeFileSync(path.join(sim, 'web/fuente', f), 'x');
  fs.writeFileSync(path.join(sim, 'web/otra.ttf'), 'x');
  const raices = {sim, wlui: path.resolve('addon/behavior_packs/scripts')};
  for (const f of ['a.ttf', 'a.otf', 'a.woff2', 'LICENCIA.txt']) assert.ok(resolverRuta(`/sim/web/fuente/${f}`, raices), f);
  assert.equal(resolverRuta('/sim/web/otra.ttf', raices), null);
});

test('ui.brarchive corruptos: un aviso por archivo y, sin JSON UI, modo sin cliente', () => {
  const {escenario} = escenarioConRp();
  const raiz = tmp('cliente-roto-');
  const dirVersion = path.join(raiz, '1.2.3.4');
  for (const rp of ['vanilla_base', 'vanilla']) {
    const b = path.join(dirVersion, 'data/resource_packs', rp, '__brarchive');
    fs.mkdirSync(b, {recursive: true});
    fs.writeFileSync(path.join(b, 'ui.brarchive'), Buffer.from('basura que no es un brarchive'));
  }
  const cliente = localizarCliente({env: {WARLAND_BEDROCK_VERSION_DIR: dirVersion}});
  assert.equal(cliente.disponible, true);
  const r = cargarRecursosUi({escenario, router: routerFx(), cliente});
  const rotos = r.avisos.filter((a) => a.includes('ui.brarchive'));
  assert.equal(rotos.length, 2, r.avisos.join('|'));
  assert.equal(r.vanilla.disponible, false);
  assert.ok(r.avisos.some((a) => a.includes('modo sin cliente: fidelidad reducida')));
  assert.ok(!JSON.stringify([r.avisos, r.vanilla]).includes(os.tmpdir()));
});

test('vanilla.motivo no expone rutas absolutas', () => {
  const {escenario} = escenarioConRp();
  const r = cargarRecursosUi({escenario, router: routerFx(), cliente: {disponible: false, motivo: `cliente vanilla no instalado en ${os.homedir()}/x/y`}});
  assert.ok(!r.vanilla.motivo.includes(os.homedir()) && !r.vanilla.motivo.includes('/x/y'), r.vanilla.motivo);
  assert.ok(!r.avisos.join('|').includes(os.homedir()));
});

test('/rp y /vanilla: Host y Origin ajenos dan 403; doble codificación y barra invertida codificada dan 404', async () => {
  const {escenario} = escenarioConRp();
  const srv = await crearServidor({escenario, puerto: 0, raices: {escenarios: escenarioTemporal()}, router: routerFx(), cliente: clienteInventado()});
  try {
    const puerto = new URL(srv.url).port;
    for (const ruta of ['/vanilla/textures/ui/White', '/rp/muestra/textures/x.png']) {
      assert.equal((await pedir(`${srv.url}${ruta}`)).status, 200, ruta);
      assert.equal((await pedir(`${srv.url}${ruta}`, {headers: {Host: 'evil.example'}})).status, 403, `Host ${ruta}`);
      assert.equal((await pedir(`${srv.url}${ruta}`, {headers: {Origin: 'http://evil.example'}})).status, 403, `Origin ${ruta}`);
    }
    for (const ruta of ['/vanilla/%252e%252e/x', '/vanilla/textures/%5cui', '/vanilla/textures/ui%5cWhite', '/rp/muestra/%252e%252e/ui/_ui_defs.json', '/rp/muestra/textures%5cx.png']) {
      assert.equal(await pedirCrudo(puerto, ruta), 404, ruta);
    }
  } finally { await srv.cerrar(); }
});

test('/api/ui se comprime con gzip si el cliente lo acepta (no-store se mantiene)', async () => {
  const zlib = await import('node:zlib');
  const {dir: _dir, escenario} = escenarioConRp('textures/ui/White');
  const srv = await crearServidor({escenario, puerto: 0, raices: {escenarios: escenarioTemporal()}, router: routerFx(), cliente: clienteInventado()});
  try {
    const r = await new Promise((resolve, reject) => {
      const req = http.request(`${srv.url}/api/ui`, {headers: {'Accept-Encoding': 'gzip'}}, (res) => {
        const trozos = [];
        res.on('data', (c) => trozos.push(c));
        res.on('end', () => resolve({headers: res.headers, cuerpo: Buffer.concat(trozos)}));
      });
      req.on('error', reject);
      req.end();
    });
    assert.equal(r.headers['content-encoding'], 'gzip');
    assert.equal(r.headers['cache-control'], 'no-store');
    assert.ok(Array.isArray(JSON.parse(zlib.gunzipSync(r.cuerpo).toString('utf8')).documentos));
  } finally { await srv.cerrar(); }
});

// `--no-abrir`: el CLI no debe lanzar xdg-open (agentes y CI no abren pestañas en el escritorio del usuario).
// Sondeo por condición, sin esperas fijas. El servidor escucha antes de lanzar xdg-open, así que en el caso negativo
// la señal real es un CLI de control (sin la bandera) cuya marca sí aparece.
async function esperar(condicion, {limiteMs = 30000, pasoMs = 50} = {}) {
  for (const fin = Date.now() + limiteMs; Date.now() < fin;) {
    if (condicion()) return true;
    await new Promise((r) => setTimeout(r, pasoMs));
  }
  return false;
}

async function lanzarCli(args, dir, marca, cierres) {
  const {spawn} = await import('node:child_process');
  const hijo = spawn(process.execPath, ['tools/simulador/cli.mjs', 'menu_muestra', ...args], {env: {...process.env, PATH: `${dir}:${process.env.PATH}`, MARCA: marca}, stdio: ['ignore', 'pipe', 'pipe']});
  let salida = '';
  hijo.stdout.on('data', (d) => { salida += d; });
  // Se registra el cierre antes de las aserciones: un fallo de arranque nunca deja vivo al CLI ni a su hijo.
  cierres.push(async () => {
    if (hijo.exitCode !== null || hijo.signalCode !== null) return;
    const salio = new Promise((r) => hijo.once('exit', r));
    hijo.kill('SIGINT');
    await salio;
  });
  const salido = () => hijo.exitCode !== null || hijo.signalCode !== null;
  await esperar(() => /Simulador de/.test(salida) || salido());
  assert.match(salida, /Simulador de "menu_muestra" en http:\/\/127\.0\.0\.1:\d+/, `el CLI no arrancó: ${salida}`);
}

test('cli: --no-abrir no lanza xdg-open; sin la bandera sí', {timeout: 60000}, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sim-xdg-'));
  fs.writeFileSync(path.join(dir, 'xdg-open'), '#!/bin/sh\necho "$1" > "$MARCA"\n', {mode: 0o755});
  const sin = path.join(dir, 'sin.txt');
  const con = path.join(dir, 'con.txt');
  const cierres = [];
  try {
    await lanzarCli(['--no-abrir'], dir, sin, cierres);
    await lanzarCli([], dir, con, cierres);
    assert.ok(await esperar(() => fs.existsSync(con)), 'sin la bandera el CLI abre el navegador');
    assert.equal(fs.existsSync(sin), false, '--no-abrir no debe abrir el navegador');
  } finally {
    for (const cerrar of cierres) await cerrar();
    fs.rmSync(dir, {recursive: true, force: true});
  }
});

test('GET /api/ui: avisos de lectura (ELOOP) sin ruta absoluta ni usuario', async () => {
  const base = fs.realpathSync(tmp('home-avisos-'));
  const home = path.join(base, 'Nuñez_Ángel');
  const {escenario, dir} = escenarioConRp();
  const rp = path.join(home, 'rp');
  fs.mkdirSync(home);
  fs.cpSync(dir, rp, {recursive: true});
  const defsRuta = path.join(rp, 'ui/_ui_defs.json');
  const defs = JSON.parse(fs.readFileSync(defsRuta, 'utf8'));
  fs.writeFileSync(defsRuta, JSON.stringify({ui_defs: [...defs.ui_defs, 'ui/extra.json']}));
  fs.symlinkSync('extra.json', path.join(rp, 'ui/extra.json')); // enlace a sí mismo: ELOOP con la ruta en el mensaje
  escenario.rutas.consumidores[0].rpPath = rp;
  const antes = process.env.HOME;
  process.env.HOME = home;
  try {
    const r = cargarRecursosUi({escenario, router: routerFx(), cliente: clienteInventado()});
    const texto = r.avisos.join('|');
    assert.match(texto, /extra\.json no se pudo leer/);
    assert.doesNotMatch(texto, /Nu.ez|Ángel|\/tmp\//);
  } finally {
    process.env.HOME = antes;
    fs.rmSync(base, {recursive: true, force: true});
  }
});

test('resolverRuta: /sim/escenarios sale de raices.escenarios; sin archivo o con escapes es null', () => {
  const dir = path.resolve('tests/fixtures/sim/scroll/escenarios');
  const raices = raicesReales({escenarios: dir});
  const r = resolverRuta('/sim/escenarios/lista_larga.mjs', raices);
  assert.equal(r.archivo, path.join(fs.realpathSync(dir), 'lista_larga.mjs'));
  assert.equal(resolverRuta('/sim/escenarios/no_existe.mjs', raices), null);
  assert.equal(resolverRuta('/sim/escenarios', raices), null);
  assert.equal(resolverRuta('/sim/escenarios/', raices), null);
  for (const mala of ['/sim/escenarios/../mc/server.js', '/sim/escenarios/%2e%2e/mc/server.js', '/sim/escenarios/..%2fmc/server.js', '/sim/escenarios/a\\b.mjs', '/sim/escenarios/a%00.mjs']) {
    assert.equal(resolverRuta(mala, raices), null, mala);
  }
});
