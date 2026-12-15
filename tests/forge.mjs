import fs from 'node:fs';
import assert from 'node:assert/strict';
const at='packs/behavior_packs/WARLAND_BP/scripts/';
function moduleUri(name){
 const source=fs.readFileSync(at+name,'utf8').replace(/from '\.\/([^']+)'/g,(_,dep)=>"from '"+moduleUri(dep)+"'");
 return 'data:text/javascript;base64,'+Buffer.from(source).toString('base64');
}
const {createDeposits,ORES,NETHER,HOME,DARK}=await import(moduleUri('forge-veins.js'));
const {guideMetals}=await import(moduleUri('forge-metals.js'));
const {available}=await import(moduleUri('bitacora-guide.js'));
const {ledger}=await import(moduleUri('root-veins.js'));
const {mix}=await import(moduleUri('root-grotto.js'));
const {createCaverns,localToWorld,worldToLocal}=await import(moduleUri('../../WARLAND_Dark_BP/scripts/umbral-caverns.js'));
const data=new Map(),store={getDynamicProperty:k=>data.get(k),setDynamicProperty:(k,v)=>v===undefined?data.delete(k):data.set(k,v)};
const stone='minecraft:deepslate',air='minecraft:air',net='minecraft:netherrack';
let day=7,loaded=true,jobs=[],substrate=()=>net;
const key=p=>[p.x,p.y,p.z].join(','),blocks=new Map();
const read=p=>blocks.get(key(p))??substrate(p);
const engine=(dimension=NETHER,terrain)=>createDeposits({store,dimension,terrain,day:()=>day,loaded:()=>loaded,salt:417,read,
 write:({p,id})=>blocks.set(key(p),id),enqueue:g=>jobs.push(g),onError:e=>{throw e},
 legacyCells:()=>[{x:35,y:-12,z:35},{x:36,y:-12,z:35}]});
const drain=()=>{for(const it of jobs.splice(0))for(const _ of it){}};
const call=(a,x,z)=>{const state=a.request(x,z);drain();return state};
for(const [id] of guideMetals)for(const d of [1,7,8,9,15,30])assert.equal(available(d).some(a=>a[0]===id),d>=8);
const z=-39,eligible=x=>mix(x,z,417^0x6c243e25)%3===0;
const samples=Array.from({length:2000},(_,i)=>i-1000).filter(eligible),a=engine();
for(const x of samples)assert.equal(a.request(x,z),false);
assert(!data.size);
day=8;
const [x,u,r,o,c,t,...more]=samples;
assert(a.request(x,z));assert(!a.request(x,z));jobs[0].next();loaded=false;drain();assert(!a.book.done(x,z));
loaded=true;assert(a.request(x,z));jobs[0].next();day=7;drain();day=8;
assert(!a.book.done(x,z));assert(!blocks.size);
assert(a.request(u,z));jobs[0].next();
for(let i=0;i<16;i++)for(let j=0;j<16;j++)a.place({x:u*16+i,y:55,z:z*16+j});
drain();assert(!blocks.size);assert(engine().book.done(u,z));assert(!ledger(store).done(u,z));
for(const i of [r,o,c,t]){substrate=()=>['minecraft:chest',air,'minecraft:lava',stone][[r,o,c,t].indexOf(i)];assert(call(a,i,z));assert(!blocks.size);}
substrate=()=>net;
for(const i of more){
 blocks.clear();assert(call(a,i,z));assert(blocks.size>=2&&blocks.size<=4);
 const pts=[...blocks.keys()].map(k=>{const [x,y,z]=k.split(',').map(Number);return {x,y,z}});
 for(const p of pts){
  assert.equal(read(p),ORES[0]);assert.equal(Math.floor(p.x/16),i);assert.equal(Math.floor(p.z/16),z);
  assert(p.y>=15&&p.y<=96);
  assert(Math.abs(p.x-pts[0].x)+Math.abs(p.z-pts[0].z)+Math.abs(p.y-pts[0].y)<=1);
 }
 assert(!engine().request(i,z));
 const [p,q]=pts;
 a.forget(p);blocks.set(key(p),air);
 day=7;assert(call(a,i,z));assert.equal(read(q),net);assert.equal(read(p),air);
 day=8;assert(call(a,i,z));assert.equal(read(q),ORES[0]);assert.equal(read(p),air);
 day=7;call(a,i,z);a.place(q);
 day=8;call(engine(),i,z);assert.equal(read(q),net);
}
const old=ledger({getDynamicProperty:k=>store.getDynamicProperty(k.replace('warland:raiz','warland:forja')),setDynamicProperty:(k,v)=>store.setDynamicProperty(k.replace('warland:raiz','warland:forja'),v)});
blocks.clear();blocks.set('35,-12,35',ORES[0]);blocks.set('36,-12,35','minecraft:chest');
assert(!call(engine(HOME),2,2));old.close(2,2);day=7;assert(call(engine(HOME),2,2));
assert.equal(blocks.get('35,-12,35'),stone);assert.equal(blocks.get('36,-12,35'),'minecraft:chest');
const terrain={silent:(x,z)=>x>0&&z<0,surfaceAt:()=>({floor:62}),pockets:()=>[]};
substrate=p=>p.y===62?'minecraft:sculk':air;
blocks.clear();const echo=engine(DARK,terrain);
for(let i=-30;i<=30;i++)assert(!call(echo,i,-3));assert(!blocks.size);
day=8;
for(let i=-30;i<=30;i++)assert(call(echo,i,-3));
assert(blocks.size>20);
for(const [k,id] of blocks){const [x,y,z]=k.split(',').map(Number);assert(terrain.silent(x,z));assert.equal(y,62);assert.equal(id,ORES[1]);}
const hash=(x,z,s)=>mix(x,z,s)/4294967296,arrival={x:0,z:0};
const options={store,hash,arrival,recorded:()=>false,surfaceAt:()=>({floor:68,solid:false})};
const cv=createCaverns(options),rot=new Set();
assert(!cv.plan(0,0));
const oldTerrain=createCaverns({...options,recorded:(x,z)=>x%3===0&&z%3===0});
let sites=0;
for(let gx=-102;gx<=102;gx++){
 const gz=-9,X=gx*9,Z=gz*9;assert(!oldTerrain.plan(gx,gz));
 const s=cv.admit(X,Z);if(!s)continue;
 const reload=createCaverns({...options,recorded:()=>true});
 assert.deepEqual(s,reload.saved(X+8,Z+8));rot.add(s.r);sites++;
 const walk=new Map(),mineral=[];
 blocks.clear();
 const where=(x,z)=>[x,z].join(':');
 for(let i=8;i>=0;i--)for(let j=8;j>=0;j--){
  const x=X+i,z=Z+j;
  mineral.push(...reload.pockets(x,z));
  for(const _ of reload.draw(s,x,z,(px,lo,pz,hi,id)=>{
   assert.equal(Math.floor(px/16),x);assert.equal(Math.floor(pz/16),z);
   assert(!ORES.includes(id));assert(lo>=6);
   for(let y=lo;y<=hi;y++)blocks.set(key({x:px,y,z:pz}),id);
  })){}
 }
 assert.equal(mineral.length,s.kind==='opal'?6:0);
 for(let u=0;u<144;u++)for(let v=0;v<144;v++){
  const {x,z}=localToWorld(s,u,v);assert.deepEqual(worldToLocal(s,x,z),[u,v]);
  const a=cv.column(s,x,z);if(!a)continue;
  if([1,2,3].every(h=>read({x,y:a.floor+h,z})===air))walk.set(where(x,z),a.floor);
 }
 const pos=([u,v])=>{const {x,z}=localToWorld(s,u,v);return where(x,z)};
 const q=[pos([5,7])],seen=new Set(q);
 for(const k of q){
  const [x,z]=k.split(':').map(Number);
  for(const n of [where(x+1,z),where(x-1,z),where(x,z+1),where(x,z-1)]){
   if(!seen.has(n)&&Math.abs(walk.get(n)-walk.get(k))<=1){seen.add(n);q.push(n);}
  }
 }
 for(const p of [s.first,s.vault,s.last])assert(seen.has(pos(p)));
 for(const p of mineral){assert.equal(cv.column(s,p.x,p.z).kind,'opal');assert(seen.has(where(p.x,p.z)));}
 const vault=engine(DARK,{...terrain,silent:()=>false,pockets:reload.pockets});
 for(day of [7,8,7,8]){
  for(let i=0;i<9;i++)for(let j=0;j<9;j++)call(vault,X+i,Z+j);
  assert.equal([...blocks.values()].filter(v=>ORES.includes(v)).length,day>=8&&s.kind==='opal'?6:0);
 }
}
assert(sites>60);assert.equal(rot.size,4);
console.log(JSON.stringify({nether:more.length,caves:sites,rotations:rot.size}));
