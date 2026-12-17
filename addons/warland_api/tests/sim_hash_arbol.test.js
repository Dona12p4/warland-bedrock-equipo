// hashArbol (ayudante de pruebas "no escribe nada") sigue enlaces a directorios, sin ciclos y sin lanzar por enlaces rotos.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const {hashArbol} = await import(pathToFileURL(path.resolve('tests/helpers/hash_arbol.mjs')).href);
const creados = [];
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'hash-')); creados.push(d); return d; };
test.after(() => { for (const d of creados) fs.rmSync(d, {recursive: true, force: true}); });

test('hashArbol: un cambio dentro del destino de un enlace a directorio cambia el hash; enlaces rotos y ciclos no lanzan', () => {
  const raiz = tmp();
  const destino = path.join(raiz, 'fuera/pack');
  fs.mkdirSync(destino, {recursive: true});
  fs.writeFileSync(path.join(destino, 'a.txt'), 'uno');
  const arbol = path.join(raiz, 'arbol');
  fs.mkdirSync(path.join(arbol, 'resource_packs'), {recursive: true});
  fs.mkdirSync(path.join(arbol, 'behavior_packs'), {recursive: true});
  fs.symlinkSync(destino, path.join(arbol, 'resource_packs/enlace'), 'dir');
  fs.symlinkSync(path.join(raiz, 'no_existe'), path.join(arbol, 'resource_packs/roto'), 'dir');
  fs.symlinkSync(path.join(raiz, 'no_existe'), path.join(arbol, 'behavior_packs/roto'), 'dir');
  fs.symlinkSync(arbol, path.join(arbol, 'behavior_packs/ciclo'), 'dir');
  const antes = hashArbol(arbol);
  assert.equal(hashArbol(arbol), antes, 'estable sin cambios');
  fs.writeFileSync(path.join(destino, 'a.txt'), 'dos y más');
  assert.notEqual(hashArbol(arbol), antes, 'un cambio dentro del enlace se ve');
  const despues = hashArbol(arbol);
  fs.writeFileSync(path.join(destino, 'nuevo.txt'), 'x');
  assert.notEqual(hashArbol(arbol), despues, 'un archivo nuevo dentro del enlace se ve');
});
