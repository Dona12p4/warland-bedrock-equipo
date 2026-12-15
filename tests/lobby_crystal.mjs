import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const folder=new URL('../packs/behavior_packs/WARLAND_Lobby_BP/scripts/',import.meta.url);
const data=JSON.parse(fs.readFileSync(new URL('crystal-data.js',folder),'utf8').split('export const crystalData=')[1].trim().slice(0,-1));
const source=fs.readFileSync(new URL('lobby-crystal.js',folder),'utf8').replace(/^import .*;$/gm,'').replace(/export /g,'');
const props=new Map(),blocks=new Map();let available=true;
const permutation=(id,states={})=>({type:{id},getAllStates:()=>states,getState:k=>states[k]});
const resolve=p=>p.source?permutation(p.source.id):permutation(p.id,p.states);
const loc=r=>[r[0]+1240,r[1]+64,r[2]-1368];
const pos=i=>{const [x,y,z]=loc(data.rows[i]);return {x,y,z}};
function block(p){const k=[p.x,p.y,p.z].join(',');if(!blocks.has(k))blocks.set(k,{permutation:permutation('minecraft:air'),container:false,writes:0});const b=blocks.get(k);return {get typeId(){return b.permutation.type.id},get permutation(){return b.permutation},getComponent:()=>b.container?{}:undefined,setPermutation:p=>{b.permutation=p;b.writes++}};}
for(const r of data.rows)block(Object.fromEntries(['x','y','z'].map((k,i)=>[k,loc(r)[i]]))).setPermutation(resolve(data.palette[r[3]]));
const subscriptions={};const world={getDynamicProperty:k=>props.get(k),setDynamicProperty:(k,v)=>props.set(k,v),getDimension:()=>({getBlock:p=>available?block(p):undefined}),afterEvents:Object.fromEntries(['playerPlaceBlock','playerBreakBlock'].map(n=>[n,{subscribe:f=>subscriptions[n]=f}]))};
function runtime(){const c=vm.createContext({world,system:{currentTick:0},BlockPermutation:{resolve:permutation},nativePermutation:p=>permutation(p.id),data,console});vm.runInContext(source,c);return c;}
const footPos={x:1240,y:71,z:-1368};
block(footPos).setPermutation(permutation('minecraft:white_stained_glass'));
let c=runtime();const run=(day,max=2000)=>{for(let i=0;i<max;i++){c.system.currentTick++;vm.runInContext(`crystalTick(${day},false,p=>(p.x===${pos(1).x}&&p.y===${pos(1).y}&&p.z===${pos(1).z})||(p.x===1240&&p.y===71&&p.z===-1368))`,c);if(vm.runInContext(`crystalReady(${day})`,c))return;}throw Error('No completion '+vm.runInContext('JSON.stringify(crystalStatus())',c));};
available=false;c.system.currentTick=1;vm.runInContext('crystalTick(1)',c);assert.equal(vm.runInContext('crystalStatus().cursor',c),0);available=true;
blocks.get(Object.values(pos(0)).join(',')).container=true;
block(pos(2)).setPermutation(permutation('minecraft:diamond_block'));
const protectedNames=[0,1,2].map(i=>block(pos(i)).typeId);
c.system.currentTick=30;vm.runInContext(`crystalTick(1,false,p=>p.x===${pos(1).x}&&p.y===${pos(1).y}&&p.z===${pos(1).z})`,c);assert.ok(vm.runInContext('crystalStatus().cursor',c)<data.rows.length);
c=runtime();run(1);assert.equal(vm.runInContext('crystalStatus().day',c),1);
for(let day=2;day<=7;day++){
 c.system.currentTick++;const before=vm.runInContext('JSON.stringify(crystalStatus())',c);vm.runInContext(`crystalTick(${day},true)`,c);assert.equal(vm.runInContext('JSON.stringify(crystalStatus())',c),before);
 run(day);
 assert.equal(block(footPos).typeId,'minecraft:'+['white','light_blue','cyan','blue','purple','gray','black'][day-1]+'_stained_glass');
 let colourCount=0;
 for(let i=3;i<data.rows.length;i++){
  const row=data.rows[i],base=resolve(data.palette[row[day+9]]).type.id;
  const isFacet=base==='minecraft:light_gray_stained_glass'||(base==='minecraft:white_stained_glass'&&(row[0]*7+row[2]*3+row[1])%4===0);
  const expected=isFacet?'minecraft:'+['light_blue','cyan','blue','purple','purple','purple'][day-2]+'_stained_glass':base==='minecraft:sea_lantern'&&day>3?'minecraft:pearlescent_froglight':base;
  if(expected!==base)colourCount++;
  assert.equal(block(pos(i)).typeId,expected,'day '+day+' row '+i);
 }
 assert.ok(colourCount>0);
 assert.deepEqual([0,1,2].map(i=>block(pos(i)).typeId),protectedNames);
}
const before=[...blocks.values()].reduce((a,b)=>a+b.writes,0);run(7);assert.equal([...blocks.values()].reduce((a,b)=>a+b.writes,0),before);
for(let day=8;day<=30;day++){
 run(day);
 const w=Math.floor((day-8)/7);
 let lamps=0;
 for(let i=3;i<data.rows.length;i++){
  const base=resolve(data.palette[data.rows[i][16]]).type.id;
  let expected=base;
  if(base==='minecraft:sea_lantern'){lamps++;expected='minecraft:'+['ochre_froglight','pearlescent_froglight','shroomlight','pearlescent_froglight'][w]}
  if(base==='minecraft:white_stained_glass')expected='minecraft:'+['yellow','purple','orange','black'][w]+'_stained_glass';
  if(base==='minecraft:light_gray_stained_glass')expected='minecraft:'+['orange','magenta','red','purple'][w]+'_stained_glass';
  assert.equal(block(pos(i)).typeId,expected,'week colour day '+day+' row '+i);
 }
 assert.ok(lamps>0);
 assert.deepEqual([0,1,2].map(i=>block(pos(i)).typeId),protectedNames);
}
// The legacy save confused the final black pane with a player edit.
const saved='warland:lobby_crystal_v1';
const legacy=JSON.parse(props.get(saved));
delete legacy.footSchema;
props.set(saved,JSON.stringify({...legacy,footDay:30,footEdited:true}));
block({...footPos,y:70}).setPermutation(permutation('minecraft:beacon'));
block(footPos).setPermutation(permutation('minecraft:black_stained_glass'));
c=runtime();run(30);
assert.equal(block(footPos).typeId,'minecraft:yellow_stained_glass');
for(let day=1;day<=7;day++){
 run(day);
 assert.equal(block(footPos).typeId,'minecraft:'+['white','light_blue','cyan','blue','purple','gray','black'][day-1]+'_stained_glass');
}
block(footPos).setPermutation(permutation('minecraft:blue_stained_glass'));
subscriptions.playerPlaceBlock({dimension:{id:'minecraft:overworld'},block:{location:footPos}});
c=runtime();run(8);assert.equal(block(footPos).typeId,'minecraft:blue_stained_glass');
const q=pos(20);subscriptions.playerBreakBlock({dimension:{id:'minecraft:overworld'},block:{location:q}});assert.ok(vm.runInContext('crystalStatus().edits.includes(20)',c));
console.log('Crystal: all seven stages, persistence, unloaded chunks, containers, manual edits and idle verified');
