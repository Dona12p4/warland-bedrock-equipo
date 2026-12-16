import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const {loadRegistry, validateRegistry} = await import(pathToFileURL(path.resolve('tools/router/registry.mjs')).href);
const ids = await import(pathToFileURL(path.resolve('tools/common/ids.mjs')).href);
const protocol = await import('../sdk/protocol.js');

const base = () => ({
  schemaVersion: 1,
  consumers: [{
    addonId: 'a', contractVersion: 1, rpPath: 'x',
    interfaces: [{interfaceId: 'i', design: {kind: 'namespace', control: 'ns.root'}, legacyTitlePrefixes: ['Agenda de Warland · ']}],
  }],
});
const mutate = (fn) => { const d = base(); fn(d); return d; };

test('el registro real carga con 4 consumidores', () => {
  const r = loadRegistry(path.resolve('registro/consumidores.json'));
  assert.deepEqual(r.consumers.map((c) => c.addonId), ['exp', 'venue', 'cajero', 'warland_ui']);
  const ui = r.consumers.find((c) => c.addonId === 'warland_ui');
  assert.equal(ui.rpPath, 'addon/resource_packs');
  // 0.1.4: diagnostico retirado del RP distribuido; 0.2.0: interfaz demo (namespace propio, sin prefijo heredado).
  assert.deepEqual(ui.interfaces, [{interfaceId: 'demo', design: {kind: 'namespace', control: 'warland_ui_demo.demo'}}]);
});

test('acepta el documento base', () => { assert.doesNotThrow(() => validateRegistry(base())); });

const bad = {
  'rechaza addonId inválido': (d) => { d.consumers[0].addonId = 'Bad|Id'; },
  'rechaza interfaceId inválido': (d) => { d.consumers[0].interfaces[0].interfaceId = 'x'.repeat(33); },
  'rechaza interfaceId duplicado en un addon': (d) => { d.consumers[0].interfaces.push({interfaceId: 'i', design: {kind: 'namespace', control: 'n.c'}}); },
  'rechaza dos consumidores con el mismo addonId': (d) => { d.consumers.push({...d.consumers[0], interfaces: []}); },
  'rechaza prefijo heredado vacío': (d) => { d.consumers[0].interfaces[0].legacyTitlePrefixes = ['']; },
  'rechaza prefijos heredados solapados': (d) => { d.consumers[0].interfaces[0].legacyTitlePrefixes = ['Agenda', 'Agenda de Warland · ']; },
  'rechaza prefijos heredados idénticos entre consumidores': (d) => { d.consumers.push({addonId: 'b', contractVersion: 1, rpPath: 'y', interfaces: [{interfaceId: 'j', design: {kind: 'namespace', control: 'n.c'}, legacyTitlePrefixes: ['Agenda de Warland · ']}]}); },
  'rechaza más de un legacyFactory': (d) => {
    const f = {routes: {long_form: '@a.b', custom_form: '@c.d'}};
    d.consumers[0].legacyFactory = f;
    d.consumers.push({addonId: 'b', contractVersion: 1, rpPath: 'y', interfaces: [], legacyFactory: f});
  },
  'rechaza design desconocido': (d) => { d.consumers[0].interfaces[0].design = {kind: 'magia'}; },
  'rechaza control de namespace mal formado': (d) => { d.consumers[0].interfaces[0].design.control = 'sinpunto'; },
  'rechaza uiSpec en design inline': (d) => { d.consumers[0].interfaces[0].design = {kind: 'inline', prefix: 'p', panel: 'q', uiSpec: 'z'}; },
  'rechaza uiSpec con ruta absoluta': (d) => { d.consumers[0].interfaces[0].design.uiSpec = '/etc/x.ui.json'; },
  'rechaza uiSpec con ..': (d) => { d.consumers[0].interfaces[0].design.uiSpec = 'registro/../../fuera.ui.json'; },
  'rechaza uiSpec con .. al inicio': (d) => { d.consumers[0].interfaces[0].design.uiSpec = '../fuera.ui.json'; },
  'rechaza uiSpec con barra invertida': (d) => { d.consumers[0].interfaces[0].design.uiSpec = 'registro\\x.ui.json'; },
  'rechaza schemaVersion desconocida': (d) => { d.schemaVersion = 2; },
  'rechaza contractVersion distinta de 1': (d) => { d.consumers[0].contractVersion = 2; },
  'rechaza rpPath ausente': (d) => { delete d.consumers[0].rpPath; },
};
for (const [name, fn] of Object.entries(bad)) {
  test(name, () => assert.throws(() => validateRegistry(mutate(fn)), /Registro inválido/));
}

test('uiSpec es opcional en namespace', () => {
  assert.doesNotThrow(() => validateRegistry(mutate((d) => { d.consumers[0].interfaces[0].design.uiSpec = 'registro/ui/x.json'; })));
});

test('loadRegistry informa en español si el archivo falta o no es JSON', () => {
  assert.throws(() => loadRegistry('/no/existe.json'), /No se pudo leer/);
  const f = path.join(fs.mkdtempSync(path.join(process.env.TMPDIR ?? '/tmp', 'reg-')), 'r.json');
  fs.writeFileSync(f, '{no');
  assert.throws(() => loadRegistry(f), /no es JSON válido/);
});

test('ID_PATTERN y makeMark de tools/common/ids.mjs coinciden con sdk/protocol.ts', () => {
  const src = fs.readFileSync(path.resolve('sdk/protocol.ts'), 'utf8');
  const m = src.match(/export const ID_PATTERN = (\/.*\/);/);
  assert.ok(m, 'ID_PATTERN no encontrado en protocol.ts');
  assert.equal(String(ids.ID_PATTERN), m[1]);
  assert.equal(ids.makeMark('exp', 'journal'), protocol.makeMark('exp', 'journal'));
  assert.throws(() => ids.makeMark('Exp', 'x'));
});
