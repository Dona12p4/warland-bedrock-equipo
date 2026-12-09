import assert from 'node:assert/strict';
import {createPastMusic,PAST_MUSIC} from '../packs/behavior_packs/WARLAND_BP/scripts/past-music.js';
let now=0,serial=0;const calls=[];
function player(id){
 const props=new Map(),tags=new Set();
 return {id,isValid:true,health:20,dimension:{id:'warland:el_pasado'},tags,
  getComponent(){return {currentValue:this.health}},hasTag:t=>tags.has(t),
  getDynamicProperty:k=>props.get(k),setDynamicProperty:(k,v)=>v===undefined?props.delete(k):props.set(k,v),
  runCommand:c=>calls.push([id,'command',c]),playSound:(track,o)=>{
   const handle={id:String(++serial),stop:()=>calls.push([id,'stop']),fade:(...v)=>calls.push([id,'fade',...v])};
   calls.push([id,'play',track,o]);return handle;
  }};
}
const m=createPastMusic(()=>now),a=player('a'),b=player('b');
m.update(a);m.update(b);const original=m.debug(a).soundId;
for(now=1;now<=600001;now+=1000)m.update(a);
assert.equal(calls.filter(c=>c[1]==='play').length,2,'Long exploration must use native looping');
assert.equal(calls[0][3].loopCount,-1);
m.hold(a);a.dimension.id='minecraft:overworld';m.update(a);
assert.equal(m.debug(a).soundId,original,'Dimension handoff restarted track');
a.tags.add('warland_lobby_cinematic');assert(m.arrival(a));
for(let i=0;i<40;i++){now+=1000;m.update(a)}
assert.equal(m.debug(a).soundId,original);
a.tags.clear();m.finish(a,'complete');m.update(a);
assert.deepEqual(calls.find(c=>c[0]==='a'&&c[1]==='fade'),['a','fade',4,0]);
now+=3999;m.update(a);assert(m.debug(a));assert.equal(m.debug(b).phase,'past');
now+=1;m.update(a);assert.equal(m.debug(a),null);assert(!a.getDynamicProperty(PAST_MUSIC.key));
// A failed/abandoned portal cannot retain audio outside forever.
m.hold(b);b.dimension.id='minecraft:overworld';now+=12001;m.update(b);assert.equal(m.debug(b),null);
b.dimension.id='warland:el_pasado';m.update(b);m.hold(b);m.resume(b);assert.equal(m.debug(b).phase,'past');
b.health=0;m.update(b);assert.equal(m.debug(b),null);
b.health=20;m.update(b);m.finish(b,'interrupted');assert.equal(m.debug(b),null);
b.setDynamicProperty(PAST_MUSIC.key,true);m.update(b);assert(calls.some(c=>c[1]==='command'));
m.forget(b.id);assert.equal(m.debug(b),null);
console.log('PASS: one private native loop, long exploration, transfer, complete fade, failure, death, reload and disconnect.');
