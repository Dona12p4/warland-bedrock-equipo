import {EquipmentSlot, ItemStack, system, world} from '@minecraft/server';
import {ActionFormData} from '@minecraft/server-ui';
import {canAccess} from './core.js';
import {inSanctuary} from './sanctuary.js';
import {armourMetals} from './forge-metals.js';
import {insuranceMarked,insuredItem,INSURANCE_MARK} from './warland3/insurance.js';
const RIVET='warland:remache_asta';
const AMBER='warland:ambar_ancestral';
const sets=new Map(armourMetals.map(m=>['warland:'+m.material,m]));
sets.set(AMBER,{id:'raiz',name:'Raíz',unit:'Ámbar ancestral',head:'capucha'});
const kindOf=(part,m)=>part[2]==='capucha'?m.head:part[2];
const output=(part,m)=>kindOf(part,m)+'_'+m.id;
const label=(part,m)=>kindOf(part,m)[0].toUpperCase()+kindOf(part,m).slice(1)+' de '+m.name;
export const pieces=[
 [EquipmentSlot.Head,'helmet','capucha','Capucha',1],
 [EquipmentSlot.Chest,'chestplate','coraza','Coraza',2],
 [EquipmentSlot.Legs,'leggings','grebas','Grebas',2],
 [EquipmentSlot.Feet,'boots','botas','Botas',1]
];
function detail(item){
 const ench=item.getComponent('minecraft:enchantable')?.getEnchantments()??[];
 return JSON.stringify([item.typeId,item.nameTag,item.getLore(),item.getComponent('minecraft:durability').damage,ench.map(e=>[e.type.id,e.level]).sort()]);
}
// Only WARLAND's own insurance flag transfers. Refuse native permanent retention,
// foreign properties and locked items. Smithing must never remove a protection.
function portableProtection(item){
 const keys=item.getDynamicPropertyIds();
 return item.keepOnDeath?keys.length===1&&keys[0]===INSURANCE_MARK&&insuranceMarked(item):keys.length===0;
}
function eligible(item,part){
 return item?.typeId==='minecraft:netherite_'+part[1]&&item.amount===1&&item.lockMode==='none'&&portableProtection(item);
}
export function infuse(player,part,signature,day,material=AMBER){
 const m=sets.get(material);
 if(!m||!pieces.includes(part)||!Number.isInteger(day)||day<8)return false;
 const [slot,,,,cost]=part,e=player.getComponent('minecraft:equippable'),old=e.getEquipment(slot);
 const bar=player.getComponent('minecraft:inventory').container,idx=player.selectedSlotIndex,stack=bar.getItem(idx);
 if(stack?.typeId!==material||stack.amount<cost||!eligible(old,part)||detail(old)!==signature)return false;
 const next=new ItemStack('warland:'+output(part,m));
 if(old.nameTag)next.nameTag=old.nameTag;
 next.setLore(old.getLore());
 const oldD=old.getComponent('minecraft:durability'),newD=next.getComponent('minecraft:durability');
 newD.damage=Math.min(newD.maxDurability-1,Math.ceil(oldD.damage*newD.maxDurability/oldD.maxDurability));
 const enchantments=old.getComponent('minecraft:enchantable').getEnchantments();
 if(enchantments.length)next.getComponent('minecraft:enchantable').addEnchantments(enchantments);
 if(next.getComponent('minecraft:enchantable').getEnchantments().length!==enchantments.length)return false;
 // Preserve insurance in the equipment write itself, even before the next sync.
 const result=old.keepOnDeath?insuredItem(next,true):next;
 if(!result||old.keepOnDeath&&(!result.keepOnDeath||!insuranceMarked(result)))return false;
 const rest=stack.clone();if(stack.amount>cost)rest.amount=stack.amount-cost;
 bar.setItem(idx,stack.amount===cost?undefined:rest);
 try{if(e.setEquipment(slot,result))return true;}catch(error){bar.setItem(idx,stack);throw error;}
 bar.setItem(idx,stack);return false;
}
function repairSet(item,part){
 if(!item||item.amount!==1||item.lockMode!=='none'||(item.keepOnDeath&&!insuranceMarked(item)))return;
 const family=armourMetals.find(m=>'warland:'+output(part,m)===item.typeId);
 if(family&&item.getComponent('minecraft:durability')?.damage>0)return family;
}
export function mend(p,part,signature,day){
 if(!pieces.includes(part)||!Number.isInteger(day)||day<8)return false;
 const equip=p.getComponent('minecraft:equippable'),old=equip.getEquipment(part[0]);
 if(!repairSet(old,part)||detail(old)!==signature)return false;
 const bag=p.getComponent('minecraft:inventory').container,i=p.selectedSlotIndex,stack=bag.getItem(i);
 if(stack?.typeId!==RIVET)return false;
 const repaired=old.clone(),d=repaired.getComponent('minecraft:durability');
 d.damage=Math.max(0,d.damage-Math.floor(d.maxDurability/4));
 const left=stack.clone();if(left.amount>1)left.amount--;
 bag.setItem(i,stack.amount===1?undefined:left);
 try{if(equip.setEquipment(part[0],repaired))return true;}
 catch(error){bag.setItem(i,stack);throw error;}
 bag.setItem(i,stack);return false;
}
export function registerForge(teams,getDay){
 const active=new Set();
 world.beforeEvents.playerInteractWithBlock.subscribe(ev=>{
  if(ev.cancel||!ev.isFirstEvent||(!sets.has(ev.itemStack?.typeId)&&ev.itemStack?.typeId!==RIVET)||ev.block.typeId!=='minecraft:smithing_table'||!ev.player.isSneaking)return;
  const material=ev.itemStack.typeId,m=sets.get(material);
  const p=ev.player,id=p.id,d=ev.block.dimension,at=ev.block.location;
  if(d.id!=='minecraft:overworld')return;
  ev.cancel=true;
  if(active.has(id))return;
  active.add(id);
  const ok=()=>p.isValid&&p.dimension.id===d.id&&getDay()>=8&&Math.hypot(p.location.x-at.x-.5,p.location.y-at.y,p.location.z-at.z-.5)<7&&d.getBlock(at)?.typeId==='minecraft:smithing_table'&&!inSanctuary(d.id,at)&&canAccess(teams,p.getDynamicProperty('warland:player_id'),d.id,at.x,at.z);
  system.run(async()=>{
   try{
    if(p.isValid&&getDay()<8){p.sendMessage('La Forja se abre el día 8.');return;}
    if(!ok())return;
    const e=p.getComponent('minecraft:equippable'),options=[];
    if(material===RIVET){
     for(const part of pieces){
      const item=e.getEquipment(part[0]),family=repairSet(item,part);
      if(family)options.push([part,detail(item),family]);
     }
     if(!options.length){p.sendMessage('Equipa una pieza dañada de Brasa, Eco o Corona.');return;}
     const form=new ActionFormData().title('WL > Remache de asta').body('Repara hasta\nun 25 % de la\ndurabilidad');
     for(const [part,,family] of options)form.button(label(part,family)+'  × 1','textures/items/'+output(part,family));
     const response=await form.button('Cancelar','textures/ui/bitacora/back').show(p),choice=options[response.selection];
     if(response.canceled||!choice||!ok())return;
     const [part,signature,family]=choice;
     const yes=await new ActionFormData().title('WL / '+label(part,family)).body('Se consumirá un remache de asta.').button('Cancelar','textures/ui/bitacora/back').button('Reparar','textures/items/remache_asta').show(p);
     if(!yes.canceled&&yes.selection===1&&ok())p.sendMessage(mend(p,part,signature,getDay())?'Pieza reparada.':'Revisa la pieza y el remache.');
     return;
    }
    for(const part of pieces){
     const item=e.getEquipment(part[0]);
     if(eligible(item,part))options.push([part,detail(item)]);
    }
    if(!options.length){
     const wearing=pieces.some(([slot,vanilla])=>e.getEquipment(slot)?.typeId==='minecraft:netherite_'+vanilla);
     p.sendMessage(wearing?'La pieza tiene un bloqueo o una propiedad que la Forja no puede conservar.':'Equípate una pieza de netherita para forjarla.');
     return;
    }
    const menu=new ActionFormData().title('WL / '+(m.id==='raiz'?'Raíces de La Cuna':'Forja de '+m.name)).body(m.unit+' · Selecciona una pieza equipada. Conserva nombre, desgaste, seguro y encantamientos. Si alguno es incompatible, no se consume nada. Pierde el adorno y las propiedades especiales de la netherita.'+(m.id==='raiz'?' Las botas amortiguan los pasos al caminar.':''));
    for(const [part] of options)menu.button(label(part,m)+'  × '+part[4],'textures/items/'+output(part,m));
    const response=await menu.button('Cancelar','textures/ui/bitacora/back').show(p);
    const choice=options[response.selection];
    if(response.canceled||!choice||!ok())return;
    const [part,signature]=choice;
    const yes=await new ActionFormData().title('WL / '+label(part,m)).body('La pieza de netherita se consume junto con '+part[4]+' × '+m.unit+'. El cambio es permanente.').button('Volver sin cambios','textures/ui/bitacora/back').button('Transformar','textures/items/'+output(part,m)).show(p);
    if(yes.canceled||yes.selection!==1||!ok())return;
    p.sendMessage(infuse(p,part,signature,getDay(),material)?'Forja completada · '+label(part,m):'Comprueba la pieza y el material en tu mano.');
   }catch(error){console.warn('[WARLAND FORJA] '+error);if(p.isValid)p.sendMessage('No se pudo completar la forja. Revisa los encantamientos y el equipo.');}
   finally{active.delete(id);}
  });
 });
}
