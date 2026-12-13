import test from 'node:test';
import assert from 'node:assert/strict';
import {SURFACE_CELLS,SURFACE_STATE_IDS} from '../src/events/meteor/SurfaceData.js';
import {surfaceStates,applySurfaceMaterial,normalizeSurfaceStates} from '../src/events/meteor/SurfaceMaterial.js';
const [A,B,C]=SURFACE_STATE_IDS;
const rock='warland_meteor:rock',core='warland_meteor:core';

test('Superficie persistente:335 posiciones únicas, valores acotados y triple0 reservado legacy',()=>{
 assert.equal(SURFACE_CELLS.length,335);const codes=new Set();
 for(const [i,p] of SURFACE_CELLS.entries()){
  const s=surfaceStates(p);assert.ok(s[A]>=0&&s[A]<16);assert.ok(s[B]>=0&&s[B]<7);assert.ok(s[C]>=0&&s[C]<3);
  const id=s[A]+16*s[B]+112*s[C];assert.equal(id,i+1);codes.add(id);
 }
 assert.equal(codes.size,335);assert.equal(codes.has(0),false);
 assert.throws(()=>surfaceStates({x:0,y:-6,z:0}));
 assert.throws(()=>surfaceStates({x:90,y:4,z:0}));
});
test('Recorte o reordenación del terreno no renumera las superficies supervivientes',()=>{
 const expected=new Map(SURFACE_CELLS.map(p=>[JSON.stringify(p),surfaceStates(p)]));
 const clipped=SURFACE_CELLS.filter(p=>p.x>0||p.y>3).toReversed();
 for(const p of clipped)assert.deepEqual(surfaceStates(p),expected.get(JSON.stringify(p)));
});
test('Aplicar superficie conserva propiedad/sello y jamás cambia tipos, estados ajenos ni fuente',()=>{
 const state={'warland_meteor:slot':1,'warland_meteor:open':false},original=structuredClone(state),p=SURFACE_CELLS[117];
 for(const type of [rock,core]){
  const painted=applySurfaceMaterial(p,type,state);assert.equal(painted['warland_meteor:slot'],1);
  assert.equal(painted['warland_meteor:open'],false);assert.deepEqual({...painted,...surfaceStates(p)},painted);
 }
 assert.deepEqual(applySurfaceMaterial(p,'minecraft:stone',state),state);assert.deepEqual(state,original);
});
test('Defaults visuales de Bedrock son compatibles con diarios antiguos sin confundir otra superficie',()=>{
 const old={'warland_meteor:slot':1},zero={...old,[A]:0,[B]:0,[C]:0};
 for(const type of [rock,core]){
  assert.deepEqual(normalizeSurfaceStates(type,zero),old);assert.deepEqual(normalizeSurfaceStates(type,old),old);
  assert.notDeepEqual(normalizeSurfaceStates(type,{...zero,[B]:1}),old);
  assert.deepEqual(normalizeSurfaceStates(type,{...old,[B]:1}),{...zero,[B]:1});
  assert.equal(normalizeSurfaceStates(type,{...zero,[A]:'0'})[A],'0');
 }
 assert.deepEqual(normalizeSurfaceStates('other:rock',zero),zero);assert.deepEqual(zero,{...old,[A]:0,[B]:0,[C]:0});
});
