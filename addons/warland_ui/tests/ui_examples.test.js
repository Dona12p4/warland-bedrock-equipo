// Ejemplos de transiciones (registro/ui/ejemplos/): datos del creador que solo se aplican si una
// pieza los referencia por `anim`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const load = (p) => import(pathToFileURL(path.resolve(p)).href);
const {validateSpec} = await load('tools/ui/schema.mjs');
const {generateUi, serializeUi} = await load('tools/ui/generate.mjs');
const {main} = await load('tools/ui/cli.mjs');

const DIR = path.resolve('registro/ui/ejemplos');
const EXAMPLES = path.join(DIR, 'animaciones.ejemplo.json');
const examples = () => JSON.parse(fs.readFileSync(EXAMPLES, 'utf8'));
const readFixture = (name) => JSON.parse(fs.readFileSync(path.resolve('tests/fixtures/ui', name), 'utf8'));
const NS = 'prueba_catalogo';

/** Descripción mínima con tres piezas (una de catálogo) y, opcionalmente, animaciones y referencias. */
function minimal({animations, refs = {}} = {}) {
  const cat = readFixture('catalogo.ui.json');
  const pick = (id) => structuredClone(cat.tree.children.find((b) => b.id === id));
  const header = pick('titulo');
  const bar = pick('avance');
  const notice = pick('aviso');
  for (const [b, key] of [[header, 'header'], [bar, 'bar'], [notice, 'notice']]) if (refs[key] !== undefined) b.anim = refs[key];
  return {
    schemaVersion: 1, namespace: NS, addonId: 'prueba', interfaceId: 'catalogo',
    ...(animations !== undefined ? {animations} : {}),
    tree: {type: 'page', id: 'hoja', size: [306, 174], background: {texture: 'textures/catalogo/hoja'}, children: [header, bar, notice]},
  };
}
const REFS = {header: 'apertura', bar: ['giro_pagina_salida'], notice: 'aparicion'};

const ANIM_KEYS = ['anims', 'anim_type', 'initial_uv', 'frame_count', 'from', 'to', 'duration', 'easing', 'next'];
function* keysOf(v) {
  if (Array.isArray(v)) for (const x of v) yield* keysOf(x);
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { yield k; yield* keysOf(x); }
}

test('los ejemplos son datos válidos: cuatro animaciones, next existentes y sin ciclos', () => {
  const ex = examples();
  assert.deepEqual(Object.keys(ex), ['animations']);
  assert.deepEqual(Object.keys(ex.animations).sort(), ['aparicion', 'apertura', 'giro_pagina_entrada', 'giro_pagina_salida']);
  assert.equal(ex.animations.giro_pagina_salida.next, 'giro_pagina_entrada');
  assert.equal(ex.animations.giro_pagina_salida.anim_type, 'size');
  assert.equal(ex.animations.giro_pagina_entrada.anim_type, 'size');
  assert.equal(ex.animations.aparicion.anim_type, 'alpha');
  assert.doesNotThrow(() => validateSpec(minimal({animations: ex.animations})));
  for (const [name, a] of Object.entries(ex.animations)) {
    assert.equal(a.cycle, undefined, `${name} sin ciclo`);
    if (a.next !== undefined) assert.ok(a.next in ex.animations, `${name}.next`);
  }
});

test('el generador acepta los ejemplos referenciados por anim (incluida una pieza del catálogo)', () => {
  const {doc} = generateUi(minimal({animations: examples().animations, refs: REFS}));
  const kids = doc.root.controls.map((e) => Object.values(e)[0]);
  assert.deepEqual(kids[1].anims, [`@${NS}.${NS}_apertura`]);
  assert.deepEqual(kids[2].anims, [`@${NS}.${NS}_giro_pagina_salida`]);
  assert.deepEqual(kids[3].anims, [`@${NS}.${NS}_aparicion`]);
  assert.equal(doc[`${NS}_giro_pagina_salida`].next, `@${NS}.${NS}_giro_pagina_entrada`);
  const ex = examples().animations;
  for (const name of Object.keys(ex)) {
    const {next: _n, ...fields} = ex[name];
    const {next: _m, ...out} = doc[`${NS}_${name}`];
    assert.deepEqual(out, fields, `${name} se copia tal cual`);
  }
  const refs = [...JSON.stringify(doc).matchAll(/@([A-Za-z0-9_]+)\./g)].map((m) => m[1]);
  assert.ok(refs.length >= 4);
  for (const r of refs) assert.equal(r, NS);
});

test('sin anim no hay animación: ni claves de animación ni anims, y bytes idénticos', () => {
  const without = serializeUi(generateUi(minimal()).doc);
  const empty = serializeUi(generateUi(minimal({animations: {}})).doc);
  assert.ok(without.equals(empty));
  const doc = JSON.parse(without.toString('utf8'));
  for (const k of keysOf(doc)) assert.ok(!ANIM_KEYS.includes(k), `clave de animación ${k}`);
  assert.deepEqual(Object.keys(doc), ['namespace', 'root']);
  // Las instantáneas de 9a y del catálogo no dependen del archivo de ejemplos.
  for (const [spec, snap] of [['completo.ui.json', 'completo.esperado.json'], ['catalogo.ui.json', 'catalogo.esperado.json']]) {
    const bytes = serializeUi(generateUi(readFixture(spec)).doc).toString('utf8');
    assert.equal(bytes, fs.readFileSync(path.resolve('tests/fixtures/ui', snap), 'utf8'), snap);
  }
});

test('los ejemplos no se aplican solos: el generador no lee registro/ui/ejemplos', () => {
  for (const f of fs.readdirSync(path.resolve('tools/ui'))) {
    const text = fs.readFileSync(path.resolve('tools/ui', f), 'utf8');
    assert.doesNotMatch(text, /ejemplos|animaciones\.ejemplo/, `tools/ui/${f} menciona los ejemplos`);
  }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wlui-ej-'));
  try {
    const specPath = path.join(dir, 'sin_anim.ui.json');
    fs.writeFileSync(specPath, JSON.stringify(minimal()));
    const rp = path.join(dir, 'rp');
    const origOut = process.stdout.write;
    process.stdout.write = () => true;
    let code;
    try { code = main(['--spec', specPath, '--rp', rp], {cwd: path.resolve('.')}); } finally { process.stdout.write = origOut; }
    assert.equal(code, 0);
    const out = JSON.parse(fs.readFileSync(path.join(rp, `ui/${NS}.json`), 'utf8'));
    for (const k of keysOf(out)) assert.ok(!ANIM_KEYS.includes(k), `clave de animación ${k}`);
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
});

test('README de ejemplos en español: anim, animations, ejemplos y nada por defecto', () => {
  const text = fs.readFileSync(path.join(DIR, 'README.md'), 'utf8');
  for (const re of [/`anim`/, /`animations`/, /ejemplo/i, /por defecto/i, /duration/, /easing/, /copia/i]) assert.match(text, re);
});
