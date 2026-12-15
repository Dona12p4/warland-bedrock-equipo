import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const listeners={},props=new Map(),tags=new Set(),playerProps=new Map(),calls=[],account={balance:37,insurance:true};
let sidebar={objective:{id:'missions'}},attack=false;
const p={id:'one',hasTag:t=>tags.has(t),getDynamicProperty:k=>playerProps.get(k),onScreenDisplay:{setTitle:value=>calls.push(value)}};
const world={getAllPlayers:()=>[p],getDynamicProperty:k=>props.get(k),scoreboard:{getObjectiveAtDisplaySlot:()=>sidebar,clearObjectiveAtDisplaySlot:()=>{sidebar=undefined}},afterEvents:Object.fromEntries(['playerSpawn','playerLeave','playerDimensionChange'].map(k=>[k,{subscribe:f=>listeners[k]=f}]))};
const system={currentTick:100,runInterval:()=>{}};
const context=vm.createContext({world,system,account,DisplaySlotId:{Sidebar:'sidebar'},combatVisualActive:()=>attack,inPanel:()=>tags.has('casino'),console});
const source=(fs.readFileSync('packs/behavior_packs/WARLAND_BP/scripts/hud-timing.js','utf8')+'\n'+fs.readFileSync('packs/behavior_packs/WARLAND_BP/scripts/personal-hud.js','utf8')).replace(/^import .*;\r?\n/gm,'').replace(/export /g,'');
vm.runInContext(source+'\nglobalThis.controller=registerPersonalHud(()=>account);',context);
const update=()=>context.controller.update();
update();assert.equal(sidebar,undefined,'A saved Missions sidebar must disappear');assert.equal(calls.at(-1),'WL_HUD|K1|37');
for(let i=0;i<30;i++)update();assert.equal(calls.length,1,'No title spam while the balance is unchanged');
for(const flag of ['warland_past_film','warland_lobby_cinematic','warland_past_arrival','devour','heart','casino']){
 const before=calls.length;
 if(flag==='devour')playerProps.set('warland:devour_recovery','{}');else if(flag==='heart')props.set('warland:heart_overlay_v1',true);else tags.add(flag);
 for(let i=0;i<5;i++)update();assert.equal(calls.length,before,flag+' keeps its title/animation');
 tags.clear();playerProps.clear();props.clear();update();assert.equal(calls.length,before+1,flag+' restores even an unchanged balance');
 update();assert.equal(calls.length,before+1,'Only one restoration');
}
tags.add('warland_lobby_cinematic');update();account.balance=12345;update();tags.clear();attack=true;const count=calls.length;update();assert.equal(calls.length,count,'A finishing film must not replace a live combat indicator');attack=false;update();assert.equal(calls.at(-1),'WL_HUD|K1|12345');
account.insurance=false;update();assert.equal(calls.at(-1),'WL_HUD|K0|12345','Insurance data remains supported even though its icon is hidden');
console.log('PASS: sidebar removal, quiet idle, all cinematic owners, restore, changed balance, combat overlap.');

const day=new Date(Date.now()-18000000).toISOString().slice(0,10);
account.days={[day]:{easy:{target:600000,progress:181000,paid:false}}};
playerProps.set('warland:book_pin',day+':easy');
update();assert.equal(calls.at(-1),'WL_HUD|K0|§e3:01/10:00  §f12345');
account.days[day].easy.paid=true;
update();assert.equal(calls.at(-1),'WL_HUD|K0|12345');
account.days[day].easy.paid=false;
playerProps.set('warland:book_pin','2001-01-01:easy');
update();assert.equal(calls.at(-1),'WL_HUD|K0|12345');
