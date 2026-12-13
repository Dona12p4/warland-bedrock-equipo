import test from 'node:test';
import assert from 'node:assert/strict';
import {generateDistantCandidates,isDistantSite,DISTANT_SITE_LIMITS} from '../src/events/meteor/DistantSites.js';
import {LoadedSearch} from '../src/events/meteor/LoadedSearch.js';
const seeded=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
test('Aleatorio lejano: 128–256 al más cercano, mínimo128 a todos, coordenadas negativas y sin chunks repetidos',()=>{
 const players=[{x:-.5,y:64,z:-.5},{x:85,y:140,z:12},{x:5000,y:90,z:8000}];
 const points=generateDistantCandidates(players,seeded(19));assert.equal(points.length,128);
 const chunks=new Set();for(const p of points){
  const ds=players.map(q=>Math.hypot(p.x-q.x,p.z-q.z));
  assert.ok(Math.min(...ds)>=128&&Math.min(...ds)<=256);assert.ok(ds.every(d=>d>=128));
  assert.ok(Object.values(p).every(Number.isInteger));chunks.add(`${Math.floor(p.x/16)},${Math.floor(p.z/16)}`);
 }
 assert.equal(chunks.size,points.length);assert.deepEqual(points,generateDistantCandidates(players,seeded(19)));
});
test('Aleatorio lejano: usa área uniforme y límite finito incluso si random repite siempre',()=>{
 let calls=0;const points=generateDistantCandidates([{x:0,y:64,z:0}],()=>{calls++;return .5;});
 assert.equal(points.length,1);assert.ok(calls<=DISTANT_SITE_LIMITS.maxDraws*2);assert.equal(isDistantSite(points[0],[{...points[0],x:points[0].x+127}]),false);
 assert.deepEqual(generateDistantCandidates([],seeded(3)),[]);assert.equal(isDistantSite({x:0,y:64,z:0},[]),false);
});
test('Aleatorio lejano: los jugadores fuera del límite de anclas también quedan excluidos',()=>{
 const players=Array.from({length:25},(_,i)=>({x:i*200,y:64,z:i%2*90}));
 const points=generateDistantCandidates(players,seeded(55));assert.ok(points.length>0);
 for(const p of points)assert.ok(players.every(q=>Math.hypot(q.x-p.x,q.z-p.z)>=128));
});
test('Búsqueda lejana: no confunde región descargada con inválida; cuatro sitios máximo, timeout y sin carga implícita',()=>{
 const s=new LoadedSearch([{x:0,y:64,z:0}],1000,seeded(42),'distant');
 for(let i=0;i<4;i++)assert.equal(s.next(()=>{throw Error('La carga pertenece al adaptador, no a la selección');},1100).kind,'site');
 assert.equal(s.next(()=>true,1100).kind,'exhausted');
 const expired=new LoadedSearch([{x:0,y:64,z:0}],1000,seeded(42),'distant');
 assert.equal(expired.next(()=>true,expired.deadline+1).kind,'exhausted');
});
