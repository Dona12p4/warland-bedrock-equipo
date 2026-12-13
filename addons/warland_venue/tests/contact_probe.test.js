import test from 'node:test';
import assert from 'node:assert/strict';
import {ContactProbe} from '../src/bedrock/ContactProbe.js';
const air={type:'minecraft:air',states:{}},stone={type:'minecraft:stone',states:{}};
function port(top=20){
 return {reads:[],tops:0,fail:false,budget:{remaining:32},dimension(){return{heightRange:{min:-64,max:320}};},
  topmost(_d,p){this.budget.remaining--;this.tops++;return top===null?undefined:{p:{...p,y:top},value:stone};},
  read(_d,p){this.budget.remaining--;this.reads.push(p.y);if(this.fail){this.fail=false;throw Error('descarga');}return p.y>20?air:stone;}};
}
test('Contacto: topmost omite cielo, reutiliza superficie y limita cada tick a32consultas',()=>{
 const columns=Array.from({length:40},(_,x)=>({x,z:0,ys:[150,149,20,19]})),p=port(),samples=new Map();
 const probe=new ContactProbe(columns,{x:0,y:0,z:0});let ticks=0;
 while(true){p.budget.remaining=32;const done=probe.tick('overworld',p,samples);assert.ok(p.budget.remaining>=0);ticks++;if(done)break;assert.ok(ticks<10);}
 assert.equal(p.tops,40);assert.equal(p.reads.length,40);assert.equal(samples.size,160);assert.deepEqual(samples.get('2,150,0'),air);
});
test('Contacto: undefined no supone aire; una lectura fallida no salta la celda',()=>{
 const p=port(null),samples=new Map(),probe=new ContactProbe([{x:3,z:4,ys:[50,49]}],{x:0,y:0,z:0});
 p.fail=true;assert.throws(()=>probe.tick('overworld',p,samples),/descarga/);assert.equal(samples.size,0);
 assert.equal(probe.tick('overworld',p,samples),true);assert.deepEqual(p.reads,[50,50,49]);assert.equal(p.tops,1);
});
test('Contacto: conserva muestras previas y usa el anchor original con desplazamiento',()=>{
 const p=port(20),samples=new Map([['3,1,4',stone]]),probe=new ContactProbe([{x:3,z:4,ys:[2,1,0]}],{x:7,y:19,z:9});
 assert.equal(probe.tick('overworld',p,samples),true);assert.deepEqual(p.reads,[19]);assert.equal(samples.get('3,1,4'),stone);assert.deepEqual(samples.get('3,2,4'),air);
});
