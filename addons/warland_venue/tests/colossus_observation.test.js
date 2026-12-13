import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {beastEntry,bestiary,observationKey} from '../src/core/JournalPages.js';
const camera='data:text/javascript,'+encodeURIComponent('export function coastalCameraView(p){return p.shot;}');
registerHooks({resolve(spec,ctx,next){
  if(spec==='./CoastalCamera.js'&&ctx.parentURL.endsWith('/ColossusObservation.js'))return {url:camera,shortCircuit:true};
  return next(spec,ctx);
}});
const {observeColossus}=await import('../src/bedrock/ColossusObservation.js');

test('Las notas son personales, requieren ver el gesto y sobreviven al cierre del libro',()=>{
  function observer(x,direction){
    const saved=new Map();
    return {saved,messages:[],getHeadLocation:()=>({x,y:1,z:0}),getViewDirection:()=>({x:0,y:0,z:direction}),
      getDynamicProperty:k=>saved.get(k),setDynamicProperty:(k,v)=>saved.set(k,v),sendMessage(s){this.messages.push(s);}};
  }
  const watching=observer(0,1),turned=observer(0,-1),behindWall=observer(1,1),inCamera=observer(0,-1);
  const target={x:0,y:1,z:8};
  inCamera.shot={location:{x:0,y:3,z:10},facingLocation:target};
  const mob={dimension:{getPlayers:()=>[watching,turned,behindWall,inCamera],getBlockFromRay:from=>from.x===1?{}:undefined}};
  const key=observationKey('coastal_crab'),i=bestiary.findIndex(s=>s.kind==='coastal_crab');
  for(const tick of [10,12,18])observeColossus('coastal_crab',mob,target,tick);
  for(const reader of [watching,inCamera]){
    assert.deepEqual(reader.messages,['[Bestiario] Nueva nota · Crustáceo costero']);
    assert.equal(reader.saved.get(key),true);
    assert.match(beastEntry(i,reader.saved.get(key)).body.rawtext[2].text,/dos hilos/);
    assert.equal(reader.saved.size,1);
  }
  for(const reader of [turned,behindWall]){
    assert.equal(reader.saved.has(key),false);
    assert.match(beastEntry(i,reader.saved.get(key)).body.rawtext[2].text,/por descubrir/);
  }
});
