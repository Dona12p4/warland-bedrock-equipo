// Reproductor P1, Task 8: CLI `revisar` (proceso hijo, packs inventados en un directorio temporal).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

const imp = (p) => import(pathToFileURL(path.resolve(p)).href);
const {crearPack, packSano, packReferenciasRotas} = await imp('tests/helpers/packs_prueba.mjs');
const cli = path.resolve('tools/simulador/revisor/cli.mjs');
const OVERRIDES = {
  exp: 'tests/fixtures/rps/experiencias', venue: 'tests/fixtures/rps/venue', cajero: 'tests/fixtures/rps/cajero', warland_ui: 'tests/fixtures/rps/warland_ui',
};
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'sim-rev-cli-'));

function hashDir(dir) {
  const h = crypto.createHash('sha256');
  const andar = (d) => {
    for (const e of fs.readdirSync(d, {withFileTypes: true}).sort((a, b) => a.name.localeCompare(b.name))) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) andar(p); else h.update(`${path.relative(dir, p)}\0`).update(fs.readFileSync(p));
    }
  };
  andar(dir);
  return h.digest('hex');
}

function ejecutar(args, env = {}) {
  return spawnSync(process.execPath, [cli, ...args], {encoding: 'utf8', timeout: 90000, env: {...process.env, ...env}});
}

test('pack sano: código 0 y JSON sin hallazgos; rutas nunca absolutas', () => {
  const d = packSano(tmp());
  const antes = hashDir(d);
  const r = ejecutar(['--pack', d, '--json']);
  assert.equal(r.status, 0, r.stderr);
  const j = JSON.parse(r.stdout);
  assert.deepEqual(j.hallazgos, []);
  assert.equal(j.packs.length, 1);
  assert.ok(!path.isAbsolute(j.packs[0].ruta), j.packs[0].ruta);
  assert.ok(!r.stdout.includes(os.homedir()));
  assert.ok(!r.stderr.includes(os.homedir()));
  assert.equal(hashDir(d), antes);
});

test('referencias rotas: código 2 y resumen legible; --solo colisiones lo deja en 0', () => {
  const d = packReferenciasRotas(tmp());
  const r = ejecutar(['--pack', d]);
  assert.equal(r.status, 2, r.stderr);
  assert.match(r.stdout, /Resumen:/);
  assert.ok(!r.stdout.includes(os.homedir()));
  assert.equal(ejecutar(['--pack', d, '--solo', 'colisiones']).status, 0);
});

test('argumentos inválidos: código 1 con el motivo en stderr', () => {
  const d = packSano(tmp());
  const casos = [
    [['--pack', d, '--solo', 'nada'], /nada/],
    [['--pack', '/no/existe'], /existe/],
    [['--bp', d], /--bp/],
    [['--zzz'], /--zzz/],
    [['--pack', d, '--bp', '/no/existe'], /existe/],
  ];
  for (const [args, patron] of casos) {
    const r = ejecutar(args);
    assert.equal(r.status, 1, args.join(' '));
    assert.match(r.stderr, patron);
    assert.match(r.stderr, /Uso:/);
  }
});

test('--bp explícito se usa como BP del pack', () => {
  const rp = packSano(tmp());
  const bp = crearPack(tmp(), {'scripts/main.js': 'export const x = 1;\n'});
  const r = ejecutar(['--pack', rp, '--bp', bp, '--json']);
  assert.equal(r.status, 0, r.stderr);
  const j = JSON.parse(r.stdout);
  assert.ok(j.packs[0].bp && !path.isAbsolute(j.packs[0].bp));
  assert.ok(!j.avisos.some((a) => /sin BP hermano/.test(a)));
});

test('--mundo: revisa los packs del mundo y añade el supuesto de orden', () => {
  const servidor = tmp();
  const mundo = path.join(servidor, 'worlds', 'm');
  const a = packSano(path.join(servidor, 'resource_packs', 'a'));
  const b = packReferenciasRotas(path.join(servidor, 'resource_packs', 'b'));
  const mf = path.join(a, 'manifest.json');
  fs.writeFileSync(mf, fs.readFileSync(mf, 'utf8').replace('cccccccc-0000-4000-8000-000000000003', 'cccccccc-0000-4000-8000-0000000000aa'));
  const uuid = (d) => JSON.parse(fs.readFileSync(path.join(d, 'manifest.json'), 'utf8')).header.uuid;
  fs.mkdirSync(mundo, {recursive: true});
  fs.writeFileSync(path.join(mundo, 'world_resource_packs.json'), JSON.stringify([{pack_id: uuid(a), version: [1, 0, 0]}, {pack_id: uuid(b), version: [1, 0, 0]}]));
  const antes = [hashDir(a), hashDir(b)];
  const r = ejecutar(['--mundo', mundo, '--json']);
  assert.equal(r.status, 2, r.stderr);
  const j = JSON.parse(r.stdout);
  assert.ok(j.supuestos.some((s) => /primero de world_resource_packs/.test(s)));
  assert.equal(j.packs.length, 2);
  assert.deepEqual([hashDir(a), hashDir(b)], antes);
  // --pack dentro del mundo: solo ese se revisa; el otro es contexto
  const solo = JSON.parse(ejecutar(['--mundo', mundo, '--pack', a, '--json']).stdout);
  assert.equal(solo.packs.length, 1);
});

test('sin argumentos: revisa los RP del registro efectivo', () => {
  const r = ejecutar(['--json'], {WARLAND_SIM_RP_OVERRIDES: JSON.stringify(OVERRIDES)});
  assert.ok([0, 2].includes(r.status), r.stderr);
  const j = JSON.parse(r.stdout);
  const nombres = j.packs.map((p) => p.nombre);
  for (const id of Object.keys(OVERRIDES)) assert.ok(nombres.includes(id), `${id} en ${nombres}`);
  for (const p of j.packs) assert.ok(!path.isAbsolute(p.ruta), p.ruta);
  assert.ok(!r.stdout.includes(os.homedir()));
});

test('--mundo con disposición de servidor: el BP se encuentra en behavior_packs del servidor', () => {
  const servidor = tmp();
  const mundo = path.join(servidor, 'worlds', 'm');
  const rp = packSano(path.join(servidor, 'resource_packs', 'rp'));
  const uuid = JSON.parse(fs.readFileSync(path.join(rp, 'manifest.json'), 'utf8')).header.uuid;
  crearPack(path.join(servidor, 'behavior_packs', 'bp'), {
    'manifest.json': {format_version: 2, header: {name: 'BP', uuid: 'bbbbbbbb-0000-4000-8000-000000000001', version: [1, 0, 0]}, modules: [{type: 'script', uuid: 'bbbbbbbb-0000-4000-8000-000000000002', version: [1, 0, 0]}], dependencies: [{uuid, version: [1, 0, 0]}]},
    'scripts/main.js': 'export const x = 1;\n',
  });
  fs.mkdirSync(mundo, {recursive: true});
  fs.writeFileSync(path.join(mundo, 'world_resource_packs.json'), JSON.stringify([{pack_id: uuid, version: [1, 0, 0]}]));
  const r = ejecutar(['--mundo', mundo, '--json']);
  assert.equal(r.status, 0, r.stderr);
  const j = JSON.parse(r.stdout);
  assert.ok(j.packs[0].bp, 'BP encontrado');
  assert.ok(!path.isAbsolute(j.packs[0].bp));
  assert.ok(!j.avisos.some((a) => /sin BP hermano/.test(a)));
});

test('sin cliente vanilla: el aviso no lleva rutas absolutas', () => {
  const d = packSano(tmp());
  const falso = path.join(tmp(), 'no_existe');
  for (const env of [{WARLAND_BEDROCK_VERSION_DIR: falso}, {HOME: path.join(tmp(), 'casa_falsa'), WARLAND_BEDROCK_VERSION_DIR: ''}]) {
    const r = ejecutar(['--pack', d, '--json'], env);
    assert.ok([0, 2].includes(r.status), r.stderr);
    const j = JSON.parse(r.stdout);
    const aviso = j.avisos.find((a) => /cliente vanilla/.test(a));
    assert.ok(aviso, JSON.stringify(j.avisos));
    assert.ok(!r.stdout.includes(os.homedir()), 'sin el home real');
    assert.ok(!r.stdout.includes(os.tmpdir()), 'sin el directorio temporal');
    assert.ok(!/(^|[\s(])\/[\w.-]+\//.test(aviso), aviso);
  }
});
