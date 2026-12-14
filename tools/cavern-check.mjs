// Replay the production terrain functions without a server. No live world files.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const dir='packs/behavior_packs/WARLAND_Dark_BP/scripts/';
const file=name=>fs.readFileSync(dir+name+'.js','utf8');
const load=async name=>import('data:text/javascript;base64,'+Buffer.from(file(name)).toString('base64'));
const {createCaverns,worldToLocal,localToWorld}=await load('umbral-caverns');
const {cfg}=await load('void-config');
const {safeArrivalBiome}=await load('umbral-warden-policy');
const {createUmbralRelief}=await load('umbral-relief');
const script=file('terrain'),terrain=script.slice(script.indexOf('const fade='),script.indexOf('const key=(x,z)=>')).replaceAll('export ','');
const data=new Map(),store={getDynamicProperty:k=>data.get(k),setDynamicProperty:(k,v)=>data.set(k,v)};
const {surfaceAt,hash}=Function('world','cfg','safeArrivalBiome','createUmbralRelief',terrain+';return {surfaceAt,hash}')(store,cfg,safeArrivalBiome,createUmbralRelief);
const cv=createCaverns({store,hash,surfaceAt,recorded:()=>false,arrival:cfg.arrival});
let count=0,mouth=0,shallow=0,skylight=0,steps=0;
const facets=[];let supports=0;
const rotations=[0,0,0,0];
const air='minecraft:air';
function sample(gx,gz,write){
 const site=cv.plan(gx,gz);
 if(!site)return;
 const tiles=new Map();
 for(let i=0;i<9;i++)for(let j=0;j<9;j++){
  for(const _ of cv.draw(site,gx*9+i,gz*9+j,(x,lo,z,hi,id)=>{
   const [u,v]=worldToLocal(site,x,z),k=v*144+u;
   if(!tiles.has(k)){
    const a=cv.column(site,x,z);
    tiles.set(k,{...a,x,z,surface:surfaceAt(x,z).floor,layers:[]});
   }
   tiles.get(k).layers.push([lo,hi,id]);
  })){}
 }
 const open=new Set();
 for(const [k,t] of tiles){
  const block=y=>t.layers.findLast(([lo,hi])=>lo<=y&&y<=hi)?.[2];
  if(t.kind==='garden'&&t.tz===0&&[-18,0,18].includes(t.tx)){
   assert.equal(block(site.y+5),'warland:umbral_rootwood','pescador needs a real branch');
   assert.equal(block(site.y+1),air);
   supports++;
  }
  if(t.kind!=='stair'&&t.surface<=t.ceiling)skylight++;
  if(t.core&&t.surface<t.floor)shallow++;
  if(t.kind==='stair'&&t.u===5&&t.v===7)mouth++;
  if(block(t.floor)!==air&&[1,2,3].every(h=>block(t.floor+h)===air))open.add(k);
 }
 const flat=Array.from(tiles.values()).filter(t=>t.kind&&t.kind!=='stair');
 const depth=Math.max(...flat.map(t=>t.floor))-site.y;
 const high=Math.max(...flat.map(t=>Math.min(t.surface-2,t.ceiling)-t.floor));
 facets.push({depth,high,area:flat.length,width:Math.max(...flat.map(t=>t.v))-Math.min(...flat.map(t=>t.v))+1});
 const start=7*144+5;
 const q=[start],seen=new Set(q);
 for(const k of q){
  const p=tiles.get(k);
  for(const n of [k+1,k-1,k+144,k-144]){
   if(!seen.has(n)&&open.has(n)&&Math.abs(p.floor-tiles.get(n).floor)<=1){seen.add(n);q.push(n);}
  }
 }
 for(const [u,v] of [site.first,site.vault,site.last])assert(seen.has(v*144+u),[gx,gz,u,v].join(','));
 if(site.kind==='opal')for(const a of [-1,1])for(const [du,dv] of [[0,0],[1,0],[0,1]])assert(seen.has((site.vault[1]+a*4+dv)*144+site.vault[0]-3+du));
 for(const t of tiles.values()){
  if(t.core){assert(seen.has(t.v*144+t.u),'unreachable '+[gx,gz,t.u,t.v]);steps++;}
 }
 if(write&&!fs.existsSync(write+'/'+site.kind+'.json')){
  const entry=localToWorld(site,5,7);
  console.log({site,entry});
  cv.admit(gx*9,gz*9);
  const ores=[];
  for(let i=0;i<9;i++)for(let j=0;j<9;j++)ores.push(...cv.pockets(gx*9+i,gz*9+j));
  assert.equal(ores.length,site.kind==='opal'?6:0);
  fs.writeFileSync(write+'/'+site.kind+'.json',JSON.stringify({site,entry,ores,tiles:[...tiles.values()]}));
 }
 count++;rotations[site.r]++;
}
for(let x=-12;x<=12;x++)for(let z=-12;z<=12;z++)sample(x,z,process.argv[2]);
assert(count>40&&rotations.every(n=>n>0));
const stats=Object.fromEntries(Object.keys(facets[0]).map(k=>[k,[Math.min(...facets.map(t=>t[k])),Math.round(facets.reduce((s,t)=>s+t[k],0)/facets.length),Math.max(...facets.map(t=>t[k]))]]));
console.log(JSON.stringify({stats,supports,accepted:count,rotations,mouth,shallow,skylight,steps}));
