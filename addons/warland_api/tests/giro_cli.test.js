// Giro genérico, Task 5: rutas seguras, lector .bbmodel y CLI con config. Todo con modelos inventados.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const imp = (p) => import(pathToFileURL(path.resolve(p)).href);
const { resolverSalida } = await imp('tools/giro/rutas.mjs');
const { leerBbmodel } = await imp('tools/giro/bbmodel.mjs');
const { pngDesdeRgba } = await imp('tools/simulador/muestras/png.mjs');
const { decodificarPng } = await imp('tools/simulador/packs/png_rgba.mjs');
const CLI = path.resolve('tools/giro/cli.mjs');

const raices = [];
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'giro-cli-')); raices.push(d); return d; };
test.after(() => { for (const d of raices) fs.rmSync(d, { recursive: true, force: true }); });

const LADOS = ['north', 'south', 'east', 'west', 'up', 'down'];
const cara = (texture = 0) => ({ uv: [0, 0, 2, 2], texture });
const cubo = (name, extra = {}) => ({ name, from: [0, 0, 0], to: [8, 8, 8], faces: Object.fromEntries(LADOS.map(l => [l, cara()])), ...extra });
function png4() {
  const rgba = new Uint8Array(4 * 4 * 4);
  for (let i = 0; i < 16; i++) rgba.set([200, 100, 50, 255], i * 4);
  return pngDesdeRgba(4, 4, rgba);
}
function escribirModelo(dir, { res = [4, 4], elements } = {}) {
  const m = {
    resolution: { width: res[0], height: res[1] },
    elements: elements ?? [cubo('cloth_a'), cubo('cloth_b'), cubo('madera', { faces: { north: cara(null), south: cara(false), up: cara() } })],
    textures: [{ source: 'data:image/png;base64,' + png4().toString('base64') }],
  };
  fs.writeFileSync(path.join(dir, 'm.bbmodel'), JSON.stringify(m));
}
function config(dir, extra = {}) {
  escribirModelo(dir);
  fs.mkdirSync(path.join(dir, 'raiz'), { recursive: true });
  const cfg = { raiz: 'raiz', salida: 'out', espacio: 'esp', prefijo: 'giro', fija: true, variantes: [{ id: 'v1', modelo: 'm.bbmodel' }], ...extra };
  fs.writeFileSync(path.join(dir, 'c.giro.json'), JSON.stringify(cfg));
  return path.join(dir, 'c.giro.json');
}
const correr = (args, cwd) => spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8', cwd });
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const rechaza = (fn, re) => assert.throws(fn, re);

test('ruta con .. rechazada', () => rechaza(() => resolverSalida(tmp(), 'a/../b', 'x', {}), /\.\./));
test('ruta absoluta rechazada', () => rechaza(() => resolverSalida(tmp(), '/etc', 'x', {}), /absoluta/));
test('ruta en pack instalado rechazada', () => rechaza(() => resolverSalida(tmp(), 'servidor_pruebas_bedrock/resource_packs/warland_experiencias/x', 'x', {}), /pack instalado/));
test('RP de trabajo admitido', () => {
  const r = resolverSalida(tmp(), 'addon/RP/textures/ui/warland_experiencias/hogar', 'x', { fija: true });
  assert.ok(r.png.endsWith('hogar/x.png') && r.fija.endsWith('hogar/fija_x.png') && r.fragmento.endsWith('hogar/x.giro.json'));
});
test('id con separador rechazado', () => {
  for (const id of ['a/b', 'a\\b', '..', '']) rechaza(() => resolverSalida(tmp(), 'o', id, {}), /id inválido/);
});
test('symlink que escapa rechazado', () => {
  const raiz = tmp(), fuera = tmp();
  fs.symlinkSync(fuera, path.join(raiz, 'enlace'));
  rechaza(() => resolverSalida(raiz, 'enlace/sub', 'x', {}), /enlace simbólico/);
});

test('bbmodel quitar_cubos y caras sin textura', () => {
  const d = tmp(); escribirModelo(d);
  const todo = leerBbmodel(path.join(d, 'm.bbmodel'));
  assert.equal(todo.elements.length, 3);
  const r = leerBbmodel(path.join(d, 'm.bbmodel'), { quitar_cubos: ['cloth_'] });
  assert.deepEqual(r.elements.map(e => e.name), ['madera']);
  assert.deepEqual(Object.keys(r.elements[0].faces), ['up']);
  assert.equal(r.ancho, 4); assert.equal(r.alto, 4);
  assert.equal(r.textura.ancho, 4); assert.equal(r.textura.rgba.length, 64);
});

test('textura distinta de resolution', () => {
  const d = tmp(); const c = config(d);
  escribirModelo(d, { res: [8, 8] });
  const r = correr([c], d);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /4x4.*8x8/);
});

test('config escribe atlas, fija y fragmento', () => {
  const d = tmp(); const c = config(d);
  const r = correr([c], d);
  assert.equal(r.status, 0, r.stderr);
  const out = path.join(d, 'raiz', 'out');
  const png = fs.readFileSync(path.join(out, 'v1.png'));
  assert.deepEqual([...png.subarray(0, 4)], [0x89, 0x50, 0x4e, 0x47]);
  assert.equal(png.readUInt32BE(16), 1536); assert.equal(png.readUInt32BE(20), 768);
  assert.ok(fs.existsSync(path.join(out, 'fija_v1.png')));
  assert.ok(JSON.parse(fs.readFileSync(path.join(out, 'v1.giro.json'), 'utf8')).animaciones);
  const inf = JSON.parse(r.stdout);
  assert.equal(inf[0].id, 'v1'); assert.ok('factor_escala' in inf[0]);
});

test('config es determinista', () => {
  const d = tmp(); const c = config(d);
  const out = path.join(d, 'raiz', 'out');
  const hash = () => ['v1.png', 'fija_v1.png', 'v1.giro.json'].map(f => sha(path.join(out, f)));
  correr([c], d); const a = hash();
  correr([c], d);
  assert.deepEqual(hash(), a);
});

test('rutas relativas al config', () => {
  const d = tmp(); const c = config(d);
  const otro = tmp();
  assert.equal(correr([c], otro).status, 0);
  const out = path.join(d, 'raiz', 'out');
  assert.ok(fs.existsSync(path.join(out, 'v1.png')));
  assert.deepEqual(fs.readdirSync(otro), []);
});

test('no escribe fuera de salida', () => {
  const d = tmp(); const c = config(d);
  correr([c], d);
  assert.deepEqual(fs.readdirSync(d).sort(), ['c.giro.json', 'm.bbmodel', 'raiz']);
  assert.deepEqual(fs.readdirSync(path.join(d, 'raiz')), ['out']);
  assert.deepEqual(fs.readdirSync(path.join(d, 'raiz', 'out')).sort(), ['fija_v1.png', 'v1.giro.json', 'v1.png']);
});

test('id con separador en config sale con error y no escribe', () => {
  const d = tmp(); const c = config(d, { variantes: [{ id: 'a/b', modelo: 'm.bbmodel' }] });
  const r = correr([c], d);
  assert.equal(r.status, 1);
  assert.deepEqual(fs.readdirSync(path.join(d, 'raiz')), []);
});

test('variante fallida no deja nada escrito', () => {
  const d = tmp(); const c = config(d, { variantes: [{ id: 'v1', modelo: 'm.bbmodel' }, { id: 'v2', modelo: 'no_existe.bbmodel' }] });
  const r = correr([c], d);
  assert.equal(r.status, 1);
  assert.deepEqual(fs.readdirSync(path.join(d, 'raiz')), []);
});

test('symlink colgante que escapa rechazado', () => {
  const raiz = tmp(), fuera = tmp();
  fs.symlinkSync(path.join(fuera, 'no_existe'), path.join(raiz, 'enlace'));
  rechaza(() => resolverSalida(raiz, 'enlace/sub', 'x', {}), /enlace simbólico/);
});

test('errores del CLI sin rutas absolutas', () => {
  const d = tmp(); const c = config(d, { variantes: [{ id: 'v1', modelo: 'no_existe.bbmodel' }] });
  const r = correr([c], d);
  assert.equal(r.status, 1);
  assert.ok(!r.stderr.includes(d), r.stderr);
});

test('config mal formada: errores claros', () => {
  const d = tmp();
  for (const [extra, re] of [[{ variantes: 'x' }, /variantes debe ser/], [{ variantes: [{ id: 'a' }] }, /exactamente uno de "modelo" o "elements"/],
    [{ variantes: [{ id: 'a', modelo: 'm.bbmodel', quitar_cubos: 'cloth' }] }, /quitar_cubos debe ser/]]) {
    const r = correr([config(d, extra)], d);
    assert.equal(r.status, 1); assert.match(r.stderr, re);
  }
});

test('data URI sin coma da error claro', () => {
  const d = tmp(); escribirModelo(d);
  const m = JSON.parse(fs.readFileSync(path.join(d, 'm.bbmodel'), 'utf8'));
  m.textures[0].source = 'data:image/png;base64';
  fs.writeFileSync(path.join(d, 'm.bbmodel'), JSON.stringify(m));
  rechaza(() => leerBbmodel(path.join(d, 'm.bbmodel')), /data URI/);
});

test('symlink con .. en el destino que escapa tras otro enlace rechazado', () => {
  const raiz = tmp(), fuera = tmp();
  fs.mkdirSync(path.join(fuera, 'sub'));
  fs.symlinkSync(path.join(fuera, 'sub'), path.join(raiz, 'ok'));
  fs.symlinkSync('ok/..', path.join(raiz, 'enlace'));
  rechaza(() => resolverSalida(raiz, 'enlace/out', 'x', {}), /enlace simbólico/);
});

test('symlink relativo que se queda dentro admitido', () => {
  const raiz = tmp();
  fs.mkdirSync(path.join(raiz, 'a/b'), { recursive: true });
  fs.symlinkSync('a/b/..', path.join(raiz, 'enlace'));
  assert.ok(resolverSalida(raiz, 'enlace/out', 'x', {}).png.endsWith('x.png'));
});

test('archivo de salida que es symlink rechazado', () => {
  const raiz = tmp(), fuera = tmp();
  fs.mkdirSync(path.join(raiz, 'o'));
  fs.symlinkSync(path.join(fuera, 'robado.png'), path.join(raiz, 'o', 'x.png'));
  rechaza(() => resolverSalida(raiz, 'o', 'x', {}), /archivo de salida es un enlace/);
  fs.symlinkSync(path.join(fuera, 'f.json'), path.join(raiz, 'o', 'y.giro.json'));
  rechaza(() => resolverSalida(raiz, 'o', 'y', {}), /archivo de salida es un enlace/);
  fs.symlinkSync(path.join(fuera, 'g.png'), path.join(raiz, 'o', 'fija_z.png'));
  rechaza(() => resolverSalida(raiz, 'o', 'z', { fija: true }), /archivo de salida es un enlace/);
});

test('pack instalado alcanzado por symlink rechazado', () => {
  const raiz = tmp();
  fs.mkdirSync(path.join(raiz, 'servidor_pruebas_bedrock'));
  fs.mkdirSync(path.join(raiz, 'real_rp', 'warland_experiencias'), { recursive: true });
  fs.symlinkSync(path.join(raiz, 'real_rp'), path.join(raiz, 'servidor_pruebas_bedrock', 'resource_packs'));
  rechaza(() => resolverSalida(raiz, 'real_rp/warland_experiencias', 'x', {}), /pack instalado/);
});

test('raiz alcanzada por symlink con ruta . admitida; directorio symlink que escapa rechazado', () => {
  const real_ = tmp(), fuera = tmp(), enlaces = tmp();
  const via = path.join(enlaces, 'raiz');
  fs.symlinkSync(real_, via);
  assert.ok(resolverSalida(via, '.', 'x', {}).png.endsWith('x.png'));
  fs.symlinkSync(fuera, path.join(real_, 'salida'));
  rechaza(() => resolverSalida(via, 'salida', 'x', {}), /enlace simbólico/);
});

// Task 6: modo stdin espejo de hogar_render.cjs
const { renderizarVista } = await imp('tools/giro/render.mjs');
const { calcularMarcos } = await imp('tools/giro/encuadre.mjs');
const stdinEntrada = (extra = {}) => {
  const rgba = new Uint8Array(4 * 4 * 4);
  for (let i = 0; i < 16; i++) rgba.set([200, 100, 50, 255], i * 4);
  return { elements: [cubo('a')], width: 4, rgba: Buffer.from(rgba).toString('base64'), ...extra };
};
const correrStdin = (lado, entrada) => spawnSync(process.execPath, [CLI, String(lado)], {
  input: typeof entrada === 'string' ? entrada : JSON.stringify(entrada), maxBuffer: 64 * 1024 * 1024 });

test('stdin espejo', () => {
  const r = correrStdin(16, [stdinEntrada()]);
  assert.equal(r.status, 0, String(r.stderr));
  assert.equal(r.stdout.length, 32 * 16 * 16 * 4);
  const o = correrStdin(16, [stdinEntrada({ angle: 0 })]);
  assert.notDeepEqual(o.stdout.subarray(0, 16 * 16 * 4), r.stdout.subarray(0, 16 * 16 * 4));
  assert.equal(correrStdin(16, [stdinEntrada(), stdinEntrada()]).stdout.length, 2 * 32 * 16 * 16 * 4);
});

test('stdin coincide con renderizarVista y calcularMarcos en modo hogar (fontanería; la equivalencia real es "stdin real")', () => {
  const e = stdinEntrada(), lado = 16, bytes = lado * lado * 4;
  const r = correrStdin(lado, [e]);
  const modelo = { elements: e.elements, ancho: 4, alto: 4, rgba: Buffer.from(e.rgba, 'base64') };
  const { marcos } = calcularMarcos(e.elements, { vistas: 32, azimutInicial: -2.54, lado, modo: 'hogar' });
  for (let i = 0; i < 32; i++) {
    const ours = renderizarVista(modelo, -2.54 + i * 2 * Math.PI / 32, marcos[i], { lado });
    assert.deepEqual(new Uint8Array(r.stdout.subarray(i * bytes, (i + 1) * bytes)), ours, `vista ${i}`);
  }
});

test('stdin lado 600 sin tope de atlas', () => {
  assert.equal(correrStdin(600, [stdinEntrada()]).status, 0);
  const r = correrStdin(1100, [stdinEntrada()]);
  assert.notEqual(r.status, 0);
  assert.match(String(r.stderr), /1100/); assert.match(String(r.stderr), /1024/);
});

test('stdin entrada invalida', () => {
  for (const entrada of ['{roto', {}, [stdinEntrada({ rgba: Buffer.alloc(10).toString('base64') })], [stdinEntrada({ elements: 'x' })], [stdinEntrada({ width: 0 })]]) {
    const r = correrStdin(16, entrada);
    assert.notEqual(r.status, 0, JSON.stringify(entrada).slice(0, 40));
    assert.ok(String(r.stderr).length > 0);
  }
});

test('stdin real: byte a byte contra hogar_render.cjs', t => {
  const raiz = process.env.WARLAND_EXTERNAL_ROOT;
  if (!raiz) return t.skip('falta WARLAND_EXTERNAL_ROOT: prueba stdin contra Hogar omitida');
  const cjs = path.join(raiz, 'experiencias/addon/tools/hogar_render.cjs');
  const bb = path.join(raiz, 'experiencias/models_src/hogar/modelos/estante.bbmodel');
  if (!fs.existsSync(cjs) || !fs.existsSync(bb)) return t.skip('faltan hogar_render.cjs o estante.bbmodel bajo WARLAND_EXTERNAL_ROOT');
  const m = JSON.parse(fs.readFileSync(bb, 'utf8'));
  const png = decodificarPng(Buffer.from(m.textures[0].source.split(',')[1], 'base64'));
  const entrada = JSON.stringify([{ elements: m.elements, width: png.ancho, rgba: Buffer.from(png.rgba).toString('base64'), angle: -1.08 }]);
  const ref = spawnSync(process.execPath, [cjs, '96'], { input: entrada, maxBuffer: 64 * 1024 * 1024 });
  const nuestro = correrStdin(96, entrada);
  assert.equal(ref.status, 0, String(ref.stderr)); assert.equal(nuestro.status, 0, String(nuestro.stderr));
  assert.ok(ref.stdout.equals(nuestro.stdout));
});

test('stdin con consumidor lento recibe todo, identico', async () => {
  const { spawn } = await import('node:child_process');
  const entrada = JSON.stringify([stdinEntrada()]);
  const esperado = correrStdin(160, entrada).stdout;
  const hijo = spawn(process.execPath, [CLI, '160'], { stdio: ['pipe', 'pipe', 'pipe'] });
  hijo.stdin.end(entrada);
  const trozos = [];
  hijo.stdout.pause();
  await new Promise((r) => setTimeout(r, 300));
  hijo.stdout.on('data', (c) => trozos.push(c));
  hijo.stdout.resume();
  const codigo = await new Promise((r) => hijo.on('close', r));
  assert.equal(codigo, 0);
  const total = Buffer.concat(trozos);
  assert.equal(total.length, 32 * 160 * 160 * 4);
  assert.ok(total.equals(esperado));
});

test('stdin lado y angle invalidos', () => {
  for (const lado of [0, 1025]) assert.notEqual(correrStdin(lado, [stdinEntrada()]).status, 0);
  const r = correrStdin(16, [stdinEntrada({ angle: 'x' })]);
  assert.notEqual(r.status, 0); assert.match(String(r.stderr), /angle/);
  assert.notEqual(correrStdin(16.5, [stdinEntrada()]).status, 0);
});

test('config reenvia margen', () => {
  const d = tmp(); const out = path.join(d, 'raiz', 'out', 'v1.png');
  correr([config(d)], d); const a = sha(out);
  correr([config(d, { margen: .5 })], d);
  assert.notEqual(sha(out), a);
});

const inline = (id, extra = {}) => ({ id, elements: [cubo('a')], textura: { ancho: 4, rgba_base64: stdinEntrada().rgba }, ...extra });
const correrCfgStdin = (cfg, cwd) => spawnSync(process.execPath, [CLI, '-'], { encoding: 'utf8', cwd, input: JSON.stringify(cfg) });

test('config por stdin con elements en linea escribe atlas y fragmento', () => {
  const d = tmp();
  const r = correrCfgStdin({ raiz: 'raiz', salida: 'out', espacio: 'e', prefijo: 'g', variantes: [inline('v1', { azimut_inicial: -1.08 })] }, d);
  assert.equal(r.status, 0, r.stderr);
  const out = path.join(d, 'raiz', 'out');
  assert.deepEqual(fs.readdirSync(out).sort(), ['v1.giro.json', 'v1.png']);
  const inf = JSON.parse(r.stdout)[0];
  assert.equal(inf.comparacion.ok, true);
});

test('variante: exactamente uno de modelo o elements; rutas siguen vigiladas', () => {
  const d = tmp();
  assert.equal(correrCfgStdin({ variantes: [{ ...inline('v1'), modelo: 'm.bbmodel' }] }, d).status, 1);
  const r = correrCfgStdin({ raiz: 'raiz', salida: 'servidor_pruebas_bedrock/resource_packs/x', variantes: [inline('v1')] }, d);
  assert.equal(r.status, 1); assert.match(r.stderr, /pack instalado/);
  assert.equal(correrCfgStdin({ variantes: [inline('v1', { textura: { ancho: 4, rgba_base64: 'AAAA' } })] }, d).status, 1);
});

test('salidas duplicadas entre variantes rechazadas', () => {
  const d = tmp();
  const r = correrCfgStdin({ fija: true, variantes: [inline('a'), inline('fija_a'), inline('a')] }, d);
  assert.equal(r.status, 1); assert.match(r.stderr, /choca/);
  assert.deepEqual(fs.readdirSync(d), []);
});

test('encuadre, margen y pivote invalidos', () => {
  const d = tmp();
  for (const extra of [{ encuadre: 'Hogar' }, { margen: 0 }, { margen: 1.5 }, { pivote: [1] }, { pivote: [1, 'x'] }]) {
    const r = correrCfgStdin({ ...extra, variantes: [inline('v')] }, d);
    assert.equal(r.status, 1, JSON.stringify(extra));
  }
});

test('bbmodel: omite locators y falla con varias texturas', () => {
  const d = tmp();
  escribirModelo(d, { elements: [cubo('a'), { name: 'loc', type: 'locator', origin: [0, 0, 0] }] });
  const r = leerBbmodel(path.join(d, 'm.bbmodel'));
  assert.equal(r.elements.length, 1); assert.match(r.avisos[0], /loc/);
  const c = config(d); // reescribe con 3 cubos; ahora el modelo con locator
  escribirModelo(d, { elements: [cubo('a'), { name: 'loc', type: 'locator' }] });
  const out = correr([c], d);
  assert.equal(out.status, 0, out.stderr);
  assert.ok(JSON.parse(out.stdout)[0].limitaciones.some(l => /loc/.test(l)));
  escribirModelo(d, { elements: [{ ...cubo('b'), faces: { up: cara(1) } }] });
  const e = correr([c], d);
  assert.equal(e.status, 1); assert.match(e.stderr, /varias texturas no soportadas en v1/);
});
