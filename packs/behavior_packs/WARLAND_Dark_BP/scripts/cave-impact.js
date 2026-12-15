import {world,EquipmentSlot,EntityDamageCause} from '@minecraft/server';

// Only compensate the vanilla armor part of this exact scripted hit.
// Preserve cancellation, shields, resistance, other modifiers and hit attribution.
// Do not inflate the incoming attack or apply damage twice.
const sets={
 leather:[1,3,2,1,0],golden:[2,5,3,1,0],chainmail:[2,5,4,1,0],
 copper:[2,4,3,1,0],iron:[2,6,5,2,0],diamond:[3,8,6,3,2],
 netherite:[3,8,6,3,3],turtle:[2,0,0,0,0]
};
export function residual(amount,armor,toughness,protection){
 const defense=Math.min(20,Math.max(armor*.2,armor-amount/(2+toughness/4)));
 return (1-defense*.04)*(1-Math.min(20,protection)*.04);
}
// Ordinary pieces are compensated even in a mixed outfit. Match the 36 known
// wearable definitions. An unrecognised third-party set keeps native mitigation.
const special=new Map([
 ['warland:team_jersey_red',0],['warland:team_jersey_blue',0],
 ['warland:peto_del_osario',1],['warland_meteor:zephyr_cloak',6]
]);
for(const [family,head] of [['raiz','capucha'],['brasa','casco'],['eco','yelmo'],['corona','diadema']]){
 [head,'coraza','grebas','botas'].forEach((part,i)=>special.set('warland:'+part+'_'+family,[3,8,6,3][i]));
}
for(const family of ['astral_dark','astral_light','geode','chitin']){
 ['helmet','chestplate','leggings','boots'].forEach((part,i)=>special.set('warland_meteor:'+family+'_'+part,[5,10,8,5][i]));
}
function gear(p,amount){
 const bag=p.getComponent('minecraft:equippable');
 if(!bag?.getEquipment)return 1;
 let armor=0,toughness=0,protection=0,ownArmor=0,ownProtection=0;
 const slots=[EquipmentSlot.Head,EquipmentSlot.Chest,EquipmentSlot.Legs,EquipmentSlot.Feet];
 for(let i=0;i<slots.length;i++){
  const item=bag.getEquipment(slots[i]);
  if(!item)continue;
  // Custom progression gear retains its own mitigation and powers.
  if(!item.typeId.startsWith('minecraft:')){
   const points=special.get(item.typeId);
   if(points===undefined)return 1;
   ownArmor+=points;
   ownProtection+=item.getComponent('minecraft:enchantable')?.getEnchantment('protection')?.level??0;
   continue;
  }
  const match=/^minecraft:([a-z]+)_(helmet|chestplate|leggings|boots)$/.exec(item.typeId);
  const row=match&&sets[match[1]];
  if(row){armor+=row[i];toughness+=row[4];}
  protection+=item.getComponent('minecraft:enchantable')?.getEnchantment('protection')?.level??0;
 }
 if(!armor&&!protection)return 1;
 const all=residual(amount,armor+ownArmor,toughness,protection+ownProtection);
 const own=residual(amount,ownArmor,0,ownProtection);
 return all/own;
}
let contact;
world.beforeEvents.entityHurt.subscribe(e=>{
 const hit=contact;
 if(!hit||e.cancel||e.damage<=0||e.hurtEntity.id!==hit.player||
    e.damageSource.damagingEntity?.id!==hit.mob||e.damageSource.cause!==hit.cause)return;
 const factor=gear(e.hurtEntity,hit.amount);
 if(factor<1)e.damage=Math.min(hit.amount,e.damage/factor);
});
export function caveHit(mob,p,amount,cause=EntityDamageCause.entityAttack){
 const prior=contact;
 contact={mob:mob.id,player:p.id,amount,cause};
 try{return p.applyDamage(amount,{cause,damagingEntity:mob});}
 finally{contact=prior;}
}
