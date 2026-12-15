import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
const url=s=>'data:text/javascript,'+encodeURIComponent(s);
const api=url(`
export const EquipmentSlot={Offhand:'off'},GameMode={Spectator:'spectator'};
export const system={currentTick:0,timers:[],delays:[],runInterval(f){this.timers.push(f);},runTimeout(f){this.delays.push(f);}};
export const world={players:[],afterEvents:{playerSpawn:{subscribe(){}},playerLeave:{subscribe(f){world.leave=f;}}},getAllPlayers(){return this.players;}};
export const dimension={id:'overworld',blocked:false,entities:[],sounds:[],blocks:0,particles:0,getPlayers(){return world.players;},getEntities(){return this.entities;},getBlockFromRay(){return this.blocked?{}:undefined;},playSound(id){if(this.soundFailure)throw Error('Sound unavailable');this.sounds.push(id);},spawnParticle(){this.particles++;},getBlock(){this.blocks++;return{typeId:'minecraft:air'};}};
export class Mob{
 isValid=true;effects=[];location={x:0,y:0,z:3};dimension=dimension;family='monster';
 getHeadLocation(){return {...this.location,y:1.5};}
 matches(o){return o.families.includes(this.family);}
 getComponent(){return undefined;}
 addEffect(...args){this.effects.push(args);}
 applyKnockback(){this.pushed=true;}
}
export class Player extends Mob{
 id='p';slot='warland_meteor:primordial_totem';off=false;selectedSlotIndex=0;isSneaking=false;props=new Map();hud=[];animations=[];reads={};
 inputInfo={getMovementVector:()=>({x:0,y:0})};
 onScreenDisplay={setActionBar:t=>this.hud.push(t)};
 getComponent(k){
  this.reads[k]=(this.reads[k]??0)+1;
  if(k==='minecraft:health')return {currentValue:20};
  if(k==='minecraft:inventory')return{container:{getItem:()=>({typeId:this.slot})}};
  if(k==='minecraft:equippable')return{getEquipment:()=>this.off?{typeId:'warland_meteor:primordial_totem'}:undefined};
 }
 getGameMode(){return 'survival';}
 getDynamicProperty(k){return this.props.get(k);}
 setDynamicProperty(k,v){this.props.set(k,v);}
 getViewDirection(){return {x:0,y:0,z:1};}
 getRotation(){return {y:0};}
 playAnimation(id){this.animations.push(id);}
 startItemCooldown(){}
 sendMessage(t){this.hud.push(t);}
}`);
registerHooks({resolve(spec,ctx,next){
 const mock=spec==='@minecraft/server'?api:spec==='./Equipment.js'?url('export const equipmentCanAffect=(p,e)=>!e.protected;'):
 spec==='./Presentation.js'?url('export const isCameraActive=()=>false;'):undefined;
 return mock?{url:mock,shortCircuit:true}:next(spec,ctx);
}});
const {Player,Mob,dimension,world,system}=await import('@minecraft/server');
const {registerPrimordialTotem,registerPrimordialTotemComponent}=await import('../src/bedrock/PrimordialTotem.js');
let hooks;
registerPrimordialTotemComponent({registerCustomComponent(_id,c){hooks=c;}});
registerPrimordialTotem();
function tick(n=1){for(let i=0;i<n;i++){system.currentTick++;for(const f of system.timers)f();}}
test('Rugido espera el contacto, potencia aliados y filtra paredes, mascotas y frente',()=>{
 const p=new Player();p.location={x:0,y:0,z:0};world.players=[p];
 const hostile=new Mob(),behind=new Mob(),pet=new Mob(),protectedMob=new Mob(),rift=new Mob();
 behind.location.z=-2;pet.getComponent=()=>({isTamed:true});protectedMob.protected=true;rift.family='warland_rift_attacker';
 dimension.entities=[hostile,behind,pet,protectedMob,rift];
 hooks.onUse({source:p});
 assert.deepEqual(p.animations,['animation.warland_venue.totem_arm_rightArm']);
 assert.equal(hostile.effects.length,0);
 tick(15);
 assert.equal(hostile.effects[0][0],'slowness');
 assert.equal(hostile.effects[0][2].amplifier,3);
 assert.equal(rift.effects.length,1);
 assert.equal(behind.effects.length+pet.effects.length+protectedMob.effects.length,0);
 assert.deepEqual(p.effects.map(e=>e[0]),['strength','speed']);
 hooks.onUse({source:p});tick(20);
 assert.equal(hostile.effects.length,1);
});
test('Cambiar de objeto interrumpe y conserva el plazo persistente',()=>{
 const p=new Player();p.id='q';world.players=[p];
 const mob=new Mob();dimension.entities=[mob];
 hooks.onUse({source:p});
 const saved=p.getDynamicProperty('warland_venue:cd_totem_roar');
 p.slot='minecraft:stick';tick(16);
 assert.equal(mob.effects.length,0);
 assert.equal(p.getDynamicProperty('warland_venue:cd_totem_roar'),saved);
 world.leave({playerId:p.id});
 p.slot='warland_meteor:primordial_totem';hooks.onUse({source:p});tick(16);
 assert.equal(mob.effects.length,0);
});
test('Mano secundaria requiere un nuevo toque de agacharse y respeta la pared',()=>{
 const p=new Player();p.id='r';p.off=true;p.slot='minecraft:stick';p.location={x:0,y:0,z:0};world.players=[p];
 const mob=new Mob();dimension.entities=[mob];dimension.blocked=true;
 tick();p.isSneaking=true;tick();
 assert.deepEqual(p.animations,['animation.warland_venue.totem_arm_leftArm']);
 assert.ok(p.getDynamicProperty('warland_venue:cd_totem_roar'));
 tick(16);assert.equal(mob.effects.length,0);
 const gestures=p.animations.length;tick(25);assert.equal(p.animations.length,gestures);
 dimension.blocked=false;
});
test('Incluso con fallos cosméticos y un receptor inválido, el rugido llega y conserva la onda',()=>{
 const p=new Player();p.id='visual-failure';p.location={x:0,y:0,z:0};world.players=[p];
 p.playAnimation=()=>{throw Error('Animation unavailable');};dimension.soundFailure=true;
 const bad=new Mob(),good=new Mob();bad.addEffect=()=>{throw Error('Entity unloaded');};dimension.entities=[bad,good];
 const calls=system.delays.length,particles=dimension.particles;
 hooks.onUse({source:p});tick(15);
 assert.ok(p.getDynamicProperty('warland_venue:cd_totem_roar'));
 assert.equal(good.effects.length,1);assert.deepEqual(p.effects.map(e=>e[0]),['strength','speed']);
 assert.equal(system.delays.length-calls,8);
 for(const f of system.delays.slice(calls))f();
 assert.equal(dimension.particles-particles,56);dimension.soundFailure=false;
});
test('En 20 ticks sin tótem lee mano principal una vez y omite vida; parado con tótem omite bloques',()=>{
 const p=new Player();p.id='idle';p.slot='minecraft:stick';world.players=[p];
 tick(20);
 assert.deepEqual(p.reads,{'minecraft:equippable':20,'minecraft:inventory':1});
 const blocks=dimension.blocks;p.off=true;tick(20);
 assert.equal(dimension.blocks,blocks);
 p.inputInfo.getMovementVector=()=>({x:1,y:0});p.location={x:0,y:10.25,z:0};tick();
 assert.equal(dimension.blocks-blocks,2);
});
test('En el End el dosel no se activa aunque el jugador avance sobre el aire',()=>{
 const p=new Player();p.id='umbral';p.off=true;p.slot='minecraft:stick';world.players=[p];
 const end=Object.create(dimension,{id:{value:'minecraft:the_end'}});p.dimension=end;
 p.inputInfo.getMovementVector=()=>({x:1,y:0});p.location={x:0,y:10.25,z:0};
 const before=dimension.blocks;tick();
 assert.equal(dimension.blocks,before);assert.equal(Object.hasOwn(end,'blocks'),false);assert.equal(p.impulse,undefined);
});

test('La Grieta consume el gesto de agacharse sin reservar el Rugido, incluso al dejar el radio',async()=>{
 const {bindRiftSneak}=await import('../src/core/RiftActivity.js');
 const p=new Player();p.id='repair';p.off=true;p.slot='minecraft:stick';world.players=[p];
 let repairing=true;
 bindRiftSneak(()=>repairing);
 try{
  tick();p.isSneaking=true;tick(2);repairing=false;tick(3);
  assert.equal(p.getDynamicProperty('warland_venue:cd_totem_roar'),undefined);
  assert.deepEqual(p.animations,[]);
  p.isSneaking=false;tick();p.isSneaking=true;tick();
  assert.ok(p.getDynamicProperty('warland_venue:cd_totem_roar'));
  assert.equal(p.animations.length,1);
 }finally{bindRiftSneak(()=>false);world.leave({playerId:p.id});}
});
test('El tótem anuncia que está listo una vez por equipamiento',()=>{
 const p=new Player();p.id='ready';world.players=[p];tick(80);
 assert.equal(p.hud.filter(t=>t.includes('Rugido listo')).length,1);
 p.slot='minecraft:stick';tick(20);p.off=true;tick(40);
 assert.equal(p.hud.filter(t=>t.includes('Rugido listo')).length,2);
});
test('Agacharse para las opciones de la Agenda reserva el gesto y conserva el tótem secundario',()=>{
 const p=new Player();p.id='agenda';p.off=true;p.slot='warland_venue:agenda';world.players=[p];
 tick();p.isSneaking=true;tick(2);
 assert.equal(p.getDynamicProperty('warland_venue:cd_totem_roar'),undefined);
 assert.deepEqual(p.animations,[]);
});
