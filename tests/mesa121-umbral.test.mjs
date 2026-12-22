import vm from 'node:vm';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const tag='source';
const module=fs.readFileSync('packs/behavior_packs/WARLAND_Dark_BP/scripts/terrain.js','utf8').replaceAll('\r','').replaceAll('export ','');
const next=()=>new Promise(resolve=>setImmediate(resolve));
const location={x:144,z:144,top:82};
async function attempt(failures,throwAfterWrite){
 const calls=[],writes=[],log=[],d={
  runCommand(cmd){calls.push(cmd);if(cmd.startsWith('tickingarea add')&&--failures>=0)throw Error('synthetic capacity');return {successCount:1}},
  isChunkLoaded:()=>true,getBlock:({y})=>({isAir:y>82,typeId:'minecraft:stone'})
 };
 const c=vm.createContext({world:{getDimension:()=>d},DIM:'end',system:{runTimeout:setImmediate,run:setImmediate},
  caverns:{plan:()=>location,saved:()=>location},localToWorld:(s,i,j)=>({x:s.x+i,z:s.z+j}),naturalGround:()=>true,
  console:{warn:t=>log.push(t)}, async ensureChunk(x,z){writes.push([x,z]);if(throwAfterWrite)throw Error('synthetic writing')},
 });
 const s=module.indexOf('async function prepareRegion(');assert(s>=0);
 vm.runInContext(module.slice(s,module.indexOf('\n}',s)+2),c);
 let error='';
 try{await c.prepareRegion({x:0,z:0},'test')}catch(e){error=e.message}
 return {adds:calls.filter(x=>x.startsWith('tickingarea add')).length,release:calls.at(-1).includes('remove wl_cavern_preview'),writes:writes.length,unique:new Set(writes.map(v=>v.join(','))).size,error};
}
async function late(){
 let areas=new Set(),creates=0,active=false,write=0;const timers=[],errors=[];
 const tick=async()=>{for(const f of timers.splice(0))f();await next()};
 const m={hasCapacity:()=>true,hasTickingArea:k=>areas.has(k),removeTickingArea:k=>areas.delete(k),
 async createTickingArea(k){creates++;if(creates===1){timers.push(()=>areas.add(k));throw Error('synthetic rejection')}areas.add(k)}};
 const c=vm.createContext({world:{tickingAreaManager:m},system:{runTimeout:f=>timers.push(f),run:f=>timers.push(f)}});
 const s=module.indexOf('const landingArea='),e=module.indexOf('async function leaseTerrain(');
 assert(s>=0&&e>s);vm.runInContext('function removeTicket(){};\n'+module.slice(s,module.indexOf('\n}',e)+2),c);
 const d={runCommand(){return {successCount:0}},isChunkLoaded:()=>true};
 const invoke=()=>c.leaseTerrain(d,'wl_umbral_arrival',16,16,3,async()=>{active=!!areas.size;write++}).catch(err=>errors.push(err.message));
 const a=invoke();await next();for(let i=0;i<200;i++)await tick();await a;
 const retained=areas.size;const b=invoke();await next();for(let i=0;i<200;i++)await tick();await b;
 return {retained,after:areas.size,creates,active,write,errors};
}
const results={tag,synthetic:true,native:false,delayedAfterRejection:await late(),transient:await attempt(1,false),persistent:await attempt(4,false),afterWrites:await attempt(0,true)};
assert(results.afterWrites.adds===1&&results.afterWrites.writes===1&&results.afterWrites.release);
assert.equal(results.transient.adds,2);assert.equal(results.transient.writes,81);assert.equal(results.transient.unique,81);
assert.equal(results.persistent.adds,3);assert.equal(results.persistent.writes,0);assert.match(results.persistent.error,/región/);
assert.equal(results.delayedAfterRejection.after,0);assert.equal(results.delayedAfterRejection.write,1);assert.equal(results.delayedAfterRejection.active,true);
console.log('PASS bounded preflight, 81 unique columns, no retry after mutation and late cleanup');
