import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';

const script=readFileSync('packs/behavior_packs/WARLAND_BP/scripts/echo-contact.js','utf8')
 .replace(/^import .*;$/m,'').replace('export function protectSteps','function protectSteps');

function stage(){
 let tick,leave,journal,players=[],loaded=true;
 const world={getDimension:()=>dim,afterEvents:{playerLeave:{subscribe:f=>leave=f}},
  getDynamicProperty:()=>journal,setDynamicProperty:(k,v)=>journal=v};
 const system={currentTick:0,runInterval:f=>tick=f};
 const dim={id:'minecraft:the_end',getBlock:()=>loaded?block:undefined,getPlayers:()=>players};
 const permutation=(summon,active=false)=>({
  getState:k=>k==='active'?active:summon,withState:(k,v)=>permutation(v,active)
 });
 const block={x:5,y:66,z:5,dimension:dim,center:()=>({x:5.5,y:66.5,z:5.5}),typeId:'minecraft:sculk_shrieker',
  permutation:permutation(true),setPermutation(v){this.permutation=v;}};
 const person=(id,eco)=>({id,eco,dimension:dim,location:{x:5.5,y:66.5,z:5.5},
  getVelocity:()=>({x:0,y:0,z:0}),getGameMode:()=>'survival',isValid:true});
 const start=()=>runInNewContext(script+'\nprotectSteps(p=>p.eco)',{world,system,GameMode:{Spectator:'spectator'}});
 const monitor=start();
 return {block,permutation,players,start,setLoaded:b=>loaded=b,journal:()=>journal,
  leave:id=>leave({playerId:id}),step:()=>{system.currentTick++;tick();},armed:()=>block.permutation.getState('can_summon'),
  add(id,eco=true){const p=person(id,eco);players.push(p);monitor(p,eco);return p;}};
}
test('Un jugador sin Eco que pisa el mismo bloque tiene prioridad',()=>{
 const s=stage();s.add('a');s.step();assert(!s.armed());
 const b=s.add('b',false);s.step();assert(s.armed());assert.equal(s.journal(),undefined);
 b.location.z+=2;s.step();assert(!s.armed());s.leave('a');s.step();assert(s.armed());
});
test('Con dos portadores se restaura tras el último y sobrevive a una descarga',()=>{
 const s=stage();s.add('a');s.add('b');s.step();s.leave('a');s.step();assert(!s.armed());
 s.setLoaded(false);s.leave('b');s.step();assert(s.journal());
 s.start();s.setLoaded(true);s.step();assert(s.armed());assert.equal(s.journal(),undefined);
});
test('Eco respeta chilladores decorativos y avisos ya iniciados',()=>{
 const s=stage();s.block.permutation=s.permutation(false);s.add('a');s.step();assert(!s.armed());assert(!s.journal());
 s.block.permutation=s.permutation(true,true);s.step();assert(s.armed());assert(!s.journal());
});
test('Si otro bloque ocupa el lugar del chillador no se sobrescribe',()=>{
 const s=stage();s.add('a');s.step();s.block.typeId='minecraft:stone';
 s.block.setPermutation=()=>assert.fail('no debería tocar piedra');
 s.step();assert(!s.journal());assert.equal(s.block.typeId,'minecraft:stone');
});
