import assert from 'node:assert/strict';
import {createPastStorm} from '../packs/behavior_packs/WARLAND_BP/scripts/past-storm.js';
import {PAST_INTRO,introFrame} from '../packs/behavior_packs/WARLAND_BP/scripts/past-intro-policy.js';
import {cameraAt,MEMORY_HEIGHT} from '../packs/behavior_packs/WARLAND_BP/scripts/past-policy.js';
for(const t of [0,10,20])assert.deepEqual(introFrame(t),{...cameraAt(t),reveal:false});
const last={position:[353.5,97+MEMORY_HEIGHT,-741.5],target:[245.5,66+MEMORY_HEIGHT,-782.5],fov:64};
const headings=[];
for(let j=0;j<206;j++){
 const frame=introFrame(PAST_INTRO.panAt+j/30);
 assert.deepEqual(frame.position,[259.5,69.6+MEMORY_HEIGHT,-837.5]);
 assert(frame.memory&&!frame.reveal&&frame.pan);
 const [x,y,z]=frame.target.map((n,i)=>n-frame.position[i]);
 const yaw=Math.atan2(-x,z)*180/Math.PI;
 if(j)assert(yaw<headings.at(-1)&&headings.at(-1)-yaw<1.1);
 if(!j){
  const k=(63-69.6)/y;
  assert.deepEqual([Math.floor(frame.position[0]+x*k),Math.floor(frame.position[2]+z*k)],[252,-845]);
 }
 headings.push(yaw);
}
assert(Math.abs(headings[0]-headings.at(-1)-135)<.5);
assert(Math.abs(headings.at(-1)-2.5)<.5);
for(let j=0;j<206;j++){
 const c=introFrame(PAST_INTRO.panEnd+j/30);
 assert(c.memory&&c.position[1]>=MEMORY_HEIGHT+97);
 assert.deepEqual(c.target,last.target);
}
for(let t=5.15;t<5.6;t+=.05)assert.equal(introFrame(t).position[2],-782,'gate opening between posts');
for(const [t,memory] of [[27.5,false],[27.65,true],[27.75,false],[27.9,true],[27.96,false]]){
 const c=introFrame(PAST_INTRO.glitchAt+(t-27.5));assert.equal(c.memory,memory);assert.equal(c.fov,last.fov);
 for(const key of ['position','target'])for(let n=0;n<3;n++)assert(Math.abs(c[key][n]+(n===1&&!memory?MEMORY_HEIGHT:0)-last[key][n])<1e-9,'same projection during glitch');
 assert(!c.reveal);
}
assert(introFrame(PAST_INTRO.revealAt).reveal);
assert(PAST_INTRO.duration<36,'no replay of all ruined scenes or Colossus');
for(let t=PAST_INTRO.revealAt;t<=PAST_INTRO.duration;t+=.05){const c=introFrame(t);assert(!c.memory);assert(c.position.every(Number.isFinite));assert(c.position[1]<100);}
console.log('PASS: right-to-left pond pan, high overlook, same-angle flashes, ruined reveal, short handoff.');
const clock=createPastStorm(()=>.5),sounds=[];
const visitors=['a','b'].map(id=>({id,playSound:(name,opts)=>sounds.push({id,name,...opts})}));
for(let tick=0;tick<190;tick+=10)clock.update(visitors,tick);
assert.equal(sounds.length,0);
clock.update(visitors,190);
assert.equal(sounds.length,2);
assert(sounds.every(x=>x.name==='ambient.weather.thunder'&&x.pitch===1&&x.volume<.5));
assert.equal(clock.last(visitors[0]),190);
clock.update([visitors[0]],200);
clock.update([visitors[0]],510);
assert.equal(sounds.length,2);
clock.update(visitors,520);
assert.deepEqual(sounds.map(x=>x.id),['a','b','a']);
assert.equal(clock.last(visitors[1]),undefined);
clock.update([],530);
assert.equal(clock.last(visitors[0]),undefined);
clock.update(visitors,900);
assert.equal(sounds.length,3,'no carryover after leaving');
