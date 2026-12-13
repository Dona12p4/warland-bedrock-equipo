// Runs only in the isolated BDS. Uses native attacks, arrows, item properties and armor slots.
import {world,system,ItemStack,GameMode,BlockVolume,EquipmentSlot,EntityDamageCause as Cause} from '@minecraft/server';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
const wait=t=>new Promise(resolve=>system.runTimeout(resolve,t));
const check=(ok,label)=>{if(!ok)throw Error(label);};
const log=s=>console.warn('[RiftEnchantCombat] '+s);
const siphon='warland_venue:astral_siphon',aegis='warland_venue:counter_aegis',charge='warland_venue:aegis_charge';
const hp=e=>e.getComponent('health');
function item(id,key,level){const i=new ItemStack(id);if(level)i.setDynamicProperty(key,level);return i;}
async function run(){
 const d=world.getDimension('overworld'),at={x:410.5,y:220,z:410.5};
 await world.tickingAreaManager.createTickingArea('enchant_duel',{dimension:d,from:{x:400,y:215,z:400},to:{x:432,y:225,z:432}});
 d.fillBlocks(new BlockVolume({x:400,y:219,z:400},{x:432,y:219,z:432}),'stone');
 d.runCommand('gamerule naturalregeneration false');d.runCommand('gamerule domobspawning false');d.runCommand('time set midnight');
 const player=(name,x,z)=>spawnSimulatedPlayer({...at,x,z,dimension:d},name,GameMode.Survival);
 let p=player('Sifon',at.x,at.z),pack=p.getComponent('inventory').container;
 const pos=n=>({...at,z:at.z+n});
 const mob=(id,n)=>{
   const m=d.spawnEntity(id,pos(n));m.addEffect('slowness',1600,{amplifier:8});m.addEffect('weakness',1600,{amplifier:30});hp(m).setCurrentValue(1);return m;
 };
 const die=async(type,expected)=>{
  await wait(15);const target=mob(type,2.45);await wait(2);hp(target).setCurrentValue(1);const before=hp(p).currentValue;
  p.attackEntity(target);await wait(2);
  if(target.isValid && hp(target).currentValue>0)throw Error('No murió '+type+' ('+hp(target).currentValue+' PV)');
  check(Math.abs(hp(p).currentValue-before-expected)<.01,'Sifón '+type+' cambio '+(hp(p).currentValue-before)+' esperado '+expected);
 };
 hp(p).setCurrentValue(5);pack.setItem(0,item('minecraft:netherite_sword',siphon,1));p.selectedSlotIndex=0;
 await die('minecraft:cow',0);await die('minecraft:husk',1);
 const guard=p.getDynamicProperty('warland_venue:cd_astral_siphon');
 pack.setItem(1,item('minecraft:diamond_axe',siphon,2));p.selectedSlotIndex=1;await die('minecraft:husk',0);
 check(p.getDynamicProperty('warland_venue:cd_astral_siphon')===guard,'Cambió recarga por cambiar de pieza');
 await wait(82);await die('minecraft:husk',2);log('Sifón: pasivo +0, hostil +1/+2, recarga real de 4 s y cambio de ranura.');
 p.disconnect();p=player('Arquero',at.x,at.z);pack=p.getComponent('inventory').container;
 pack.setItem(8,new ItemStack('minecraft:arrow',32));
 const shot=async(range,enchanted,heal)=>{
   p.stopInteracting();p.stopUsingItem();
   p.setDynamicProperty('warland_venue:cd_astral_siphon',undefined);hp(p).setCurrentValue(5);
   const target=mob('minecraft:husk',range);await wait(2);hp(target).setCurrentValue(1);
   p.teleport(at,{facingLocation:{...target.location,y:target.location.y+1.65}});pack.setItem(0,pack.getItem(enchanted?2:3));p.selectedSlotIndex=0;
   await wait(5);check(p.useItemInSlot(0),'El arquero simulado no inició el uso del arco');await wait(26);p.stopUsingItem();await wait(2);p.selectedSlotIndex=enchanted?3:2;
   await wait(22);if(target.isValid && hp(target).currentValue>0)throw Error('Falló flecha a '+range+' destino '+JSON.stringify(target.location)+' disparos '+JSON.stringify(d.getEntities({type:'minecraft:arrow'}).map(a=>({pos:a.location,vel:a.getVelocity()}))));
   const delta=hp(p).currentValue-5;check(Math.abs(delta-heal)<.01,'Flecha a '+range+' cambio '+delta+' esperado '+heal);
 };
 for(const id of ['warland_meteor:horizon_bow','minecraft:bow']){
   pack.setItem(2,item(id,siphon,2));pack.setItem(3,new ItemStack(id));
   await shot(17,true,2);await shot(17,false,0);await shot(2.8,true,2);
   log(id+' real: Sifón II a 17 m, inversa sin nivel e impacto a quemarropa tras cambiar la mano.');
 }
 const attacker=player('Atacante',at.x+2,at.z),friend=player('Aliado',at.x-1.8,at.z);
 const gear=p.getComponent('equippable'),pechera=()=>gear.getEquipment(EquipmentSlot.Chest);
 const attack=async()=>{await wait(13);attacker.teleport({...at,x:at.x+2});p.teleport(at);p.applyDamage(1,{cause:Cause.entityAttack,damagingEntity:attacker});await wait(2);};
 const equip=level=>gear.setEquipment(EquipmentSlot.Chest,item('minecraft:iron_chestplate',aegis,level));
 for(const level of [1,2]){
   p.setDynamicProperty('warland_venue:cd_counter_aegis',undefined);hp(p).setCurrentValue(20);p.removeEffect('absorption');hp(attacker).setCurrentValue(20);equip(level);
   await wait(15);p.applyDamage(1,{cause:Cause.fall});await wait(2);check(!pechera().getDynamicProperty(charge),'Caída carga el peto');
   await attack();await attack();check(pechera().getDynamicProperty(charge)===2,'Faltan dos cargas');
   const saved=pechera();equip(level);await attack();check(pechera().getDynamicProperty(charge)===1,'Una pieza distinta heredó la carga');
   gear.setEquipment(EquipmentSlot.Chest,saved);await attack();await attack();check(pechera().getDynamicProperty(charge)===4,'Falta cuarta carga');
   const before=hp(attacker).currentValue,other=hp(friend).currentValue;await attack();
   const effect=p.getEffect('absorption'),ticks=effect?.duration;
   check(before-hp(attacker).currentValue===level+1,'Retorno '+(before-hp(attacker).currentValue));
   check(hp(friend).currentValue===other,'Afectó al aliado');check(!pechera().getDynamicProperty(charge),'No se descargó');
   check(effect?.amplifier===0&&Math.abs(ticks-(level===1?80:120))<6,'Absorción errónea '+effect?.duration);
   await attack();check(!pechera().getDynamicProperty(charge),'Acumulación durante recarga');
   log('Égida '+level+': 4 cargas por pieza, quinto golpe '+(level+1)+' PV, aliado intacto, absorción '+ticks+' ticks, recarga.');
 }
 log('PASS');
}
world.afterEvents.worldLoad.subscribe(()=>system.runTimeout(()=>run().catch(e=>console.error('[RiftEnchantCombat] FAIL '+e+' '+e.stack)),20));
