import {world,system,ItemStack,GameMode,EntityDamageCause,EnchantmentTypes} from '@minecraft/server';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {infuse,mend,pieces} from './components/warland_bp/root-forge.js';
import {metals,armourMetals} from './components/warland_bp/forge-metals.js';
import {awardForge,claimForge} from './components/warland_dark_bp/forge-drops.js';
import {summonSmith} from './components/warland_dark_bp/fundidor.js';
const wait=t=>new Promise(resolve=>system.runTimeout(resolve,t)),checks=[];
function check(name,ok,detail){checks.push({name,passed:!!ok,detail});console.warn('[MENU_STEP] '+name+' '+!!ok);if(!ok)throw Error(name+' '+JSON.stringify(detail))}
const sig=i=>JSON.stringify([i.typeId,i.nameTag,i.getLore(),i.getComponent('durability').damage,i.getComponent('enchantable').getEnchantments().map(e=>[e.type.id,e.level]).sort()]);
system.runTimeout(async()=>{
 const home=world.getDimension('overworld'),d=world.getDimension('nether');
 let p;
 try{
  home.runCommand('difficulty normal');
  for(const [dim,key] of [[home,'h'],[d,'n']])dim.runCommand('tickingarea add circle 6200 82 6200 1 forge118'+key+' true');
  await wait(50);
  for(const dim of [home,d]){
   dim.runCommand('fill 6190 81 6190 6210 81 6210 basalt');
   dim.runCommand('fill 6190 82 6190 6210 90 6210 air');
  }
  p=spawnSimulatedPlayer({dimension:home,x:6200.5,y:82,z:6200.5},'Herreria118',GameMode.Survival);
  p.setDynamicProperty('warland:welcome_hud_107',true);
  p.setDynamicProperty('warland:first_journey_v1','complete');p.setDynamicProperty('warland:lobby_arrived_v1',true);
  await wait(38);
  const equip=p.getComponent('equippable'),bag=p.getComponent('inventory').container;
  const count=id=>Array.from({length:bag.size},(_,i)=>bag.getItem(i)).reduce((n,t)=>t?.typeId===id?n+t.amount:n,0);
  p.selectedSlotIndex=2;
  const furnaces=[];
  for(const [j,m]of armourMetals.entries()){
   const x=6194+j;
   home.runCommand('setblock '+x+' 82 6194 blast_furnace');
   const smelt=home.getBlock({x,y:82,z:6194}).getComponent('inventory').container;
   smelt.setItem(0,new ItemStack('warland:'+['brasa_en_bruto','fulgor_crudo','nacar_cuarzo'][j]));smelt.setItem(1,new ItemStack('minecraft:coal'));
   furnaces.push([m,smelt]);
   const block=home.getBlock({x,y:82,z:6195});block.setType('warland:'+m.block);
   check(m.id+' compact block',block.getItemStack(1)?.typeId==='warland:'+m.block);
   home.runCommand('setblock '+x+' 82 6195 air destroy');
  }
  home.runCommand('setblock 6198 82 6195 warland:nacar_cuarzo');
  home.runCommand('setblock 6198 82 6195 air destroy');
  await wait(6);
  const dropped=home.getEntities({type:'minecraft:item',location:{x:6196,y:82,z:6195},maxDistance:5}).map(e=>e.getComponent('item').itemStack.typeId);
  for(const k of ['nacar_cuarzo',...armourMetals.map(m=>m.block)])check(k+' self drop',dropped.includes('warland:'+k),dropped);
  for(const m of [...armourMetals,{id:'raiz',head:'capucha',material:'ambar_ancestral'}]){
   const mat='warland:'+m.material,ordinary=metals.find(row=>row.id===m.id);
   bag.setItem(2,new ItemStack(mat,6));
   for(const part of pieces){
    const [slot,vanilla,kind]=part,old=new ItemStack('minecraft:netherite_'+vanilla);
    old.nameTag='Taller';old.setLore(['Luna']);old.getComponent('durability').damage=17;
    old.getComponent('enchantable').addEnchantment({type:EnchantmentTypes.get('protection'),level:4});
    equip.setEquipment(slot,old);const signature=sig(equip.getEquipment(slot));
    const name='warland:'+(kind==='capucha'?m.head:kind)+'_'+m.id;
    if(ordinary){
     const left=bag.getItem(2);bag.setItem(2,new ItemStack('warland:'+ordinary.material,6));
     check('exclude old '+name,!infuse(p,part,signature,8,'warland:'+ordinary.material));bag.setItem(2,left);
    }
    check('day 7 '+name,!infuse(p,part,signature,7,mat));
    check('forge '+name,infuse(p,part,signature,8,mat));
    const after=equip.getEquipment(slot);
    check('preserve '+name,after.typeId===name&&after.nameTag==='Taller'&&after.getLore()[0]==='Luna'&&after.getComponent('durability').damage===17&&after.getComponent('enchantable').getEnchantments()[0].level===4);
   }
   check('cost six '+m.id,bag.getItem(2)===undefined);
   const part=pieces[1],read=()=>equip.getEquipment(part[0]);
   bag.setItem(2,new ItemStack('warland:remache_asta',3));
   check(m.id+' stale',!mend(p,part,'stale',8));
   const done=mend(p,part,sig(read()),8);
   const repaired=read();
   check(m.id+' repair',done===!!ordinary&&bag.getItem(2).amount===(ordinary?2:3)&&repaired.getComponent('durability').damage===(ordinary?0:17)&&repaired.getComponent('enchantable').getEnchantments()[0].level===4);
   check(m.id+' no waste',!mend(p,part,sig(read()),8));
  }
  for(let i=0;i<80&&furnaces.some(([,f])=>!f.getItem(2));i++)await wait(2);
  for(const [m,f]of furnaces)check('smelts '+m.bar,f.getItem(2)?.typeId==='warland:'+m.bar,f.getItem(2)?.typeId);
  for(let i=0;i<bag.size;i++)if(!bag.getItem(i))bag.setItem(i,new ItemStack('minecraft:basalt',64));
  awardForge(p,'regente');awardForge(p,'regente');
  check('full inventory holds both',!!p.getDynamicProperty('warland:forja_pendiente')&&!count('warland:ala_nacar'));
  bag.setItem(2);claimForge(p);claimForge(p);claimForge(p);
  check('claim exactly twice',!p.getDynamicProperty('warland:forja_pendiente')&&count('warland:ala_nacar')===2);
  bag.setItem(3);bag.setItem(2,new ItemStack('warland:brasa_en_bruto'));
  const at={x:6200,y:81,z:6200};
  p.isSneaking=true;check('not overworld',!summonSmith(p,at));
  p.teleport({x:6200.5,y:82,z:6204.5},{dimension:d});await wait(30);p.isSneaking=true;
  check('not basalt',!summonSmith(p,at));d.runCommand('setblock 6200 81 6200 magma');
  d.runCommand('setblock 6200 84 6200 basalt');check('clearance',!summonSmith(p,at));d.runCommand('setblock 6200 84 6200 air');
  check('summoned',summonSmith(p,at)&&bag.getItem(2)?.typeId==='warland:brasa_en_bruto',{sneak:p.isSneaking,position:p.location,game:p.getGameMode(),type:d.getBlock(at).typeId});
  check('no duplicate',!summonSmith(p,at));p.isSneaking=false;
  const m=d.getEntities({type:'warland:fundidor',location:p.location,maxDistance:9})[0];
  const poses=new Set();let hits=0,move=0;
  world.afterEvents.entityHurt.subscribe(e=>{if(e.damageSource?.damagingEntity?.typeId==='warland:fundidor')hits++});
  for(let i=0;i<100;i++){
   p.getComponent('health').resetToMaxValue();p.extinguishFire();
   poses.add(m.getProperty('warland:martillo'));move=Math.max(move,Math.hypot(m.location.x-6200.5,m.location.z-6200.5));
   if(poses.size===4&&hits>=2&&move>.45)break;
   await wait(2);
  }
  check('Fundidor walks, slams and sweeps',poses.size===4&&hits>=2&&move>.45,{poses:[...poses],move,hits,player:p.location,boss:m.location,ground:m.isOnGround});
  m.applyDamage(400,{damagingEntity:p,cause:EntityDamageCause.entityAttack});await wait(10);
  check('heart for participant',count('warland:corazon_fragua')===1);
  console.warn('[MENU_RESULT] '+JSON.stringify({passed:true,checks,visualVerified:false}));
 }catch(e){console.warn('[MENU_RESULT] '+JSON.stringify({passed:false,error:String(e),stack:e.stack,checks}));}
 finally{try{p?.disconnect()}catch{}for(const [dim,k]of [[home,'h'],[d,'n']])try{dim.runCommand('tickingarea remove forge118'+k)}catch{}}
},120);
