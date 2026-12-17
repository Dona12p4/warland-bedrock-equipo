import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const verify = await import(pathToFileURL(path.resolve('tools/verify.mjs')).href);
const {FIXTURE_RPS} = await import(pathToFileURL(path.resolve('tests/helpers/fixture_rps.mjs')).href);
const {loadRegistry} = await import(pathToFileURL(path.resolve('tools/router/registry.mjs')).href);

test('superficie exportada y sin efectos al importar', () => {
  for (const name of ['checkRouterOwnership', 'checkUiDefs', 'checkManifestVersions', 'buildReleaseManifest', 'checkReleaseManifest', 'main']) {
    assert.equal(typeof verify[name], 'function', name);
  }
});

test('un RP namespace gestionado con server_form.json propio se rechaza', () => {
  const registry = loadRegistry(path.resolve('registro/consumidores.json'));
  assert.deepEqual(verify.checkRouterOwnership(registry, FIXTURE_RPS), []);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wlui-v-'));
  fs.mkdirSync(path.join(dir, 'ui'));
  fs.writeFileSync(path.join(dir, 'ui/server_form.json'), '{}');
  const other = structuredClone(registry.consumers.find((c) => c.addonId === 'warland_ui'));
  other.addonId = 'otro';
  other.interfaces = [{interfaceId: 'otra', design: {kind: 'namespace', control: 'warland_ui_diagnostic.root'}}];
  const errors = verify.checkRouterOwnership({...registry, consumers: [...registry.consumers, other]}, {...FIXTURE_RPS, otro: dir});
  assert.equal(errors.length, 1);
  assert.match(errors[0], /otro/);
});

test('checkUiDefs detecta un archivo listado que no existe', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wlui-v-'));
  fs.mkdirSync(path.join(dir, 'ui'));
  fs.writeFileSync(path.join(dir, 'ui/_ui_defs.json'), JSON.stringify({ui_defs: ['ui/server_form.json', 'ui/falta.json']}));
  fs.writeFileSync(path.join(dir, 'ui/server_form.json'), '{}');
  const errors = verify.checkUiDefs(dir);
  assert.equal(errors.length, 1);
  assert.match(errors[0], /falta\.json/);
});

test('checkManifestVersions: coincide con package.json y detecta desajustes', () => {
  assert.deepEqual(verify.checkManifestVersions(path.resolve('.')), []);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wlui-v-'));
  fs.cpSync(path.resolve('addon'), path.join(dir, 'addon'), {recursive: true, filter: (s) => !s.includes('scripts')});
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({version: '0.3.0'}));
  assert.ok(verify.checkManifestVersions(dir).length >= 2);
});

test('release manifest: hashes, sin pruebas, y comprobación detecta cambios', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wlui-v-'));
  fs.mkdirSync(path.join(dir, 'addon/behavior_packs/scripts'), {recursive: true});
  fs.mkdirSync(path.join(dir, 'addon/resource_packs/ui'), {recursive: true});
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({version: '0.1.0'}));
  fs.writeFileSync(path.join(dir, 'addon/behavior_packs/manifest.json'), '{}');
  fs.writeFileSync(path.join(dir, 'addon/behavior_packs/scripts/main.js'), 'x');
  fs.writeFileSync(path.join(dir, 'addon/behavior_packs/scripts/main.test.js'), 'x');
  fs.writeFileSync(path.join(dir, 'addon/resource_packs/ui/a.json'), '{}');
  const m = verify.buildReleaseManifest(dir);
  assert.equal(m.version, '0.1.0');
  assert.deepEqual(Object.keys(m.files).sort(), [
    'addon/behavior_packs/manifest.json', 'addon/behavior_packs/scripts/main.js', 'addon/resource_packs/ui/a.json',
  ]);
  assert.match(m.files['addon/resource_packs/ui/a.json'], /^[0-9a-f]{64}$/);
  fs.writeFileSync(path.join(dir, 'release_manifest.json'), JSON.stringify(m));
  assert.deepEqual(verify.checkReleaseManifest(dir), []);
  fs.writeFileSync(path.join(dir, 'addon/resource_packs/ui/a.json'), '{"x":1}');
  assert.equal(verify.checkReleaseManifest(dir).length, 1);
});
