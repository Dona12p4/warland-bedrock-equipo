import assert from 'node:assert/strict';
import test from 'node:test';
import {RIFT_FOOTPRINT} from '../src/config/RiftFootprint.js';
import {candidates,chamberBounds,contains,findRiftExit,surfaceBounds,surveyRiftSurface} from '../src/core/RiftLayout.js';

const center={x:-50,y:72,z:17};

test('La búsqueda conserva el primer anillo y añade ocho rumbos intermedios más lejanos',()=>{
  const sites=candidates(center,{x:1,y:0,z:0});
  assert.deepEqual(sites[0],{x:-26,y:0,z:17});
  assert.equal(new Set(sites.map(p=>p.x+','+p.z)).size,16);
  for(const [i,p] of sites.entries()){
    assert.ok(Math.abs(Math.hypot(p.x-center.x,p.z-center.z)-(i<8?24:40))<1.42);
  }
  const angle=Math.atan2(sites[8].z-center.z,sites[8].x-center.x);
  assert.ok(Math.abs(angle-Math.PI/8)<.04);
});

test('El nivel se ajusta sin excavar ni rellenar más de dos bloques por columna',()=>{
  const reads=new Set();
  const survey=surveyRiftSurface(center,(x,z)=>{
    assert.ok(!reads.has(x+','+z));reads.add(x+','+z);
    return {x,y:76,z};
  });
  assert.equal(survey.s.y,74);
  assert.equal(reads.size,RIFT_FOOTPRINT.length-1);
  assert.equal(survey.columns.length,RIFT_FOOTPRINT.length);
  for(const column of survey.columns)assert.ok(Math.abs(column.y-survey.s.y)<=2);
  const flat=surveyRiftSurface(center,(x,z)=>({x,y:72,z}));
  assert.deepEqual(flat.s,center);
});

test('Una ladera de seis niveles queda íntegra dentro del respaldo; la plantilla conserva la cota original',()=>{
  const survey=surveyRiftSurface(center,(x,z)=>({x,y:x<center.x?66:72,z}));
  assert.ok(survey);
  const bounds=surfaceBounds(survey.s,survey.band);
  for(const c of survey.columns){
    assert.ok(bounds.min.y<=c.y-1&&bounds.max.y>=c.y+1);
  }
  assert.equal(surfaceBounds(survey.s).min.y,survey.s.y-3);
});
test('Un precipicio de trece bloques o un hueco descartan la fisura',()=>{
  assert.equal(surveyRiftSurface(center,(x,z)=>({x,y:85,z})),undefined);
  assert.equal(surveyRiftSurface(center,()=>undefined),undefined);
});

test('Una salida alternativa debe quedar cerca de la altura real, fuera de la obra y dentro de los chunks cargados',()=>{
  let tries=0;
  const exit=findRiftExit(center,(x,z)=>{
    tries++;
    if(tries===1)return {x,y:center.y-5,z};
    if(tries===2)return;
    return {x,y:center.y+4,z};
  });
  assert.deepEqual(exit,{x:center.x+.5,y:center.y+4,z:center.z+9.5});
  assert.equal(tries,3);
  assert.equal(contains({...exit,y:center.y},surfaceBounds(center),1),false);
  assert.equal(contains({...exit,y:-45},chamberBounds(center)),true);
  assert.equal(findRiftExit(center,()=>undefined),undefined);
});

test('Al regresar se intenta otra salida si Bedrock detecta una colisión en la primera',()=>{
  const attempts=[];
  const exit=findRiftExit(center,(x,z)=>({x,y:center.y,z}),to=>{attempts.push(to);return attempts.length===2;});
  assert.equal(exit,attempts[1]);
  assert.notEqual(attempts[0].x,exit.x);
});
