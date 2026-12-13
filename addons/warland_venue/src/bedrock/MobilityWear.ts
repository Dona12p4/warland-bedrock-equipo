import type {ContainerSlot,ItemStack} from '@minecraft/server';

// Use the current stack so names, enchantments and Warland book ranks survive the write.
export function wearMobilityItem(slot:ContainerSlot,item:ItemStack):boolean{
  const wear=item.getComponent('minecraft:durability');
  if(!wear||wear.unbreakable)return false;
  const rank=item.getComponent('minecraft:enchantable')?.getEnchantment('unbreaking')?.level??0;
  if(Math.random()*100>=wear.getDamageChance(rank))return false;
  if(wear.damage>=wear.maxDurability){
    slot.setItem(undefined);
    return true;
  }
  wear.damage++;
  slot.setItem(item);
  return false;
}
