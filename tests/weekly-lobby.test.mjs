import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {weeksFrom,daysAfter,weeklyIndex,lightVariant,stageLight,accents,assertAdvance} from '../packs/behavior_packs/WARLAND_Lobby_BP/scripts/lobby-timeline-policy.js';
import {timelinePalette,timelineChunks} from '../packs/behavior_packs/WARLAND_Lobby_BP/scripts/timeline-data.js';
const op={name:'DanielGamerSC',nameTag:'admin',isValid:true,id:'x',dimension:{id:'minecraft:overworld'},location:{x:1,y:2,z:3},sendMessage(){}};
test('Five weeks, 30 days, both directions, authentic identity',()=>{
 const list=weeksFrom(29);
 assert.deepEqual(list.map(w=>w.last),[7,14,21,28,30]);
 assert.deepEqual(list.flatMap(w=>daysAfter(29,w.week)).map(d=>d.day),Array.from({length:30},(_,i)=>i+1));
 for(let i=1;i<=30;i++){
  assertAdvance(op,7,i,7,false);
  assert.ok(stageLight(i)>=1&&stageLight(i)<=15);
  assert.equal(lightVariant(i),i<=7?i:7+Math.floor((i-1)/7));
 }
 for(const bad of [31,0,-2,2.2,undefined])assert.throws(()=>assertAdvance(op,1,bad,1,false));
 assert.throws(()=>assertAdvance({...op,name:'guest',nameTag:op.name},1,8,1,false));
 assert.throws(()=>assertAdvance(op,1,8,7,false));
 assert.throws(()=>assertAdvance(op,7,8,7,true));
});
test('Only change previously mapped solid cubes. No per-day duplicates or missing blocks',()=>{
 const offset=timelinePalette.length,keys=timelinePalette.map(a=>a.id?.replace('warland:cuna_',''));
 const stats=Array(31).fill(0),counts=Array(31).fill(0);
 for(const chunk of timelineChunks)for(const s of chunk.data.split(';')){
  const [dx,y,dz,,,,,,,base]=s.split('.').map(v=>parseInt(v,36)),key=keys[base];
  const x=chunk.x*16+dx,z=chunk.z*16+dz;
  let prev=base;
  for(let day=7;day<=30;day++){
   const next=weeklyIndex(key,x,y,z,day,base,offset);
   if(next!==base){
    assert.ok(day>7&&accents[next-offset],key);
    assert.ok(!/slab|stair|leaves|glass|vine|air|tip|lantern/.test(key));
    counts[day]++;
   }
   if(prev!==next)stats[day]++;
   prev=next;
  }
 }
 assert.equal(counts[7],0);
 for(let day=8;day<=30;day++)assert.ok(stats[day]>0,'unchanged day '+day);
});
test('Choosing a week from the real panel requires confirmation. Restore and reject stale choices',async()=>{
 const choices=[],seen=[],store=new Map();
 class Form{button(){return this}title(s){seen.push(s);return this}body(){return this}async show(){return {selection:choices.shift(),canceled:false}}}
 const context=vm.createContext({world:{afterEvents:new Proxy({},{get:()=>({subscribe(){}})}),getDynamicProperty:k=>store.get(k),setDynamicProperty:(k,v)=>store.set(k,v),getAllPlayers:()=>[],getDimension:()=>({})},
  timelineChunks:[],timelinePalette:[],crystalReady:()=>true,system:{},ActionFormData:Form,console:{warn(){}}});
 for(const file of ['policy','runtime']){
  const js=fs.readFileSync(new URL('../packs/behavior_packs/WARLAND_Lobby_BP/scripts/lobby-timeline-'+file+'.js',import.meta.url),'utf8');
  vm.runInContext(js.split('system.beforeEvents.startup.subscribe')[0].replace(/^import .*;$/gm,'').replace(/export /g,''),context);
 }
 choices.push(1,0,1,7,5,1,0); // cancellation returns to day selection
 await context.showTimeline(op);
 assert.equal(context.timelineStatus().job,null);
 assert.equal(context.manualDay(),0);
 for(const [week,weekday,day] of [[2,1,8],[5,2,30],[1,1,1],[4,1,22],[3,2,16]]){
  choices.length=0;choices.push(week-1,weekday-1,0);
  await context.showTimeline(op);
  assert.equal(context.timelineStatus().job.to,day);
  vm.runInContext('complete()',context);
  assert.equal(context.timelineStatus().previous,1);
  assert.equal(context.manualDay(),day);
 }
 assert.throws(()=>context.requestTimelineAdvance(op,1,16,false,0));
 choices.push(6,0);await context.showTimeline(op);vm.runInContext('complete()',context);
 assert.equal(context.manualDay(),0);assert.equal(context.currentDay(),1);
 assert.equal(context.timelineStatus().history.length,6);
 assert.equal(store.size,1);
});
