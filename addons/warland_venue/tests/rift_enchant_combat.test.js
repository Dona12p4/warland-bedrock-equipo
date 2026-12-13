import assert from 'node:assert/strict';
import test from 'node:test';
import {registerHooks} from 'node:module';
const url=s=>'data:text/javascript,'+encodeURIComponent(s);
const api=url(`
  export const EquipmentSlot={Mainhand:'Mainhand',Chest:'Chest'};
  export const EntityDamageCause={entityAttack:'entityAttack',projectile:'projectile',magic:'magic',thorns:'thorns'};
  const event=()=>({subscribe(f){this.emit=f;}});
  export const world={beforeEvents:{entityHurt:event()},afterEvents:{entityHurt:event(),entityDie:event(),playerLeave:event(),entitySpawn:event(),itemReleaseUse:event()}};
  export const system={currentTick:1,queue:[],run(f){this.queue.push(f);}};
  export class Player{}
`);
registerHooks({resolve(id,ctx,next){
 if(id==='@minecraft/server')return {url:api,shortCircuit:true};
 if(id==='./Equipment.js'&&ctx.parentURL.endsWith('RiftEnchantCombat.js'))return {url:url('export const equipmentCanAffect=(p,e)=>p!==e&&!e.protected;'),shortCircuit:true};
 return next(id,ctx);
}});
const {system,world,Player}=await import('@minecraft/server');
const {registerRiftEnchantCombat}=await import('../src/bedrock/RiftEnchantCombat.js');
registerRiftEnchantCombat();
function store(obj={}){const dp=new Map();return Object.assign(obj,{getDynamicProperty:k=>dp.get(k),setDynamicProperty:(k,v)=>dp.set(k,v)});}
function item(typeId,key,v){const it=store({typeId});it.setDynamicProperty('warland_venue:'+key,v);return it;}
const p=()=>{const result=store(new Player());return Object.assign(result,{isValid:true,typeId:'minecraft:player',id:'p'+(++system.currentTick),slot:{},dimension:{id:'overworld'},location:{x:0,y:0,z:0},
 hp:{currentValue:8,effectiveMax:20,setCurrentValue(v){this.currentValue=v;}},getComponent(k){if(k==='minecraft:health')return this.hp;if(k==='minecraft:equippable')return {getEquipment:id=>this.slot[id],setEquipment:(id,it)=>{this.slot[id]=it;return true;}};},
 getHeadLocation(){return this.location;},getEffect(){},addEffect(id,ticks){this.effect=[id,ticks];},playSound(id){this.sound=id;}});};
const enemy=(id,pet=false)=>({isValid:true,id,typeId:'minecraft:zombie',location:{x:1,y:0,z:0},getComponent:k=>k==='minecraft:tameable'?{isTamed:pet}:k==='minecraft:type_family'?{hasTypeFamily:f=>f==='monster'}:k==='minecraft:health'?{}:undefined,applyDamage(n){this.loss=n;},applyKnockback(){this.pushed=true;}});
const tick=()=>{system.currentTick++;for(const f of system.queue.splice(0))f();};
const blow=(victim,source)=>world.beforeEvents.entityHurt.emit({hurtEntity:victim,damageSource:source,damage:10});
const death=(victim,source)=>world.afterEvents.entityDie.emit({deadEntity:victim,damageSource:source});
const melee=player=>({cause:'entityAttack',damagingEntity:player});
test('Sifón toma la pieza al causar el golpe mortal y rechaza objetivos protegidos, mascota y nivel adulterado',()=>{
 const a=p(),e=enemy('z'),src=melee(a);a.slot.Mainhand=item('minecraft:iron_sword','astral_siphon',2);
 blow(e,src);a.slot.Mainhand=undefined;death(e,src);assert.equal(a.hp.currentValue,10);
 for(const [target,it] of [[enemy('pet',true),item('minecraft:bow','astral_siphon',2)],[{...e,protected:true},item('minecraft:iron_axe','astral_siphon',2)],[e,item('minecraft:iron_axe','astral_siphon',3)],[e,item('minecraft:stick','astral_siphon',2)]]){
  const b=p();b.slot.Mainhand=it;blow(target,melee(b));death(target,melee(b));assert.equal(b.hp.currentValue,8);
 }
});
test('Una flecha disparada con Sifón conserva su nivel; equipar un arco después no lo concede',()=>{
 for(const shot of [true,false]){
  const a=p(),e=enemy('z'),arrow=store({id:'a'+a.id,typeId:'minecraft:arrow',isValid:true,location:a.location,dimension:a.dimension,getComponent:()=>({owner:a})});
  const bow=item('minecraft:bow','astral_siphon',shot?2:undefined);
  world.afterEvents.entitySpawn.emit({entity:arrow});world.afterEvents.itemReleaseUse.emit({source:a,itemStack:bow});
  a.slot.Mainhand=item('minecraft:bow','astral_siphon',shot?undefined:2);tick();tick();tick();
  const src={cause:'projectile',damagingEntity:a,damagingProjectile:arrow};blow(e,src);death(e,src);assert.equal(a.hp.currentValue,shot?10:8);
 }
});
test('Quinto golpe descarga la pechera que realmente se lleva, excluye mascotas y evita cadenas de retorno',()=>{
 const a=p(),attacker=enemy('z'),pet=enemy('pet',true),neutral=p();let count=0;a.dimension.getEntities=()=>[a,attacker,pet,neutral];
 const chest=item('minecraft:iron_chestplate','counter_aegis',2);a.slot.Chest=chest;
 const recv=(cause='entityAttack')=>world.afterEvents.entityHurt.emit({hurtEntity:a,damageSource:{cause,damagingEntity:attacker},damage:1});
 for(const cause of ['fall','thorns'])recv(cause);
 for(;count<4;count++)recv();
 assert.equal(chest.getDynamicProperty('warland_venue:aegis_charge'),4);assert.equal(a.sound,'chime.amethyst_block');
 a.slot.Chest=item('minecraft:iron_chestplate','counter_aegis',1);recv();assert.equal(attacker.loss,undefined);
 a.slot.Chest=chest;recv();assert.equal(attacker.loss,3);assert.ok(attacker.pushed);assert.equal(pet.loss,undefined);assert.deepEqual(a.effect,['absorption',120]);
 recv();assert.equal(chest.getDynamicProperty('warland_venue:aegis_charge'),undefined);
});
