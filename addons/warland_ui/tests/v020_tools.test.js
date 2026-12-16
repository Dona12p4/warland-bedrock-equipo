// 0.2.0: `--budget` y `--explain` del CLI del enrutador.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import {pathToFileURL} from 'node:url';

const load = (p) => import(pathToFileURL(path.resolve(p)).href);
const {main} = await load('tools/router/cli.mjs');
const {explainTitle, formatExplain, literalsOf} = await load('tools/router/explain.mjs');
const {measureBudget, measureTree, formatBudget, pngSize, loadNamespaces} = await load('tools/router/budget.mjs');
const {buildServerForm, ROUTER_CONTROL, PROBE_CONTROL} = await load('tools/router/generate.mjs');
const {parseCondition, evalCond} = await load('tools/router/condition.mjs');
const {loadRegistry} = await load('tools/router/registry.mjs');
const {FIXTURE_RPS} = await load('tests/helpers/fixture_rps.mjs');

const ROOT = path.resolve('.');
const REGISTRY = path.join(ROOT, 'registro/consumidores.json');
const registry = () => loadRegistry(REGISTRY);
const rpArgs = Object.entries(FIXTURE_RPS).flatMap(([id, p]) => ['--rp', `${id}=${p}`]);

function run(args) {
  let out = '';
  let err = '';
  const o = process.stdout.write;
  const e = process.stderr.write;
  process.stdout.write = (s) => { out += s; return true; };
  process.stderr.write = (s) => { err += s; return true; };
  try { return {code: main(args, {cwd: ROOT}), out, err}; } finally { process.stdout.write = o; process.stderr.write = e; }
}

const TITLES = [
  '[WLUI1|warland_ui|demo]WLUI-SONDA Demo de Warland UI', '[WLUI1|exp|journal]Cuaderno de pesca · Bitácora[seca]',
  'Cuaderno de pesca · Mapa', '[WLUI1|venue|agenda]Bestiario de Warland · I', 'Maestría de Warland · x',
  '[WLUI1|warland_ui|diagnostic]WLUI-SONDA Warland UI', 'WARLAND | Libro', 'Cofre', '', '[WLUI1|desconocido|x]',
  'Cuaderno de pesca · [WLUI1|warland_ui|demo]', '[WLUI1|exp|journal][WLUI1|warland_ui|demo]',
];

// ---- --explain ---------------------------------------------------------------------------------------

test('explain: exactamente una ganadora y coincide con los filtros del server_form generado', () => {
  const doc = buildServerForm(registry(), FIXTURE_RPS).serverForm;
  const entries = doc[ROUTER_CONTROL].controls.filter((e) => Object.keys(e)[0] !== PROBE_CONTROL);
  const filterOf = (entry) => {
    const [key, body] = Object.entries(entry)[0];
    const target = Array.isArray(body.bindings) ? body : doc[key.split('@server_form.')[1]];
    return target.bindings.find((b) => b.target_property_name === '#visible').source_property_name;
  };
  for (const title of TITLES) {
    const r = explainTitle(registry(), title);
    assert.equal(r.winners.length, 1, title);
    const fromDoc = entries.filter((e) => evalCond(parseCondition(filterOf(e)), title)).map((e) => Object.keys(e)[0].split('@')[0]);
    assert.deepEqual(r.winners, fromDoc, title);
    for (const f of r.filters) assert.equal(f.expression, filterOf(entries.find((e) => Object.keys(e)[0].split('@')[0] === f.child)));
  }
});

test('explain: demo solo-marca, cuaderno por marca o por rama heredada, respaldo', () => {
  const winner = (t) => explainTitle(registry(), t).winners[0];
  assert.equal(winner('[WLUI1|warland_ui|demo]WLUI-SONDA Demo de Warland UI'), 'warland_ui_demo');
  assert.equal(winner('Cuaderno de pesca · Mapa'), 'exp_journal');
  assert.equal(winner('Cofre'), 'cajero');
  const legacy = explainTitle(registry(), 'Cuaderno de pesca · Mapa').filters.find((f) => f.child === 'exp_journal');
  assert.deepEqual(legacy.branches, [{kind: 'marca', value: false}, {kind: 'heredada', value: true}]);
  const text = formatExplain(explainTitle(registry(), 'Cuaderno de pesca · Mapa'));
  assert.match(text, /Gana: exp_journal/);
  assert.match(text, /rama heredada/);
  assert.match(formatExplain(explainTitle(registry(), 'Cofre')), /ninguna marca registrada ni ningún prefijo heredado/);
  assert.match(formatExplain(explainTitle(registry(), '[WLUI1|warland_ui|demo]WLUI-SONDA')), /la sonda se dibuja encima/);
});

test('explain: literales sin repetir y su presencia en el título', () => {
  assert.deepEqual(literalsOf(parseCondition("((not ((#title_text - 'a') = #title_text)) and ((#title_text - 'a' - 'b') = #title_text))")), ['a', 'b']);
  const r = explainTitle(registry(), '[WLUI1|warland_ui|demo]x');
  assert.equal(r.literals.find((l) => l.text === '[WLUI1|warland_ui|demo]').present, true);
  assert.equal(r.literals.find((l) => l.text === 'Cuaderno de pesca · ').present, false);
});

test('CLI --explain: no necesita los RP y no escribe; título vacío válido; no se combina con --check/--budget', () => {
  const a = run(['--registry', REGISTRY, '--explain', '[WLUI1|warland_ui|demo]WLUI-SONDA Demo de Warland UI', '--rp', 'exp=/no/existe']);
  assert.equal(a.code, 0, a.err);
  assert.match(a.out, /Gana: warland_ui_demo/);
  assert.equal(run(['--explain', '']).code, 0);
  assert.equal(run(['--explain']).code, 1);
  assert.match(run(['--explain', 'x', '--check']).err, /no se combinan/);
  assert.match(run(['--budget', '--check']).err, /no se combinan/);
});

// ---- --budget ----------------------------------------------------------------------------------------

/** PNG mínimo válido de w×h (RGBA). */
function png(w, h) {
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    return Buffer.concat([len, Buffer.from(type, 'ascii'), data, Buffer.alloc(4)]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(Buffer.alloc(1))), chunk('IEND', Buffer.alloc(0))]);
}

test('pngSize: lee la cabecera IHDR (blanco.png real y uno sintético); undefined si no es PNG', () => {
  assert.deepEqual(pngSize(path.resolve('addon/resource_packs/textures/ui/warland_ui/blanco.png')), {w: 1, h: 1});
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wlui-png-'));
  fs.writeFileSync(path.join(dir, 'a.png'), png(2048, 16));
  fs.writeFileSync(path.join(dir, 'b.png'), 'no');
  assert.deepEqual(pngSize(path.join(dir, 'a.png')), {w: 2048, h: 16});
  assert.equal(pngSize(path.join(dir, 'b.png')), undefined);
  assert.equal(pngSize(path.join(dir, 'c.png')), undefined);
});

test('measureTree: herencia, referencias, plantilla de rejilla, animaciones, bindings sin condición, texturas y externas', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wlui-bud-'));
  fs.mkdirSync(path.join(dir, 'textures/ui'), {recursive: true});
  fs.writeFileSync(path.join(dir, 'textures/ui/grande.png'), png(2048, 512));
  const ns = {
    a: {
      namespace: 'a',
      raiz: {type: 'panel', controls: [
        {hijo: {type: 'image', texture: 'textures/ui/grande', alpha: '@a.fundido', bindings: [{binding_name: '#x'}, {binding_name: '#y', binding_condition: 'once'}]}},
        {'copia@a.base': {}},
        {'vanilla@common.cosa': {}},
        {rejilla: {type: 'grid', grid_item_template: 'a.celda'}},
      ]},
      'base@a.base_de_base': {bindings: [{binding_type: 'view', source_property_name: "('textures/ui/grande')", target_property_name: '#texture'}]},
      base_de_base: {type: 'image', controls: [{dentro: {type: 'label'}}]},
      celda: {type: 'label', anims: ['@a.fundido']},
      fundido: {anim_type: 'alpha', from: 0, to: 1},
    },
  };
  const m = measureTree(ns, 'a.raiz', {x: dir});
  // raiz, hijo, copia (base + dentro), vanilla (externa), rejilla, celda
  assert.equal(m.controles, 7);
  assert.equal(m.sinCondicion, 2);
  assert.equal(m.animaciones, 2);
  assert.equal(m.texturas, 1);
  assert.equal(m.resueltas, 1);
  assert.equal(m.mb, 4);
  assert.deepEqual(m.grandes, ['textures/ui/grande (2048x512)']);
  assert.equal(m.externas, 1);
});

test('measureBudget: una fila por hijo del enrutador más la sonda; números con las fixtures', () => {
  const doc = buildServerForm(registry(), FIXTURE_RPS).serverForm;
  const rows = measureBudget(registry(), FIXTURE_RPS, doc);
  assert.deepEqual(rows.map((r) => r.ruta), ['exp_journal', 'venue_agenda', 'warland_ui_demo', 'cajero', `${PROBE_CONTROL} (no es ruta)`]);
  const by = Object.fromEntries(rows.map((r) => [r.ruta, r]));
  assert.equal(by.warland_ui_demo.controles, 7);
  assert.equal(by.warland_ui_demo.animaciones, 0);
  assert.ok(by.cajero.controles > by.exp_journal.controles, 'el libro de Cajero es el más caro');
  assert.ok(by.cajero.animaciones > 0);
  assert.ok(by.exp_journal.controles > 50);
  assert.equal(by[`${PROBE_CONTROL} (no es ruta)`].sinCondicion, 0, 'la sonda no tiene bindings por fotograma');
  assert.ok(loadNamespaces(FIXTURE_RPS, doc).warland_book);
  const text = formatBudget(rows);
  assert.match(text, /TOTAL \(todas se crean en cada long_form\)/);
  assert.match(text, /^ruta +controles +sin condición +animaciones/);
});

test('CLI --budget: imprime la tabla y el recuento de once, sin escribir', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wlui-bcli-'));
  const out = path.join(dir, 'server_form.json');
  const r = run(['--registry', REGISTRY, ...rpArgs, '--out', out, '--budget']);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /warland_ui_demo/);
  assert.match(r.out, /binding_condition "once" añadido en copias inline: exp\/journal \d+, venue\/agenda \d+/);
  assert.equal(fs.existsSync(out), false);
});
