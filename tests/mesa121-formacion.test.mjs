import vm from 'node:vm';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const path='packs/behavior_packs/WARLAND_Venue_BP/scripts/bedrock/Colossi.js';
const s=fs.readFileSync(path,'utf8').replaceAll('\r','').replaceAll('export ','');
const part=(lo,hi)=>{const i=s.indexOf(lo), j=s.indexOf(hi,i);assert.ok(i>=0 && j>i);return s.slice(i,j)};
const runCode=part('async function clearColossus()','async function colossiMenu(')+part('const release = (p, d) => {','system.afterEvents.scriptEventReceive.subscribe');
async function scenario(when,action='playerPlaceBlock',opposite=false){
 const cells=[0,1,2,3].map(i=>({p:{x:i,y:70,z:-40},type:'minecraft:stone'}));
 const trip={phase:'forming',quick:true,cursor:2,rocks:cells.slice()};
 const record=when==='forming'?{trip}:{formation:cells.slice(0,2)};
 const hooks={},writes=[];
 const d={id:'minecraft:overworld',getBlock:p=>({typeId:'minecraft:stone',setPermutation(){writes.push(p.x)}})};
 const ctx=vm.createContext({record,fault:false,working:false,riftBusy:()=>false,dim:()=>d,ownedCoastStones:()=>[],save(){},unload(){},BlockPermutation:{resolve:()=>0},
 world:{afterEvents:new Proxy({}, {get:(_,key)=>({subscribe:f=>{hooks[key]=f}})})},
 async load(){if(when==='loading') change(0)}});
 const change=i=>hooks[action]({block:{location:cells[i].p},dimension:opposite?{id:'minecraft:nether'}:d});
 vm.runInContext(runCode,ctx);
 if(when==='before')change(0);
 if(when==='forming'){
  change(0);change(2);
  record.formation=trip.rocks.slice(0,trip.cursor);
  delete record.trip;
 }
 await ctx.clearColossus();
 return {when,action,opposite,writes,planned:trip.rocks.slice(trip.cursor).map(c=>c.p.x)};
}
const rows=[];
for(const action of ['playerPlaceBlock','playerBreakBlock']){
 for (const when of ['before','loading','forming']) rows.push(await scenario(when,action));
 rows.push(await scenario('before',action,true));
}
for(const row of rows) {
 assert.deepEqual(row.writes, row.opposite ? [0,1] : [1], JSON.stringify(row));
 if(row.when==='forming') assert.deepEqual(Array.from(row.planned), [3], JSON.stringify(row));
}
console.log('PASS: replace and break before cleanup, during load or while petrifying, scoped to the same dimension');
