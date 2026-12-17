// Experiencias 0.15.3: exp/hogar (catálogo de carpintería) es una interfaz distinta de exp/journal.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const load = (p) => import(pathToFileURL(path.resolve(p)).href);
const {loadRegistry} = await load('tools/router/registry.mjs');
const {buildServerForm} = await load('tools/router/generate.mjs');
const {explainTitle} = await load('tools/router/explain.mjs');
const {resolveRps, DEFAULT_EXTERNAL_ROOT} = await load('tools/router/cli.mjs');
const {FIXTURE_RPS} = await load('tests/helpers/fixture_rps.mjs');

const registry = () => loadRegistry(path.resolve('registro/consumidores.json'));
const exp = () => registry().consumers.find((c) => c.addonId === 'exp');
const winners = (t) => explainTitle(registry(), t).winners;

test('exp/hogar está registrado como namespace propio y journal queda igual', () => {
  const [journal, hogar, ...resto] = exp().interfaces;
  assert.equal(resto.length, 0);
  assert.deepEqual(journal, {interfaceId: 'journal', design: {kind: 'namespace', control: 'warland_experiencias_cuaderno.warland_experiencias_cuaderno'}, legacyTitlePrefixes: ['Cuaderno de pesca · ']});
  assert.deepEqual(hogar, {interfaceId: 'hogar', design: {kind: 'namespace', control: 'warland_experiencias_hogar.warland_experiencias_hogar'}, legacyTitlePrefixes: ['Hogar · Catálogo de muebles']});
});

test('el título marcado [WLUI1|exp|hogar] enruta a hogar y no a journal', () => {
  assert.deepEqual(winners('[WLUI1|exp|hogar]Hogar · Catálogo de muebles'), ['exp_hogar']);
  assert.deepEqual(winners('[WLUI1|exp|hogar]x'), ['exp_hogar']);
  assert.deepEqual(winners('[WLUI1|exp|journal]x'), ['exp_journal']);
});

test('prefijos heredados: cada uno va a su interfaz', () => {
  assert.deepEqual(winners('Hogar · Catálogo de muebles · pino'), ['exp_hogar']);
  assert.deepEqual(winners('Cuaderno de pesca · Bitácora'), ['exp_journal']);
});

test('una marca de journal no abre hogar aunque el título lleve el prefijo de hogar (y viceversa)', () => {
  assert.deepEqual(winners('[WLUI1|exp|journal]Hogar · Catálogo de muebles'), ['exp_journal']);
  assert.deepEqual(winners('[WLUI1|exp|hogar]Cuaderno de pesca · x'), ['exp_hogar']);
});

test('el generador envuelve ambos controles sin copiarlos', () => {
  const {serverForm} = buildServerForm(registry(), FIXTURE_RPS);
  assert.ok(!Object.keys(serverForm).some((k) => k.startsWith('warland_experiencias_')));
  const router = serverForm.warland_ui_router.controls;
  for (const [id, ctl] of [['exp_journal', 'warland_experiencias_cuaderno.warland_experiencias_cuaderno'], ['exp_hogar', 'warland_experiencias_hogar.warland_experiencias_hogar']]) {
    const child = router.find((e) => id in e)[id];
    assert.ok(child.controls[0][`${id}@${ctl}`] !== undefined, id);
  }
});

const EXTERNAL = process.env.WARLAND_EXTERNAL_ROOT;
test('con el RP real de Experiencias, ambos controles existen y están en _ui_defs', {skip: EXTERNAL ? false : 'sin WARLAND_EXTERNAL_ROOT'}, () => {
  const rps = resolveRps(registry(), {cwd: path.resolve('.'), externalRoot: EXTERNAL ?? DEFAULT_EXTERNAL_ROOT});
  const defs = JSON.parse(fs.readFileSync(path.join(rps.exp, 'ui/_ui_defs.json'), 'utf8')).ui_defs;
  for (const i of exp().interfaces) {
    const [ns, root] = i.design.control.split('.');
    const doc = JSON.parse(fs.readFileSync(path.join(rps.exp, `ui/${ns}.json`), 'utf8'));
    assert.equal(doc.namespace, ns);
    assert.ok(doc[root], `${ns}.${root}`);
    assert.ok(defs.includes(`ui/${ns}.json`));
  }
  assert.doesNotThrow(() => buildServerForm(registry(), rps, {outRp: path.resolve('addon/resource_packs')}));
});
