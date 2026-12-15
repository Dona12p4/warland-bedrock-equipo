import {EquipmentSlot, ItemStack, system, world} from '@minecraft/server';
import {ActionFormData} from '@minecraft/server-ui';
import {canAccess} from './core.js';
import {inSanctuary} from './sanctuary.js';
import {metals} from './forge-metals.js';
const AMBER='warland:ambar_ancestral';
const sets=new Map(metals.map(m=>['warland:'+m.material,m]));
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
function eligible(item,part){
 return item?.typeId==='minecraft:netherite_'+part[1]&&item.amount===1&&item.getDynamicPropertyIds().length===0&&!item.keepOnDeath&&item.lockMode==='none';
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
 const rest=stack.clone();if(stack.amount>cost)rest.amount=stack.amount-cost;
 bar.setItem(idx,stack.amount===cost?undefined:rest);
 try{if(e.setEquipment(slot,next))return true;}catch(error){bar.setItem(idx,stack);throw error;}
 bar.setItem(idx,stack);return false;
}
export function registerForge(teams,getDay){
 const active=new Set();
 world.beforeEvents.playerInteractWithBlock.subscribe(ev=>{
  if(ev.cancel||!ev.isFirstEvent||!sets.has(ev.itemStack?.typeId)||ev.block.typeId!=='minecraft:smithing_table'||!ev.player.isSneaking)return;
  const material=ev.itemStack.typeId,m=sets.get(material);
  const p=ev.player,id=p.id,d=ev.block.dimension,at=ev.block.location;
  if(d.id!=='minecraft:overworld')return;
  ev.cancel=true;
  if(active.has(id))return;
  active.add(id);
  const ok=()=>p.isValid&&p.dimension.id===d.id&&getDay()>=8&&Math.hypot(p.location.x-at.x-.5,p.location.y-at.y,p.location.z-at.z-.5)<7&&d.getBlock(at)?.typeId==='minecraft:smithing_table'&&!inSanctuary(d.id,at)&&canAccess(teams,p.getDynamicProperty('warland:player_id'),d.id,at.x,at.z);
  system.run(async()=>{
   try{
    if(!ok())return;
    const e=p.getComponent('minecraft:equippable'),options=[];
    for(const part of pieces){
     const item=e.getEquipment(part[0]);
     if(eligible(item,part))options.push([part,detail(item)]);
    }
    if(!options.length){p.sendMessage('Equípate una pieza de netherita para forjarla.');return;}
    const menu=new ActionFormData().title(m.id==='raiz'?'Raíces de La Cuna':'Forja de '+m.name).body(m.unit+' · Selecciona una pieza equipada. Conserva nombre, desgaste y encantamientos compatibles. Pierde el adorno y las propiedades especiales de la netherita.'+(m.id==='raiz'?' Las botas amortiguan los pasos al caminar.':''));
    for(const [part] of options)menu.button(label(part,m)+'  × '+part[4],'textures/items/'+output(part,m));
    const response=await menu.button('Cancelar').show(p);
    const choice=options[response.selection];
    if(response.canceled||!choice||!ok())return;
    const [part,signature]=choice;
    const yes=await new ActionFormData().title(label(part,m)).body('La pieza de netherita se consume junto con '+part[4]+' × '+m.unit+'. El cambio es permanente.').button('Volver sin cambios').button('Transformar').show(p);
    if(yes.canceled||yes.selection!==1||!ok())return;
    p.sendMessage(infuse(p,part,signature,getDay(),material)?'Forja completada · '+label(part,m):'Comprueba la pieza y el material en tu mano.');
   }catch(error){console.warn('[WARLAND FORJA] '+error);if(p.isValid)p.sendMessage('No se pudo completar la transformación.');}
   finally{active.delete(id);}
  });
 });
}
