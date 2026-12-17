// Reproductor P1, Task 3: léxico Molang, regiones UV y escáner de temporizadores JS (expresiones escritas a mano).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const imp = (p) => import(pathToFileURL(path.resolve(p)).href);
const {tokenizarMolang, asignacionesMolang, dependenciasMolang, duracionesFijas} = await imp('tools/simulador/packs/molang_lexico.js');
const {regionesUv} = await imp('tools/simulador/packs/uv.js');
const {temporizadoresJs} = await imp('tools/simulador/revisor/scripts_js.js');

test('tokenizarMolang: alias, minúsculas, cadenas y operadores', () => {
  const t = tokenizarMolang("Query.Life_Time ?? variable.A->temp.b != 'Hola' && context.c >= .5e1");
  assert.deepEqual(t.map((x) => x.valor), ['q.life_time', '??', 'v.a', '->', 't.b', '!=', 'Hola', '&&', 'c.c', '>=', 5]);
  assert.deepEqual(t.map((x) => x.tipo), ['nombre', 'op', 'nombre', 'op', 'nombre', 'op', 'texto', 'op', 'nombre', 'op', 'numero']);
  assert.equal(t[1].pos, 16);
  assert.throws(() => tokenizarMolang("'sin cerrar"), /posición 0/);
});

test('duracionesFijas: delta_time y comparaciones', () => {
  assert.deepEqual(
    duracionesFijas(tokenizarMolang('v.f = math.min(1.0, v.f + math.max(0.0, query.delta_time) / 0.35);')),
    [{valor: 0.35, forma: 'delta_time', query: 'q.delta_time'}]);
  assert.deepEqual(
    duracionesFijas(tokenizarMolang('v.a = q.life_time - v.desde < 4.15 ? v.b : 0;')),
    [{valor: 4.15, forma: 'comparacion', query: 'q.life_time'}]);
  assert.deepEqual(duracionesFijas(tokenizarMolang('v.a = v.b / 2;')), []);
  assert.deepEqual(
    duracionesFijas(tokenizarMolang('v.a = 2 >= q.anim_time && v.k < 3;')),
    [{valor: 2, forma: 'comparacion', query: 'q.anim_time'}]);
  assert.deepEqual(duracionesFijas(tokenizarMolang('v.a = q.delta_time / v.b;')), []);
});

test('dependenciasMolang', () => {
  const d = dependenciasMolang(tokenizarMolang("v.r = q.property('ns:fase') + (c.owning_entity->v.attack_time);"));
  assert.deepEqual([...d.propiedades], ['ns:fase']);
  assert.ok(d.variables.has('v.attack_time') && d.variables.has('v.r'));
  assert.ok(d.queries.has('q.property'));
});

test('asignacionesMolang', () => {
  const a = asignacionesMolang(['v.x = 1; v.y = v.x == 2;']);
  assert.deepEqual(a.map((x) => x.variable), ['v.x', 'v.y']);
  assert.ok(a[1].tokens.some((x) => x.valor === '=='));
  assert.deepEqual(asignacionesMolang(['t.z = 1; v.x == 1; v.q = v.w = 2']), []);
  assert.throws(() => tokenizarMolang('v.x = 1 # 2'), /posición 8/);
});

test('regionesUv', () => {
  const g = {bones: [{cubes: [{uv: [0, 0], size: [2, 3, 1]}]}]};
  assert.deepEqual(regionesUv(g), [{x: 1, y: 0, w: 4, h: 1}, {x: 0, y: 1, w: 6, h: 3}]);
  assert.deepEqual(regionesUv(g, {escalaX: 2, escalaY: 2}), [{x: 2, y: 0, w: 8, h: 2}, {x: 0, y: 2, w: 12, h: 6}]);
  assert.deepEqual(
    regionesUv({bones: [{cubes: [{uv: {north: {uv: [4, 4], uv_size: [-2, 2]}}}]}]}),
    [{x: 2, y: 4, w: 2, h: 2}]);
  assert.deepEqual(regionesUv({bones: [{cubes: [{uv: [0.5, 0], size: [1, 1, 1]}]}]}).length, 2);
  assert.deepEqual(regionesUv({}), []);
});

test('temporizadoresJs', () => {
  const r = temporizadoresJs("const d=80,r=2;\nsystem.runTimeout(() => { system.runTimeout(f, 10); }, d); // runTimeout(x, 999)\nconst s = 'runTimeout(';");
  assert.deepEqual(r.temporizadores.map((x) => x.ticks), [80, 10]);
  assert.deepEqual(r.temporizadores.map((x) => x.total), [80, 90]);
  assert.deepEqual(r.temporizadores.map((x) => x.linea), [2, 2]);
  assert.ok(r.literales.has("'runTimeout('"));
  assert.equal(r.error, undefined);
  assert.match(temporizadoresJs('f((').error, /línea 1/);
  assert.match(temporizadoresJs('a(\n}').error, /línea 2/);
});

test('temporizadoresJs: plantillas, regex y valores no resueltos', () => {
  const r = temporizadoresJs('const x = `a ${f(1)} runTimeout(g, 5)`;\nconst re = /\\(/;\nrunTimeout(g, n);\nrunTimeout(h, 7)');
  assert.deepEqual(r.temporizadores.map((x) => x.ticks), [7]);
  assert.deepEqual(r.noResueltos, [3]);
  assert.equal(r.error, undefined);
});

test('temporizadoresJs: total parcial si un envolvente no se resuelve', () => {
  const r = temporizadoresJs('runTimeout(() => { runTimeout(f, 10); }, cfg.x);\nrunTimeout(g, 3);');
  assert.deepEqual(r.temporizadores, [{ticks: 10, total: 10, linea: 1, parcial: true}, {ticks: 3, total: 3, linea: 2}]);
  assert.deepEqual(r.noResueltos, [1]);
});

test('temporizadoresJs: parámetros y variables internas ocultan la constante del archivo', () => {
  const r = temporizadoresJs([
    'const delay = 5; const ticks = 9; const fijo = 7; const otro = 7;',
    'function g(delay) { runTimeout(f, delay); }',
    'const h = (ticks = 1) => { runTimeout(f, ticks); };',
    'function k() { let fijo = calc(); runTimeout(f, fijo); }',
    'const m = x => runTimeout(f, x);',
    'runTimeout(f, otro + 1);',
  ].join('\n'));
  assert.deepEqual(r.noResueltos, [2, 3, 4, 5]);
  assert.deepEqual(r.temporizadores.map((x) => x.ticks), [8]);
});

test('temporizadoresJs: aritmética simple, anotaciones TS y runInterval', () => {
  const r = temporizadoresJs('const D: number = 80, S = 4 * 20;\nrunTimeout(a, (10));\nrunTimeout(a, 1_000);\nrunTimeout(a, 0x10);\nrunTimeout(a, D);\nrunTimeout(a, S / 2 + D);\nrunInterval(b, 20);\nsystem.runInterval(c, p);');
  assert.deepEqual(r.temporizadores.map((x) => x.ticks), [10, 1000, 16, 80, 120]);
  assert.deepEqual(r.intervalos, [{ticks: 20, linea: 7}, {ticks: null, linea: 8}]);
});

test('temporizadoresJs: let/var reasignados no se resuelven; los estables sí', () => {
  const r = temporizadoresJs([
    'let a = 5; a = 10; runTimeout(f, a);',
    'let b = 5; b += 10; runTimeout(f, b);',
    'var c = 5; c++; runTimeout(f, c);',
    'let d = 5; runTimeout(f, d);',
    'let e = 6; if (e === 5 || e <= 1) { const g = z => 1; } runTimeout(f, e);',
    'let k = 5; --k; runTimeout(f, k);',
  ].join('\n'));
  assert.deepEqual(r.noResueltos, [1, 2, 3, 6]);
  assert.deepEqual(r.temporizadores.map((x) => x.ticks), [5, 6]);
});

test('duracionesFijas: variantes de desplazamiento, división y resta', () => {
  const f = (t) => duracionesFijas(tokenizarMolang(t));
  assert.deepEqual(f('v.a = q.life_time > v.x + 4.15 ? 1 : 0;'), [{valor: 4.15, forma: 'comparacion', query: 'q.life_time'}]);
  assert.deepEqual(f('v.a = v.x + 4.15 < q.life_time;'), [{valor: 4.15, forma: 'comparacion', query: 'q.life_time'}]);
  assert.deepEqual(f('v.a = math.clamp(q.anim_time / 4.15, 0, 1);'), [{valor: 4.15, forma: 'division', query: 'q.anim_time'}]);
  assert.deepEqual(f('v.a = math.clamp(q.anim_time - 4.15, 0, 1);'), [{valor: 4.15, forma: 'resta', query: 'q.anim_time'}]);
  assert.deepEqual(f('v.a = v.s + 1 < v.t;'), []);
  assert.deepEqual(f('v.a = q.anim_time - 2 * v.k;'), []);
  assert.deepEqual(f('v.a = (c.owning_entity->v.attack_time) / 0.35;'), [{valor: 0.35, forma: 'division', query: 'v.attack_time'}]);
});
