import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import * as core from '../packs/behavior_packs/WARLAND_BP/scripts/core.js';
import * as claims from '../packs/behavior_packs/WARLAND_BP/scripts/territory-selection.js';
let ms=0,tick;
const events=new Proxy({},{get:()=>({subscribe(){}})});
function make(id,x) {
 const slots=Array(36), inv={size:36,getItem:i=>slots[i],setItem:(i,v)=>slots[i]=v};
 return {id,name:id,selectedSlotIndex:4,location:{x,y:61,z:3200},
  dimension:{id:'o',heightRange:{min:-64,max:320}},
  getComponent:n=>n==='minecraft:inventory'?{container:inv}:{currentValue:20},
  getGameMode:()=>1,getBlockFromViewDirection:()=>undefined,inv,
  effects:[],spawnParticle(k,pt){this.effects.push(pt)},text:[],
  onScreenDisplay:{setActionBar:v=>pLog(id,v)}};
}
const a=make('a',3200), b=make('b',4600), players=[a,b];
function pLog(id,v){players.find(p=>p.id===id).text.push(v)}
const world={beforeEvents:events,afterEvents:events,getAllPlayers:()=>players};
const system={beforeEvents:events,runInterval:fn=>tick=fn};
const ctx=vm.createContext({...core,...claims,world,system,Date:{now:()=>ms},
 GameMode:{Spectator:8},ItemStack:class{constructor(typeId){this.typeId=typeId}},
 MolangVariableMap:class{setFloat(){} setColorRGB(){}}});
vm.runInContext(readFileSync('packs/behavior_packs/WARLAND_BP/scripts/territory-selector.js','utf8')
 .replace(/^import .+;\r?\n/gm,'').replace(/\bexport /g,''),ctx);
const teams=players.map(({id})=>({id,owner:id,members:[id],claims:[]}));
const ui=ctx.createTerritorySelector({teams,recordFor:p=>p,ready:()=>true,
 persistTeam(){},audit(){},message(p,t){p.text.push(t)}});
ui.begin(a);assert.equal(a.effects.length,12);assert.equal(b.effects.length,0);
ui.begin(b);ui.confirm(a);
assert.equal(a.selectedSlotIndex,4);assert(!a.inv.getItem(0));assert(b.inv.getItem(0));
assert.equal(teams[0].claims.length,4);assert.equal(teams[1].claims.length,0);
assert(a.text.includes('Zona protegida'));assert(!b.text.includes('Zona protegida'));
assert.equal(a.effects.length,24);
b.selectedSlotIndex=1;
for(ms=1000;ms<=4000;ms+=1000)tick();
assert.equal(a.effects.length,72);assert.equal(b.effects.length,12);assert(!b.inv.getItem(0));
assert(a.text.at(-1).includes('Protegido'));
ms=5000;tick();assert.equal(a.effects.length,72);assert.equal(a.text.at(-1),'');
assert(!players.some(p=>p.text.some(t=>t.includes('m²'))));
console.log('PASS two players, outline, hotbar cancel, five seconds, private state');
