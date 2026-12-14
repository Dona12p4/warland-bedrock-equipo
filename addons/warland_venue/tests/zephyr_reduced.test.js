import test from 'node:test';
import assert from 'node:assert/strict';
import {glideImpulse} from '../src/core/ZephyrGlide.js';

test('Céfiro · el movimiento reducido atenúa las correcciones pequeñas y mantiene el límite de sustentación',()=>{
  const v={x:.36,y:-.06,z:0},look={x:1,y:0,z:0};
  for(const rank of [0,1,2]){
    const raw=glideImpulse(v,look,rank,2);
    const prev={x:raw.x-.012,y:raw.y+.012,z:.004};
    const normal=glideImpulse(v,look,rank,2,false,prev);
    const smooth=glideImpulse(v,look,rank,2,false,prev,true);
    for(const axis of ['x','y','z'])assert.ok(Math.abs(smooth[axis]-prev[axis])<Math.abs(normal[axis]-prev[axis]));
    assert.deepEqual(glideImpulse(v,look,rank,2,true,prev,true),glideImpulse(v,look,rank,2,true,prev));
    assert.ok(glideImpulse(v,look,rank,0,false,prev,true).y<=glideImpulse(v,look,rank,0).y);
  }
});
