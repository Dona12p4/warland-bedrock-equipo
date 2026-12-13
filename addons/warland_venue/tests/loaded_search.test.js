import test from 'node:test';
import assert from 'node:assert/strict';
import {LoadedSearch,sceneChunks,RANDOM_LIMITS} from '../src/events/meteor/LoadedSearch.js';

const origin={x:-.25,y:72.8,z:-16.25};
const chunkKey=p=>`${Math.floor(p.x/16)},${Math.floor(p.z/16)}`;
function seeded(seed){
  let state=seed>>>0;
  return ()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
}
function runTick(search,isLoaded,now=1000){
  const queried=[];
  const result=search.next(p=>{queried.push({...p});return isLoaded(p);},now);
  assert.ok(queried.length<=8,`Se hicieron ${queried.length} consultas en un tick de exploración`);
  return {result,queried};
}

test('Búsqueda cargada: la escena ±32 incluye sus 25 chunks, límites y coordenadas negativas',()=>{
  for(const center of [origin,{x:0,y:64,z:0},{x:15,y:100,z:-16},{x:16,y:-50,z:16}]){
    const points=sceneChunks(center),actual=new Set(points.map(chunkKey)),expected=new Set();
    for(let x=Math.floor((center.x-32)/16);x<=Math.floor((center.x+32)/16);x++)
      for(let z=Math.floor((center.z-32)/16);z<=Math.floor((center.z+32)/16);z++)expected.add(`${x},${z}`);
    assert.equal(points.length,25);assert.equal(actual.size,25);assert.deepEqual(actual,expected);
    assert.ok(points.every(p=>p.y===64));
  }
});

test('Búsqueda cargada: no entrega sitio hasta comprobar toda la escena; máximo 8 consultas por tick',()=>{
  const search=new LoadedSearch([origin],1000,seeded(5)),center=search.candidates[0],queried=[];
  for(let tick=0;tick<3;tick++){
    const current=runTick(search,()=>true,1000+tick*50);
    assert.equal(current.result.kind,'pending');assert.equal(current.queried.length,8);queried.push(...current.queried);
  }
  assert.equal(search.attempts,0);
  const final=runTick(search,()=>true,1150);queried.push(...final.queried);
  assert.deepEqual(final.result,{kind:'site',center});assert.equal(final.queried.length,1);assert.equal(search.attempts,1);
  assert.deepEqual(queried,sceneChunks(center));
});

test('Búsqueda cargada: un único chunk exterior descargado invalida ese candidato',()=>{
  const search=new LoadedSearch([origin],1000,seeded(15)),first=search.candidates[0];
  const missing=chunkKey(sceneChunks(first).at(-1));let result,returned;
  for(let tick=0;tick<100;tick++){
    ({result}=runTick(search,p=>chunkKey(p)!==missing,1000+tick*50));
    if(result.kind==='site'){returned=result.center;break;}
    if(result.kind==='exhausted')break;
  }
  assert.ok(returned,'Debe encontrar otro candidato cuya escena esté completamente cargada');
  assert.notDeepEqual(returned,first);
  assert.equal(sceneChunks(returned).some(p=>chunkKey(p)===missing),false);
  assert.equal(search.attempts,1,'El candidato incompleto no consume un intento de sondeo');
});

test('Búsqueda cargada: ninguna región cargada agota candidatos sin devolver sitio ni intentar cargar',()=>{
  const search=new LoadedSearch([origin],1000,seeded(1));let calls=0,result;
  // El único puerto que recibe la clase es una consulta booleana; no se proporciona cargador ni WorldPort.
  for(let tick=0;tick<20;tick++){
    ({result}=runTick(search,()=>{calls++;return false;},1000+tick*50));
    assert.notEqual(result.kind,'site');if(result.kind==='exhausted')break;
  }
  assert.equal(result.kind,'exhausted');assert.equal(calls,81);assert.equal(search.attempts,0);
  assert.deepEqual(runTick(search,()=>{throw Error('No quedan candidatos');}).result,{kind:'exhausted'});
});

test('Búsqueda cargada: como máximo cuatro sitios de sondeo aunque todos los chunks estén cargados',()=>{
  const search=new LoadedSearch([origin],1000,seeded(2)),sites=[];let result,calls=0;
  for(let tick=0;tick<30;tick++){
    ({result}=runTick(search,()=>{calls++;return true;},1000+tick*50));
    if(result.kind==='site')sites.push(result.center);
    if(result.kind==='exhausted')break;
  }
  assert.equal(result.kind,'exhausted');assert.equal(sites.length,4);assert.equal(search.attempts,RANDOM_LIMITS.maxSites);
  assert.equal(new Set(sites.map(chunkKey)).size,4);assert.equal(calls,100);
  assert.deepEqual(runTick(search,()=>{throw Error('No debe explorar un quinto sitio');}).result,{kind:'exhausted'});
});

test('Búsqueda cargada: timeout descarta una escena parcial sin hacer otra consulta',()=>{
  const search=new LoadedSearch([origin],1000,seeded(2));
  assert.equal(search.deadline,121000);
  assert.equal(runTick(search,()=>true,search.deadline-1).result.kind,'pending');
  const expired=runTick(search,()=>{throw Error('Búsqueda vencida');},search.deadline+1);
  assert.deepEqual(expired.result,{kind:'exhausted'});assert.equal(expired.queried.length,0);assert.equal(search.attempts,0);
});

test('Búsqueda cargada: jugadores ausentes o chunks descargados durante la búsqueda no producen sitio',()=>{
  const empty=new LoadedSearch([],1000,seeded(3));
  assert.deepEqual(runTick(empty,()=>{throw Error('No hay jugadores');}).result,{kind:'exhausted'});
  const players=[{...origin}],search=new LoadedSearch(players,1000,seeded(3));
  assert.equal(runTick(search,()=>true).result.kind,'pending');
  players.length=0; // El adaptador informa después de que los jugadores salgan mediante carga=false.
  let result,calls=0;
  for(let tick=0;tick<20;tick++){
    ({result}=runTick(search,()=>{calls++;return false;},1050+tick*50));
    assert.notEqual(result.kind,'site');if(result.kind==='exhausted')break;
  }
  assert.equal(result.kind,'exhausted');assert.equal(search.attempts,0);assert.equal(calls,81);
});
