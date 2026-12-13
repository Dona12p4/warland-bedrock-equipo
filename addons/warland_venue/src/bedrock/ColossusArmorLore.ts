import {EquipmentSlot,system,world,type ContainerSlot,type Player} from '@minecraft/server';
import {armorText,armorTextKey,type ArmorSet} from '../config/ColossusGear.js';

import {suits} from '../equipment/ColossusGear.js';

const sets=new Map<string,ArmorSet>();
for(const set of suits){
  for(const piece of ['helmet','chestplate','leggings','boots'])sets.set('warland_meteor:'+set+'_'+piece,set);
}
const worn=[EquipmentSlot.Head,EquipmentSlot.Chest,EquipmentSlot.Legs,EquipmentSlot.Feet,EquipmentSlot.Offhand];

export function registerArmorLore(canUpdate:(p:Player)=>boolean){
  const queued=new Set<string>();
  function schedule(p:Player){
    if(queued.has(p.id))return;
    const id=p.id;queued.add(id);
    system.run(()=>{
      queued.delete(id);
      if(!p.isValid)return;
      let writable:boolean|undefined;
      function update(slot:ContainerSlot){
        if(!slot.hasItem())return;
        const set=sets.get(slot.typeId);if(!set)return;
        const lore=slot.getRawLore();
        const missing=armorText[set].map((_,i)=>armorTextKey(set,i)).filter(key=>!lore.some(line=>line.translate===key));
        // Leave room for the meteor inventory receipt and preserve every existing line.
        if(!missing.length||lore.length+missing.length>=20||lore.some(line=>line.text?.startsWith('WV-IP:')))return;
        writable??=canUpdate(p);
        if(writable)slot.setLore([...lore,...missing.map(translate=>({translate}))]);
      }
      const bag=p.getComponent('minecraft:inventory')?.container;
      if(bag)for(let i=0;i<bag.size;i++)update(bag.getSlot(i));
      const eq=p.getComponent('minecraft:equippable');
      if(eq)for(const slot of worn)update(eq.getEquipmentSlot(slot));
    });
  }
  world.afterEvents.playerInventoryItemChange.subscribe(({player,itemStack})=>{
    if(itemStack&&sets.has(itemStack.typeId))schedule(player);
  },{includeItems:[...sets.keys()]});
  world.afterEvents.playerSpawn.subscribe(({player})=>schedule(player));
  for(const p of world.getAllPlayers())schedule(p);
}
