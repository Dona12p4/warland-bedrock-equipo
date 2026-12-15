import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

// Los tests compilados corren desde .test/tests; los manifiestos viven en la raiz del proyecto.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = (p) => JSON.parse(fs.readFileSync(path.join(root, p), 'utf8'));
const bp = read('addon/behavior_packs/manifest.json');
const rp = read('addon/resource_packs/manifest.json');

// UUID ajenos copiados como constantes (el puente y Venue viven fuera de este proyecto).
const FOREIGN = [
  '04af48db-cfb4-46fc-9c1d-88cde968b995', // puente
  '4c4eb426-3f3f-4c6c-a92b-d94710768b03', '54012c66-a49a-4474-bcbd-4ef42b1a4dc3', 'ac7a4c8e-0b8b-4ab6-8b16-68f5a5ae9927', // Venue BP
  '7f6687b1-c9cd-48c5-a0bb-4ce89992d6c5', '2c3c886a-a6d4-4b9e-9e01-c130572e2d4b', // Venue RP
];

test('version 0.1.2 y motor minimo 1.26.70 en ambos packs', () => {
  for (const m of [bp, rp]) {
    assert.deepEqual(m.format_version, 2);
    assert.deepEqual(m.header.version, [0, 1, 2]);
    assert.deepEqual(m.header.min_engine_version, [1, 26, 70]);
    for (const mod of m.modules) assert.deepEqual(mod.version, [0, 1, 2]);
  }
});

test('UUID nuevos, unicos y distintos de puente y Venue', () => {
  const own = [bp.header.uuid, rp.header.uuid, ...bp.modules.map((m) => m.uuid), ...rp.modules.map((m) => m.uuid)];
  assert.equal(new Set(own).size, own.length);
  for (const u of own) {
    assert.match(u, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    assert.ok(!FOREIGN.includes(u), u);
  }
});

test('el BP depende del RP y de las APIs estables fijadas', () => {
  const deps = bp.dependencies;
  assert.ok(deps.some((d) => d.uuid === rp.header.uuid));
  assert.ok(deps.some((d) => d.module_name === '@minecraft/server' && d.version === '2.12.0'));
  assert.ok(deps.some((d) => d.module_name === '@minecraft/server-ui' && d.version === '2.0.0'));
});

test('el modulo script apunta a scripts/src/main.js', () => {
  const s = bp.modules.find((m) => m.type === 'script');
  assert.equal(s.entry, 'scripts/src/main.js');
  assert.equal(s.language, 'javascript');
});

test('los nombres de cabecera no llevan numero de version', () => {
  for (const m of [bp, rp]) assert.doesNotMatch(m.header.name, /\d+\.\d+\.\d+/);
});
