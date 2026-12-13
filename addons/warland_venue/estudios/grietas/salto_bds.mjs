// Sonda de BDS aislado. Compara cada tick con el mismo efecto vanilla en otro salto real.
import {world,system,EquipmentSlot,GameMode,ItemStack,BlockVolume} from '@minecraft/server';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {KINETIC} from './bedrock/KineticLeap.js';
const wait=n=>new Promise(r=>system.runTimeout(r,n));
const check=(v,msg)=>{if(!v)throw Error(msg);};
async function test(){
 const d=world.getDimension('overworld'),loc={x:327,y:221,z:327};
 await world.tickingAreaManager.createTickingArea('boots93',{dimension:d,from:{x:312,y:220,z:312},to:{x:358,y:242,z:358}});
 d.fillBlocks(new BlockVolume({x:312,y:220,z:312},{x:358,y:220,z:358}),'minecraft:stone');
 const p=spawnSimulatedPlayer({...loc,dimension:d},'Saltador',GameMode.Survival);
 const eq=p.getComponent('minecraft:equippable');
 async function jump(boots,amp,expectCharge=false){
   eq.setEquipment(EquipmentSlot.Feet,undefined);
   p.isSprinting=false;await wait(2);
   p.teleport(loc,{rotation:{x:0,y:0}});await wait(4);
   if(boots){
     const item=new ItemStack('minecraft:leather_boots');item.setDynamicProperty(KINETIC.enchantment,boots);
     eq.setEquipment(EquipmentSlot.Feet,item);
   }
   if(amp!==undefined)p.addEffect('jump_boost',80,{amplifier:amp,showParticles:false});
   p.isSprinting=true;await wait(5);
   const grounded=p.isOnGround,boost=p.getEffect('jump_boost')?.amplifier,start=p.location.y;
   const before=p.getDynamicProperty(KINETIC.cooldown);
   check(grounded,'suelo');check(p.jump(),'salto denegado');
   let curve=[];
   for(let i=0;i<22;i++){await wait(1);curve.push(+(p.location.y-start).toFixed(4));}
   const cd=p.getDynamicProperty(KINETIC.cooldown);
   console.warn('[Salto] '+JSON.stringify({boots,amp,boost,peak:Math.max(...curve),curve,charge:before!==cd}));
   check((before!==cd)===expectCharge,'recarga inesperada '+cd);
   p.isSprinting=false;eq.setEquipment(EquipmentSlot.Feet,undefined);p.removeEffect('jump_boost');
   return curve;
 }
 for(const level of [1,2]){
   p.setDynamicProperty(KINETIC.cooldown,undefined);
   const reference=await jump(0,level);
   const target=await jump(level,undefined,true);
   check(reference.every((h,i)=>Math.abs(h-target[i])<.005),'trayectoria distinta');
   const ordinary=await jump(level,undefined);
   check(Math.max(...ordinary)<1.3,'salto durante recarga');
 }
 p.setDynamicProperty(KINETIC.cooldown,undefined);
 const foreign=await jump(2,0);check(Math.max(...foreign)<2,'poción I sustituida por botas II');
 const boots=new ItemStack('minecraft:leather_boots');boots.setDynamicProperty(KINETIC.enchantment,2);
 eq.setEquipment(EquipmentSlot.Feet,boots);p.isSprinting=true;await wait(5);
 check(p.getEffect('jump_boost')?.amplifier===2,'carga al solapar');
 p.addEffect('jump_boost',100,{amplifier:2});p.isSprinting=false;await wait(3);
 const simultaneous=p.getEffect('jump_boost');
 check(simultaneous?.amplifier===2&&simultaneous.duration>85,'la poción externa se perdió al dejar de esprintar');
 const oldName='§bBotas de prueba · Impulso Cinético II';
 const oldLore='§7Altura 3,5 bloques · Recarga 5 s';
 const previous=new ItemStack('minecraft:leather_boots');previous.nameTag=oldName;
 previous.setDynamicProperty(KINETIC.enchantment,2);previous.setDynamicProperty('test:unchanged','OK');
 previous.setLore([oldLore,'Otra línea']);previous.getComponent('minecraft:durability').damage=7;
 eq.setEquipment(EquipmentSlot.Feet,previous);await wait(22);
 const updated=eq.getEquipment(EquipmentSlot.Feet);
 check(updated?.nameTag===oldName&&updated.getDynamicProperty('test:unchanged')==='OK'&&updated.getComponent('minecraft:durability').damage===7,'metadatos de bota anterior');
 check(updated.getLore()[0]==='§7Salto mejorado III · Recarga 5 s'&&updated.getLore()[1]==='Otra línea','lore de bota de prueba anterior');
 console.warn('[Salto] PASS · poción III aplicada durante la carga conservada '+simultaneous.duration+' ticks');
}
world.afterEvents.worldLoad.subscribe(()=>system.runTimeout(()=>test().catch(e=>console.error('[Salto] FAIL '+e+' '+e.stack)),12));
