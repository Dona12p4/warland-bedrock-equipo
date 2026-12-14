import test from 'node:test';
import assert from 'node:assert/strict';
import {eligibleSpecies} from '../src/core/EventSchedule.js';
import {remoteDistance,remoteProbes,remoteLimits,findRemoteColossus} from '../src/core/RemoteColossus.js';
const at=(x,z=0,y=72)=>({x,y,z});
const party=[at(0),at(8600),at(-40000)];
test('Agenda · dispersión real y verificación XZ de todos, incluido límite exacto',()=>{
 assert.equal(remoteDistance(at(256),party),true);assert.equal(remoteDistance(at(255.99,0,310),party),false);
 assert.equal(remoteDistance(at(8500),party),false);assert.equal(remoteDistance(at(2048),party),true);
 assert.equal(remoteDistance(at(2049),party),false);assert.equal(remoteDistance(at(400),[]),false);
 const probes=[...remoteProbes('biome',party,()=>0)];
 assert.equal(probes.length,remoteLimits.probes);assert.equal(new Set(probes.map(p=>p.kind)).size,5);
 for(const p of probes)assert.equal(eligibleSpecies(p.biome,'biome'),p.kind);
 for(const player of party)assert.ok(probes.some(p=>remoteDistance(p.at,[player])));
 for(const b of ['jungle_hills','jungle_edge_mutated','bamboo_jungle_hills'])assert.equal(eligibleSpecies('minecraft:'+b,'biome'),'gorilla');
 for(const b of ['desert_hills','desert_mutated'])assert.equal(eligibleSpecies('minecraft:'+b,'biome'),'astral_centipede');
 assert.equal(eligibleSpecies('minecraft:savanna_plateau_mutated','biome'),'geode_colossus');
});
function port(){
 let now=0;return {calls:0,checks:0,players:()=>party,current:()=>true,tick:()=>now,wait:async()=>{now++;},random:()=>.2,
 locate(){this.calls++;return at(450+this.calls*20);},async prepare(kind,origin){this.checks++;return {kind,origin};}};
}
test('Agenda · si alguien se acerca o falla el hábitat se descarta el candidato',async()=>{
 const p=port();p.players=()=>p.checks===1?[...party,at(470)]:party;
 p.prepare=async function(kind,origin){this.checks++;return {kind,origin};};
 const result=await findRemoteColossus('golden_owl',p);
 assert.ok(result.origin.x>=774);assert.equal(p.checks,2);assert.equal(p.calls,p.tick());
});
test('Agenda · presupuesto, cancelación, salida del último jugador y fallos de semilla',async()=>{
 for(const mode of ['seed','load','cancel','empty']){
   const p=port();
   if(mode==='seed')p.locate=function(){this.calls++;throw Error('sin semilla');};
   if(mode==='load')p.prepare=async function(){this.checks++;throw Error('sin carga');};
   if(mode==='cancel')p.current=()=>p.tick()<1;
   if(mode==='empty')p.players=()=>[];
   await assert.rejects(findRemoteColossus('biome',p));
   assert.equal(p.calls,mode==='seed'?remoteLimits.probes:mode==='load'?remoteLimits.sites:0);
 }
});
