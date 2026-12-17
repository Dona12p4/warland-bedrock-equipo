import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const {literalesDeTitulo, prefijosMinimos, deducirRp} =
  await import(pathToFileURL(path.resolve('tools/registro/deducir.mjs')).href);
const rps = 'tests/fixtures/rps';

test('literalesDeTitulo lee los literales restados al título', () => {
  const doc = JSON.parse(fs.readFileSync(`${rps}/experiencias/ui/warland_experiencias_hogar.json`, 'utf8'));
  const lit = literalesDeTitulo(doc);
  assert.ok(lit.includes('[WLUI1|exp|hogar]'));
  assert.ok(lit.includes('Hogar · Catálogo de muebles'));
  assert.equal(new Set(lit).size, lit.length);
});

test('prefijosMinimos descarta marcas, etiquetas y prefijos contenidos', () => {
  assert.deepEqual(
    prefijosMinimos(['Cuaderno de pesca · ', 'Cuaderno de pesca · Guía', '[portada]', '[WLUI1|exp|journal]']),
    ['Cuaderno de pesca · ']);
});

test('deducirRp deduce cuaderno y catálogo de experiencias', () => {
  const r = deducirRp('exp', `${rps}/experiencias`);
  assert.deepEqual(r.errores, []);
  const con = r.archivos.filter((a) => a.marcas.length);
  assert.equal(con.length, 2);
  const cuaderno = con.find((a) => a.marcas[0].interfaceId === 'journal');
  assert.equal(cuaderno.control, 'warland_experiencias_cuaderno.warland_experiencias_cuaderno');
  assert.deepEqual(cuaderno.prefijos, ['Cuaderno de pesca · ']);
  assert.deepEqual(cuaderno.marcas, [{addonId: 'exp', interfaceId: 'journal'}]);
  const hogar = con.find((a) => a.marcas[0].interfaceId === 'hogar');
  assert.equal(hogar.control, 'warland_experiencias_hogar.warland_experiencias_hogar');
  assert.deepEqual(hogar.prefijos, ['Hogar · Catálogo de muebles']);
});

test('deducirRp ignora archivos sin marca (cajero)', () => {
  const r = deducirRp('cajero', `${rps}/cajero`);
  assert.deepEqual(r.errores, []);
  assert.ok(r.archivos.length > 0);
  assert.ok(r.archivos.every((a) => a.marcas.length === 0));
  assert.ok(r.archivos.every((a) => !['ui/_ui_defs.json', 'ui/server_form.json'].includes(a.archivo)));
});

test('deducirRp con warland_ui deduce el control de la demo', () => {
  const r = deducirRp('warland_ui', 'addon/resource_packs');
  assert.deepEqual(r.errores, []);
  assert.deepEqual(r.avisos, []);
  const demo = r.archivos.find((a) => a.archivo === 'ui/warland_ui_demo.json');
  assert.deepEqual(demo.marcas, [{addonId: 'warland_ui', interfaceId: 'demo'}]);
  assert.equal(demo.control, 'warland_ui_demo.demo');
});

test('un RP inexistente da aviso con la ruta, no excepción', () => {
  const r = deducirRp('x', 'no/existe');
  assert.deepEqual(r.errores, []);
  assert.equal(r.avisos.length, 1);
  assert.match(r.avisos[0], /no\/existe/);
});

test('el aviso de un RP inexistente no lleva rutas absolutas', () => {
  const r = deducirRp('x', path.resolve('no/existe'));
  assert.equal(r.avisos.length, 1);
  assert.ok(!r.avisos[0].includes(process.cwd()), r.avisos[0]);
  assert.doesNotMatch(r.avisos[0], /(^|\s)\//);
  assert.match(r.avisos[0], /no\/existe\/ui/);
});

test('un JSON mal formado o con comentarios da error con el archivo y no detiene el resto', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wl-ded-'));
  try {
    fs.mkdirSync(path.join(dir, 'ui'));
    fs.writeFileSync(path.join(dir, 'ui', 'roto.json'), '{"namespace": ');
    fs.writeFileSync(path.join(dir, 'ui', 'bien.json'), '{"namespace": "bien", "bien": {"type": "panel"}}');
    fs.writeFileSync(path.join(dir, 'ui', 'comentado.json'), '// c\n{"namespace": "c"}');
    const r = deducirRp('x', dir);
    assert.equal(r.errores.length, 2);
    assert.match(r.errores.join('\n'), /ui\/roto\.json/);
    assert.match(r.errores.join('\n'), /ui\/comentado\.json/);
    assert.equal(r.archivos.length, 1);
    assert.equal(r.archivos[0].archivo, 'ui/bien.json');
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
});

test('la fixture mezclada junta prefijos de dos pantallas', () => {
  const r = deducirRp('exp', `${rps}/experiencias_mezclado`);
  assert.deepEqual(r.errores, []);
  assert.equal(r.archivos.length, 1);
  assert.ok(r.archivos[0].prefijos.includes('Cuaderno de pesca · '));
  assert.ok(r.archivos[0].prefijos.includes('Hogar · Catálogo de muebles'));
});

function rpTemporal(archivos, fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wl-ded-'));
  try {
    fs.mkdirSync(path.join(dir, 'ui'));
    for (const [n, c] of Object.entries(archivos)) fs.writeFileSync(path.join(dir, 'ui', n), JSON.stringify(c));
    fn(dir);
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
}
const restaMarca = (m) => ({type: 'label', bindings: [{binding_type: 'view', source_property_name: `(#title_text - '${m}')`, target_property_name: '#text'}]});

test('un archivo sin namespace y sin marca se ignora; con marca es error', () => {
  rpTemporal({
    '_global_variables.json': {'$x': 1},
    'vacio.json': {namespace: '', a: restaMarca('Hola · x')},
    'marcado.json': {a: restaMarca('[WLUI1|x|uno]')},
    'marcado_vacio.json': {namespace: '', a: restaMarca('[WLUI1|x|dos]')},
  }, (dir) => {
    const r = deducirRp('x', dir);
    assert.deepEqual(r.archivos, []);
    assert.deepEqual(r.avisos, []);
    assert.equal(r.errores.length, 2);
    assert.match(r.errores.join('\n'), /ui\/marcado\.json/);
    assert.match(r.errores.join('\n'), /ui\/marcado_vacio\.json/);
  });
});

test('el control candidato lo da la resta de la marca, no un texto que la muestra', () => {
  rpTemporal({
    'ns.json': {namespace: 'ns', otro: {type: 'panel', controls: [{t: {type: 'label', text: '[WLUI1|x|uno]'}}]},
      real: {type: 'panel', controls: [{t: restaMarca('[WLUI1|x|uno]')}]}},
  }, (dir) => {
    const r = deducirRp('x', dir);
    assert.equal(r.archivos[0].control, 'ns.real');
    assert.deepEqual(r.avisos, []);
  });
});

test('dos controles raíz que restan la marca dan control null y aviso con el archivo', () => {
  rpTemporal({
    'ns.json': {namespace: 'ns', a: restaMarca('[WLUI1|x|uno]'), b: restaMarca('[WLUI1|x|uno]')},
  }, (dir) => {
    const r = deducirRp('x', dir);
    assert.equal(r.archivos[0].control, null);
    assert.equal(r.avisos.length, 1);
    assert.match(r.avisos[0], /ui\/ns\.json/);
  });
});
