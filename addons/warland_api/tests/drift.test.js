import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const drift = await import(pathToFileURL(path.resolve('tools/drift.mjs')).href);
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');

function setup({srcExp = '{"a":1}', instExp = '{"a":1}', srcVenue = '{"v":1}', instVenue = '{"v":1}'} = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'wlui-drift-'));
  const put = (rel, text) => { const f = path.join(root, rel, 'ui/server_form.json'); fs.mkdirSync(path.dirname(f), {recursive: true}); fs.writeFileSync(f, text); };
  put('experiencias/addon/RP', srcExp);
  put('venue/addon/resource_packs', srcVenue);
  put('servidor_pruebas_bedrock/resource_packs/warland_experiencias', instExp);
  put('servidor_pruebas_bedrock/resource_packs/warland_venue', instVenue);
  const registry = {consumers: [
    {addonId: 'exp', rpPath: '../experiencias/addon/RP', interfaces: [{interfaceId: 'journal', design: {kind: 'inline'}}]},
    {addonId: 'venue', rpPath: '../venue/addon/resource_packs', interfaces: [{interfaceId: 'agenda', design: {kind: 'inline'}}]},
    {addonId: 'cajero', rpPath: '../servidor_pruebas_bedrock/resource_packs/WARLAND_Cajero_RP', interfaces: [], legacyFactory: {}},
  ]};
  return {root, registry};
}

test('fuente e instalado idénticos: sin errores', () => {
  const {root, registry} = setup();
  assert.deepEqual(drift.checkInlineDrift(registry, root), []);
});

test('fuente distinta del instalado: error en español con consumidor y ambos hashes', () => {
  const {root, registry} = setup({instExp: '{"a":2}'});
  const errors = drift.checkInlineDrift(registry, root);
  assert.equal(errors.length, 1);
  assert.match(errors[0], /exp/);
  assert.ok(errors[0].includes(sha('{"a":1}')) && errors[0].includes(sha('{"a":2}')));
  assert.match(errors[0], /difiere/);
});

test('pack instalado ausente o consumidor inline sin mapa: error', () => {
  const {root, registry} = setup();
  fs.rmSync(path.join(root, 'servidor_pruebas_bedrock/resource_packs/warland_venue'), {recursive: true});
  assert.match(drift.checkInlineDrift(registry, root)[0], /venue.*no se encuentra/);
  registry.consumers.push({addonId: 'nuevo', rpPath: '../x', interfaces: [{interfaceId: 'i', design: {kind: 'inline'}}]});
  assert.ok(drift.checkInlineDrift(registry, root).some((e) => /nuevo.*sin pack instalado/.test(e)));
});

test('main devuelve 0 con coincidencia y 1 con discrepancia', () => {
  const ok = setup();
  const quiet = {out: () => {}, err: () => {}};
  fs.cpSync(path.resolve('registro'), path.join(ok.root, 'warland_api/registro'), {recursive: true});
  assert.equal(drift.main(['--external-root', ok.root], {cwd: path.join(ok.root, 'warland_api'), ...quiet}), 0);
  fs.writeFileSync(path.join(ok.root, 'servidor_pruebas_bedrock/resource_packs/warland_venue/ui/server_form.json'), 'otro');
  assert.equal(drift.main(['--external-root', ok.root], {cwd: path.join(ok.root, 'warland_api'), ...quiet}), 1);
});
