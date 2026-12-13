import test from 'node:test';
import assert from 'node:assert/strict';
import {WorkSlice} from '../src/core/WorkSlice.js';
test('Trabajo acotado: reloj inyectado cede en el límite y renueva al siguiente tick',()=>{
 let clock=100;const slice=new WorkSlice(()=>clock);
 slice.start(3);assert.equal(slice.available(),true);clock=102;assert.equal(slice.available(),true);
 clock=103;assert.equal(slice.available(),false);clock=110;assert.equal(slice.available(),false);
 slice.start(3);assert.equal(slice.available(),true);slice.start(Infinity);clock=1e9;assert.equal(slice.available(),true);
});
