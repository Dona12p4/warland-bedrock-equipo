import vm from 'node:vm';
import fs from 'node:fs';
import assert from 'node:assert/strict';

const file=k=>fs.readFileSync('packs/behavior_packs/WARLAND_Venue_BP/scripts/bedrock/'+k+'.js','utf8').replaceAll('\r','').replace(/^import .*$/gm,'').replaceAll('export ','');
const flush=()=>new Promise(resolve=>setImmediate(resolve));
const proxy=()=>new Proxy({}, {get:()=>({subscribe(){}})});
function harness(free){
 const errors=[],timers=[],intervals=[],areas=new Set(),stats={capacity:0,spawn:0,remove:0,created:0};
 const system={runJob(job){for(const _ of job){}},currentTick:0,runInterval(f,n){intervals.push({f,n})},runTimeout(f,n){timers.push({f,t:this.currentTick+n})},run(f){this.runTimeout(f,1)}};
 const d={getPlayers:()=>[],getEntities:()=>[],spawnEntity(){stats.spawn++;return {isValid:true,setRotation(){},setDynamicProperty(){}}}};
 const m={hasTickingArea:k=>areas.has(k),removeTickingArea(k){stats.remove++;areas.delete(k)},hasCapacity(){stats.capacity++;return system.currentTick>=free},async createTickingArea(k){areas.add(k);stats.created++}};
 const world={beforeEvents:proxy(),afterEvents:proxy(),getAllPlayers:()=>[],getDimension:()=>d,setDynamicProperty(){},tickingAreaManager:m};
 const c=vm.createContext({system,world,console:{warn:s=>errors.push(String(s))},tickPlayers:()=>[],report:e=>errors.push(String(e))});
 vm.runInContext(file('AreaRecovery'),c);
 async function step(n){await flush();for(let t=0;t<n;t++){
  system.currentTick++;for(const e of timers.filter(e=>e.t===system.currentTick))e.f();
  for(const e of intervals)if(system.currentTick%e.n===0)e.f();await flush();
 }}
 return {c,step,stats,areas,errors};
}
async function smith(free,ticks=960){
 const h=harness(free);
 const snapshot={phase:'open',visit:{endsAt:Date.now()+360000},token:'test',anchor:{x:10,y:60,z:10},cells:[]};
 Object.assign(h.c,{Journal:class{read(){return snapshot} write(){}},validateCamp(){},visitAction:()=>'', C:{area:'smith',npcOffset:{x:0,y:0,z:0}},M:{},V:{},T:{},PLAN:[],journalTime:()=>0});
 vm.runInContext(file('SmithPreview'),h.c);h.c.registerSmithPreview();await h.step(ticks);
 return {freeAt:free,tick:h.c.system.currentTick,...h.stats,errors:h.errors.slice(0,2),report:vm.runInContext('({fault,busy,loaded,phase:record.phase})',h.c)};
}
async function rift(missing){
 const h=harness(0),placements=[],deleted=[],written=[];
 const available=new Set(['chamber','surface'].filter(k=>k!==missing));
 const s=file('VoidRift');
 const from=s.indexOf('const closeBackoff ='),end=s.indexOf('let storageCandidates',from),start=s.indexOf('function finish(r)'),stop=s.indexOf('let available',start);
 const beat=s.indexOf('system.runInterval(() => {\n        const r = active;',stop);
 const cut=s.indexOf('        try {\n            const online',beat);
 assert(from>=0&&end>from&&start>end&&stop>start&&beat>stop&&cut>beat);
 const chamber={min:{x:0,y:52,z:0},max:{x:32,y:65,z:32}};
 const structures=new Map(['chamber','surface'].map(k=>[k,{id:k,size:{x:33,y:14,z:33},getBlockPermutation:()=>({type:{id:'minecraft:stone'}})}]));
 Object.assign(h.c,{storedBlock:()=>undefined,dim:()=>h.c.world.getDimension(),C:{area:'rift'},chamberBounds:()=>chamber,surfaceBounds:()=>chamber,save:r=>written.push(r.phase),clearRiftWave(){},floorCenter(){},pause:async()=>{},visitOpen:()=>false,
 manager:()=>({get:k=>available.has(k)?structures.get(k):undefined,place:k=>placements.push(k.id),delete:k=>{deleted.push(k);available.delete(k)}}),backup:(r,k)=>k,say(){},nextPortalPulse:new Map()});
 vm.runInContext("let working=false,fault=false,active={phase:'closing',s:{x:0,y:12,z:0},id:'test'};\n"+s.slice(from,end)+s.slice(start,stop)+s.slice(beat,cut)+"},10);",h.c);
 await h.step(100);
 return {missing,intervals:10,placementCount:placements.length,firstPlacements:placements.slice(0,3),deletions:deleted,phaseWrites:written,errors:h.errors.length,firstError:h.errors[0],areas:h.areas.size,...h.stats};
}
const ok=await smith(0),late=await smith(10),intact=await rift(null),partial=await rift('surface');
assert(ok.spawn===1&&!ok.report.fault);assert.equal(intact.placementCount,2);assert.equal(intact.areas,0);
const delayed=await smith(1001,1401);
assert.equal(delayed.spawn,1);assert.equal(delayed.report.fault,false);assert(delayed.capacity<=8);
assert.equal(late.report.fault,false);assert.equal(late.spawn,1);assert(late.capacity>1&&late.capacity<=4);
assert.equal(partial.placementCount,0);assert.equal(partial.deletions.length,0);
assert(partial.errors>0&&partial.errors<5);assert.equal(partial.areas,0);
console.log('PASS capacity recovery, valid restoration and missing surface backup');
async function campCleanup(mode) {
 const h=harness(0), p={x:10,y:60,z:10},before={type:'minecraft:air',states:{}},after={type:'minecraft:barrel',states:{}};
 const snapshot={phase:'cleaning',token:'test',anchor:p,next:1,cleaned:[],cells:[{p,before,after}]};
 const messages=[], writes=[],reads=[],records=[];
 const d=h.c.world.getDimension();let current=after.type;
 const occupied=()=>mode==='full'||(mode==='emptyLater'&&h.c.system.currentTick<240);
 d.getBlock=()=>{
  const tick=h.c.system.currentTick;reads.push(tick);
  if(mode==='interrupted'&&tick<50)throw Error('temporary chunk failure');
  return {typeId:current,permutation:{getAllStates:()=>({})},
   getComponent:()=>({container:{emptySlotsCount:occupied()?26:27,size:27}}),
   setPermutation(v){assert(!occupied());current=v;writes.push(tick)}};
 };
 h.c.world.sendMessage=s=>messages.push(s);
 Object.assign(h.c,{Journal:class{read(){return snapshot} write(r){records.push(r.phase);if(mode==='startupFailure'||(mode==='journal'&&records.length>=2))throw Error('simulated write failure')}},C:{area:'smith'},M:{contents:'empty me'},V:{},T:{},PLAN:[],BlockPermutation:{resolve:id=>id},journalTime:()=>0});
 vm.runInContext(file('../core/SmithCamp')+'\n'+file('SmithPreview'),h.c);
 h.c.registerSmithPreview();await h.step(650);
 return {mode,messages,writes,reads:reads.length,records,phase:snapshot.phase,loaded:h.areas.size,fault:vm.runInContext('fault',h.c)};
}
const journalError=await campCleanup('journal');
assert(journalError.fault);assert.equal(journalError.records.length,2);assert.equal(journalError.writes.length,1);
const startupError=await campCleanup('startupFailure');
assert(startupError.fault);assert.equal(startupError.records.length,1);assert.equal(startupError.writes.length,0);
const permanent=await campCleanup('full'), emptied=await campCleanup('emptyLater'),transient=await campCleanup('interrupted');
assert.equal(permanent.phase,'cleaning');assert.equal(permanent.writes.length,0);
assert.equal(permanent.messages.length,1);assert(permanent.reads<=20);
assert.equal(emptied.phase,'idle');assert.equal(emptied.writes.length,1);assert(emptied.writes[0]>=240);
assert.equal(emptied.messages.length,1);assert.equal(emptied.loaded,0);
assert.equal(transient.phase,'idle');assert.equal(transient.writes.length,1);assert(transient.reads<18);
console.log('PASS: never delete occupied inventory; release after empty or transient error');

async function afterLoad(mode){
 const h=harness(0),d=h.c.world.getDimension(),live=new Set(),tries=[];
 const p={x:1,y:64,z:2},snapshot={phase:'open',visit:{endsAt:Date.now()+60000},token:'visit',anchor:p,cells:[{p,after:{type:'minecraft:stone',states:{}}}],next:1,cleaned:[]};
 let commits=0,cleanups=0;
 d.spawnEntity=()=>{
  tries.push(h.c.system.currentTick);
  if((mode==='spawn'&&tries.length===1)||(mode==='active'&&tries.length===2))throw Error('temporary spawn failure');
  const e={typeId:'vendor',isValid:true,setDynamicProperty(){},setRotation(){if(mode==='configure'&&tries.length===1)throw Error('temporary rotation failure')},remove(){this.isValid=false;live.delete(this)}};
  live.add(e);return e;
 };
 d.getBlock=()=>mode==='block'&&h.c.system.currentTick<65?undefined:{typeId:'minecraft:stone',permutation:{getAllStates:()=>({})}};
 Object.assign(h.c,{Journal:class{read(){return snapshot}write(){commits++;if(mode==='close')throw Error('persistence failure')}},
   validateCamp(){},cleanCampSlice(r){cleanups++;r.phase='idle';return {done:true}},eventNotice(){},sameOwnedCamp:(a,b)=>a.type===b.type,
   visitAction:()=>'',C:{area:'smith',npc:'vendor',npcOffset:{x:0,y:0,z:0}},M:{},V:{},T:{},PLAN:[],journalTime:()=>0});
 vm.runInContext(file('SmithPreview'),h.c);h.c.registerSmithPreview();
 await h.step(2);
 if(mode==='close')snapshot.visit.endsAt=0;
 if(mode==='active')for(const e of live)e.remove();
 await h.step(240);
 return {mode,tries,live:live.size,commits,cleanups,errors:h.errors.length,report:vm.runInContext('({fault,busy,loaded,phase:record.phase})',h.c)};
}
const visits=[];
for (const action of ['spawn','block','configure','close','active'])visits.push(await afterLoad(action));
console.log(JSON.stringify(visits));
for(const row of visits){
 if(row.mode==='close'){
  assert.equal(row.live,0);assert.equal(row.commits,1);assert(row.report.fault);assert.equal(row.report.loaded,false);assert.equal(row.cleanups,0);
 }else{
  assert.equal(row.live,1);assert.equal(row.report.fault,false);assert.equal(row.report.phase,'open');assert.equal(row.cleanups,0);
  assert.equal(row.tries.length,row.mode==='block'?1:row.mode==='active'?3:2);assert(row.tries.at(-1)>=40);
 }
}
console.log('PASS: temporary spawn, setup and block failures recover; failed close leaves no orphan or terrain writes');
