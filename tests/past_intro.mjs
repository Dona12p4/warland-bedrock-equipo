import assert from 'node:assert/strict';
import {PAST_INTRO,introFrame} from '../packs/behavior_packs/WARLAND_BP/scripts/past-intro-policy.js';
import {cameraAt,MEMORY_HEIGHT} from '../packs/behavior_packs/WARLAND_BP/scripts/past-policy.js';
for(const t of [0,10,20.7,27.49])assert.deepEqual(introFrame(t),{...cameraAt(t),reveal:false});
const last=cameraAt(PAST_INTRO.glitchAt-1e-7);
for(const [t,memory] of [[27.5,false],[27.65,true],[27.75,false],[27.9,true],[27.96,false]]){
 const c=introFrame(t);assert.equal(c.memory,memory);assert.equal(c.fov,last.fov);
 for(const key of ['position','target'])for(let n=0;n<3;n++)assert(Math.abs(c[key][n]+(n===1&&!memory?MEMORY_HEIGHT:0)-last[key][n])<1e-9,'same projection during glitch');
 assert(!c.reveal);
}
assert(introFrame(PAST_INTRO.revealAt).reveal);
assert(PAST_INTRO.duration<30,'no replay of all ruined scenes or Colossus');
for(let t=PAST_INTRO.revealAt;t<=PAST_INTRO.duration;t+=.05){const c=introFrame(t);assert(!c.memory);assert(c.position.every(Number.isFinite));assert(c.position[1]<100);}
console.log('PASS: original final shot, same-angle flashes, ruined reveal, short handoff.');
