import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {motionState} from '../catalogo/coloso-reposo/preview-motion.mjs';
import {flowingCurve,risePhase} from '../tools/coloso-rise-curves.mjs';
const {clips}=JSON.parse(fs.readFileSync(new URL('../catalogo/coloso-reposo/model.json',import.meta.url)));
test('rise hands off to breathing without stopping or repeating the kneel',()=>{
 for(let i=0;i<=2400;i++){
  const t=i/20,s=motionState(clips,'kneel',t);
  assert.equal(s.ended,false);
  if(t<8){assert.equal(s.resting,false);assert.equal(s.time,t);}
  else{assert.equal(s.resting,true);assert.equal(s.time,8);assert.equal(s.next,'proposal');assert.equal(s.nextTime,(t-8)%24);}
 }
 assert.equal(motionState(clips,'kneel',8).blend,0);
 assert.ok(Math.abs(motionState(clips,'kneel',8.6).blend-.5)<1e-12);
 assert.equal(motionState(clips,'kneel',9.3).blend,1);
});
test('lift carries velocity through intermediate poses and preserves holds',()=>{
 const keys=[[0,0],[1,0],[2,2],[3,6],[4,8],[5,8]],h=.0001;
 for(const t of [2,3]){
  const before=(flowingCurve(t,keys)-flowingCurve(t-h,keys))/h;
  const after=(flowingCurve(t+h,keys)-flowingCurve(t,keys))/h;
  assert.ok(before>1&&after>1);assert.ok(Math.abs(before-after)<.003);
 }
 assert.equal(flowingCurve(.5,keys),0);assert.equal(flowingCurve(4.5,keys),8);
 assert.equal(risePhase(0),0);assert.equal(risePhase(8),20);
});
test('standing loop has continuing breath and scanning and continuous endpoints',()=>{
 for(const[name,channels]of Object.entries(clips.proposal.data.bones))for(const[channel,track]of Object.entries(channels)){
  if(Array.isArray(track))continue;
  const keys=Object.entries(track).sort((a,b)=>Number(a[0])-Number(b[0]));
  assert.deepEqual(keys[0][1],keys.at(-1)[1],name+' '+channel);
 }
 const yaw=Object.values(clips.proposal.data.bones.head.rotation).map(x=>x[1]);
 assert.ok(Math.max(...yaw)>10&&Math.min(...yaw)<-10);
 const chest=Object.values(clips.proposal.data.bones.torso.position).map(x=>x[1]);
 assert.ok(Math.max(...chest)-Math.min(...chest)>.15);
});
