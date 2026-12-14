import test from 'node:test';
import assert from 'node:assert/strict';
import {burrowAt,burrowPath,eruptionTick} from '../src/core/ColossusBurrow.js';
import {ambushTravel} from '../src/config/ColossusAmbushPath.js';
test('Emboscada: la cabeza alcanza la marca en el fotograma de erupción y el recorrido recupera su rumbo',()=>{
  const from={x:12,y:65,z:-5,dx:.8,dz:.6};
  assert.equal(ambushTravel.length,109);
  for(const [dx,dz] of [[12,0],[-11,6],[1,-2],[0,0]]){
    const target={x:from.x+dx,y:64,z:from.z+dz};
    const path=burrowPath(from,target,8);
    const start=burrowAt(path,0),hit=burrowAt(path,eruptionTick),end=burrowAt(path,108);
    assert.equal(start.x,from.x);assert.equal(start.z,from.z);
    assert.ok(Math.hypot(hit.x+hit.dx*86.45/16-target.x,hit.z+hit.dz*86.45/16-target.z)<1e-6);
    assert.ok(Math.abs(hit.y-target.y)<1e-6);
    assert.ok(Math.hypot(end.dx-from.dx,end.dz-from.dz)<1e-6);
    assert.ok(Math.hypot(end.x-path.end.x,end.z-path.end.z)<1e-6);
  }
});

import {followBurrowTerrain} from '../src/core/ColossusBurrow.js';
test('Ciempiés · túnel ajustado al relieve, sin nuevas lecturas por cuadro ni pasos imposibles',()=>{
 const make=()=>burrowPath({x:0,y:64,z:0,dx:1,dz:0},{x:12,y:65,z:0},8);
 for(const stride of [2,4]){
   const path=make();let reads=0;
   const support=y=>({y,front:0,rear:0,pixels:Array(28).fill(0)});
   assert.ok(followBurrowTerrain(path,stride,(_,t)=>{reads++;return support(64+Math.min(t/4,1));}));
   const count=reads;
   assert.equal(burrowAt(path,1).y,64.25);assert.equal(burrowAt(path,108).y,65);assert.equal(reads,count);
   assert.equal(followBurrowTerrain(make(),stride,()=>undefined),false);
   assert.equal(followBurrowTerrain(make(),stride,(_,t)=>support(t?67:64)),false);
 }
});
