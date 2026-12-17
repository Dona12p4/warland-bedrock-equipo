import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const load = (p) => import(pathToFileURL(path.resolve(p)).href);
const {main} = await load('tools/router/cli.mjs');
const {FIXTURE_RPS} = await load('tests/helpers/fixture_rps.mjs');

const ROOT = path.resolve('.');
const REGISTRY = path.join(ROOT, 'registro/consumidores.json');
const rpArgs = Object.entries(FIXTURE_RPS).flatMap(([id, p]) => ['--rp', `${id}=${p}`]);
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'wlui-cli-'));

function run(args, cwd = ROOT) {
  let out = '';
  let err = '';
  const origOut = process.stdout.write;
  const origErr = process.stderr.write;
  process.stdout.write = (s) => { out += s; return true; };
  process.stderr.write = (s) => { err += s; return true; };
  try {
    const code = main(args, {cwd});
    return {code, out, err};
  } finally {
    process.stdout.write = origOut;
    process.stderr.write = origErr;
  }
}

test('escribe el archivo y es idempotente', () => {
  const dir = tmp();
  const out = path.join(dir, 'server_form.json');
  const base = ['--registry', REGISTRY, ...rpArgs, '--out', out];
  const a = run(base);
  assert.equal(a.code, 0, a.err);
  const first = fs.readFileSync(out);
  assert.equal(JSON.parse(first.toString('utf8')).namespace, 'server_form');
  const b = run(base);
  assert.equal(b.code, 0, b.err);
  assert.ok(fs.readFileSync(out).equals(first));
});

test('--check: 0 al día, 1 modificado o ausente', () => {
  const dir = tmp();
  const out = path.join(dir, 'server_form.json');
  const base = ['--registry', REGISTRY, ...rpArgs, '--out', out];
  const missing = run([...base, '--check']);
  assert.equal(missing.code, 1);
  assert.match(missing.err, /node tools\/router\/cli\.mjs/);
  assert.equal(fs.existsSync(out), false, '--check nunca escribe');
  assert.equal(run(base).code, 0);
  assert.equal(run([...base, '--check']).code, 0);
  fs.appendFileSync(out, ' ');
  const stale = run([...base, '--check']);
  assert.equal(stale.code, 1);
  assert.match(stale.err, /desactualizado|difiere/);
});

test('consumidor duplicado: código 1 y mensaje en stderr, nada escrito', () => {
  const dir = tmp();
  const reg = JSON.parse(fs.readFileSync(REGISTRY, 'utf8'));
  reg.consumers.push(structuredClone(reg.consumers[0]));
  const regPath = path.join(dir, 'registro.json');
  fs.writeFileSync(regPath, JSON.stringify(reg));
  const out = path.join(dir, 'server_form.json');
  const r = run(['--registry', regPath, ...rpArgs, '--out', out]);
  assert.equal(r.code, 1);
  assert.match(r.err, /duplicado/);
  assert.equal(fs.existsSync(out), false);
});

test('argumentos inválidos: código 1 con mensaje', () => {
  const r = run(['--nope']);
  assert.equal(r.code, 1);
  assert.match(r.err, /--nope/);
  const bad = run(['--rp', 'sinigual']);
  assert.equal(bad.code, 1);
});

test('rutas por defecto: RPs externos resueltos con --external-root (solo lectura)', () => {
  // Sin raíz externa válida, el RP externo no existe y el fallo es un error claro, no una excepción.
  const r = run(['--registry', REGISTRY, '--external-root', path.join(tmp(), 'no_existe'), '--out', path.join(tmp(), 'x.json')]);
  assert.equal(r.code, 1);
  assert.match(r.err, /no se pudo leer|falta/i);
});

test('mensaje de desactualizado lista las raíces de RP usadas', () => {
  const out = path.join(tmp(), 'server_form.json');
  const r = run(['--registry', REGISTRY, ...rpArgs, '--out', out, '--check']);
  assert.equal(r.code, 1);
  for (const [id, p] of Object.entries(FIXTURE_RPS)) assert.ok(r.err.includes(`${id}: ${p}`), id);
});

test('guardia: no escribe bajo addon/ con RP de fixtures sin --allow-fixtures', () => {
  const out = path.join(tmp(), 'addon/resource_packs/ui/server_form.json');
  const base = ['--registry', REGISTRY, ...rpArgs, '--out', out];
  const r = run(base);
  assert.equal(r.code, 1);
  assert.match(r.err, /allow-fixtures/);
  assert.equal(fs.existsSync(out), false);
  assert.equal(run([...base, '--allow-fixtures']).code, 0);
  assert.equal(fs.existsSync(out), true);
  assert.equal(run([...base, '--check']).code, 0, '--check no se bloquea');
});
