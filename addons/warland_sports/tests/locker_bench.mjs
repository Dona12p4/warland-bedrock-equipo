import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
if(!vm.SourceTextModule){process.exit(spawnSync(process.execPath,['--experimental-vm-modules',process.argv[1]],{stdio:'inherit'}).status??1);}
let props=new Map(),blocks=new Map(),writes=0,failAt=Infinity,failSave='';
const perm=(id,states={})=>({type:{id},getAllStates:()=>states,matches:(i,s)=>i===id&&JSON.stringify(s)===JSON.stringify(states)});
const world={getDynamicProperty:k=>props.get(k),setDynamicProperty(k,v){if(v===failSave)throw Error('save refused');props.set(k,v);}};
const dim={id:'overworld',getBlock(p){const k=JSON.stringify(p);if(!blocks.has(k))blocks.set(k,{permutation:perm('minecraft:oak_slab'),setPermutation(v){if(writes===failAt)throw Error('interrupted');this.permutation=v;writes++;}});return blocks.get(k);}};
const ctx=vm.createContext({});const m=new vm.SourceTextModule(readFileSync(new URL('../behavior_packs/scripts/bedrock/LockerBench.js',import.meta.url),'utf8'),{context:ctx});
await m.link(()=>new vm.SyntheticModule(['world','BlockPermutation'],function(){this.setExport('world',world);this.setExport('BlockPermutation',{resolve:perm});},{context:ctx}));await m.evaluate();
const c={x:0,y:0,z:0};const run=side=>m.namespace.installLockerBench(dim,c,side,18);
const reset=()=>{props.clear();blocks.clear();writes=0;failAt=Infinity;failSave='';};
for(const side of ['north','south']){
 reset();assert.match(run(side),/1 × 3/);assert.equal(writes,9);assert.equal([...blocks.values()].filter(b=>b.permutation.type.id==='warland:locker_bench').length,3);run(side);assert.equal(writes,9);
 for(let i=0;i<9;i++){reset();failAt=i;assert.throws(()=>run(side),/interrupted/);failAt=Infinity;run(side);assert.equal(writes,9);}
 reset();dim.getBlock({x:0,y:2,z:(side==='north'?-1:1)*25}).isWaterlogged=true;assert.throws(()=>run(side),/modificado/);assert.equal(writes,0);
 reset();failSave='pending';assert.throws(()=>run(side),/save refused/);assert.equal(writes,0);
 reset();failSave='installed';assert.throws(()=>run(side),/save refused/);assert.equal(writes,9);failSave='';run(side);assert.equal(writes,9);
 reset();const d=side==='north'?-1:1;const foreign=dim.getBlock({x:1,y:2,z:d*25});foreign.permutation=perm('minecraft:diamond_block');assert.throws(()=>run(side),/modificado/);assert.equal(writes,0);assert.equal(props.size,0);
 reset();failAt=3;assert.throws(()=>run(side));failAt=Infinity;dim.getBlock({x:1,y:2,z:d*25}).permutation=perm('minecraft:chest');assert.throws(()=>run(side),/modificado/);assert.equal(writes,3);
 reset();run(side);[...blocks.values()][0].permutation=perm('minecraft:chest');run(side);assert.equal(writes,9);
}
console.log('Bench: north/south, complete pattern, interruption at each write, intent/commit failures, foreign cells and idempotence passed');
