import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source=readFileSync('packs/behavior_packs/WARLAND_Lobby_BP/scripts/player-visit.js','utf8')
 .replace(/^import .*$/gm,'').replace(/export /g,'');
function harness(){
 const events={},visits=[],effects=[],jobs=new Map();
 const system={currentTick:0,runInterval(f){jobs.set(1,f);return 1},clearRun(id){jobs.delete(id)}};
 const world={getDimension:()=>({id:'minecraft:overworld'}),afterEvents:{}};
 for(const key of ['worldLoad','entityDie','playerLeave','playerDimensionChange'])
  world.afterEvents[key]={subscribe:cb=>{events[key]=cb}};
 const visit=runInNewContext(source+'\nvisitLobby',{system,world,cfg:{spawn:{}},safeArrival:()=>true,arrivalActive:()=>false});
 function make(id,dimension='minecraft:overworld'){
  return {id,isValid:true,location:{x:0,y:66,z:0},notes:[],dimension:{id:dimension,spawnParticle:key=>effects.push({key,id,tick:system.currentTick})},
   hasTag:()=>false,getDynamicProperty:()=>undefined,getComponent:()=>({currentValue:15}),
   onScreenDisplay:{setActionBar:text=>{}},teleport:()=>visits.push([id,system.currentTick])};
 }
 function advance(n){for(let i=0;i<n;i++){system.currentTick++;for(const f of jobs.values())f()}}
 return {make,advance,events,visit,visits,effects,jobs};
}
test('Ten seconds independent for each player, duplicate clicks and turning do not reset',()=>{
 const h=harness(),a=h.make('A'),b=h.make('B','minecraft:nether');
 h.visit(a);h.advance(42);h.visit(b);h.visit(a);a.rotation={x:24,y:120};h.advance(157);
 assert.deepEqual(h.visits,[]);h.advance(1);assert.deepEqual(h.visits,[['A',200]]);
 h.advance(42);assert.deepEqual(h.visits,[['A',200],['B',242]]);assert.equal(h.jobs.size,0);
 const waves=h.effects.filter(e=>e.id==='A'&&e.key.endsWith('wave'));
 assert.ok(waves.length>=20&&waves.length<=33);
 assert.ok(waves.at(-1).tick<200&&waves.at(-1).tick-waves.at(-2).tick<waves[1].tick);
});
test('Horizontal motion, jumping, knockback, death, logout and a portal stop charging',()=>{
 for(const cancel of [(p)=>p.location.x+=.11,(p)=>p.location.y+=.22,(p)=>p.location.z-=.3,
  (p,e)=>e.entityDie({deadEntity:{typeId:'minecraft:player',id:p.id}}),
  (p,e)=>e.playerLeave({playerId:p.id}),(p,e)=>e.playerDimensionChange({player:p})]){
  const h=harness(),p=h.make('X');h.visit(p);h.advance(150);cancel(p,h.events);h.advance(1);
  p.location={x:0,y:66,z:0};h.advance(220);assert.equal(h.visits.length,0);assert.equal(h.jobs.size,0);
 }
});
test('No charge from the Umbral, no use during the introduction',()=>{
 const h=harness(),p=h.make('A','warland:el_pasado');
 assert.throws(()=>h.visit(h.make('X','minecraft:the_end')),/grieta/);
 p.getDynamicProperty=k=>k.includes('first_journey_v1')?'guide':undefined;
 assert.throws(()=>h.visit(p),/disponible/);assert.equal(h.effects.length,0);
});
test('The additive white waves and motes share existing assets and have short lifetimes',()=>{
 for(const key of ['wave','motes']){
  const pack='packs/resource_packs/';
  const fx=JSON.parse(readFileSync(pack+'WARLAND_Lobby_RP/particles/lobby_return_'+key+'.json','utf8')).particle_effect;
  assert.equal(fx.description.identifier,'warland:lobby_return_'+key);
  const {material,texture}=fx.description.basic_render_parameters;
  assert.equal(material,'particles_add');
  assert.ok(['Lobby','GargantaAbierta'].some(p=>existsSync(pack+'WARLAND_'+p+'_RP/'+texture+'.png')));
  assert.deepEqual(fx.components['minecraft:particle_appearance_tinting'].color.slice(0,3),[1,1,1]);
  assert.ok(fx.components['minecraft:particle_lifetime_expression'].max_lifetime<=.8);
 }
});
