import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const imp = (r) => import(pathToFileURL(path.resolve('tools/simulador/mc', r)).href);
const {sim} = await imp('nucleo.js');
const {registrarMundo, world} = await imp('server.js');
const {ejecutarAccion} = await imp('acciones.js');
test.beforeEach(() => sim.reiniciar());
function dim(x, y, z) {
  const {entidades} = registrarMundo({entidades: [{id:'e', tipo:'x:m', posicion:[0,0,0]}],
    bloques: [{caja:[x,y,z,x,y,z], id:'minecraft:stone'}]});
  return entidades.get('e').dimension;
}
for (const [index, face] of ['West','East','Down','Up','North','South'].entries()) {
  test('Rayo en celda desplazada · ' + face, () => {
    const axis = index >> 1, sign = index % 2 ? -1 : 1;
    const block = [-32,64,204], p = [-31.25,64.25,204.5], d = [0,0,0];
    d[axis] = sign * 8;
    p[axis] = block[axis] + (sign > 0 ? -1.25 : 2.25);
    const world = dim(...block);
    assert.equal(world.getBlockFromRay(p, d, {maxDistance:1.2499}), undefined);
    const hit = world.getBlockFromRay(p, d, {maxDistance:1.25});
    assert.ok(hit);
    const v = [0.75,0.25,0.5];
    v[axis] = sign > 0 ? 0 : 1;
    assert.equal(hit.face, face);
    assert.deepEqual(hit.faceLocation, {x:v[0],y:v[1],z:v[2]});
  });
}
test('Un cruce de esquina menor a una décima también intercepta el rayo', () => {
  const hit = dim(1,0,3).getBlockFromRay([0.01,0,3.75], [1,1,0], {maxDistance:2});
  assert.ok(hit);
  assert.equal(hit.face,'West');
  assert.deepEqual(hit.faceLocation,{x:0,y:0.99,z:0.75});
});
test('Al salir de la cara con dirección negativa se examina la celda vecina', () => {
  const hit = dim(-10,2,4).getBlockFromRay([-9,2.25,4.5], [-1,0,0], {maxDistance:0.001});
  assert.deepEqual(hit?.faceLocation,{x:1,y:0.25,z:0.5});
});
test('Impacto en el origen y dirección cero', () => {
  const d=dim(4,6,-3);
  assert.equal(d.getBlockFromRay([4.5,6.5,-2.5],[0,0,0]),undefined);
  assert.deepEqual(d.getBlockFromRay([4.5,6.5,-2.5],[0,1,0]).faceLocation,{x:.5,y:.5,z:.5});
});
test('Cara superior local al interactuar con un bloque', () => {
  const m=registrarMundo({jugadores:[{id:'j',nombre:'Ada',posicion:[0,0,0]}]});
  let got;
  world.afterEvents.playerInteractWithBlock.subscribe(e => {got={pos:e.block.location, cara:e.blockFace, offset:e.faceLocation};});
  ejecutarAccion({tipo:'interactuar',jugador:'j',bloque:{id:'minecraft:stone',posicion:[-10.25,65,20.5]}},m,[]);
  assert.deepEqual(got,{pos:{x:-11,y:65,z:20},cara:'Up',offset:{x:0.75,y:1,z:0.5}});
});
