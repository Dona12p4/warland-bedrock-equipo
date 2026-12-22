// Regresiones, Task 3: reproducción por objetivo, dorados de 5a y api.clicObjetivo.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

const url = (p) => pathToFileURL(path.resolve(p)).href;
const registro = pathToFileURL(path.resolve('tools/simulador/node_registro.mjs')).href;
const TIENDA = path.resolve('tests/fixtures/sim/regresion/tienda');
await import(url('tools/simulador/node_registro.mjs')); // antes de cualquier módulo del simulador
const {resolverScroll, puntoDeBoton, planArrastre, centroDeVista} = await import(url('tools/simulador/recorrido/objetivo.js'));
const {parsearRecorrido} = await import(url('tools/simulador/recorrido/formato.js'));
const {localizarCliente} = await import(url('tools/simulador/render/cliente_vanilla.mjs'));

const S = 'main_screen_content/0:server_form_factory/0:warland_ui_router/0:regr_tienda/0:regr_tienda/1:lista/0:scroll_mouse/0:vista';
const GRABADA = {preset: 'pc-1080p', escalaGui: 3};
const MOVIL = {preset: 'movil-horizontal', escalaGui: 3};
const limpiar = [];
test.after(() => { for (const d of limpiar) fs.rmSync(d, {recursive: true, force: true}); });
const copiaTienda = (editar) => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'wl-obj-'));
  limpiar.push(d);
  fs.cpSync(TIENDA, d, {recursive: true});
  const f = path.join(d, 'rp/ui/regr_tienda.json');
  const j = JSON.parse(fs.readFileSync(f, 'utf8'));
  editar(j);
  fs.writeFileSync(f, JSON.stringify(j));
  return d;
};
const paso = (tipo, tick, campos) => ({tipo, tick, ...campos});
const recorrido = (pasos) => ({version: 1, escenario: 'tienda', pantalla: GRABADA, pasos});

/** Reproduce `rec` en un hijo hermético sobre la tienda (o una copia) con el modo y la pantalla dados. */
function reproducir(rec, {modo, pantalla, base = TIENDA, capturarLista = true, antes = '', tolerarErrores = false}) {
  const codigo = `
    import {ejecutarHeadless} from ${JSON.stringify(url('tools/simulador/headless.mjs'))};
    import {reproducirRecorrido, construirTraza} from ${JSON.stringify(url('tools/simulador/recorrido/reproducir.mjs'))};
    import {sim} from ${JSON.stringify(url('tools/simulador/mc/nucleo.js'))};
    const rec = ${JSON.stringify({...rec, pantalla})};
    let rep;
    const traza = await ejecutarHeadless('tienda', {dir: ${JSON.stringify(path.join(base, 'escenarios'))}, hermetico: true, pantalla: rec.pantalla, router: {registro: ${JSON.stringify(path.join(base, 'registro.json'))}, cwd: ${JSON.stringify(base)}}, pasos: async (api) => { ${antes} rep = await reproducirRecorrido(rec, api, sim, {modo: ${JSON.stringify(modo)}, capturarLista: ${capturarLista}}); }});
    console.log('@@' + JSON.stringify({rep, errores: traza.errores, texto: construirTraza({recorrido: rec, escenarioEjecutado: 'tienda', pasos: rep.pasos, huella: rep.huella, traza, errores: rep.errores, entorno: {hermetico: true, vanilla: false}})}));
  `;
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('WARLAND_')));
  const r = spawnSync(process.execPath, ['--import', registro, '--input-type=module', '-e', codigo], {encoding: 'utf8', cwd: process.cwd(), timeout: 120000, env});
  const l = r.stdout.split('\n').find((x) => x.startsWith('@@'));
  assert.ok(l, r.stderr);
  const s = JSON.parse(l.slice(2));
  if (!tolerarErrores) assert.deepEqual(s.errores, []);
  return {...s, pasos: s.rep.pasos, listas: s.rep.listas, traza: JSON.parse(s.texto)};
}
const tienda = JSON.parse(fs.readFileSync(path.join(TIENDA, 'recorrido.json'), 'utf8'));

// ---- dorados de 5a (traza byte-idéntica en coordenadas) ----
const OVERRIDES = {exp: 'tests/fixtures/rps/experiencias', venue: 'tests/fixtures/rps/venue', cajero: 'tests/fixtures/rps/cajero', warland_ui: 'tests/fixtures/rps/warland_ui'};
for (const [nombre, entrada] of [['traza_basico', 'basico'], ['traza_con_error', 'con_error']]) {
  test(`dorado 5a: ${entrada} sin cambios en coordenadas`, (t) => {
    const dorado = JSON.parse(fs.readFileSync(`tests/fixtures/sim/recorrido/${nombre}.json`, 'utf8'));
    const c = localizarCliente();
    if (c.disponible !== dorado.vanilla || c.version !== dorado.version) { console.warn(`AVISO: dorado ${entrada} omitido: el cliente vanilla no coincide`); t.skip('cliente vanilla distinto'); return; }
    const r = spawnSync(process.execPath, ['--import', registro, 'tools/simulador/recorrido/cli.mjs', `tests/fixtures/sim/recorrido/${entrada}.json`, '--escenarios', 'tests/fixtures/sim/scroll/escenarios'],
      {encoding: 'utf8', cwd: process.cwd(), timeout: 120000, env: {...process.env, WARLAND_SIM_RP_OVERRIDES: JSON.stringify(OVERRIDES)}});
    assert.equal(r.stdout, `${JSON.stringify(dorado.salida, null, 2)}\n`);
  });
}

// ---- objetivo.js, funciones puras ----
const P = 'main_screen_content/0:server_form_factory/0:warland_ui_router/4:scrollfix_vl/0:scrollfix_vl/0:lista/0:scroll_mouse/0:scroll_view';
const T = P.replace('scroll_mouse', 'scroll_touch');
test('resolverScroll', () => {
  assert.equal(resolverScroll(P, [{id: T, yMax: 80}]).id, T);
  assert.equal(resolverScroll(P.replace('4:', '5:'), [{id: T, yMax: 80}]).id, T);
  assert.equal(resolverScroll(P, [{id: P, yMax: 0}]).id, P);
  assert.equal(resolverScroll('x/0:scroll_mouse/0:a', [{id: 'y', yMax: 0}, {id: 'z', yMax: 5}]).id, 'z');
  assert.equal(resolverScroll('x/0:scroll_mouse/0:a', [{id: 'y', yMax: 3}, {id: 'z', yMax: 5}]), undefined);
  assert.equal(resolverScroll('x/0:scroll_mouse/0:a', [{id: 'y', yMax: 0}]), undefined);
});
test('resolverScroll: mismo id normalizado repetido y uno con yMax > 0', () => {
  const a = {id: 'r/0:scroll_touch/0:v', yMax: 0}, b = {id: 'r/1:scroll_touch/0:v', yMax: 9};
  assert.equal(resolverScroll('r/2:scroll_mouse/0:v', [a, b]), b);
});
test('planArrastre y centroDeVista', () => {
  const s = {vista: {x: 415, y: 233, w: 60, h: 40}};
  assert.deepEqual(centroDeVista(s), [445, 253]);
  assert.deepEqual(planArrastre(s, [365, 258], [365, 278]), {desde: [445, 253], hasta: [445, 273], via: [445, 260]});
  assert.deepEqual(planArrastre(s, [365, 258], [365, 238]), {desde: [445, 253], hasta: [445, 233], via: [445, 246]});
  assert.equal(planArrastre(s, [365, 258], [370, 258]), undefined);
});

async function escenaTienda(preset, base = TIENDA) {
  const {cargarRecursosUi} = await import(url('tools/simulador/render/recursos.mjs'));
  const {entornoDePayload} = await import(url('tools/simulador/render/entorno.js'));
  const {renderizarFormulario} = await import(url('tools/simulador/render/motor.js'));
  const {METRICAS_PRUEBA} = await import(url('tools/simulador/render/fuente.js'));
  const {espacioUi} = await import(url('tools/simulador/render/pantalla.js'));
  const pantalla = {preset, escalaGui: 3};
  const form = {id: 'f', titulo: '[WLUI1|regr|tienda]Tienda', cuerpo: 'pulsado: -', botones: Array.from({length: 8}, (_, i) => ({texto: `Artículo ${i}`, icono: 'textures/regr/boton'}))};
  const r = cargarRecursosUi({escenario: {nombre: 'tienda'}, rutasExtra: ['textures/regr/boton'], pantalla, router: {registro: path.join(base, 'registro.json'), cwd: base, hermetico: true}});
  const e = entornoDePayload({documentos: r.documentos, origenes: r.origenes, variablesGlobales: r.variablesGlobales, texturas: r.texturas}, preset, METRICAS_PRUEBA);
  const p = espacioUi(preset, 3);
  return {escena: renderizarFormulario({catalogo: e.catalogo, form, pantalla: {w: p.w, h: p.h}, medirTexto: e.medirTexto, tamanoTextura: e.tamanoTextura}), p};
}
test('puntoDeBoton sobre la tienda', async () => {
  const m = await escenaTienda('movil-horizontal');
  const f = (i) => puntoDeBoton(m.escena, i, m.p);
  assert.deepEqual(f(0), {x: 445, y: 238});
  assert.deepEqual(f(1), {x: 445, y: 248});
  assert.deepEqual(f(3), {x: 445, y: 268});
  assert.deepEqual(f(5), {motivo: 'recortado'});
  assert.deepEqual(f(9), {motivo: 'boton_ausente'});
  const g = await escenaTienda('pc-1080p');
  assert.deepEqual(puntoDeBoton(g.escena, 0, g.p), {x: 365, y: 238});
});
test('puntoDeBoton: sin_area', async () => {
  const base = copiaTienda((j) => { j.filas.controls[0].fila_0.size = [0, 10]; });
  const m = await escenaTienda('movil-horizontal', base);
  assert.deepEqual(puntoDeBoton(m.escena, 0, m.p), {motivo: 'sin_area'});
  assert.deepEqual(puntoDeBoton(m.escena, 1, m.p), {x: 445, y: 248});
});

// ---- mismo recorrido en dos pantallas ----
test('tienda: grabada (coordenadas) y movil (objetivo)', () => {
  const rec = parsearRecorrido(JSON.stringify(tienda));
  assert.ok(rec.ok, rec.error);
  const g = reproducir(tienda, {modo: 'coordenadas', pantalla: GRABADA});
  const m = reproducir(tienda, {modo: 'objetivo', pantalla: MOVIL});
  assert.match(g.traza.huella, /^[0-9a-f]{64}$/);
  assert.match(m.traza.huella, /^[0-9a-f]{64}$/);
  assert.notEqual(g.traza.huella, m.traza.huella);
  assert.deepEqual(g.traza.entorno, {hermetico: true, vanilla: false});
  assert.deepEqual(Object.keys(g.traza).slice(3, 6), ['recorrido', 'huella', 'entorno']);
  for (const s of [g, m]) {
    assert.deepEqual(s.pasos.map((p) => p.tick), [5, 8, 10, 10, 14, 15, 17]);
    assert.deepEqual(s.pasos.map((p) => p.retraso), [undefined, undefined, 1, undefined, undefined, undefined, undefined]);
    assert.deepEqual(s.pasos.map((p) => p.desplazamientos?.[0].y), [0, 0, 40, 40, 20, 0, undefined]);
    assert.equal(s.pasos[6].formulario, null);
    assert.deepEqual(s.pasos.slice(0, 6).map((p) => p.formulario.id), ['form_2', 'form_3', 'form_3', 'form_4', 'form_4', 'form_4']);
    assert.deepEqual(s.pasos.slice(0, 6).map((p) => p.resumen.textos[0]), ['pulsado: 0', 'pulsado: 3', 'pulsado: 3', 'pulsado: 5', 'pulsado: 5', 'pulsado: 5']);
    assert.ok(s.pasos.every((p) => !('objetivo_distinto' in p)));
  }
  const res = (x, ys) => [
    {x, y: 238, destino: 0, causa: 'ok'}, {x, y: 268, destino: 3, causa: 'ok'}, {x, y: 253, destino: null, causa: 'desplazado'},
    {x, y: 248, destino: 5, causa: 'ok'}, {x, y: ys, destino: null, causa: 'arrastre'}, {x, y: ys, destino: null, causa: 'desplazado'}, {cerrado: true},
  ];
  assert.deepEqual(g.pasos.map((p) => p.resultado), res(365, 278));
  assert.deepEqual(m.pasos.map((p) => p.resultado), res(445, 273));

  for (const s of [g, m]) {
    assert.deepEqual(Object.keys(s.listas), ['inicial', ...[0, 1, 2, 3, 4, 5].map((i) => `paso-000${i}`)]);
    for (const [k, l] of Object.entries(s.listas)) if (k !== 'paso-0002') assert.equal(l.length, 13, k);
  }
  const botones = (l) => l.filter((i) => i.boton).map((i) => i.boton.indice);
  assert.equal(m.listas['paso-0000'].find((i) => i.boton?.indice === 0).estilo.left, '1245px');
  assert.equal(m.listas['paso-0000'].find((i) => i.boton?.indice === 0).recorte.left, 1245);
  assert.deepEqual(botones(m.listas['paso-0002']), [4, 5, 6, 7]);
  assert.deepEqual(botones(m.listas['paso-0005']), [0, 1, 2, 3]);
  assert.equal(m.listas['paso-0000'].length, 13);
  const sinLista = reproducir(tienda, {modo: 'objetivo', pantalla: MOVIL, capturarLista: false});
  assert.deepEqual(sinLista.listas, {});
});

// ---- no reproducible ----
const SIN_RP = [
  paso('clic', 5, {x: 365, y: 288, objetivo: {indice: 5}}),
  paso('clic', 6, {x: 365, y: 288, objetivo: {indice: 9}}),
  paso('rueda', 7, {x: 365, y: 253, muescas: 2.5, scroll: 'no/existe/0:scroll_mouse/0:vista'}),
  paso('arrastrar', 8, {desde: [365, 258], hasta: [370, 258], via: [365, 265], scroll: null}),
  paso('arrastrar', 8, {desde: [365, 258], hasta: [370, 258], via: [365, 265], scroll: S}),
  paso('clic', 8, {x: 365, y: 238, objetivo: null}),
];
test('no reproducible en objetivo y objetivo_distinto en coordenadas', () => {
  const m = reproducir(recorrido(SIN_RP), {modo: 'objetivo', pantalla: MOVIL});
  assert.deepEqual(m.pasos.map((p) => p.resultado), [
    {x: null, y: null, destino: null, causa: 'recortado'}, {no_reproducible: 'boton_ausente'}, {x: 445, y: 253, destino: null, causa: 'desplazado'},
    {no_reproducible: 'sin_scroll'}, {no_reproducible: 'arrastre_sin_desplazamiento'}, {no_reproducible: 'sin_objetivo'},
  ]);
  assert.deepEqual(m.pasos.map((p) => p.tick), [5, 6, 7, 8, 8, 8]);
  assert.ok(m.pasos.every((p) => !('retraso' in p)));
  assert.equal(m.pasos[2].desplazamientos[0].y, 40);
  const g = reproducir(recorrido(SIN_RP.slice(0, 2)), {modo: 'coordenadas', pantalla: GRABADA});
  assert.deepEqual(g.pasos.map((p) => p.resultado), [{x: 365, y: 288, destino: null, causa: 'fuera_del_recorte'}, {x: 365, y: 288, destino: null, causa: 'fuera_del_recorte'}]);
  assert.deepEqual(g.pasos.map((p) => p.objetivo_distinto), [{grabado: 5, reproducido: null}, {grabado: 9, reproducido: null}]);
});

test('sin_scroll en rueda, tecla y arrastrar sin control de lista', () => {
  const base = copiaTienda((j) => { j.principal.controls = j.principal.controls.filter((c) => !Object.keys(c)[0].startsWith('lista')); });
  const m = reproducir(recorrido([
    paso('rueda', 5, {x: 365, y: 253, muescas: 1, scroll: S}),
    paso('tecla', 6, {nombre: 'Home', scroll: S}),
    paso('arrastrar', 7, {desde: [365, 258], hasta: [365, 278], via: [365, 265], scroll: S}),
  ]), {modo: 'objetivo', pantalla: MOVIL, base});
  assert.deepEqual(m.pasos.map((p) => p.resultado), Array(3).fill({no_reproducible: 'sin_scroll'}));
});

test('tapado y cascada de ticks', () => {
  const solapadas = copiaTienda((j) => { j.filas = {type: 'panel', size: [60, 10], collection_name: 'form_buttons', controls: j.filas.controls}; });
  const pasos = [paso('clic', 5, {x: 365, y: 238, objetivo: {indice: 0}}), paso('clic', 6, {x: 365, y: 238, objetivo: {indice: 7}}), paso('clic', 7, {x: 365, y: 238, objetivo: null})];
  const o = reproducir(recorrido(pasos), {modo: 'objetivo', pantalla: GRABADA, base: solapadas});
  assert.deepEqual(o.pasos.map((p) => p.resultado), [{x: 365, y: 238, destino: null, causa: 'tapado'}, {x: 365, y: 238, destino: 7, causa: 'ok'}, {no_reproducible: 'sin_objetivo'}]);
  assert.deepEqual(o.pasos.map((p) => p.tick), [5, 6, 8]);
  assert.equal(o.pasos[2].retraso, 1);
  const c = reproducir(recorrido(pasos), {modo: 'coordenadas', pantalla: GRABADA, base: solapadas});
  assert.equal(c.pasos[0].resultado.destino, 7);
  assert.deepEqual(c.pasos[0].objetivo_distinto, {grabado: 0, reproducido: 7});
  assert.deepEqual([c.pasos[1].tick, c.pasos[1].retraso, c.pasos[2].tick, c.pasos[2].retraso], [7, 1, 9, 2]);
  assert.deepEqual(c.pasos[2].objetivo_distinto, {grabado: null, reproducido: 7});
});

test('recorrido vacío: solo la lista inicial', () => {
  for (const [modo, pantalla] of [['coordenadas', GRABADA], ['objetivo', MOVIL]]) {
    const s = reproducir(recorrido([]), {modo, pantalla});
    assert.deepEqual(s.pasos, []);
    assert.deepEqual(Object.keys(s.listas), ['inicial']);
    assert.equal(s.listas.inicial.length, 13);
  }
});

test('inicial única: sin formulario antes del paso 0 no hay `inicial`; paso-0000 es el primer estado', () => {
  // abrir() no muestra nada; el paso 0 (`cerrar` sustituido) abre el primer formulario.
  const base = copiaTienda(() => {});
  const f = path.join(base, 'escenarios/tienda.mjs');
  fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(/^    mostrar\(\);$/m, '    globalThis.__mostrar = mostrar;'));
  const antes = 'api.cerrar = async () => { globalThis.__mostrar(); await api.avanzar(2); return {abierto: true}; };';
  const s = reproducir(recorrido([paso('cerrar', 5, {}), paso('clic', 8, {x: 365, y: 238, objetivo: {indice: 0}})]), {modo: 'objetivo', pantalla: MOVIL, base, antes});
  assert.deepEqual(Object.keys(s.listas), ['paso-0000', 'paso-0001']);
  assert.equal(s.pasos[0].formulario.id, 'form_1');
  // sin pasos y sin formulario: espera como headless y no inventa `inicial`
  assert.deepEqual(reproducir(recorrido([]), {modo: 'objetivo', pantalla: MOVIL, base}).listas, {});
});

test('un fallo de api.lista() no aborta: queda en errores y en resultado.error', () => {
  const antes = "api.lista = async () => { throw new Error('lista rota'); };";
  const s = reproducir(recorrido(tienda.pasos.slice(0, 2)), {modo: 'objetivo', pantalla: MOVIL, antes, tolerarErrores: true});
  assert.deepEqual(s.listas, {});
  assert.ok(s.rep.errores[0].includes('lista rota'));
  assert.ok(s.traza.errores[0].includes('lista rota'));
  assert.equal(s.pasos.length, 2);
  assert.ok(s.pasos.every((p) => p.resultado.error?.includes('lista rota')));
  assert.equal(s.pasos[0].resultado.causa, 'ok');
});

test('normalizar de ids: solo índices de ruta; scroll null o undefined = sin_scroll', () => {
  const a = {id: 'r/fila_0:x/0:scroll_touch/0:v', yMax: 0};
  assert.equal(resolverScroll('r/fila_0:x/3:scroll_mouse/0:v', [a, {id: 'zz', yMax: 0}]), a);
});
