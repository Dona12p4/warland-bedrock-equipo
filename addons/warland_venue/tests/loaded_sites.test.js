import test from 'node:test';
import assert from 'node:assert/strict';
import {generateLoadedCandidates,LOADED_SITE_LIMITS} from '../src/events/meteor/LoadedSites.js';

function seeded(seed){
  let state=seed>>>0;
  return ()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
}
const chunkKey=p=>`${Math.floor(p.x/16)},${Math.floor(p.z/16)}`;
const isolatedPlayers=count=>Array.from({length:count},(_,i)=>({x:i*1024,y:64.8,z:i*1024}));
function ownerOf(p){return Math.round(p.x/1024);}

test('Sitios cargados: un jugador genera 81 chunks únicos del radio 4, incluso con coordenadas negativas',()=>{
  const player={x:-.25,y:73.9,z:-16.25},candidates=generateLoadedCandidates([player],seeded(31));
  assert.equal(candidates.length,81);assert.equal(new Set(candidates.map(chunkKey)).size,81);
  const chunks=candidates.map(p=>({x:Math.floor(p.x/16),z:Math.floor(p.z/16)}));
  assert.deepEqual([Math.min(...chunks.map(p=>p.x)),Math.max(...chunks.map(p=>p.x))],[-5,3]);
  assert.deepEqual([Math.min(...chunks.map(p=>p.z)),Math.max(...chunks.map(p=>p.z))],[-6,2]);
  for(const p of candidates){
    assert.ok(Number.isSafeInteger(p.x)&&Number.isSafeInteger(p.z));assert.equal(p.y,73);
    const cx=Math.floor(p.x/16),cz=Math.floor(p.z/16);
    assert.ok(p.x>=cx*16&&p.x<cx*16+16&&p.z>=cz*16&&p.z<cz*16+16);
  }
});

test('Sitios cargados: vecinos solapados no repiten chunks y conservan los candidatos disponibles',()=>{
  const same=generateLoadedCandidates([{x:1,y:50,z:1},{x:15,y:99,z:15}],seeded(9));
  assert.equal(same.length,81);assert.equal(new Set(same.map(chunkKey)).size,81);
  const overlap=generateLoadedCandidates([{x:0,y:64,z:0},{x:16,y:64,z:0}],seeded(9));
  assert.equal(overlap.length,90);assert.equal(new Set(overlap.map(chunkKey)).size,90);
});

test('Sitios cargados: límite 128 repartido entre 16 jugadores lejanos, sin agotar al primero',()=>{
  const candidates=generateLoadedCandidates(isolatedPlayers(16),seeded(7)),counts=new Map();
  assert.equal(candidates.length,LOADED_SITE_LIMITS.maxCandidates);
  assert.equal(new Set(candidates.map(chunkKey)).size,128);
  for(const p of candidates)counts.set(ownerOf(p),(counts.get(ownerOf(p))??0)+1);
  assert.equal(counts.size,16);assert.ok([...counts.values()].every(n=>n===8));
});

test('Sitios cargados: límite 16 se aplica después de barajar jugadores; puede entrar el último',()=>{
  const candidates=generateLoadedCandidates(isolatedPlayers(17),()=>0),owners=new Set(candidates.map(ownerOf));
  assert.equal(candidates.length,128);assert.equal(owners.size,16);
  assert.ok(owners.has(16),'El jugador 17 debe poder participar');
  assert.ok(!owners.has(0),'El límite no debe elegir siempre los primeros 16');
});

test('Sitios cargados: semilla reproducible, offsets variables y entrada sin mutaciones',()=>{
  const players=isolatedPlayers(3),before=structuredClone(players);
  for(const p of players)Object.freeze(p);Object.freeze(players);
  const first=generateLoadedCandidates(players,seeded(99));
  assert.deepEqual(first,generateLoadedCandidates(players,seeded(99)));
  assert.notDeepEqual(first,generateLoadedCandidates(players,seeded(100)));
  assert.deepEqual(players,before);
  assert.ok(new Set(first.map(p=>((p.x%16)+16)%16)).size>1);
  assert.ok(new Set(first.map(p=>((p.z%16)+16)%16)).size>1);
});

test('Sitios cargados: sin jugadores no hay candidatos; XZ inválidos se omiten y Y inválida usa 64',()=>{
  assert.deepEqual(generateLoadedCandidates([]),[]);
  assert.deepEqual(generateLoadedCandidates([{x:NaN,y:64,z:0},{x:0,y:64,z:Infinity}]),[]);
  const candidates=generateLoadedCandidates([{x:0,y:NaN,z:0}],seeded(1));
  assert.equal(candidates.length,81);assert.ok(candidates.every(p=>p.y===64));
});
