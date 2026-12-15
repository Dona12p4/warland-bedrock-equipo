import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const root=new URL('../packs/behavior_packs/WARLAND_Dark_BP/scripts/',import.meta.url);
const read=n=>fs.readFileSync(new URL(n,root),'utf8').replace(/\bexport /g,'');
const c=vm.createContext({});vm.runInContext(read('void-config.js')+'\n'+read('umbral-population-cadence.js'),c);
const cfg=vm.runInContext('cfg',c),create=vm.runInContext('createPopulationCadence',c);
const clock=create(cfg.population);let count=0;const spawnTicks=[];
for(let t=100;t<=500;t+=10)if(clock.ready(t,count,4,1)){count++;spawnTicks.push(t);clock.spawned(t,count,4,'ash');}
assert.deepEqual(spawnTicks,[100,120,140,160]);
assert.equal(count,4,'initial speed never raises the cap');
// A survivor after the initial group is complete does not trigger another burst.
const steady=create(cfg.population);let n=0;
for(let t=0;t<=60;t+=20){assert(steady.ready(t,n,4,1));steady.spawned(t,++n,4,'ash');}
assert.equal(steady.ready(70,3,4,1),false);assert.equal(steady.ready(179,3,4,1),false);
assert(steady.ready(180,3,4,1));steady.spawned(180,4,4,'ash');
// An empty area bypasses the previous area's cooldown, but failed terrain
// candidates cannot retry each tick or emit a catch-up burst.
assert(steady.ready(190,0,4,1));
assert.equal(steady.ready(199,0,4,1),false);assert.equal(steady.ready(209,0,4,1),false);
assert(steady.ready(210,0,4,1));steady.spawned(210,1,4,'ash');
assert.equal(steady.ready(220,1,4,1),false);assert(steady.ready(230,1,4,1));
assert.equal(steady.ready(240,0,4,0),false);assert(steady.ready(241,0,4,1),'return has no stale cooldown');
const watch=create(cfg.population);assert(watch.ready(0,3,4,1));watch.spawned(0,4,4,'watch');
assert.equal(watch.ready(30,3,4,1),false);assert(watch.ready(40,3,4,1),'watch retains its normal two seconds');
for(const players of [2,3,20]){
 const cap=Math.min(cfg.population.maximum,cfg.population.cap+players-1),cadence=create(cfg.population);let population=0;
 for(let t=0;t<1000;t+=10)if(cadence.ready(t,population,cap,players)){cadence.spawned(t,++population,cap,'silent');}
 assert.equal(population,cap);assert(population<=6);
}
// Exercise the actual spawner: no ungenerated or occupied block is bypassed,
// no entity is emitted inside the minimum distance, and the same IDs/cap apply.
const all=fs.readFileSync(new URL('main.js',root),'utf8');
const body=all.slice(all.indexOf('const distanceTo='),all.indexOf('async function menu(')).replace(/\bexport /g,'');
const entities=[],dim={id:'minecraft:the_end',getEntities:()=>entities,getBlock:p=>({isAir:p.y>64,typeId:p.y>64?'minecraft:air':'warland:umbral_stone'}),spawnEntity(typeId,location){const e={typeId,location,isValid:true,addTag(){}};entities.push(e);return e;}};
const player={id:'solo',getVelocity:()=>({x:0,z:0}),dimension:dim,location:{x:.5,y:65,z:.5}},mobs=['warland:thermal_creeper_prototype'];let generated=false;
const native=vm.createContext({cfg,mobs,system:{},spectatorSupport:()=>()=>{},caveTrails:()=>()=>{},installGuardians:()=>()=>{},installUnderground:()=>()=>{},world:{getDimension:()=>dim},inUmbral:p=>p.dimension.id===dim.id,distantNatural:new Map(),createPopulationCadence:create,caverns:{saved:()=>null},deathSpectator:p=>!!p.spectator,arriving:new Map(),surfaceAt:()=>({floor:64,solid:false}),isGenerated:()=>generated,naturalGround:id=>id==='warland:umbral_stone',habitatForSpawn:()=> 'ash',generatedBiomeAt:()=>({id:'ash'}),biomeAt:()=>({id:'ash'}),chooseHabitatMob:()=>mobs[0]});
vm.runInContext(body,native);const spawn=vm.runInContext('spawnPopulation',native);
for(let t=0;t<80;t+=10)assert.equal(spawn([player],t,()=>.5,entities),null);
assert.equal(entities.length,0,'loading never forces an unsafe spawn');generated=true;
let seed=31;
const rand=()=>((seed=seed*16807%2147483647)/2147483647);
for(let t=80;t<260;t+=10)spawn([player],t,rand,entities);
assert.equal(entities.length,4);assert(entities.every(e=>Math.hypot(e.location.x-.5,e.location.z-.5)>=16));
console.log('Umbral initial cadence, normal recovery, caps, retry and real spawner integration passed');

const runner={...player,id:'runner',location:{x:150,y:65,z:0},getVelocity:()=>({x:0.29,z:0})};
const first=spawn([player,runner],260,rand,entities);
assert(first&&first.location.x>runner.location.x,'remote players cannot consume the runner cap');
for(let t=270;t<=560;t+=10){
 runner.location.x+=3;
 const e=spawn([runner],t,rand,entities);
 if(e)assert(e.location.x>runner.location.x,'spawn ahead of the runner');
}
assert(entities.length>8,'running replenishes encounters');
assert.equal(spawn([{...runner,spectator:true}],600,rand,entities),null);
native.caverns={saved:()=>({}),column:()=>({floor:35})};
dim.getBlock=p=>({isAir:p.y>35&&p.y<=38,typeId:p.y===35?'minecraft:calcite':'minecraft:air'});
const underground={...player,id:'cave',location:{x:0,y:36,z:0}};
const below=spawn([underground],620,rand,entities);
assert.equal(below?.location.y,36,'spawn on cave floor, never on the roof');
