import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const imp = (f) => import(pathToFileURL(path.resolve('tools/simulador/render', f)).href);
const {entornoDePayload} = await imp('entorno.js');
const {renderizarRaiz} = await imp('motor.js');
const {METRICAS_PRUEBA} = await imp('fuente.js');

const doc = {namespace: 't', raiz: {type: 'panel', size: ['100%', '100%'], controls: [
  {mouse: {type: 'panel', ignored: '$touch', size: [10, 10]}},
  {touch: {type: 'panel', ignored: '(not $touch)', size: [10, 10]}},
  {fin: {type: 'panel', size: [10, 10]}},
]}};
const payload = {documentos: [doc], origenes: ['t'], texturas: {}, variablesGlobales: {$touch: false}};
const ids = (caja, salida = []) => { salida.push(caja.id); for (const h of caja.hijos) ids(h, salida); return salida; };

function idsCon(preset) {
  const {catalogo, medirTexto, tamanoTextura} = entornoDePayload(payload, preset, METRICAS_PRUEBA);
  const escena = renderizarRaiz({catalogo, ref: 't.raiz', form: {titulo: 'x', cuerpo: '', botones: []}, pantalla: {w: 100, h: 100}, medirTexto, tamanoTextura});
  return ids(escena.raiz ?? escena);
}

test('el preset manda sobre las variables del payload', () => {
  const antes = JSON.stringify(payload);
  assert.deepEqual(idsCon('movil-horizontal'), ['raiz', 'raiz/0:touch', 'raiz/1:fin']);
  for (const p of ['pc-1080p', 'pc-720p']) assert.deepEqual(idsCon(p), ['raiz', 'raiz/0:mouse', 'raiz/1:fin']);
  assert.equal(JSON.stringify(payload), antes);
});

test('la página recalcula el entorno al cambiar de preset', () => {
  const app = fs.readFileSync('tools/simulador/web/app.js', 'utf8');
  const m = app.match(/\$\('preset'\)\.addEventListener\('change',[^\n]*/);
  assert.ok(m, 'listener de #preset');
  assert.match(m[0], /pedidas\.clear\(\)/);
  assert.match(m[0], /entornoDePayload\(/);
  assert.doesNotMatch(app, /\b(?:innerHTML|outerHTML|insertAdjacent\w*|cssText)\b|node:/);
});
