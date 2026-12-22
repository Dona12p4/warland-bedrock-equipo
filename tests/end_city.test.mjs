import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../packs/behavior_packs/WARLAND_Dark_BP/scripts/umbral-end-city.js',import.meta.url));
const {repairCity,cityFilter,rememberCityEdit,createCitySurvey}=await import('data:text/javascript;base64,'+src.toString('base64'));
class Volume{constructor(low,high){this.low=low;this.high=high}}
function run(g){let a;do{a=g.next()}while(!a.done);return a.value;}
function fixture(){
 const props=new Map(),cells=new Map(),jobs=[];
 const world={getDynamicProperty:k=>props.get(k),setDynamicProperty:(k,v)=>props.set(k,v)};
 const system={runJob:g=>jobs.push(g)};
 const d={id:'minecraft:the_end',loaded:true,scans:0,isChunkLoaded:()=>d.loaded,
  getBlock:p=>cells.get(p.x+','+p.y+','+p.z),getGeneratedStructures:p=>p.z<=-1914?['minecraft:end_city']:[],
  getBlocks:(v,f)=>{d.scans++;return {getBlockLocationIterator:()=>Array.from(cells.values())
    .filter(b=>f.includeTypes.includes(b.typeId)).map(b=>b.location)}}};
 function add(x,y,z,id='purpur_block'){
  const b={typeId:'minecraft:'+id,dimension:d,location:{x,y,z},setType(s){this.typeId=s}};
  cells.set(x+','+y+','+z,b);return b;
 }
 const surfaceAt=x=>({floor:61,ceiling:100,solid:x===114});
 const repair=()=>run(repairCity(d,world,Volume,7,-120,surfaceAt));
 return {d,system,jobs,world,add,repair,surfaceAt};
}
test('Umbral: structure metadata and connected masonry required, never touch other dimensions',()=>{
 const {d,add,repair}=fixture();
 for(let x=112;x<120;x++)add(x,77,-1908);
 add(113,81,-1918);add(114,81,-1918,'ladder');
 assert.equal(repair(),0);
 for(let x=112;x<120;x++)add(x,92,-1918);
 for(const dest of ['minecraft:overworld','warland:pasado','minecraft:nether']){
  d.id=dest;assert.equal(repair(),0);
 }
 d.id='minecraft:the_end';d.getGeneratedStructures=undefined;
 assert.equal(repair(),0);
});
test('Umbral: protect chests, waterlogged and hand-placed blocks while restoring stone, pillars and air',()=>{
 const {d,add,world,repair}=fixture();
 const line=[];
 for(let x=112;x<=127;x++)line.push(add(x,75,-1918));
 const top=add(116,100,-1917),bottom=add(115,61,-1917);
 for(let i=62;i<100;i++)add(115,i,-1917,'end_bricks');
 const chest=add(116,74,-1917,'chest');
 line[3].isWaterlogged=true;
 rememberCityEdit(world,line[8]);rememberCityEdit(world,line[8]);
 const lookup=cityFilter(d,world,Volume,7,-120);
 for(const [block,expected] of [[chest,false],[line[3],false],[line[8],false],[line[2],true]])
  assert.equal(run(lookup(block.location,block)),expected);
 assert.equal(repair(),54);
 assert.equal(chest.typeId,'minecraft:chest');
 assert.equal(top.typeId,'warland:umbral_stone');
 assert.equal(bottom.typeId,'warland:umbral_stone');
 assert.equal(line[2].typeId,'warland:umbral_pillar');
 assert.equal(line[0].typeId,'minecraft:air');
 assert.equal(line[8].typeId,'minecraft:purpur_block');
 assert.equal(line[3].typeId,'minecraft:purpur_block');
 assert.equal(repair(),0);
});
test('Umbral: one survey for multiple visitors, unload retries, wait-free when revisiting',()=>{
 const {d,add,world,surfaceAt,system,jobs}=fixture();
 for(let x=112;x<120;x++)add(x,77,-1917);
 const city=createCitySurvey({world,system,BlockVolume:Volume,surfaceAt,dimension:()=>d});
 d.loaded=false;city.observe(7,-120);run(jobs.shift());assert.equal(d.scans,0);
 d.loaded=true;for(let i=0;i<20;i++)city.observe(7,-120);
 assert.equal(jobs.length,1);run(jobs.shift());assert.equal(d.scans,1);
 city.observe(7,-120);assert.equal(jobs.length,0);
});

test('End City: remove isolated stair and rod on a clipped roof, keep unrelated trim',()=>{
 const {add,repair}=fixture();
 const edge=add(127,81,-1916,'purpur_stairs');
 const light=add(127,82,-1916,'end_rod');
 const inside=add(121,89,-1917,'purpur_stairs');
 const glass=add(112,85,-1916,'magenta_stained_glass');
 assert.equal(repair(),0);
 for(let x=112;x<128;x++)add(x,66,-1918,x%2?'end_bricks':'purpur_block');
 assert.equal(repair(),18);
 assert.equal(edge.typeId,'minecraft:air');assert.equal(light.typeId,'minecraft:air');
 assert.equal(inside.typeId,'minecraft:purpur_stairs');
 assert.equal(glass.typeId,'minecraft:magenta_stained_glass');
});
test('Umbral: respect a change during a repair yield and do not rescan plain terrain',()=>{
 const {d,add,world,surfaceAt}=fixture();
 const lookup=cityFilter(d,world,Volume,7,-120);
 for(let i=0;i<16;i++){
  const b=add(112+i,80,-1917,'cobblestone');
  assert.equal(run(lookup(b.location,b)),false);
 }
 assert.equal(d.scans,0);
 for(let i=0;i<160;i++)add(112+i%16,90+Math.floor(i/16),-1917,i%3?'end_bricks':'purpur_block');
 const job=repairCity(d,world,Volume,7,-120,surfaceAt);
 let step;
 do{step=job.next()}while(!step.done&&d.getBlock({x:112,y:90,z:-1917}).typeId!=='minecraft:air');
 assert.equal(step.done,false);
 const edit=add(126,99,-1917,'chest');
 const placed=add(127,99,-1917,'purpur_block');
 rememberCityEdit(world,placed);
 run(job);
 assert.equal(edit.typeId,'minecraft:chest');assert.equal(placed.typeId,'minecraft:purpur_block');
});

test('Umbral: a completed chunk is checked again for late city pieces, including later revisits',()=>{
 const {d,add,world,surfaceAt,system,jobs}=fixture();
 const survey=createCitySurvey({world,system,BlockVolume:Volume,dimension:()=>d,surfaceAt});
 const pulse=t=>{system.currentTick=t;survey.observe(7,-120,true);while(jobs.length)run(jobs.shift())};
 const place=()=>Array.from({length:10},(_,i)=>add(115+i,77,-1918));
 system.currentTick=0;survey.complete(7,-120);
 const first=place();pulse(9);assert.equal(d.scans,0);
 pulse(10);assert.equal(d.scans,1);assert.ok(first.every(b=>b.typeId==='minecraft:air'));
 const second=place();pulse(19);assert.equal(d.scans,1);pulse(30);
 assert.ok(second.every(b=>b.typeId==='minecraft:air'));
 pulse(70);
 const third=place();
 for(let t=80;t<=90;t+=10)pulse(t);
 assert.ok(third.every(b=>b.typeId==='minecraft:air'));
 assert.ok(d.scans<=5);
 pulse(110);const returning=place();pulse(160);
 assert.ok(returning.every(b=>b.typeId==='minecraft:air'));
});
test('Umbral: newly placed city materials are safe before the structure tag is available',()=>{
 const {d,world,add,repair}=fixture();
 const saved=d.getGeneratedStructures;
 d.getGeneratedStructures=()=>[];
 const cells=Array.from({length:12},(_,i)=>add(112+i,79,-1919));
 rememberCityEdit(world,cells[3]);
 d.getGeneratedStructures=saved;
 assert.equal(repair(),8);
 assert.equal(cells[3].typeId,'minecraft:purpur_block');
});
test('Umbral: near checks still run during streaming backpressure, without writing into an unfinished column',()=>{
 const {d,add,world,surfaceAt,system,jobs}=fixture();
 let busy=true;
 const survey=createCitySurvey({world,system,BlockVolume:Volume,dimension:()=>d,surfaceAt,
  converted:()=>false,blocked:(x,z)=>busy&&x===7&&z===-120});
 const rows=Array.from({length:15},(_,i)=>add(112+i,50,-1918));
 d.isChunkLoaded=({x,z})=>Math.floor(x/16)===7&&Math.floor(z/16)===-120;
 const p={dimension:d,location:{x:129,z:-1919}};
 survey.watch({...p,dimension:{id:'minecraft:overworld'}});assert.equal(jobs.length,0);
 survey.watch(p);run(jobs.shift());assert.equal(d.scans,0);
 busy=false;
 survey.watch(p);run(jobs.shift());assert.equal(d.scans,1);
 assert.ok(rows.every(r=>r.typeId==='minecraft:air'));
});
test('Umbral: a single server job limits new scans and de-duplicates overlapping visitors',()=>{
 const {d,world,surfaceAt,system,jobs}=fixture();
 const next=[];system.currentTick=1;system.run=f=>next.push(f);
 const survey=createCitySurvey({world,system,BlockVolume:Volume,dimension:()=>d,surfaceAt});
 for(let i=0;i<20;i++)survey.watch({dimension:d,location:{x:125,z:-1919}});
 assert.equal(jobs.length,1);
 while(jobs.length){
  const before=d.scans;run(jobs.shift());
  assert.ok(d.scans-before<=4);
  system.currentTick++;
  if(next.length)next.shift()();
 }
 assert.equal(d.scans,49);
});

test('Umbral: only confirmed structures get frequent checks, including pieces found by the generator',()=>{
 const {d,add,world,surfaceAt,system,jobs}=fixture();
 const survey=createCitySurvey({world,system,BlockVolume:Volume,dimension:()=>d,surfaceAt});
 const check=t=>{system.currentTick=t;survey.observe(7,-120,true);while(jobs.length)run(jobs.shift())};
 for(let t=0;t<=390;t+=10)check(t);
 assert.equal(d.scans,2,'a quiet column gets one initial and one verification scan');
 const arch=Array.from({length:10},(_,i)=>add(116+i,80,-1918));
 const identify=cityFilter(d,world,Volume,7,-120,survey.identified);
 assert.equal(run(identify(arch[0].location,arch[0])),true);
 survey.complete(7,-120);
 check(400);
 assert.ok(arch.every(b=>b.typeId==='minecraft:air'));
 const late=Array.from({length:8},(_,i)=>add(116+i,73,-1918));
 check(410);check(420);
 assert.ok(late.every(b=>b.typeId==='minecraft:air'));
});

test('Umbral: abort stale raw-terrain work if generation starts during inspection',()=>{
 const {d,add,world,surfaceAt}=fixture();
 const rows=Array.from({length:90},(_,i)=>add(112+i%16,90+Math.floor(i/16),-1917));
 let busy=false;
 const task=repairCity(d,world,Volume,7,-120,surfaceAt,()=>busy);
 assert.equal(task.next().done,false);
 busy=true;assert.equal(run(task),-1);
 assert.ok(rows.every(b=>b.typeId==='minecraft:purpur_block'));
});

test('Standing on a city bridge or arriving between slices prevents removal below the player',()=>{
 const {d,add,repair}=fixture();
 const rows=Array.from({length:12},(_,i)=>add(112+i,72,-1918));
 d.getPlayers=()=>[{location:{x:112.4,y:73,z:-1917.8}}];
 assert.equal(repair(),-1);assert.ok(rows.every(b=>b.typeId==='minecraft:purpur_block'));
 d.getPlayers=()=>[];assert.equal(repair(),12);
});
test('Piston motion protects the marked destination, including across a chunk boundary',async()=>{
 const {moveCityEdits}=await import('data:text/javascript;base64,'+src.toString('base64'));
 const {d,world,add,repair}=fixture();
 const origin=add(111,74,-1919);rememberCityEdit(world,origin);
 const rows=Array.from({length:10},(_,i)=>add(112+i,74,-1919));
 const changed=[];
 moveCityEdits(world,{dimension:d,isExpanding:true,block:{permutation:{getState:()=>4}},piston:{
  getAttachedBlocksLocations:()=>[origin.location,rows[0].location]}},p=>changed.push(p));
 assert.deepEqual(changed,[rows[0].location]);assert.equal(repair(),9);assert.equal(rows[0].typeId,'minecraft:purpur_block');
});
test('Quiet city sites stop rapid rechecks and protected cells avoid structure lookups',()=>{
 const {d,add,world,surfaceAt,system,jobs}=fixture();
 let calls=0;const real=d.getGeneratedStructures;
 d.getGeneratedStructures=p=>{calls++;return real(p)};
 for(let i=0;i<12;i++)rememberCityEdit(world,add(112+i,74,-1917));
 const s=createCitySurvey({world,system,BlockVolume:Volume,dimension:()=>d,surfaceAt});
 system.currentTick=0;s.identified(7,-120);
 for(let t=0;t<=380;t+=10){
  system.currentTick=t;s.observe(7,-120,true);while(jobs.length)run(jobs.shift());
 }
 assert.equal(calls,0);assert.ok(d.scans>=11 && d.scans<=13);
});

test('Only an original city floor under an actual chest becomes a support, never an existing air gap',()=>{
 const {add,d,repair}=fixture();
 const row=Array.from({length:10},(_,i)=>add(112+i,75,-1918));
 const chest=add(116,76,-1918,'chest'),other=add(121,83,-1918,'chest');
 const blank=add(121,82,-1918,'air');
 assert.equal(repair(),10);assert.equal(row[4].typeId,'warland:umbral_tile');
 assert.equal(blank.typeId,'minecraft:air');assert.equal(chest.typeId,'minecraft:chest');assert.equal(other.typeId,'minecraft:chest');
 assert.equal(repair(),0);assert.equal(row[4].typeId,'warland:umbral_tile');
});

test('A busy bridge defers the next full scan and is repaired once clear',()=>{
 const {d,add,world,surfaceAt,system,jobs}=fixture();
 const row=Array.from({length:12},(_,i)=>add(112+i,72,-1918));
 d.getPlayers=()=>[{location:{x:112.4,y:73,z:-1917.8}}];
 const s=createCitySurvey({world,system,BlockVolume:Volume,dimension:()=>d,surfaceAt});
 const pulse=t=>{system.currentTick=t;s.observe(7,-120,true);while(jobs.length)run(jobs.shift())};
 for(let t=0;t<120;t++)pulse(t);
 assert.equal(d.scans,3);assert.ok(row.every(b=>b.typeId==='minecraft:purpur_block'));
 d.getPlayers=()=>[];pulse(120);assert.equal(d.scans,4);assert.ok(row.every(b=>b.typeId!=='minecraft:purpur_block'));
});
