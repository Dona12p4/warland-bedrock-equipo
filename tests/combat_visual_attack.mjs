import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const dir=new URL('../packs/behavior_packs/WARLAND_BP/scripts/',import.meta.url);
const file=n=>fs.readFileSync(new URL(n,dir),'utf8').replace(/^import .+;\r?\n/gm,'').replace(/\bexport /g,'');
const system={currentTick:200},titles=[],tags=new Set();
const p={id:'one',getDynamicProperty(){},hasTag:t=>tags.has(t),getGameMode:()=>0,getComponent:()=>({currentValue:20}),onScreenDisplay:{setTitle:t=>titles.push(t)}};
const ctx=vm.createContext({system,world:{getDynamicProperty:()=>false},GameMode:{Survival:0,Adventure:1,Creative:2,Spectator:3}});
vm.runInContext(file('java-combat-rules.js'),ctx);vm.runInContext(file('hud-timing.js'),ctx);vm.runInContext(file('java-combat-visuals.js'),ctx);
const api=vm.runInContext('createCombatVisuals()',ctx),s={last:199,lastReset:-1},data={s,weapon:{speed:1.6}};
api.update(p,data,true);assert.deepEqual(titles,['WL_ATK|OFF'],'joining must clear the initial/cached HUD without showing charge');
s.last=200;system.currentTick=202;api.update(p,data,true);assert.equal(titles.length,1,'item switching must not publish another icon');
s.last=s.lastReset=202;api.update(p,data,true);assert(titles.at(-1).startsWith('WL_ATK|'));assert.notEqual(titles.at(-1),'WL_ATK|OFF');
system.currentTick=203;const count=titles.length;
for(const tag of ['warland_past_film','warland_lobby_cinematic','warland_past_arrival','warland_lobby_arrival','warland_lobby_gate']){
 tags.clear();tags.add(tag);api.update(p,data,true);
 assert.equal(titles.length,count,'attack HUD must not replace '+tag);
}
tags.clear();system.currentTick=300;api.update(p,data,true);assert.equal(titles.at(-1),'WL_ATK|OFF','stale attack fill must clear after film');
system.currentTick=400;s.last=400;api.update(p,data,true);assert.equal(titles.at(-1),'WL_ATK|OFF','item change cannot restart the icon');
// Reproduce a mid-recovery axe -> sword switch on the same two-tick cadence
// as the in-game indicator. One attack starts the cycle, not the slot change.
s.last=s.lastReset=500;data.weapon={speed:1};
function show(t){system.currentTick=t;api.update(p,data,true);return titles.at(-1);}
assert.equal(show(502),'WL_ATK|15');
assert.equal(show(506),'WL_ATK|35');
s.last=508;data.weapon={speed:1.6};
assert.equal(show(508),'WL_ATK|5');
assert.equal(show(514),'WL_ATK|50','damage is still reduced after changing weapon');
assert.equal(show(520),'WL_ATK|100');
assert.equal(show(528),'WL_ATK|OFF');
s.last=530;data.weapon={speed:1};
assert.equal(show(530),'WL_ATK|OFF','an idle change never shows a full charge');
s.last=s.lastReset=531;
assert.equal(show(550),'WL_ATK|95','rounding must not indicate a full axe before its last tick');
assert.equal(show(552),'WL_ATK|100');
s.last=s.lastReset=600;p.getGameMode=()=>2;
assert.equal(show(600),'WL_ATK|5','creative previews the same meter');
p.getGameMode=()=>3;
assert.equal(show(602),'WL_ATK|OFF','never show while spectating');
console.log('PASS: actual attacks only, item switching, cinematic ownership, stale HUD cleanup.');
