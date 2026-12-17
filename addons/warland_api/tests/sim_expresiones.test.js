// Simulador F2, Task 3: expresiones de binding, equivalentes a tools/router/condition.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const imp = (p) => import(pathToFileURL(path.resolve(p)).href);
const {ExpresionNoSoportada, parsearExpresion, evaluarExpresion} = await imp('tools/simulador/render/expresiones.js');
const {renderCond, evalCond} = await imp('tools/router/condition.mjs');
const {routeConditions} = await imp('tools/router/generate.mjs');
const {loadRegistry} = await imp('tools/router/registry.mjs');

test('resta de texto elimina todas las apariciones', () => {
  assert.equal(evaluarExpresion("(#title_text - 'ab')", {'#title_text': 'xabyab'}), 'xy');
});

test('concatenación y resta de la marca', () => {
  assert.equal(evaluarExpresion("('R: ' + (#title_text - '[WLUI1|warland_ui|demo]'))", {'#title_text': '[WLUI1|warland_ui|demo]Hola'}), 'R: Hola');
});

test('not / or / = sobre textura', () => {
  const e = "(not ((#texture = '') or (#texture = 'loading')))";
  assert.equal(evaluarExpresion(e, {'#texture': ''}), false);
  assert.equal(evaluarExpresion(e, {'#texture': 'loading'}), false);
  assert.equal(evaluarExpresion(e, {'#texture': 'textures/x'}), true);
});

test('números, precedencia y variables', () => {
  assert.equal(evaluarExpresion('(#n > 3)', {'#n': 5}), true);
  assert.equal(evaluarExpresion('2 + 3 * 4', {}), 14);
  assert.equal(evaluarExpresion('10 - 4 - 3', {}), 3);
  assert.equal(evaluarExpresion('7 % 4 = 3', {}), true);
  assert.equal(evaluarExpresion('true or false and false', {}), true);
  assert.equal(evaluarExpresion('(1 >= 1) and (1 <= 0) = false', {}), true);
  assert.equal(evaluarExpresion('$x + 1', {$x: 2}), 3);
  assert.equal(evaluarExpresion("'a' + 1", {}), 'a1');
  assert.equal(evaluarExpresion('#ausente', {}), '');
  assert.equal(evaluarExpresion("not 0", {}), true);
  assert.equal(evaluarExpresion("not ''", {}), true);
  assert.equal(evaluarExpresion('8 / 2', {}), 4);
});

test('la expresión parseada se puede reutilizar', () => {
  const n = parsearExpresion("(#a - 'x')");
  assert.equal(evaluarExpresion(n, {'#a': 'axa'}), 'aa');
});

test('símbolos no soportados lanzan con posición', () => {
  for (const [e, pos] of [['#a ? 1', 3], ["(#a - 'x'", 9], ["'abc", 0], ['#a #b', 3], ['', 0]]) {
    assert.throws(() => evaluarExpresion(e, {}), (err) => err instanceof ExpresionNoSoportada && err.expresion === e && err.posicion === pos, e);
  }
});

test('equivalencia con condition.mjs para todo lo que emite el enrutador', () => {
  const registro = loadRegistry(path.resolve('registro/consumidores.json'));
  const {filters} = routeConditions(registro);
  assert.ok(filters.length > 0);
  const titulos = ['', 'Hola', '[WLUI1|exp|journal]Portada', '[WLUI1|venue|agenda]x', '[WLUI1|warland_ui|demo]D',
    'Cuaderno de pesca · Guía', '[WLUI1|exp|journal]Cuaderno de pesca · Guía', '[WLUI1|nadie|x]T',
    '[WLUI1|exp|journal][WLUI1|venue|agenda]', 'WLUI-SONDA'];
  for (const f of filters) {
    const expr = renderCond(f.cond);
    for (const t of titulos) {
      assert.equal(Boolean(evaluarExpresion(expr, {'#title_text': t})), evalCond(f.cond, t), `${f.child} con ${JSON.stringify(t)}`);
    }
  }
});

test('todo source_property_name de los fixtures y del addon se parsea', () => {
  const props = [];
  const recorre = (v) => {
    if (Array.isArray(v)) v.forEach(recorre);
    else if (v && typeof v === 'object') {
      for (const [k, x] of Object.entries(v)) {
        if (k === 'source_property_name' && typeof x === 'string') props.push(x);
        else recorre(x);
      }
    }
  };
  for (const f of ['tests/fixtures/ui/catalogo.esperado.json', 'tests/fixtures/ui/completo.esperado.json', 'addon/resource_packs/ui/server_form.json']) {
    recorre(JSON.parse(fs.readFileSync(path.resolve(f), 'utf8')));
  }
  assert.ok(props.length > 10);
  for (const p of props) assert.doesNotThrow(() => parsearExpresion(p), p);
});
