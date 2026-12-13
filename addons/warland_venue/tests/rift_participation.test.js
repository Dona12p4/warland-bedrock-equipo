import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
const server='data:text/javascript,'+encodeURIComponent(`
  export class Player{}
  export const GameMode={Spectator:'Spectator'};
  export const EquipmentSlot={},EntityDamageCause={},system={currentTick:1};
  const event=()=>({subscribe(fn){this.emit=fn;}});
  export const world={beforeEvents:{entityHurt:event()},afterEvents:{entityHurt:event()}};
`);
registerHooks({resolve(id,ctx,next){return id==='@minecraft/server'?{url:server,shortCircuit:true}:next(id,ctx);}});
const {world,Player}=await import('@minecraft/server');
const {registerRiftParticipation,qualifies}=await import('../src/bedrock/RiftParticipation.js');
test('Grieta atribuye arquería y dos golpes simultáneos, descarta exceso mortal y exige presencia',()=>{
  const r={id:'una',s:{x:0,y:80,z:0}},dimension={id:'minecraft:overworld'};
  const location={x:0,y:-45,z:0};
  const player=id=>Object.assign(new Player(),{id,isValid:true,dimension,location,getGameMode:()=>'Survival'});
  const a=player('a'),b=player('b'),outside=Object.assign(player('c'),{location:r.s});
  let hp=10,writes=0;
  const mob={id:'mob',typeId:'warland_venue:rift_brute',dimension,location,
    getDynamicProperty:()=>'una',getComponent:()=>({currentValue:hp})};
  registerRiftParticipation(()=>r,()=>writes++);
  const shot={damagingProjectile:{isValid:true,getComponent:()=>({owner:b})}};
  const hit=(damage,damageSource)=>({damage,hurtEntity:mob,damageSource});
  const first=hit(23,{damagingEntity:a}),second=hit(30,shot);
  world.beforeEvents.entityHurt.emit(first);
  hp=-29;world.beforeEvents.entityHurt.emit(second);
  world.afterEvents.entityHurt.emit(first);world.afterEvents.entityHurt.emit(second);
  assert.deepEqual(r.damage,{a:23,b:1});
  const next=hit(5,{damagingEntity:a});
  hp=10;world.beforeEvents.entityHurt.emit(next);world.afterEvents.entityHurt.emit(next);
  assert.equal(qualifies(r,a),true);assert.equal(r.damage.a,25);
  const excluded=hit(30,{damagingEntity:outside});
  world.beforeEvents.entityHurt.emit(excluded);world.afterEvents.entityHurt.emit(excluded);
  world.beforeEvents.entityHurt.emit({...second,cancel:true});world.afterEvents.entityHurt.emit(second);
  assert.equal(writes,3);assert.equal(qualifies(r,outside),false);
});
