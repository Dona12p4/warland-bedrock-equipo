// Regresiones, Task 4: comparador e informe (puros).
import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import {hojasDistintas, compararCaso, serializarLista, generarInforme, codigoDeSalida} from '../tools/simulador/regresion/comparar.mjs';

const L = (extra = {}) => ({id: 'r/0:b', nombre: 'b', tipo: 'button', estilo: {left: '1005px'}, ...extra});
const P = (i) => ({i, tipo: 'clic', tick: 5, resultado: {x: 365, y: 238, destino: 0, causa: 'ok'}, formulario: {id: 'form_1', titulo: 't'},
  desplazamientos: [{y: 0}], resumen: {textos: ['a'], botones: [0]}, nuevos: {log: [], noSimulado: []}});
const T = () => ({versionTraza: 1, entorno: {hermetico: true, vanilla: false}, recorrido: {pantalla: {preset: 'pc-1080p', escalaGui: 3}},
  huella: 'a'.repeat(64), pasos: [P(0), P(1), P(2)], formularios: [], errores: [], noSimulado: []});
const LS = () => ({inicial: [L(), L()], 'paso-0000': [L(), L()], 'paso-0001': [L(), L()], 'paso-0002': [L(), L()]});
const par = (mut) => {
  const bueno = {traza: T(), listas: LS()};
  const actual = {traza: T(), listas: LS()};
  mut?.(actual, bueno);
  return compararCaso({caso: 'c', pantalla: 'grabada', bueno, actual});
};
const tr = (a) => a.traza;

test('hojasDistintas', () => {
  assert.deepEqual(hojasDistintas({a: 1, b: [1, 2]}, {a: 2, b: [1]}), [{ruta: 'a', bueno: 1, actual: 2}, {ruta: 'b[1]', bueno: 2, actual: undefined}]);
  assert.deepEqual(hojasDistintas({a: [1]}, {a: [1]}), []);
  assert.deepEqual(hojasDistintas({a: {x: 1}}, {}), [{ruta: 'a', bueno: {x: 1}, actual: undefined}]);
});

test('igual y huella informativa', () => {
  const r = par();
  assert.equal(r.estado, 'igual');
  assert.deepEqual(r.lineas, []);
  assert.deepEqual(r.pasos, {comparados: 3, iguales: 3, distintos: 0, noReproducibles: 0});
  const h = par((a) => { tr(a).huella = 'b'.repeat(64); tr(a).pasos[0].retraso = 9; tr(a).pasos[1].tick = 99; });
  assert.equal(h.estado, 'igual');
  assert.deepEqual(h.lineas, ['  huella: distinta (informativa)']);
});

test('líneas de traza', () => {
  assert.deepEqual(par((a) => { tr(a).pasos[1].resultado.causa = 'tapado'; }).lineas, ['  paso 1 · resultado.causa: "ok" → "tapado"']);
  assert.deepEqual(par((a) => { tr(a).pasos[0].resumen.textos[0] = 'b'; }).lineas, ['  paso 0 · resumen.textos[0]: "a" → "b"']);
  assert.deepEqual(par((a) => { tr(a).pasos[2].desplazamientos[0].y = 40; }).lineas, ['  paso 2 · desplazamientos[0].y: 0 → 40']);
  assert.deepEqual(par((a) => { tr(a).pasos[0].formulario.id = 'f2'; }).lineas, ['  paso 0 · formulario.id: "form_1" → "f2"']);
  assert.deepEqual(par((a) => { tr(a).pasos[1].nuevos.log.push({tipo: 'error', tick: 6, texto: 'tienda: boom'}); }).lineas,
    ['  paso 1 · nuevos.log[0]: (ausente) → {"tipo":"error","tick":6,"texto":"tienda: boom"}']);
  assert.deepEqual(par((a) => { tr(a).pasos[1].nuevos.noSimulado.push('x'); }).lineas, ['  paso 1 · nuevos.noSimulado[0]: (ausente) → "x"']);
  assert.deepEqual(par((a) => { tr(a).pasos[1].objetivo_distinto = true; }).lineas, ['  paso 1 · objetivo_distinto: (ausente) → true']);
  assert.deepEqual(par((a) => { tr(a).errores.push('boom'); }).lineas, ['  errores[0]: (ausente) → "boom"']);
  assert.deepEqual(par((a) => { tr(a).noSimulado.push('q'); }).lineas, ['  noSimulado[0]: (ausente) → "q"']);
  assert.deepEqual(par((a) => { tr(a).formularios.push('f'); }).lineas, ['  formularios[0]: (ausente) → "f"']);
  assert.equal(par((a, b) => { tr(a).errores.push('boom'); tr(b).errores.push('boom'); }).estado, 'igual');
});

test('no_reproducible', () => {
  const nr = {no_reproducible: 'sin_scroll'};
  const ambos = par((a, b) => { tr(a).pasos[1].resultado = nr; tr(b).pasos[1].resultado = {...nr}; });
  assert.equal(ambos.estado, 'igual');
  assert.equal(ambos.pasos.noReproducibles, 1);
  const r = par((a) => { tr(a).pasos[1].resultado = nr; });
  assert.deepEqual(r.lineas, ['  paso 1 · resultado: {"x":365,"y":238,"destino":0,"causa":"ok"} → {"no_reproducible":"sin_scroll"}']);
  const inv = par((a, b) => { tr(b).pasos[1].resultado = nr; });
  assert.deepEqual(inv.lineas, ['  paso 1 · resultado: {"no_reproducible":"sin_scroll"} → {"x":365,"y":238,"destino":0,"causa":"ok"}']);
  const sal = par((a) => { tr(a).pasos[0].resumen.textos[0] = 'y'.repeat(80); });
  assert.ok(sal.lineas[0].endsWith('→ "' + 'y'.repeat(59) + '…'));
});

test('listas', () => {
  assert.deepEqual(par((a) => { a.listas['paso-0000'][1].estilo.left = '1010px'; }).lineas, ['  lista paso 0 · lista[1] b · estilo.left: "1005px" → "1010px"']);
  assert.deepEqual(par((a) => { a.listas.inicial[1].estilo.left = '1010px'; }).lineas, ['  lista inicial · lista[1] b · estilo.left: "1005px" → "1010px"']);
  const mas = par((a) => { a.listas['paso-0000'].push(L()); });
  assert.deepEqual(mas.lineas, ['  lista paso 0 · instrucciones: 2 → 3']);
  assert.equal(mas.pasos.distintos, 1);
  assert.deepEqual(par((a) => { delete a.listas['paso-0002']; }).lineas, ['  lista paso 2 · solo en el bueno']);
  const inc = par((a, b) => { a.listas['paso-0001'] = []; delete b.listas['paso-0001']; });
  assert.equal(inc.estado, 'no_comparable');
  assert.deepEqual(inc.lineas, ['  bueno incompleto: falta paso-0001.lista.json']);
  const sinT = par((a, b) => { delete b.traza; });
  assert.deepEqual(sinT.lineas, ['  bueno incompleto: falta traza.json']);
  const doce = par((a) => { for (let k = 0; k < 12; k++) a.listas['paso-0000'][0]['c' + k] = k; });
  assert.equal(doce.diferencias, 12);
  assert.equal(doce.lineas.length, 11);
  assert.equal(doce.lineas[10], '  … y 2 diferencias más');
});

test('pasos', () => {
  const r = par((a) => { tr(a).pasos.pop(); });
  assert.deepEqual(r.lineas.slice(0, 1), ['  pasos: 3 → 2']);
  assert.deepEqual(r.pasos, {comparados: 3, iguales: 2, distintos: 1, noReproducibles: 0});
  const s = par((a) => { a.listas['paso-0001'][0].nombre = 'z'; });
  assert.deepEqual(s.pasos, {comparados: 3, iguales: 2, distintos: 1, noReproducibles: 0});
});

test('no comparable y sin_bueno', () => {
  const e = {hermetico: false, vanilla: true, version: '1.26.70.3'};
  const r = par((a) => { tr(a).entorno = e; });
  assert.equal(r.estado, 'no_comparable');
  assert.deepEqual(r.lineas, ['  entorno: {"hermetico":true,"vanilla":false} ≠ {"hermetico":false,"vanilla":true,"version":"1.26.70.3"}']);
  assert.equal(r.pasos.comparados, 0);
  const p = par((a) => { tr(a).recorrido.pantalla.preset = 'movil-horizontal'; });
  assert.equal(p.estado, 'no_comparable');
  assert.ok(p.lineas[0].startsWith('  pantalla: {"preset":"pc-1080p"'));
  assert.deepEqual(par((a) => { tr(a).versionTraza = 2; }).lineas, ['  versionTraza: 1 ≠ 2']);
  const sb = compararCaso({caso: 'c', pantalla: 'grabada', bueno: null, actual: {traza: T(), listas: LS()}});
  assert.equal(sb.estado, 'sin_bueno');
  assert.deepEqual(sb.entorno, {hermetico: true, vanilla: false});
});

test('codigoDeSalida', () => {
  const e = (estado) => ({estado});
  assert.equal(codigoDeSalida([e('igual')]), 0);
  assert.equal(codigoDeSalida([e('igual'), e('distinto')]), 2);
  assert.equal(codigoDeSalida([e('sin_bueno')]), 2);
  assert.equal(codigoDeSalida([e('igual'), e('no_comparable')]), 3);
  assert.equal(codigoDeSalida([e('no_comparable'), e('distinto')]), 2);
});

test('generarInforme', () => {
  const rs = [
    {caso: 'tienda', pantalla: 'grabada', estado: 'igual', entorno: {hermetico: true, vanilla: false}, lineas: [], diferencias: 0, pasos: {comparados: 3, iguales: 3, distintos: 0, noReproducibles: 0}},
    {caso: 'tienda', pantalla: 'movil', estado: 'distinto', entorno: {hermetico: true, vanilla: false}, lineas: ['  paso 0 · a: 1 → 2', '  paso 1 · b: 1 → 2'], diferencias: 2, pasos: {comparados: 3, iguales: 1, distintos: 2, noReproducibles: 1}},
    {caso: 'misiones', pantalla: 'grabada', estado: 'no_comparable', entorno: {hermetico: false, vanilla: false}, lineas: ['  versionTraza: 1 ≠ 2'], diferencias: 0, pasos: {comparados: 0, iguales: 0, distintos: 0, noReproducibles: 0}},
  ];
  const s = generarInforme(rs);
  assert.equal(s, generarInforme(rs));
  assert.ok(s.startsWith('Regresiones de menús del simulador\nEvidencia del simulador, no validación de Bedrock\nMedido: traza del recorrido (resultados, formularios, desplazamientos, textos) y lista de dibujo del simulador.\nSupuesto: la pantalla movil-horizontal (2400x1080, escala 3, variables táctiles) y noSimulado.\n\n'));
  for (const t of ['tienda · grabada · igual (3 pasos)', 'tienda · movil · distinto (2 diferencias)', 'misiones · grabada · no comparable', '  entorno: hermético', '  entorno: sin cliente vanilla', '\n\ntienda · movil']) assert.ok(s.includes(t), t);
  assert.ok(s.endsWith('\n\nResumen: 2 casos, 3 pantallas, 6 pasos comparados, 4 iguales, 2 distintos, 1 no reproducibles, 1 no comparables'));
  for (const p of [os.homedir(), process.cwd(), os.tmpdir()]) assert.ok(!s.includes(p) || p === '/');
});

test('serializarLista', () => {
  const a = {x: 1}, b = {y: [2]};
  const s = serializarLista([a, b]);
  assert.equal(s, '[\n{"x":1},\n{"y":[2]}\n]\n');
  assert.deepEqual(JSON.parse(s), [a, b]);
  assert.equal(serializarLista([]), '[\n]\n');
});

test('nuevos.sonidos: distinto es diferencia, igual no, un solo lado es (ausente)', () => {
  const S = (resuelto = true) => [{id: 'a', fuente: 'boton', tick: 5, volumen: 1, tono: 1, resuelto, candidatos: []}];
  const con = (v) => (a) => { tr(a).pasos[0].nuevos.sonidos = v; };
  const r = par((a, b) => { con(S(false))(a); con(S(true))(b); });
  assert.equal(r.estado, 'distinto');
  assert.deepEqual(r.lineas, ['  paso 0 · nuevos.sonidos[0].resuelto: true → false']);
  assert.equal(par((a, b) => { con(S())(a); con(S())(b); }).estado, 'igual');
  assert.match(par((a) => con(S())(a)).lineas[0], /^  paso 0 · nuevos\.sonidos: \(ausente\) → \[/);
});
