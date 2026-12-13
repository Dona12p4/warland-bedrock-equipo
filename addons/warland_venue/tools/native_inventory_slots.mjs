// Solo se inyecta en Venue Smoke para comprobar slots nativos; nunca se empaqueta.
import {world,system,ItemStack,EquipmentSlot,ItemLockMode,EntityDamageCause} from '@minecraft/server';
import {withImpactInventory} from './bedrock/InventoryImpact.js';
const check=(ok,msg)=>{if(!ok)throw Error(msg);};
world.afterEvents.worldLoad.subscribe(()=>system.runTimeout(()=>{void probe();},40));
async function probe(){
 const dim=world.getDimension('overworld'),entities=[],area='warland_venue_native_slots_probe';
 let hook,chest,original;
 try{
  if(!world.tickingAreaManager.hasTickingArea(area))await world.tickingAreaManager.createTickingArea(area,{dimension:dim,from:{x:-16,y:210,z:-16},to:{x:31,y:240,z:31}});
  chest=dim.getBlock({x:8,y:220,z:8});original=chest.permutation;
  chest.setType('minecraft:chest');
  const native=chest.getComponent('minecraft:inventory')?.container;
  check(native,'Contenedor nativo de cofre ausente');
  // Ranuras reales de cofre. El acceso de equipo de Player no existe sin cliente:
  // se adapta a ranuras distintas aquí, sin atribuir prueba de armadura/respawn.
  const inventory={container:{size:20,getSlot:i=>native.getSlot(i),setItem:(i,item)=>native.setItem(i,item)}};
  const positions=[EquipmentSlot.Head,EquipmentSlot.Chest,EquipmentSlot.Legs,EquipmentSlot.Feet,EquipmentSlot.Offhand];
  const equipment={getEquipmentSlot:p=>native.getSlot(21+positions.indexOf(p)),setEquipment:(p,item)=>native.setItem(21+positions.indexOf(p),item)};
  const stone=new ItemStack('minecraft:stone',23);stone.setLore([{translate:'item.diamond.name'}]);
  inventory.container.setItem(0,stone);
  const fragment=new ItemStack('warland_meteor:fragment',16);fragment.keepOnDeath=true;inventory.container.setItem(1,fragment);
  equipment.setEquipment(EquipmentSlot.Head,new ItemStack('minecraft:diamond_helmet'));
  const slots=[inventory.container.getSlot(0),inventory.container.getSlot(1),equipment.getEquipmentSlot(EquipmentSlot.Head)];
  const snapshot=()=>JSON.stringify(slots.map(s=>({type:s.typeId,amount:s.amount,keep:s.keepOnDeath,lock:s.lockMode,lore:s.getRawLore()})));
  const before=snapshot();let calls=0;
  const proxy={id:'venue_native_slot_probe_014',isValid:true,sendMessage:m=>console.warn(m),getComponent(id){
   if(id==='minecraft:inventory')return inventory;if(id==='minecraft:equippable')return equipment;
   if(id==='minecraft:cursor_inventory')return {};if(id==='minecraft:health')return {currentValue:20};
  }};
  const outcome=withImpactInventory(proxy,()=>{
   calls++;check(slots.every(s=>s.keepOnDeath&&s.lockMode===ItemLockMode.slot),'Protección nativa incompleta');return true;
  });
  check(outcome.applied&&calls===1&&!outcome.reason,'Resultado custodia: '+JSON.stringify(outcome));
  check(snapshot()===before,'Metadatos/banderas no restaurados');
  const cow=dim.spawnEntity('minecraft:cow',{x:7,y:220,z:5});entities.push(cow);
  const source=dim.spawnEntity('warland_meteor:falling_meteor_v2',{x:8,y:220,z:5});entities.push(source);
  let inside=false,beforeObserved=false,causeCorrect=false;
  hook=world.beforeEvents.entityHurt.subscribe(e=>{if(e.hurtEntity.id===cow.id){beforeObserved=inside;causeCorrect=e.damageSource.cause===EntityDamageCause.entityExplosion&&e.damageSource.damagingEntity?.id===source.id;}});
  inside=true;const applied=cow.applyDamage(40,{cause:EntityDamageCause.entityExplosion,damagingEntity:source});inside=false;
  check(applied&&beforeObserved&&causeCorrect,'applyDamage/fuente/callback síncrono no confirmado');
  console.warn('[Venue native probe] PASS '+JSON.stringify({nativeSlots:true,structuredLore:true,originalFlagsRestored:true,customItem:true,damageBeforeEventSynchronous:true,sourceIdPreserved:true,realPlayerDeath:false,playerEquipmentAccessorTested:false}));
 }catch(e){console.error('[Venue native probe] FAIL '+String(e));}
 finally{
  if(hook)world.beforeEvents.entityHurt.unsubscribe(hook);
  for(const e of entities)try{if(e.isValid)e.remove();}catch{}
  if(chest&&original)chest.setPermutation(original);
  if(world.tickingAreaManager.hasTickingArea(area))world.tickingAreaManager.removeTickingArea(area);
 }
}
