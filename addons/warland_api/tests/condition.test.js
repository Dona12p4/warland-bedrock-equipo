import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const {renderCond, parseCondition, evalCond} = await import(pathToFileURL(path.resolve('tools/router/condition.mjs')).href);

const C = (text) => ({op: 'contains', text});
const LIBRO = "((#title_text - 'Cuaderno de pesca · ') = #title_text)";
const VENUE = "((#title_text - 'Agenda de Warland · ' - 'Bestiario de Warland · ' - 'Maestría de Warland · ') = #title_text)";

// Las tres expresiones reales del puente instalado (servidor_pruebas_bedrock/resource_packs/warland_puente_ui,
// cuyo manifest.json dice 1.0.3 a 2026-12-15), copiadas literalmente de su ui/server_form.json.
const BRIDGE = {
  cuaderno: [`(not ${LIBRO})`, C('Cuaderno de pesca · ')],
  venue: [`(${LIBRO} and (not ${VENUE}))`, {op: 'and', args: [
    {op: 'not', arg: C('Cuaderno de pesca · ')},
    {op: 'or', args: [C('Agenda de Warland · '), C('Bestiario de Warland · '), C('Maestría de Warland · ')]},
  ]}],
  cajero: [`(${LIBRO} and ${VENUE})`, {op: 'and', args: [
    {op: 'not', arg: C('Cuaderno de pesca · ')},
    {op: 'not', arg: {op: 'or', args: [C('Agenda de Warland · '), C('Bestiario de Warland · '), C('Maestría de Warland · ')]}},
  ]}],
};

for (const [name, [expr, ast]] of Object.entries(BRIDGE)) {
  test(`expresión del puente (${name}): parse → AST esperado y render → misma cadena`, () => {
    assert.deepEqual(parseCondition(expr), ast);
    assert.equal(renderCond(ast), expr);
    assert.equal(renderCond(parseCondition(expr)), expr);
  });
}

test('contains se renderiza negando la resta (la resta igual al título significa "no contiene")', () => {
  assert.equal(renderCond(C('P')), "(not ((#title_text - 'P') = #title_text))");
  assert.equal(renderCond({op: 'not', arg: C('P')}), "((#title_text - 'P') = #title_text)");
  assert.deepEqual(parseCondition("((#title_text - 'P') = #title_text)"), {op: 'not', arg: C('P')});
  assert.deepEqual(parseCondition("(not ((#title_text - 'P') = #title_text))"), C('P'));
});

test('or y and se renderizan binarios y se aplanan al parsear', () => {
  const x = {op: 'or', args: [C('a'), {op: 'not', arg: C('b')}]};
  assert.equal(renderCond(x), "((not ((#title_text - 'a') = #title_text)) or ((#title_text - 'b') = #title_text))");
  assert.deepEqual(parseCondition(renderCond(x)), x);
  const y = {op: 'and', args: [C('a'), C('b'), {op: 'not', arg: C('c')}]};
  assert.deepEqual(parseCondition(renderCond(y)), y);
  const z = {op: 'and', args: [C('a'), {op: 'or', args: [{op: 'not', arg: C('b')}, C('c')]}]};
  assert.deepEqual(parseCondition(renderCond(z)), z);
});

test('evalCond: contains, not, and, or', () => {
  assert.equal(evalCond(C('ab'), 'xaby'), true);
  assert.equal(evalCond(C('ab'), 'xay'), false);
  assert.equal(evalCond({op: 'not', arg: C('ab')}, 'xay'), true);
  assert.equal(evalCond({op: 'and', args: [C('a'), C('b')]}, 'ab'), true);
  assert.equal(evalCond({op: 'and', args: [C('a'), C('b')]}, 'a'), false);
  assert.equal(evalCond({op: 'or', args: [C('a'), C('b')]}, 'b'), true);
  assert.equal(evalCond({op: 'or', args: [C('a'), C('b')]}, 'c'), false);
});

test('evalCond reproduce la semántica del puente sobre títulos reales', () => {
  const vis = (title) => Object.entries(BRIDGE).filter(([, [e]]) => evalCond(parseCondition(e), title)).map(([n]) => n);
  assert.deepEqual(vis('Cuaderno de pesca · Trucha'), ['cuaderno']);
  assert.deepEqual(vis('Maestría de Warland · x'), ['venue']);
  assert.deepEqual(vis('Cuaderno de pesca · Agenda de Warland · x'), ['cuaderno']);
  assert.deepEqual(vis('Cofre'), ['cajero']);
  assert.deepEqual(vis(''), ['cajero']);
});

const invalid = [
  '',
  '#title_text',
  "(#title_text - 'a') = #title_text",
  "((#title_text - 'a') = #title_text",
  "((#title_text - 'a') = #title_text))",
  "((#title_text + 'a') = #title_text)",
  "((#title_text - 'a') = #other)",
  "((#title_text) = #title_text)",
  "((#body_text - 'a') = #body_text)",
  "(((#title_text - 'a') = #title_text) xor ((#title_text - 'b') = #title_text))",
  "(((#title_text - 'a') = #title_text) and ((#title_text - 'b') = #title_text) or ((#title_text - 'c') = #title_text))",
  "((#title_text - 'a) = #title_text)",
  "(not)",
];
for (const expr of invalid) {
  test(`parseCondition rechaza sintaxis fuera del subconjunto: ${JSON.stringify(expr)}`, () => {
    assert.throws(() => parseCondition(expr), /Condición/);
  });
}

test('renderCond rechaza textos vacíos o con comilla simple y nodos desconocidos', () => {
  assert.throws(() => renderCond(C('')), /Condición/);
  assert.throws(() => renderCond(C("it's")), /Condición/);
  assert.throws(() => renderCond({op: 'xor', args: []}), /Condición/);
  assert.throws(() => renderCond({op: 'and', args: []}), /Condición/);
});
