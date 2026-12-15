import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {beastEntry,bestiary,observationKey} from '../src/core/JournalPages.js';
const camera='data:text/javascript,'+encodeURIComponent('export function coastalCameraView(p){return p.shot;}');
const engine='data:text/javascript,'+encodeURIComponent('export const GameMode={Survival:"survival",Adventure:"adventure"};');
registerHooks({resolve(spec,ctx,next){
  if(spec==='./CoastalCamera.js'&&ctx.parentURL.endsWith('/ColossusObservation.js'))return {url:camera,shortCircuit:true};
  if(spec==='@minecraft/server')return {url:engine,shortCircuit:true};
  return next(spec,ctx);
}});
const {observeColossus}=await import('../src/bedrock/ColossusObservation.js');
const {readBestiaryProgress}=await import('../src/bedrock/BestiaryProgress.js');

function observer(id,x,direction,mode='survival'){
  const saved=new Map();
  return {id,saved,isValid:true,messages:[],getHeadLocation:()=>({x,y:1,z:0}),getViewDirection:()=>({x:0,y:0,z:direction}),
    getGameMode:()=>mode,getComponent:()=>({currentValue:20}),
    getDynamicProperty:k=>saved.get(k),setDynamicProperty:(k,v)=>saved.set(k,v),
    sendMessage(s){this.messages.push(s);}};
}

test('Las notas son personales, requieren ver el gesto y sobreviven al cierre del libro',()=>{
  const watching=observer('atento',0,1),turned=observer('girado',0,-1);
  const behindWall=observer('muro',1,1),inCamera=observer('cámara',0,-1);
  const target={x:0,y:1,z:8};
  inCamera.shot={location:{x:0,y:3,z:10},facingLocation:target};
  const mob={dimension:{getPlayers:()=>[watching,turned,behindWall,inCamera],getBlockFromRay:from=>from.x===1?{}:undefined},
    getDynamicProperty:()=>undefined};
  const key=observationKey('coastal_crab'),i=bestiary.findIndex(s=>s.kind==='coastal_crab');
  for(const tick of [10,12,18])observeColossus('coastal_crab',mob,target,tick);
  for(const reader of [watching,inCamera]){
    assert.deepEqual(reader.messages,['§6[Bestiario] §fCrustáceo costero §7· Ficha desbloqueada']);
    assert.equal(reader.saved.get(key),true);
    assert.match(beastEntry(i,reader.saved.get(key)).body.rawtext[2].text,/dos hilos/);
    assert.equal(reader.saved.size,1);
  }
  for(const reader of [turned,behindWall]){
    assert.equal(reader.saved.has(key),false);
    assert.match(beastEntry(i,reader.saved.get(key)).body.rawtext[2].text,/por descubrir/i);
  }
});

test('Avistamiento cooperativo exige dos testigos vivos elegibles con vista simultánea',()=>{
  const first=observer('anterior',0,1),second=observer('compañero',1,1),third=observer('creativo',2,1,'creative');
  const target={x:0,y:1,z:8},key=observationKey('coastal_crab');
  first.saved.set(key,true);
  let token='visit-1',wall=true,rays=0;
  const mob={getDynamicProperty:()=>token,dimension:{getPlayers:()=>[first,second,third,first],
    getBlockFromRay:from=>{rays++;if(wall&&from.x===1)return {};}}};
  const counts=p=>{
    const record=readBestiaryProgress(p).species.coastal_crab;
    return [record?.observations??0,record?.shared??0];
  };
  observeColossus('coastal_crab',mob,target,40);
  assert.deepEqual(counts(first),[1,0]);assert.deepEqual(counts(second),[0,0]);
  assert.deepEqual(counts(third),[0,0]);assert.equal(third.saved.get(key),true);
  wall=false;
  observeColossus('coastal_crab',mob,target,46);
  assert.deepEqual(counts(first),[1,1]);assert.deepEqual(counts(second),[1,1]);
  const previous=rays;
  observeColossus('coastal_crab',mob,target,52);
  assert.equal(rays,previous);
  token='visit-2';
  observeColossus('coastal_crab',mob,target,58);
  assert.deepEqual(counts(first),[2,2]);assert.deepEqual(counts(second),[2,2]);
  assert.equal(first.messages.length,0);
  assert.deepEqual(second.messages,['§6[Bestiario] §fCrustáceo costero §7· Ficha desbloqueada']);
});
