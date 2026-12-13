import test from 'node:test';
import assert from 'node:assert/strict';
import {advancePlan} from '../src/core/PlanSlice.js';
test('Planificación: cede por cantidad y reanuda sin repetir trabajo',()=>{
 const seen=[];function* plan(){for(let i=0;i<5;i++){seen.push(i);yield;}return 24;}
 const job=plan();assert.equal(advancePlan(job,2,3,()=>0).done,false);assert.deepEqual(seen,[0,1]);
 assert.equal(advancePlan(job,2,3,()=>0).done,false);assert.deepEqual(advancePlan(job,2,3,()=>0),{done:true,value:24});assert.deepEqual(seen,[0,1,2,3,4]);
});
test('Planificación: cede por tiempo después de una unidad y propaga fallos sin ocultarlos',()=>{
 let t=0,n=0;function* plan(){n++;t+=4;yield;n++;return 1;}
 const job=plan();assert.equal(advancePlan(job,32,3,()=>t).done,false);assert.equal(n,1);
 assert.equal(advancePlan(job,32,3,()=>t).value,1);
 function* fail(){throw Error('muestra ausente');}assert.throws(()=>advancePlan(fail(),32,3),/muestra ausente/);
});
