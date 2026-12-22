import {motionMap} from './support/gestures.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import vm from 'node:vm';

const source=path=>fs.readFileSync(path,'utf8');
const json=path=>JSON.parse(source(path));
const bp='packs/behavior_packs/',rp='packs/resource_packs/';
const game=bp+'WARLAND_BP/scripts/',art=rp+'WARLAND_UmbralLoading_RP/';
const cave=source(bp+'WARLAND_Dark_BP/scripts/cave-impact.js')+'\n'+source(bp+'WARLAND_Dark_BP/scripts/cave-life.js');
function sandbox(){
 const ctx=vm.createContext({world:{beforeEvents:new Proxy({},{get:()=>({subscribe(){}})}),afterEvents:new Proxy({},{get:()=>({subscribe(){}})})},system:{currentTick:100},EntityDamageCause:{entityAttack:'hit'}});
 vm.runInContext(cave.replace(/^import .*$/gm,'').replace(/\bexport /g,''),ctx);
 return ctx;
}
test('El picado comprueba la trayectoria, sin repetición, sin daño a través de muros',()=>{
 const {dive}=sandbox(),hits=[];
 const mob={location:{x:0,y:1,z:0}},at=z=>({x:0,y:1,z});
 const players=[1,4,8,14].map(z=>({id:String(z),location:{x:0,y:0,z},dimension:{id:'minecraft:the_end'},isValid:true,
  hasTag:()=>false,getGameMode:()=>z===14?'Creative':'Survival',getComponent:()=>({currentValue:20}),
  applyDamage:n=>{hits.push([z,n]);return true},applyKnockback(){}}));
 const state={mob,dim:{getPlayers:()=>players,getBlock:()=>({isSolid:false}),spawnParticle(){}}};
 dive(state,41,at(0));dive(state,42,at(7));dive(state,43,at(14));dive(state,44,at(0));
 assert.deepEqual(hits,[[1,7],[4,7],[8,7]]);
 state.dim.getBlock=()=>({isSolid:true});
 dive(state,41,at(0));assert.equal(hits.length,3);
});
test('Los dos pasivos se repliegan al detectar presencia sin necesitar daño',()=>{
 const {think}=sandbox();
 for(const name of ['candil','cascajo']){
  let pose,run=0;
  const dim={getBlock:p=>({isSolid:p.y<0,isAir:p.y>=0})};
  const location={x:0,y:0,z:0},mob={id:name,location,getProperty:()=>pose,setProperty:(_,p)=>pose=p,setRotation(){},applyImpulse(){run++}};
  const state={name,mob,dim,a:location},visitors=[{location:{x:2,y:0,z:0}}];
  think(state,[],100,visitors);assert.equal(pose,1);assert.equal(run,1);
  think(state,[],120,visitors);assert.equal(pose,2);assert.ok(state.hide>120);
 }
});
test('Las patas y el movimiento real comparten un reloj de marcha válido',()=>{
 const root=rp+'WARLAND_Dark_RP/';
 for(const [name,walk] of [['candil','caminar'],['mordebrote','carrera'],['sierpe','reptar'],['cascajo','lateral']]){
  const {scripts,animations}=json(root+'entity/'+name+'.entity.json')['minecraft:client_entity'].description;
  assert.match(scripts.pre_animation.join(''),/ground_speed/);
  if(name==='sierpe'){
   const m=motionMap(name);assert.ok(m.conditions[walk].includes('v.wl_moving'));
   assert.match(scripts.pre_animation[0],/== 2.*== 0.*ground_speed/);
  }else assert(scripts.animate.some(x=>x[walk]==='v.wl_moving'));
  const clip=json(root+'animations/'+name+'.animation.json').animations[animations[walk]];
  const skeleton=new Set(json(root+'models/entity/'+name+'.geo.json')['minecraft:geometry'][0].bones.map(b=>b.name));
  assert(clip.loop&&clip.anim_time_update.includes('q.delta_time'));
  assert(Object.keys(clip.bones).every(k=>skeleton.has(k)));
  assert(Object.keys(clip.bones).some(k=>/pata_|pata[ID][01]$|pie_|raicilla_/.test(k)));
 }
});
test('Las puertas del arco son continuas en X y conservan la orientación del lobby',()=>{
 const geometry=json(rp+'WARLAND_Lobby_RP/models/blocks/portal.geo.json')['minecraft:geometry'];
 for(const name of ['reserva','juegos']){
  const block=json(bp+'WARLAND_Lobby_BP/blocks/gates/'+name+'.json')['minecraft:block'];
  assert.deepEqual(block.description.states['warland:frontal'],[false,true]);
  const plane=id=>geometry.find(g=>g.description.identifier===id).bones[0].cubes[0].size;
  assert.deepEqual(plane(block.components['minecraft:geometry']),[4,16,16]);
  assert.deepEqual(plane(block.permutations[0].components['minecraft:geometry']),[16,16,4]);
 }
});
test('Tres joyas · altura y los cinco símbolos coinciden en los tres rodillos',()=>{
 const model=json(art+'models/entity/eclipse_rodillos.geo.json')['minecraft:geometry'][0];
 const {scripts}=json(art+'entity/eclipse_rodillos.entity.json')['minecraft:client_entity'].description;
 const all=[];
 for(let i=0;i<3;i++){
  const bone=model.bones.find(b=>b.name==='cinta'+i+'_0');
  assert(Math.abs(bone.pivot[1]*Number(scripts.scale)/16-1.52)<.03);
  assert(scripts.pre_animation[i].includes('q.delta_time'));
  const face=n=>model.bones.find(b=>b.name==='cinta'+i+'_'+n).cubes.map(c=>c.uv.north.uv.join(',')).sort();
  all.push(Array.from({length:5},(_,n)=>face(n)));
 }
 assert.deepEqual(all[0],all[1]);assert.deepEqual(all[1],all[2]);
 assert.equal(new Set(all[0].map(row=>row.join('|'))).size,5);
 assert.doesNotMatch(source(game+'recreation.js'),/Repite la secuencia/);
});
test('Cada marcador expira en un cuarto de segundo y carece de seguimiento',()=>{
 for(let i=1;i<=4;i++){
  const {components:c}=json(rp+'WARLAND_Venue_RP/particles/fixed_event_'+i+'.json').particle_effect;
  assert(c['minecraft:particle_lifetime_expression'].max_lifetime<=.25);
  assert(!c['minecraft:emitter_local_space']&&!c['minecraft:particle_motion_parametric']);
 }
 const tracking=source(bp+'WARLAND_Venue_BP/scripts/bedrock/ColossusBeacon.js');
 assert.doesNotMatch(tracking,/teleport|spawnEntity|setActionBar|beamCenters|overhead/);
});
