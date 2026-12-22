import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=readFileSync(new URL('../packs/behavior_packs/WARLAND_BP/scripts/journey-notice.js',import.meta.url),'utf8')
 .replace(/^import .+;\r?\n/gm,'').replace(/\bexport /g,'');
const busy={canceled:true,cancelationReason:'busy'};
function preview(){
 let leave,tick=0,shown=0;
 const timers=[],sounds=[],forms=[];
 const p={isValid:true,id:'admin',allowed:true,tags:new Set(),
  hasTag(t){return this.tags.has(t)},getDynamicProperty(){return this.wait}};
 const ctx=vm.createContext({
  world:{afterEvents:{playerLeave:{subscribe:f=>{leave=f}}}},
  system:{runTimeout(f,n){timers.push({f,at:tick+n})}},
  FormCancelationReason:{UserBusy:'busy'},
  requireAccess(p){if(!p.allowed)throw Error('denied')},
  ActionFormData:class{
   title(){return this}body(){return this}button(){return this}
   show(){shown++;return new Promise((ok,fail)=>forms.push({ok,fail}))}
  },
  previewTrack(){const a={at:tick,stops:0};sounds.push(a);return ()=>a.stops++}
 });
 vm.runInContext(source,ctx);
 const flush=()=>new Promise(resolve=>setImmediate(resolve));
 async function step(n){await flush();while(n-->0){tick++;for(const row of timers.filter(v=>v.at===tick))row.f();await flush()}}
 return {p,sounds,forms,step,open:()=>ctx.previewNotice(p),size:()=>shown,leave(){leave({playerId:p.id})}};
}
test('immediate busy, cancellation and rejection never play the admin preview',async()=>{
 for(const result of [busy,{canceled:true},Error('failed')]){
  const f=preview(),done=f.open().catch(e=>e);
  for(let i=0;i<(result===busy?6:1);i++){
   await f.step(2);const form=f.forms[i];result instanceof Error?form.fail(result):form.ok(result);
  }
  await f.step(9);await done;
  assert.equal(f.sounds.length,0);
 }
});
test('one preview for the form that stayed open, detached on leave even with a late reply',async()=>{
 const f=preview(),done=f.open();await f.step(2);
 f.forms[0].ok(busy);await f.step(7);
 assert.equal(f.sounds.length,0);await f.step(1);assert.equal(f.sounds.length,1);
 f.leave();assert.equal(f.sounds[0].stops,1);
 f.forms[1].ok(busy);await f.step(10);await done;
 assert.equal(f.sounds[0].stops,1);assert.equal(f.size(),2);
});
test('ownership, permissions and competing scenes are checked before the preview sound',async()=>{
 for(const gate of ['wait','denied','warland_past_film','warland_lobby_cinematic','warland_lobby_arrival','warland_heart_spectator']){
  for(const before of [false,true]){
   const f=preview(),done=f.open().catch(e=>e);
   if(!before)await f.step(2);
   if(gate==='wait')f.p.wait='saved';else if(gate==='denied')f.p.allowed=false;else f.p.tags.add(gate);
   await f.step(12);f.forms[0]?.ok({selection:0});await done;
   assert.equal(f.size(),before?0:1,gate);assert.equal(f.sounds.length,0,gate);
  }
 }
});
test('a delayed busy response releases the first sound before retrying',async()=>{
 const f=preview(),done=f.open();await f.step(12);f.forms[0].ok(busy);await f.step(12);
 assert.deepEqual(f.sounds.map(s=>s.stops),[1,0]);
 f.forms[1].ok({selection:1});await done;
 assert.deepEqual(f.sounds.map(s=>s.stops),[1,1]);
});
