import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync(new URL('../packs/behavior_packs/WARLAND_BP/scripts/past-environment.js',import.meta.url),'utf8').replace(/^import .+;\r?\n/gm,'').replace(/\bexport /g,'');
const ctx=vm.createContext({});vm.runInContext(source,ctx);
const reconcile=vm.runInContext('reconcilePastVision',ctx),key=vm.runInContext('PAST_VISION_KEY',ctx);
const props=new Map(),actions=[];let effect={duration:1000,amplifier:2},health=20;
const p={getDynamicProperty:k=>props.get(k),setDynamicProperty:(k,v)=>props.set(k,v),getEffect:()=>effect,getComponent:()=>({currentValue:health}),removeEffect:()=>{effect=undefined;actions.push('remove')},addEffect:(n,d,o)=>{effect={duration:d,amplifier:o.amplifier};actions.push(d)},runCommand:c=>actions.push(c)};
reconcile(p,true,100);assert.equal(effect,undefined);assert.equal(JSON.parse(props.get(key)).until,1100);
reconcile(p,true,200);assert.deepEqual(actions,['remove'],'suspension must not run commands every second');
// A new reconciler instance after reconnect reads the same persisted expiry.
const fresh=vm.createContext({});vm.runInContext(source,fresh);vm.runInContext('reconcilePastVision',fresh)(p,false,400);
assert.equal(effect.duration,700);assert.equal(effect.amplifier,2);assert.equal(props.get(key),undefined);
effect={duration:-1,amplifier:0};reconcile(p,true,500);reconcile(p,false,900);
assert.equal(actions.at(-1),'effect @s night_vision infinite 0 true');
effect={duration:20,amplifier:0};reconcile(p,true,1000);const before=actions.length;reconcile(p,false,1100);assert.equal(actions.length,before,'expired effect must not be renewed');
effect={duration:500,amplifier:0};reconcile(p,true,1200);effect={duration:-1,amplifier:1};reconcile(p,false,1250);assert.equal(effect.amplifier,1,'do not overwrite a newer external effect');
effect={duration:500,amplifier:0};reconcile(p,true,1300);health=0;reconcile(p,true,1400);assert.equal(props.get(key),undefined,'death must not resurrect a saved potion');
console.log('PASS: night vision suspension, reconnect, expiry, infinite effect, newer effects and death.');

health=20;effect={duration:2400,amplifier:1};
reconcile(p,true,1500,true);assert.equal(effect.duration,1500);
effect.duration=1300;reconcile(p,true,1700,true);assert.equal(effect.duration,1300);
reconcile(p,true,1700,false);assert.equal(effect,undefined);
reconcile(p,true,1730,true);assert.equal(effect.duration,1500);
effect.duration=1490;reconcile(p,false,1740);assert.equal(effect.duration,2160);assert.equal(effect.amplifier,1);
