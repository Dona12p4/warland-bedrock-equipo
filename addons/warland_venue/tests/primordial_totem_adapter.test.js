import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
const url=s=>'data:text/javascript,'+encodeURIComponent(s);
const api=url(`
export const EquipmentSlot={Offhand:'off'},GameMode={Spectator:'spectator'};
export const system={currentTick:0,timers:[],delays:[],runInterval(f){this.timers.push(f);},runTimeout(f){this.delays.push(f);}};
export const world={players:[],afterEvents:{playerLeave:{subscribe(f){world.leave=f;}}},getAllPlayers(){return this.players;}};
export const dimension={id:'overworld',blocked:false,entities:[],sounds:[],getPlayers(){return world.players;},getEntities(){return this.entities;},getBlockFromRay(){return this.blocked?{}:undefined;},playSound(id){this.sounds.push(id);},spawnParticle(){},getBlock(){return{typeId:'minecraft:air'};}};
export class Mob{
 isValid=true;effects=[];location={x:0,y:0,z:3};dimension=dimension;family='monster';
 getHeadLocation(){return {...this.location,y:1.5};}
 matches(o){return o.families.includes(this.family);}
 getComponent(){return undefined;}
 addEffect(...args){this.effects.push(args);}
 applyKnockback(){this.pushed=true;}
}
export class Player extends Mob{
 id='p';slot='warland_meteor:primordial_totem';off=false;selectedSlotIndex=0;isSneaking=false;props=new Map();hud=[];animations=[];
 onScreenDisplay={setActionBar:t=>this.hud.push(t)};
 getComponent(k){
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
 assert.ok(p.getDynamicProperty('warland_venue:cd_totem_roar'));
 tick(16);assert.equal(mob.effects.length,0);
 const gestures=p.animations.length;tick(25);assert.equal(p.animations.length,gestures);
 dimension.blocked=false;
});
