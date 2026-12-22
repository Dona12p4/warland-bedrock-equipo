// Simulador F2, Task 2: lector brarchive, medirImagen, cliente vanilla y texturas (solo datos inventados).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

const imp = (p) => import(pathToFileURL(path.resolve(p)).href);
const {leerBrarchive, BrarchiveError} = await imp('tools/simulador/render/brarchive.js');
const {medirImagen} = await imp('tools/simulador/render/imagen.js');
const {localizarCliente, cargarUiVanilla, leerTexturaVanilla, indiceTexturasVanilla, leerArchivoVanilla, existeArchivoVanilla} = await imp('tools/simulador/render/cliente_vanilla.mjs');

const MAGIA = [0x7d, 0x27, 0x25, 0xb1, 0xa0, 0x52, 0x70, 0x26];
function escribirBrarchive(entradas, {version = 1} = {}) {
  const datos = entradas.map(([, b]) => Buffer.from(b));
  const total = datos.reduce((s, d) => s + d.length, 0);
  const out = Buffer.alloc(16 + 256 * entradas.length + total);
  Buffer.from(MAGIA).copy(out, 0);
  out.writeUInt32LE(entradas.length, 8);
  out.writeUInt32LE(version, 12);
  let off = 0;
  entradas.forEach(([nombre], i) => {
    const base = 16 + 256 * i;
    const nb = Buffer.from(nombre);
    out.writeUInt8(nb.length, base);
    nb.copy(out, base + 1);
    out.writeUInt32LE(off, base + 248);
    out.writeUInt32LE(datos[i].length, base + 252);
    datos[i].copy(out, 16 + 256 * entradas.length + off);
    off += datos[i].length;
  });
  return out;
}
const crc = (b) => zlib.crc32 ? zlib.crc32(b) : 0;
function png(w, h) {
  const chunk = (tipo, d) => {
    const l = Buffer.alloc(4); l.writeUInt32BE(d.length);
    const td = Buffer.concat([Buffer.from(tipo), d]);
    const c = Buffer.alloc(4); c.writeUInt32BE(crc(td) >>> 0);
    return Buffer.concat([l, td, c]);
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(Buffer.alloc(h * (1 + 4 * w)))), chunk('IEND', Buffer.alloc(0))]);
}
const jpeg = (w, h) => Buffer.from([0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08, h >> 8, h & 255, w >> 8, w & 255, 3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1, 0xff, 0xd9]);
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'sim-bra-'));
const escribir = (f, d) => { fs.mkdirSync(path.dirname(f), {recursive: true}); fs.writeFileSync(f, d); };

test('leerBrarchive devuelve nombres y bytes exactos', () => {
  const e = [['a.json', '{"namespace":"a","x":{"type":"panel"}}'], ['b.json', '{}'], ['vacio.json', '']];
  const m = leerBrarchive(new Uint8Array(escribirBrarchive(e)));
  assert.deepEqual([...m.keys()], ['a.json', 'b.json', 'vacio.json']);
  for (const [n, b] of e) assert.equal(Buffer.from(m.get(n)).toString(), b);
});

test('leerBrarchive rechaza archivos inválidos con mensajes en español', () => {
  const ok = escribirBrarchive([['a.json', '{}'], ['b.json', '{"x":1}']]);
  const mala = Buffer.from(ok); mala[0] ^= 0xff;
  assert.throws(() => leerBrarchive(new Uint8Array(mala)), (e) => e instanceof BrarchiveError && /magia/.test(e.message));
  assert.throws(() => leerBrarchive(new Uint8Array(escribirBrarchive([['a', '{}']], {version: 2}))), (e) => e instanceof BrarchiveError && e.message.includes('versión de brarchive no soportada: 2'));
  assert.throws(() => leerBrarchive(new Uint8Array(ok.subarray(0, 16 + 256 + 100))), (e) => e instanceof BrarchiveError && /fuera del archivo/.test(e.message));
  assert.throws(() => leerBrarchive(new Uint8Array(ok.subarray(0, ok.length - 1))), (e) => e instanceof BrarchiveError && /fuera del archivo/.test(e.message));
  const largo = Buffer.from(ok); largo[16] = 250;
  assert.throws(() => leerBrarchive(new Uint8Array(largo)), (e) => e instanceof BrarchiveError && /nombre/.test(e.message));
  assert.throws(() => leerBrarchive(new Uint8Array(4)), BrarchiveError);
  assert.throws(() => leerBrarchive(new Uint8Array(escribirBrarchive([['a', '1'], ['a', '2']]))), /repetido/);
});

test('medirImagen: PNG, JPEG y basura', () => {
  assert.deepEqual(medirImagen(new Uint8Array(png(2, 2))), {ancho: 2, alto: 2});
  assert.deepEqual(medirImagen(new Uint8Array(jpeg(3, 5))), {ancho: 3, alto: 5});
  assert.equal(medirImagen(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])), undefined);
  assert.equal(medirImagen(new Uint8Array(0)), undefined);
  assert.equal(medirImagen(new Uint8Array(png(2, 2).subarray(0, 10))), undefined);
});

function clienteFalso(raiz, version, {ui = [['a.json', '{"namespace":"a"}']]} = {}) {
  for (const rp of ['vanilla_base', 'vanilla']) escribir(path.join(raiz, version, 'data/resource_packs', rp, '__brarchive/ui.brarchive'), escribirBrarchive(ui));
}

test('localizarCliente elige la versión mayor numérica e ignora etc', () => {
  const raiz = tmp();
  for (const v of ['1.26.65.1', '1.26.70.3', 'etc']) clienteFalso(raiz, v);
  const c = localizarCliente({env: {}, raiz});
  assert.equal(c.disponible, true);
  assert.equal(c.version, '1.26.70.3');
  assert.equal(c.archivos.length, 2);
  assert.match(c.archivos[0], /vanilla_base/);
  assert.match(c.archivos[1], /vanilla[\\/]__brarchive/);
  const d = localizarCliente({env: {WARLAND_BEDROCK_VERSION_DIR: path.join(raiz, '1.26.65.1')}, raiz});
  assert.equal(d.version, '1.26.65.1');
  const nada = localizarCliente({env: {}, raiz: path.join(raiz, 'no-existe')});
  assert.equal(nada.disponible, false);
  assert.ok(nada.motivo.includes(path.join(raiz, 'no-existe')));
});

test('cargarUiVanilla: JSON roto da aviso y conserva el resto; excluye defs y variables globales', () => {
  const raiz = tmp();
  clienteFalso(raiz, '1.26.70.3', {ui: [['bueno.json', '{"namespace":"ok"}'], ['roto.json', '{no'], ['_ui_defs.json', '{"ui_defs":[]}'], ['_global_variables.json', '{"$g":1}'], ['x.png', 'zz']]});
  const u = cargarUiVanilla(localizarCliente({env: {}, raiz}));
  assert.equal(u.version, '1.26.70.3');
  assert.equal(u.documentos.length, 2);
  assert.ok(u.documentos.every((d) => d.namespace === 'ok'));
  assert.deepEqual(u.variablesGlobales, {$g: 1});
  assert.equal(u.avisos.length, 2);
  assert.ok(u.avisos.every((a) => a.includes('roto.json')));
});

test('leerTexturaVanilla: brarchive sin mayúsculas, nineslice, cabo vacío, suelto y bol-orig', () => {
  const raiz = tmp();
  clienteFalso(raiz, '1.26.70.3');
  const van = path.join(raiz, '1.26.70.3/data/resource_packs/vanilla');
  const p = png(2, 2);
  escribir(path.join(van, '__brarchive/textures/ui.brarchive'), escribirBrarchive([['white.png', p], ['white.json', '{"nineslice_size":1,"base_size":[4,4]}'], ['solo_orig.png', png(9, 9)]]));
  escribir(path.join(van, '__brarchive/textures/ui.brarchive.bol-orig'), escribirBrarchive([['trampa.png', png(7, 7)]]));
  const vacio = escribirBrarchive([]); // cabo vacío de 16 bytes
  escribir(path.join(van, '__brarchive/textures/gui/newgui/buttons.brarchive'), vacio);
  const j = jpeg(3, 5);
  escribir(path.join(van, 'textures/gui/newgui/x.jpg'), j);
  const c = localizarCliente({env: {}, raiz});
  const t = leerTexturaVanilla(c, 'textures/ui/White');
  assert.equal(t.tipo, 'image/png');
  assert.deepEqual(Buffer.from(t.bytes), p);
  assert.deepEqual(t.nineslice, {nineslice_size: 1, base_size: [4, 4]});
  assert.equal(leerTexturaVanilla(c, 'textures/gui/newgui/buttons/y'), undefined);
  const x = leerTexturaVanilla(c, 'textures/gui/newgui/x');
  assert.equal(x.tipo, 'image/jpeg');
  assert.deepEqual(Buffer.from(x.bytes), j);
  assert.equal(leerTexturaVanilla(c, 'textures/ui/trampa'), undefined);
  assert.equal(leerTexturaVanilla(c, 'textures/ui/../../x'), undefined);
  assert.deepEqual(indiceTexturasVanilla(c, ['textures/ui/White', 'textures/ui/nada', 'textures/gui/newgui/x']), {
    'textures/ui/White': {ancho: 2, alto: 2, nineslice: {nineslice_size: 1, base_size: [4, 4]}},
    'textures/gui/newgui/x': {ancho: 3, alto: 5},
  });
});

const real = localizarCliente();
const OMITIR = real.disponible ? false : `AVISO: cliente vanilla no instalado en ${real.motivo ?? ''}`;
if (OMITIR) console.warn(OMITIR);

test('cliente real: version, namespaces y textura PNG', {skip: OMITIR}, () => {
  const u = cargarUiVanilla(real);
  const seleccion = process.env.WARLAND_BEDROCK_VERSION_DIR;
  if (seleccion) assert.equal(real.dirVersion, path.resolve(seleccion));
  const mayor = seleccion ? path.basename(path.resolve(seleccion)) : fs.readdirSync(path.dirname(real.dirVersion)).filter((n) => /^\d+(\.\d+){2,3}$/.test(n))
    .sort((a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 4; i++) { const d = (x[i] ?? 0) - (y[i] ?? 0); if (d) return d; } return 0; }).pop();
  assert.equal(u.version, mayor);
  assert.ok(u.documentos.some((d) => d.namespace === 'server_form' && Object.keys(d).some((k) => k.split('@')[0] === 'long_form')));
  assert.ok(u.documentos.some((d) => d.namespace === 'common'));
  const t = leerTexturaVanilla(real, 'textures/ui/White');
  assert.deepEqual([...t.bytes.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
});

test('leerArchivoVanilla: una entrada vacía del brarchive cuenta como ausente y se usa el archivo suelto', () => {
  const raiz = tmp();
  clienteFalso(raiz, '1.26.70.3');
  for (const rp of ['vanilla_base', 'vanilla']) {
    const base = path.join(raiz, '1.26.70.3/data/resource_packs', rp);
    escribir(path.join(base, '__brarchive/materials.brarchive'), escribirBrarchive([['entity.material', '']]));
  }
  escribir(path.join(raiz, '1.26.70.3/data/resource_packs/vanilla/materials/entity.material'), '{"materials":{}}');
  const c = localizarCliente({env: {}, raiz});
  assert.equal(Buffer.from(leerArchivoVanilla(c, 'materials/entity.material')).toString(), '{"materials":{}}');
  assert.equal(existeArchivoVanilla(c, 'materials/entity.material'), true);
  assert.equal(leerArchivoVanilla(c, 'materials/otro.material'), undefined);
});

const enGit = (() => { try { execFileSync('git', ['rev-parse', '--is-inside-work-tree'], {stdio: 'ignore'}); return true; } catch { return false; } })();
if (!enGit) console.warn('AVISO: guardia de licencia omitida, el directorio no es un checkout de git');

test('guardia de licencia: ningún brarchive ni archivo con la magia en el repo', {skip: enGit ? false : 'no es un checkout de git'}, () => {
  const lista = execFileSync('git', ['ls-files'], {encoding: 'utf8'}).split('\n').filter(Boolean);
  assert.ok(!lista.some((f) => f.endsWith('.brarchive')));
  assert.ok(!lista.some((f) => /comparacion\/capturas\/.*_juego\.png$/.test(f)), 'las capturas del juego pueden mostrar UI vanilla: no se commitean');
  for (const f of lista.filter((x) => /^(tools\/simulador|tests\/fixtures)\//.test(x))) {
    const fd = fs.openSync(f, 'r');
    const b = Buffer.alloc(8);
    const n = fs.readSync(fd, b, 0, 8, 0);
    fs.closeSync(fd);
    assert.ok(!(n === 8 && b.equals(Buffer.from(MAGIA))), `${f} empieza con la magia brarchive`);
  }
});

test('las imágenes de las carpetas vanilla versionadas completan el catálogo, sin afectar a la UI', async () => {
  const raiz = tmp();
  clienteFalso(raiz, '1.26.71.1');
  const c = localizarCliente({env: {}, raiz});
  const rp = path.dirname(c.dirVanilla);
  const {listarVanilla} = await imp('tools/simulador/render/cliente_vanilla.mjs');
  const clave = 'textures/items/echo_shard';
  const capas = ['vanilla_1.2.9', 'vanilla_1.2.10', 'vanilla_1.3.0.bol-orig', 'otra_1.5.0'];
  for (const [i, dir] of capas.entries()) {
    escribir(path.join(rp, dir, '__brarchive/textures/items.brarchive'), escribirBrarchive([
      ['echo_shard.png', png(10+i, 16)], ['echo_shard.json', '{"nineslice":3}'], ['existente.png', png(1, 2)]
    ]));
    escribir(path.join(rp, dir, 'ui/extra.json'), '{}');
  }
  escribir(path.join(c.dirVanilla, 'textures/items/existente.png'), png(7, 8));
  escribir(path.join(rp, capas[0], 'textures/blocks/suelto.png'), png(4, 5));
  escribir(path.join(rp, capas[2], 'textures/items/ajeno.png'), png(8, 9));
  const antes = cargarUiVanilla(c);
  assert.deepEqual(indiceTexturasVanilla(c, [clave])[clave], {ancho:11, alto:16, nineslice:{nineslice:3}});
  assert.deepEqual(medirImagen(leerArchivoVanilla(c, clave+'.png')), {ancho:11, alto:16});
  assert.ok(existeArchivoVanilla(c, clave+'.png'));
  assert.deepEqual(listarVanilla(c, 'textures/items').filter(x=>x.endsWith('.png')), [clave+'.png','textures/items/existente.png']);
  assert.equal(medirImagen(leerTexturaVanilla(c, 'textures/items/existente').bytes).ancho, 7);
  assert.equal(medirImagen(leerTexturaVanilla(c, 'textures/blocks/suelto').bytes).alto, 5);
  assert.equal(leerArchivoVanilla(c, 'ui/extra.json'), undefined);
  assert.equal(leerTexturaVanilla(c, 'textures/items/ajeno'), undefined);
  assert.equal(leerTexturaVanilla(c, 'textures/items/desconocido'), undefined);
  assert.equal(leerArchivoVanilla(c, 'textures/../textures/items/echo_shard.png'), undefined);
  assert.deepEqual(cargarUiVanilla(c),antes);
});


test('las capas se consultan una vez por cliente y las entradas vacías no ocultan versiones anteriores', () => {
  const instancias = [tmp(), tmp()].map((raiz, i) => {
    clienteFalso(raiz, '1.26.71.1');
    const cliente = localizarCliente({env: {}, raiz});
    const rp = path.dirname(cliente.dirVanilla);
    escribir(path.join(rp,'vanilla_1.20.0/__brarchive/textures/items.brarchive'), escribirBrarchive([
      ['echo_shard.png', Buffer.alloc(0)], ['otra.jpg', png(21, 8)]
    ]));
    escribir(path.join(rp,'vanilla_1.19.80/textures/items/echo_shard.png'), png(12+i, 12));
    escribir(path.join(rp,'vanilla_1.19.80/textures/items/otra.png'), png(19, 8));
    return cliente;
  });
  const readdir = fs.readdirSync;
  const consultas = [];
  try {
    fs.readdirSync = function(dir, ...args) {
      if (path.basename(dir) === 'resource_packs') consultas.push(dir);
      return readdir(dir, ...args);
    };
    for (const [i, c] of instancias.entries()) {
      for (let intento = 0; intento < 2; intento++) {
        const t = leerTexturaVanilla(c, 'textures/items/echo_shard');
        assert.equal(medirImagen(t.bytes).ancho, 12+i);
        assert.equal(leerTexturaVanilla(c, 'textures/items/otra')?.tipo, 'image/jpeg');
      }
    }
  } finally {
    fs.readdirSync = readdir;
  }
  assert.deepEqual(consultas, instancias.map(c => path.dirname(c.dirVanilla)));
});

