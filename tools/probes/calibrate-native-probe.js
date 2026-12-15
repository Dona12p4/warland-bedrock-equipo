import {caveHit} from './components/warland_dark_bp/cave-impact.js';
import {world,system,GameMode,ItemStack,EquipmentSlot,EnchantmentTypes,EntityDamageCause,EntitySwingSource} from '@minecraft/server';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
const wait=n=>new Promise(done=>system.runTimeout(done,n)),checks=[];
const check=(name,ok,detail)=>{checks.push({name,passed:!!ok,detail});console.warn('[MENU_STEP] '+name+' '+JSON.stringify(detail));if(!ok)console.warn('[MEASURE_MISMATCH] '+name)};
system.runTimeout(async()=>{
 const d=world.getDimension('overworld'),pos={x:10000,y:200,z:10000};
 let p,m;
 try{
  d.runCommand('tickingarea add circle 10000 202 10000 2 suit_test true');
  d.runCommand('difficulty normal');await wait(35);
  d.runCommand('fill 9980 199 9980 10020 199 10020 stone');
  p=spawnSimulatedPlayer({dimension:d,...pos},'DanielGamerSC',GameMode.Creative);
  p.setDynamicProperty('warland:welcome_hud_107',true);
  p.setDynamicProperty('warland:first_journey_v1','complete');p.setDynamicProperty('warland:lobby_arrived_v1',true);
  await wait(60);
  p.teleport(pos,{dimension:d});p.setGameMode(GameMode.Survival);
  m=d.spawnEntity('warland:candil',{x:10004,y:200,z:10000});
  const events=[],numbers=[];
  world.afterEvents.entityHurt.subscribe(e=>{if(e.hurtEntity.id===p.id)events.push([e.damage,e.damageSource.cause,e.damageSource.damagingEntity?.typeId])});
  m.remove();
  const hp=p.getComponent('health'),equip=p.getComponent('equippable');
  for(const grade of [-1,4]){
   for(const [name,item]of [['Head','helmet'],['Chest','chestplate'],['Legs','leggings'],['Feet','boots']]){
    const stack=new ItemStack('minecraft:netherite_'+item);
    if(grade>0)stack.getComponent('enchantable').addEnchantment({type:EnchantmentTypes.get('protection'),level:grade});
    equip.setEquipment(EquipmentSlot[name],grade<0?undefined:stack);
   }
   await wait(6);
   const samples=[['candil',3],['cascajo',5],['pescador',3],['mordebrote',7],['regente',2],['regente',7],
     ['voltaica',6],['sierpe',7],['astado',6],['astado',3],['quebramareas',5],['quebramareas',7,'lightning']];
   for(const [name,value,cause='entityAttack'] of samples){
    await wait(14);p.teleport(pos,{dimension:d});p.clearVelocity();hp.resetToMaxValue();events.length=0;
    if(grade===4)for(const slot of [EquipmentSlot.Head,EquipmentSlot.Chest,EquipmentSlot.Legs,EquipmentSlot.Feet]){
     const item=equip.getEquipment(slot);
     if(!item?.typeId.startsWith('minecraft:netherite_')||item.getComponent('enchantable').getEnchantment('protection')?.level!==4)throw Error('lost armor during trial');
    }
    m=d.spawnEntity('warland:'+name,{x:10004,y:200,z:10000});
    const ok=caveHit(m,p,value,EntityDamageCause[cause]);
    const actual=20-hp.currentValue;
    await wait(1);
    const rec={name,grade,value,actual,ok,events:events.slice(),effects:p.getEffects().map(e=>[e.typeId,e.amplifier]),tags:p.getTags().filter(t=>t.startsWith('warland_'))};
    numbers.push(rec);
    check((grade<0?'bare ':'prot4 ')+name+' '+cause,ok&&Math.abs(actual-value)<.005&&events.length===1&&events[0][1]===cause&&events[0][2]==='warland:'+name,rec);
    if(m?.isValid)m.remove();
   }
  }
  // Interleave real, single-contact measurements to expose resets on mixed sets.
  for(const chest of ['warland:team_jersey_red','warland:coraza_raiz','warland_meteor:geode_chestplate','warland:peto_del_osario']){
   const results=[];
   for(const mixed of [false,true]){
    for(const [name,item] of [['Head','helmet'],['Legs','leggings'],['Feet','boots']]){
     const other=new ItemStack('minecraft:netherite_'+item);
     other.getComponent('enchantable').addEnchantment({type:EnchantmentTypes.get('protection'),level:4});
     equip.setEquipment(EquipmentSlot[name],mixed?other:undefined);
    }
    const special=new ItemStack(chest);
    if(chest==='warland:coraza_raiz')special.getComponent('enchantable').addEnchantment({type:EnchantmentTypes.get('protection'),level:4});
    equip.setEquipment(EquipmentSlot.Chest,special);
    await wait(14);hp.resetToMaxValue();p.teleport(pos,{dimension:d});p.clearVelocity();events.length=0;
    m=d.spawnEntity('warland:candil',{x:10004,y:200,z:10000});
    const ok=caveHit(m,p,7),loss=20-hp.currentValue;await wait(1);
    check('one hit '+chest+' '+mixed,ok&&events.length===1&&loss>0,[loss,events.length]);
    results.push(loss);if(m.isValid)m.remove();
   }
   check('mixture '+chest,Math.abs(results[1]-results[0])<.005,results);
  }
  for(const [name,item]of [['Head','helmet'],['Chest','chestplate'],['Legs','leggings'],['Feet','boots']]){
   const stack=new ItemStack('minecraft:netherite_'+item);
   stack.getComponent('enchantable').addEnchantment({type:EnchantmentTypes.get('protection'),level:4});
   equip.setEquipment(EquipmentSlot[name],stack);
  }
  await wait(14);hp.resetToMaxValue();events.length=0;
  m=d.spawnEntity('warland:candil',{x:10004,y:200,z:10000});
  p.applyDamage(7,{damagingEntity:m,cause:EntityDamageCause.entityAttack});
  check('ordinary hit remains mitigated outside caveHit',20-hp.currentValue<1&&20-hp.currentValue>0,20-hp.currentValue);
  await wait(14);hp.resetToMaxValue();p.addEffect('resistance',60,{amplifier:0,showParticles:false});await wait(2);
  caveHit(m,p,7);check('resistance is preserved',20-hp.currentValue>0&&20-hp.currentValue<6,20-hp.currentValue);
  await wait(5);
  console.warn('[MENU_RESULT] '+JSON.stringify({passed:checks.every(c=>c.passed),checks}));
 }catch(e){console.warn('[MENU_RESULT] '+JSON.stringify({passed:false,error:String(e),stack:e.stack,checks}));}
 finally{try{p?.disconnect();m?.remove();d.runCommand('tickingarea remove suit_test')}catch{}}
},100);
