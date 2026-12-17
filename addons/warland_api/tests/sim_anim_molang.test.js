// Motor de animación, Task 3: evaluador Molang.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const {compilarMolang, evaluar, crearAleatorio, FUNCIONES_MATH} =
  await import(pathToFileURL(path.resolve('tools/simulador/animacion/molang.js')).href);
const {crearInforme} = await import(pathToFileURL(path.resolve('tools/simulador/revisor/informe.js')).href);

const TABLA = {x: 3, nombre: 'abc'};
function nuevo(semilla = 1) {
  const inf = crearInforme();
  const ctx = {
    v: new Map(), t: new Map(), avisos: inf, aleatorio: crearAleatorio(semilla),
    consulta: (n) => (Object.hasOwn(TABLA, n) ? TABLA[n] : undefined),
    contexto: () => undefined,
  };
  return {inf, ctx, ev: (texto) => evaluar(compilarMolang(texto, inf), ctx), avisos: () => inf.resultado().avisos};
}

test('aritmética, precedencia y lógicos', () => {
  const {ev, avisos} = nuevo();
  assert.equal(ev('1 + 2 * 3'), 7);
  assert.equal(ev('-(2) + 5'), 3);
  assert.equal(ev('10 / 4'), 2.5);
  assert.equal(ev('7 / 0'), 0);
  assert.ok(avisos().some((a) => a.includes('división por cero')));
  assert.equal(ev('1 < 2 && 2 >= 2'), 1);
  assert.equal(ev('0 || 0'), 0);
  assert.equal(ev('!0'), 1);
  assert.equal(ev('v.no_existe ?? 5'), 5);
  assert.equal(ev('1 ? 2 : 3'), 2);
  assert.equal(ev('0 ? 1 : 0 ? 2 : 3'), 3);
  assert.equal(ev('1 ? 2'), 2);
  assert.equal(ev('0 ? 2'), 0);
});

test('funciones math en grados', () => {
  const {ev} = nuevo();
  const cerca = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} vs ${b}`);
  cerca(ev('math.sin(90)'), 1);
  cerca(ev('math.cos(180)'), -1);
  cerca(ev('math.atan2(1, 1)'), 45);
  assert.equal(ev('math.clamp(5, 0, 1)'), 1);
  assert.equal(ev('math.lerp(0, 10, 0.25)'), 2.5);
  assert.equal(ev('math.hermite_blend(0.5)'), 0.5);
  assert.equal(ev('math.mod(7, 3)'), 1);
  assert.equal(ev('math.min_angle(190)'), -170);
  assert.equal(ev('math.lerprotate(350, 10, 0.5)'), 0);
  assert.equal(ev('math.round(2.5)'), 3);
  assert.equal(ev('math.floor(2.9) + math.pow(2, 3) + math.sqrt(9) + math.abs(-1) + math.exp(0)'), 15);
  assert.equal(typeof FUNCIONES_MATH.ceil, 'function');
});

test('variables, temporales y return', () => {
  const {ev, ctx} = nuevo();
  assert.equal(ev('v.a = 2; v.a * 3'), 6);
  assert.equal(ctx.v.get('a'), 2);
  assert.equal(ev('t.x = 1; t.x + 1'), 2);
  assert.equal(ev('t.x'), 0);
  assert.equal(ev('return 4; 9'), 4);
  assert.equal(ev('v.a = 1; v.a == 1 ? 7 : 8'), 7);
  assert.equal(ev('v.a = 1;'), 1);
});

test('cadenas, alias y aleatorio', () => {
  const {ev, avisos} = nuevo();
  assert.equal(ev("q.nombre == 'abc'"), 1);
  assert.equal(ev("'a' == 'b'"), 0);
  assert.equal(ev("'a' + 1"), 1);
  assert.ok(avisos().some((a) => a.includes('cadena')));
  assert.equal(ev('Query.X + Variable.Y'), 3);
  const a = nuevo(7); const b = nuevo(7);
  const sa = [1, 2, 3].map(() => a.ev('math.random(0, 1)'));
  const sb = [1, 2, 3].map(() => b.ev('math.random(0, 1)'));
  assert.deepEqual(sa, sb);
  const r = crearAleatorio(1)();
  assert.ok(r >= 0 && r < 1);
});

test('desconocidos y torcidos: nunca excepción, 0 con aviso', () => {
  const {ev, avisos} = nuevo();
  for (let i = 0; i < 100; i++) assert.equal(ev('q.no_existe'), 0);
  assert.equal(avisos().filter((a) => a.includes('query desconocida: q.no_existe; supuesto 0')).length, 1);
  assert.equal(ev('math.inventada(1)'), 0);
  assert.ok(avisos().some((a) => a.includes('función Molang desconocida: math.inventada')));
  assert.equal(ev('v.a->v.b'), 0);
  assert.ok(avisos().some((a) => a.includes('no soportado: ->')));
  assert.equal(ev('c.owning_entity->v.b'), 0);
  assert.ok(avisos().some((a) => a.includes('v.b del dueño no se comparte')));
  assert.equal(ev('loop(3, {v.a = v.a + 1;})'), 0);
  assert.equal(ev('for_each(t.x, v.arr, {v.a = 1;})'), 0);
  assert.ok(avisos().some((a) => a.includes('no soportado: loop')));
  assert.equal(ev('v.arr[0]'), 0);
  assert.equal(ev('math.sin()'), 0);
  assert.equal(ev('1 +'), 0);
  assert.ok(avisos().some((a) => a.startsWith('Molang no analizable: 1 +')));
  assert.equal(ev('math.sqrt(-1)'), 0);
  assert.equal(ev('c.item_slot'), 0);
  for (const raro of ['', ';', 'return', '((', ')', '@', "'x", 'q.x(', 'v.a = ', 'math.mod(1, 0)', '1 ? : 2']) assert.equal(ev(raro), 0, raro);
});

test('claves heredadas no cuentan como funciones ni consultas', () => {
  const {ev} = nuevo();
  assert.equal(ev('math.constructor(1)'), 0);
  assert.equal(ev('math.__proto__(1)'), 0);
  assert.equal(ev('q.constructor + q.toString'), 0);
  assert.equal(ev('v.constructor'), 0);
});

test('rendimiento: 100 000 evaluaciones de 20 operadores', () => {
  const {ctx, inf} = nuevo();
  const e = compilarMolang('1+2*3-4/2+5*6-7+8*9-1+2*3-4/2+5*6-7+8*9-1+2*3', inf);
  const t0 = performance.now();
  for (let i = 0; i < 100000; i++) evaluar(e, ctx);
  assert.ok(performance.now() - t0 < 1000);
});

test("c.owning_entity->: consultas del cliente y variables del motor; otros operandos no soportados", () => {
  const inf = crearInforme();
  const ctx = {
    v: new Map(), t: new Map(), avisos: inf, aleatorio: crearAleatorio(1),
    consulta: (n, args) => (n === 'doble' ? args[0] * 2 : undefined),
    contexto: (n) => (n === 'owning_entity' ? 0 : undefined),
    variableDueno: (k) => (k === 'attack_time' ? 0.5 : undefined),
  };
  const ev = (t) => evaluar(compilarMolang(t, inf), ctx);
  assert.equal(ev('c.owning_entity->v.attack_time + 1'), 1.5);
  assert.equal(ev('c.owning_entity->q.doble(4)'), 8);
  assert.equal(ev('(c.owning_entity->v.attack_time) > 0.4 ? 3 : 4'), 3);
  assert.equal(ev('c.owning_entity->v.otra'), 0);
  assert.ok(inf.resultado().avisos.some((a) => a.includes('v.otra del dueño no se comparte')));
  assert.equal(ev('v.x->q.doble(1)'), 0);
  assert.ok(inf.resultado().avisos.some((a) => a.includes('no soportado: ->')));
});

test('literales true y false valen 1 y 0 sin aviso (también los booleanos de JSON pasados a texto)', () => {
  const {ev, avisos} = nuevo();
  assert.equal(ev('true'), 1);
  assert.equal(ev('false'), 0);
  assert.equal(ev(String(true)), 1);
  assert.equal(ev('true && !false'), 1);
  assert.equal(ev('v.a = false; v.a ? 5 : 6'), 6);
  assert.deepEqual(avisos(), []);
});

test('el sufijo f de los números (0.0f, 1f) es un flotante, no un error', () => {
  const {ev, avisos} = nuevo();
  assert.equal(ev('1.5f + 1'), 2.5);
  assert.equal(ev('0.0f >= 0.0'), 1);
  assert.equal(ev('2f * 3F'), 6);
  assert.deepEqual(avisos(), []);
});

test('compilarMolang: el aviso de sintaxis rota recorta a 80 caracteres y termina en …', () => {
  const {ev, avisos} = nuevo();
  const largo = `1 + ${'2 + '.repeat(30)}`;
  ev(largo);
  assert.ok(avisos().includes(`Molang no analizable: ${largo.slice(0, 80)}…`), avisos().join('\n'));
});

test('compilarMolang: un texto roto corto no lleva …', () => {
  const {ev, avisos} = nuevo();
  ev('1 +');
  assert.ok(avisos().includes('Molang no analizable: 1 +'), avisos().join('\n'));
});

test('evaluar: resultado no finito y error de evaluación recortan con … si la expresión pasa de 80', () => {
  const {inf, ctx} = nuevo();
  const texto = 'x'.repeat(100);
  assert.equal(evaluar({texto, sentencias: [{e: () => Infinity}]}, ctx), 0);
  assert.equal(evaluar({texto, sentencias: [{e: () => { throw new Error('falla'); }}]}, ctx), 0);
  assert.equal(evaluar({texto: 'corta', sentencias: [{e: () => Infinity}]}, ctx), 0);
  const a = inf.resultado().avisos;
  assert.ok(a.includes(`Molang: resultado no finito en '${'x'.repeat(80)}…'; supuesto 0`), a.join('\n'));
  assert.ok(a.includes(`Molang: error al evaluar '${'x'.repeat(80)}…' (falla); supuesto 0`), a.join('\n'));
  assert.ok(a.includes("Molang: resultado no finito en 'corta'; supuesto 0"), a.join('\n'));
});
