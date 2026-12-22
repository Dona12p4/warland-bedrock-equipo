// Proyecto 5d, T1: medición headless sobre la tienda hermética; el perfil no altera la traza.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

const url = (p) => pathToFileURL(path.resolve(p)).href;
const registro = pathToFileURL(path.resolve('tools/simulador/node_registro.mjs')).href;
const TIENDA = path.resolve('tests/fixtures/sim/regresion/tienda');
const TODO = 'await api.avanzar(3); return {form: api.formularioActual(), dibujo: await api.dibujo(), huella: api.huella(), lista: await api.lista()};';

/** Hijo hermético; con `perfil` pasa un perfilador, con `lanza` hace fallar el escenario. */
function hijo({perfil, escenario = 'tienda'} = {}) {
  const codigo = `
    import {ejecutarHeadless} from ${JSON.stringify(url('tools/simulador/headless.mjs'))};
    import {crearPerfilador} from ${JSON.stringify(url('tools/simulador/perfil/perfilador.js'))};
    import {sim} from ${JSON.stringify(url('tools/simulador/mc/nucleo.js'))};
    const orig = sim._unTick;
    const perfilador = ${perfil ? 'crearPerfilador()' : 'undefined'};
    let salida;
    let error;
    let enPasos;
    let traza;
    try {
      traza = await ejecutarHeadless(${JSON.stringify(escenario)}, {dir: ${JSON.stringify(path.join(TIENDA, 'escenarios'))}, hermetico: true, ...(perfilador ? {perfilador} : {}), router: {registro: ${JSON.stringify(path.join(TIENDA, 'registro.json'))}, cwd: ${JSON.stringify(TIENDA)}}, pasos: async (api) => { enPasos = sim._unTick === orig; salida = await (async () => {${TODO}})(); }});
    } catch (e) { error = e.message; }
    console.log('@@' + JSON.stringify({salida, traza, error, perfil: perfilador?.resultado(), restaurado: sim._unTick === orig, enPasos}));
  `;
  const r = spawnSync(process.execPath, ['--import', registro, '--input-type=module', '-e', codigo], {encoding: 'utf8', timeout: 120000,
    env: Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('WARLAND_')))});
  const l = r.stdout.split('\n').find((x) => x.startsWith('@@'));
  assert.ok(l, r.stderr);
  return JSON.parse(l.slice(2));
}

test('perfil de la tienda hermética: tramos, cuenta y traza idéntica', () => {
  const con = hijo({perfil: true});
  const sin = hijo();
  const p = con.perfil;
  for (const id of ['escenario', 'recursos', 'recursos.documentos', 'recursos.texturas', 'recursos.resto', 'ui.calculo', 'ui.lista']) assert.ok(p.tramos[id], id);
  assert.equal(p.tramos.escenario.n, 1);
  assert.ok(p.tramos['ui.calculo'].n >= 1);
  assert.equal(p.tramos['recursos.vanilla'], undefined);
  assert.ok(p.ticks.n > 0);
  assert.ok(p.sin_atribuir_ms >= -1);
  for (const t of Object.values(p.tramos)) assert.ok(t.total_ms >= 0 && t.max_ms >= 0);
  const primer = ['escenario', 'recursos'].concat(Object.keys(p.tramos).filter((k) => k.startsWith('ui.') && k !== 'ui.resto'))
    .reduce((s, k) => s + (p.tramos[k]?.total_ms ?? 0), 0);
  assert.ok(Math.abs(p.sin_atribuir_ms + primer + p.ticks.total_ms - p.total_ms) < 0.01);
  assert.equal(JSON.stringify(con.traza), JSON.stringify(sin.traza));
  assert.equal(JSON.stringify(con.salida), JSON.stringify(sin.salida)); // incluye la huella
  assert.equal(con.restaurado, true);
  assert.equal(sin.restaurado, true);
  assert.equal(sin.enPasos, true); // apagado: sin envoltura durante pasos()
  assert.equal(con.enPasos, false);
});

test('si ejecutarEscenario lanza antes de medirTicks el finally no revienta', () => {
  const r = hijo({perfil: true, escenario: 'no_existe'});
  assert.ok(r.error);
  assert.doesNotMatch(r.error, /restaurar|undefined/);
  assert.equal(r.restaurado, true);
});
