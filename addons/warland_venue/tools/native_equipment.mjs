// Sonda exclusiva de Venue Smoke. Usa el código real y Container nativo, sin jugadores.
import {world,system,ItemStack,EnchantmentTypes,BlockPermutation} from '@minecraft/server';
import {prepareForgeCandidate,snapshotForgeItem} from './bedrock/Forge.js';
import {makeForgePlan} from './equipment/ForgePlan.js';
import {applyForge,recoverForge,assertForgeRecord} from './equipment/ForgeRecovery.js';
import {Journal} from './core/Persistence.js';
const key='warland_venue:equipment_probe',area='venue_equipment_probe',position={x:112,y:220,z:112};
const check=(ok,text)=>{if(!ok)throw Error(text);};
const log=(stage,data)=>console.warn('[Venue equipment probe] '+stage+' '+JSON.stringify(data));
world.afterEvents.worldLoad.subscribe(()=>system.runTimeout(()=>void run(),20));
async function run(){try{
 const dim=world.getDimension('overworld');
 if(!world.tickingAreaManager.hasTickingArea(area))await world.tickingAreaManager.createTickingArea(area,{dimension:dim,from:{x:112,y:218,z:112},to:{x:127,y:223,z:127}});
 const saved=JSON.parse(world.getDynamicProperty(key)??'null'),block=dim.getBlock(position);
 const journal=new Journal(world,assertForgeRecord,key+':journal');
 if(saved&&saved.phase!=='partial'){
  check(block.typeId==='minecraft:chest','Fixture divergente durante preparación');
  block.getComponent('minecraft:inventory').container.clearAll();block.setPermutation(BlockPermutation.resolve(saved.before.type,saved.before.states));
  for(const prop of world.getDynamicPropertyIds())if(prop.startsWith(key))world.setDynamicProperty(prop,undefined);
  log('SETUP_RECOVERED',{reason:'ensayo previo interrumpido antes de preparar corte'});return run();
 }
 if(saved){
  const box=block.getComponent('minecraft:inventory').container;
  const record=journal.read(),before=Array.from({length:box.size},(_,i)=>snapshotForgeItem(box.getItem(i)));
  const recovered=recoverForge(record,i=>snapshotForgeItem(box.getItem(i)));
  check(recovered.stage==='conflict','Parcial debe bloquear sin reembolso');
  check(JSON.stringify(before)===JSON.stringify(Array.from({length:box.size},(_,i)=>snapshotForgeItem(box.getItem(i)))),'Recovery no toca inventario');
  check(box.getItem(0)?.typeId==='minecraft:netherite_spear'&&!box.getItem(1),'Parcial exacto tras reinicio');
  check(box.getItem(5)?.typeId==='warland_meteor:void_scythe','Guadaña persiste');
  check(box.getItem(6)?.typeId==='warland_meteor:astral_spear','Lanza persiste');
  check(box.getItem(5).nameTag==='Sonda de forja','Nombre persiste');
  box.clearAll();block.setPermutation(BlockPermutation.resolve(saved.before.type,saved.before.states));
  for(const prop of world.getDynamicPropertyIds())if(prop.startsWith(key))world.setDynamicProperty(prop,undefined);
  world.tickingAreaManager.removeTickingArea(area);
  log('RELOAD_PASS',{partial:'conflict_without_inventory_write',weapons:2,fixture:'restored'});return;
 }
 check(block.isAir,'Fixture ocupado');
 world.setDynamicProperty(key,JSON.stringify({before:{type:block.typeId,states:block.permutation.getAllStates()}}));
 block.setType('minecraft:chest');const box=block.getComponent('minecraft:inventory').container;
 const reports=[];
 for(const [recipe,baseId,materialId,count,expected] of [
  ['spear','minecraft:netherite_spear','warland_meteor:light_ingot',1,2030],
  ['scythe','minecraft:netherite_axe','warland_meteor:dark_ingot',3,2031],
 ]){
  box.clearAll();const base=new ItemStack(baseId);const durability=base.getComponent('minecraft:durability');
  check(durability.maxDurability===expected,'Máximo nativo '+baseId+' '+durability.maxDurability);
  durability.damage=317;base.nameTag='Sonda de forja';base.setLore(['Prueba aislada']);base.setDynamicProperty('warland_venue:probe',42);
  const enchant=base.getComponent('minecraft:enchantable'),compatible=[];
  for(const type of EnchantmentTypes.getAll()){
   const single=new ItemStack(baseId),e=single.getComponent('minecraft:enchantable'),entry={type,level:type.maxLevel};
   if(e.canAddEnchantment(entry)){e.addEnchantment(entry);const candidate=prepareForgeCandidate(single,recipe);check(candidate.getComponent('minecraft:enchantable').getEnchantment(type).level===type.maxLevel,'Encanto '+type.id);compatible.push(type.id);}
  }
  for(const id of ['unbreaking','mending']){const type=EnchantmentTypes.get(id);if(enchant.canAddEnchantment({type,level:1}))enchant.addEnchantment({type,level:1});}
  const out=prepareForgeCandidate(base,recipe);check(out.getComponent('minecraft:durability').damage===317,'Desgaste');
  check(out.getDynamicProperty('warland_venue:probe')===42,'DP');
  const cooldown=out.getComponent('minecraft:cooldown');check(cooldown&&cooldown.cooldownTicks>0,'Cooldown nativo '+recipe);
  box.setItem(0,base);box.setItem(1,new ItemStack(materialId,count));
  const plan=makeForgePlan(recipe,0,Array.from({length:36},(_,i)=>i<box.size?snapshotForgeItem(box.getItem(i)):null),snapshotForgeItem(out));
  const record={schema:1,id:recipe,playerId:'isolated-fixture',stage:'prepared',applied:0,plan};
  applyForge(record,{read:i=>snapshotForgeItem(box.getItem(i)),write:c=>box.setItem(c.slot,c.slot===0?out:undefined),save:r=>journal.write(r)});
  check(box.getItem(0).typeId===out.typeId&&!box.getItem(1),'Coste/entrega');
  reports.push({recipe,baseDurability:durability.maxDurability,outputDurability:out.getComponent('minecraft:durability').maxDurability,damage:317,cooldown:{category:cooldown.cooldownCategory,ticks:cooldown.cooldownTicks},compatibleEnchantments:compatible});
 }
 // Conservar ambas salidas para comprobar persistencia y dejar un corte parcial real.
 box.clearAll();
 for(const [slot,id,recipe] of [[5,'minecraft:netherite_axe','scythe'],[6,'minecraft:netherite_spear','spear']]){const base=new ItemStack(id);base.nameTag='Sonda de forja';box.setItem(slot,prepareForgeCandidate(base,recipe));}
 const base=new ItemStack('minecraft:netherite_spear'),output=prepareForgeCandidate(base,'spear');box.setItem(0,base);box.setItem(1,new ItemStack('warland_meteor:light_ingot'));
 const plan=makeForgePlan('spear',0,Array.from({length:36},(_,i)=>i<box.size?snapshotForgeItem(box.getItem(i)):null),snapshotForgeItem(output));
 journal.write({schema:1,id:'partial-restart',playerId:'isolated-fixture',stage:'applying',applied:0,plan});
 box.setItem(1,undefined);
 const fixture=JSON.parse(world.getDynamicProperty(key));fixture.phase='partial';world.setDynamicProperty(key,JSON.stringify(fixture));
 log('PREPARE_PASS',{reports,partial:'material_consumed_before_base',limits:'No Player: daño total/cadencia/controles/animación no medidos'});
 }catch(error){console.error('[Venue equipment probe] FAIL '+String(error)+' '+(error.stack??''));}}
