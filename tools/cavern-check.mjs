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
const rotations=[0,0,0,0];
const air='minecraft:air';
function sample(gx,gz,write){
 const site=cv.plan(gx,gz);
 if(!site)return;
 const tiles=new Map();
 for(let i=0;i<3;i++)for(let j=0;j<3;j++){
  for(const _ of cv.draw(site,gx*3+i,gz*3+j,(x,lo,z,hi,id)=>{
   const [u,v]=worldToLocal(site,x,z),k=v*48+u;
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
  if(t.kind!=='stair'&&t.surface<=t.ceiling)skylight++;
  if(t.core&&t.surface<t.floor)shallow++;
  if(t.kind==='stair'&&t.u===5&&t.v===7)mouth++;
  if(block(t.floor)!==air&&[1,2,3].every(h=>block(t.floor+h)===air))open.add(k);
 }
 const start=7*48+5;
 const q=[start],seen=new Set(q);
 for(const k of q){
  const p=tiles.get(k);
  for(const n of [k+1,k-1,k+48,k-48]){
   if(!seen.has(n)&&open.has(n)&&Math.abs(p.floor-tiles.get(n).floor)<=1){seen.add(n);q.push(n);}
  }
 }
 for(const [u,v] of [site.first,site.vault,site.last])assert(seen.has(v*48+u),[gx,gz,u,v].join(','));
 for(const a of [-1,1])for(const [du,dv] of [[0,0],[1,0],[0,1]])assert(seen.has((site.vault[1]+a*4+dv)*48+site.vault[0]-3+du));
 for(const t of tiles.values()){
  if(t.core){assert(seen.has(t.v*48+t.u),'unreachable '+[gx,gz,t.u,t.v]);steps++;}
 }
 if(write){
  const entry=localToWorld(site,5,7);
  console.log({site,entry});
  cv.admit(gx*3,gz*3);
  const ores=[];
  for(let i=0;i<3;i++)for(let j=0;j<3;j++)ores.push(...cv.pockets(gx*3+i,gz*3+j));
  assert.equal(ores.length,6);
  fs.writeFileSync(write,JSON.stringify({site,entry,ores,tiles:[...tiles.values()]}));
 }
 count++;rotations[site.r]++;
}
for(let x=-10;x<=10;x++)for(let z=-10;z<=10;z++)sample(x,z);
sample(126,-158,process.argv[2]);
assert(count>40&&rotations.every(n=>n>0));
console.log(JSON.stringify({accepted:count,rotations,mouth,shallow,skylight,steps}));
