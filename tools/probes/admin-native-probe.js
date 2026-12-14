import {protectedMeal,mealOverGround} from './components/warland_bp/protected-food.js';
// Disposable simulated players only. No commands run against an actual profile.
import {strikeWithSpecial} from './components/warland_apagavelas_bp/main.js';
import {chooseHabitatMob} from './components/warland_dark_bp/main.js';
import {world,system,GameMode,EquipmentSlot,ItemStack,CommandPermissionLevel} from '@minecraft/server';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {ActionFormData} from '@minecraft/server-ui';
import {owner,operator,setOperator,listOperators,applyOperator} from './components/warland_bp/operators.js';
import {roster,inventorySnapshot,inspectPlayer,itemIcon} from './components/warland_bp/admin-inspector.js';
import {canEditLobby} from './components/warland_bp/lobby-protection.js';
import {timelineAdmin} from './components/warland_lobby_bp/lobby-timeline-policy.js';
const wait=n=>new Promise(resolve=>system.runTimeout(resolve,n));
system.runTimeout(async()=>{
 const checks=[],players=[],d=world.getDimension('overworld');
 const check=(name,v)=>{checks.push({name,passed:!!v});if(!v)throw Error(name)};
 const deny=(name,op)=>{let error=false;try{op()}catch{error=true}check(name,error)};
 const original=ActionFormData.prototype.show;
 try{
  d.runCommand('tickingarea add circle 10000 151 10000 1 wl_admin true');await wait(25);
  d.runCommand('fill 9995 150 9995 10005 150 10005 stone');
  for(const name of ['DanielGamerSC','Hatsudemiku','Admin Test','Beta Test']){
   const p=spawnSimulatedPlayer({dimension:d,x:9997.5+players.length,y:151,z:10000.5},name,GameMode.Survival);
   players.push(p);p.setDynamicProperty('warland:first_journey_v1','complete');p.setDynamicProperty('warland:lobby_arrived_v1',true);
  }
  await wait(20);
  const [a,b,op,target]=players;
  check('two owners',owner(a)&&owner(b)&&!owner(op)&&!owner(target));
  deny('no initial access',()=>inventorySnapshot(op,target,true));
  deny('owners protected',()=>setOperator(a,b.id,b.name,false));
  deny('unprivileged grant',()=>setOperator(op,target.id,target.name,true));
  setOperator(a,op.id,op.name,true);await wait(2);
  check('delegated level',operator(op)&&op.commandPermissionLevel===CommandPermissionLevel.GameDirectors);
  check('shared list',listOperators(b).some(r=>r.id===op.id));
  check('lobby access',canEditLobby(op)&&timelineAdmin(op,world));
  deny('no re-delegation',()=>setOperator(op,target.id,target.name,true));
  deny('no OP roster',()=>roster(op,'operators',()=>{}));
  check('all four connected',roster(op,'inventories',()=>{}).rows.length===5);
  for(const kind of ['bread','cooked_beef','golden_apple','baked_potato','milk_bucket','mushroom_stew']){
   check('food '+kind,protectedMeal(new ItemStack('minecraft:'+kind)));
  }
  for(const kind of ['chorus_fruit','water_bucket','stone','ender_pearl']){
   check('restricted '+kind,!protectedMeal(new ItemStack('minecraft:'+kind)));
  }
  const snack=new ItemStack('minecraft:bread');
  check('terrain only',mealOverGround({itemStack:snack,block:{typeId:'minecraft:stone'}})&&!mealOverGround({itemStack:snack,block:{typeId:'minecraft:chest'}}));
  const inv=target.getComponent('minecraft:inventory').container,box=target.getComponent('minecraft:ender_inventory').container;
  const equip=target.getComponent('minecraft:equippable');
  const axe=new ItemStack('minecraft:diamond_axe');axe.nameTag='Prueba';axe.setLore(['Leyenda']);
  inv.setItem(9,axe);inv.setItem(35,new ItemStack('minecraft:bread',10));inv.setItem(7,new ItemStack('minecraft:gold_ingot',15));
  box.setItem(0,new ItemStack('minecraft:diamond',12));box.setItem(26,new ItemStack('warland:administracion'));
  equip.setEquipment(EquipmentSlot.Head,new ItemStack('minecraft:iron_helmet'));
  equip.setEquipment(EquipmentSlot.Offhand,new ItemStack('minecraft:totem_of_undying'));
  const gear=inventorySnapshot(op,target,false),ender=inventorySnapshot(op,target,true);
  check('27 + 9 + 6',gear.length===42);check('all Ender slots',ender.length===27);
  check('real items and amounts',gear[0].item.nameTag==='Prueba'&&gear[26].item.amount===10&&gear[34].item.amount===15);
  check('armor + offhand',gear[36].item.typeId==='minecraft:iron_helmet'&&gear[40].item.typeId==='minecraft:totem_of_undying');
  check('Ender edges',ender[0].item.amount===12&&ender[26].icon==='textures/ui/bitacora/stick');
  check('textures',gear[0].icon==='textures/items/diamond_axe'&&ender[0].icon==='textures/items/diamond');
  const picks=[0,44,0,42,44,0,42,43,44,42];
  ActionFormData.prototype.show=async()=>{if(!picks.length)throw Error('unexpected form');return {selection:picks.shift(),canceled:false}};
  await inspectPlayer(op,target.id);
  check('details switch refresh return',!picks.length);
  check('intact after reading',box.getItem(0).amount===12&&box.getItem(26).typeId==='warland:administracion'&&inv.getItem(9).getLore()[0]==='Leyenda'&&inv.getItem(35).amount===10);
  const dest=op.getComponent('minecraft:inventory').container;
  for(const i of [11,12,13,14])dest.setItem(i,undefined);
  picks.push(0,2,44,0,3,44,36,4,40,5,42);
  await inspectPlayer(op,target.id);
  check('move backpack with metadata',!inv.getItem(9)&&dest.getItem(11)?.nameTag==='Prueba'&&dest.getItem(11)?.getLore()[0]==='Leyenda');
  check('move ender stack',!box.getItem(0)&&dest.getItem(12)?.amount===12);
  check('move helmet',!equip.getEquipment(EquipmentSlot.Head)&&dest.getItem(13)?.typeId==='minecraft:iron_helmet');
  check('move offhand',!equip.getEquipment(EquipmentSlot.Offhand)&&dest.getItem(14)?.typeId==='minecraft:totem_of_undying');
  let stale=false;
  dest.setItem(15,undefined);
  let step=0;
  ActionFormData.prototype.show=async()=>{
   if(!step++)return {selection:26};
   if(step>2)throw Error('unexpected stale loop');
   inv.setItem(35,new ItemStack('minecraft:apple',2));return {selection:6};
  };
  try{await inspectPlayer(op,target.id)}catch(e){stale=String(e).includes('cambió')}
  check('stale transfer rejected',stale&&!dest.getItem(15)&&inv.getItem(35)?.amount===2);
  // Reproduce an admin inspecting their own character. Capture the exact native
  // button values sent to the UI, while replacing only the client's click.
  const mine=a.getComponent('minecraft:inventory').container;
  const myEnder=a.getComponent('minecraft:ender_inventory').container;
  mine.setItem(35,new ItemStack('minecraft:bread',4));
  myEnder.setItem(26,new ItemStack('minecraft:diamond',9));
  const nativeButton=ActionFormData.prototype.button, seen=[],clicks=[43,44,44,42];
  let rows=[];
  try{
   ActionFormData.prototype.button=function(label,image){
    rows.push({label,image});return nativeButton.call(this,label,image);
   };
   ActionFormData.prototype.show=async()=>{
    seen.push(rows); rows=[];
    if(!clicks.length)throw Error('extra dialog');
    if(seen.length===1)mine.setItem(35,new ItemStack('minecraft:bread',7));
    return {selection:clicks.shift(),canceled:false};
   };
   await inspectPlayer(a,a.id);
  }finally{ActionFormData.prototype.button=nativeButton;}
  check('self 4 sheets and fixed navigation indices',seen.length===4&&seen.every(v=>v.length===45&&v[42].label==='Volver'&&v[43].label==='Actualizar'));
  check('self slots use nine columns',seen[0].slice(0,42).every((q,i)=>q.label.startsWith('§'+i%9+'§r')&&q.image));
  check('self refresh reads changed backpack',seen[0][26].label==='§8§r4'&&seen[1][26].label==='§8§r7');
  check('self Ender independent and blank padding',seen[2][26].label==='§8§r9'&&seen[2][27].label==='§r'&&seen[2][44].label==='Mochila');
  check('self return from Ender',seen[3][44].label==='Ender'&&seen[3][26].label==='§8§r7');
  op.setGameMode(GameMode.Creative);
  ActionFormData.prototype.show=async()=>{setOperator(b,op.id,op.name,false);return {selection:44,canceled:false}};
  let blocked=false;try{await inspectPlayer(op,target.id)}catch{blocked=true}
  check('revocation during form',blocked&&!operator(op)&&!timelineAdmin(op,world));
  check('creative relinquished',op.getGameMode()!==GameMode.Creative);
  check('restored native level',op.commandPermissionLevel===CommandPermissionLevel.Any);
  setOperator(b,op.id,op.name,true);op.commandPermissionLevel=CommandPermissionLevel.Any;applyOperator(op);
  check('grant restored on join',op.commandPermissionLevel===CommandPermissionLevel.GameDirectors);
  setOperator(a,op.id,op.name,false);
  check('both can revoke',!operator(op));
  // This part runs only after the original menu, equipment and role assertions.
  d.runCommand('difficulty normal');d.runCommand('time set midnight');
  d.runCommand('fill 10000 150 10000 10012 150 10012 stone');
  d.runCommand('fill 10000 151 10000 10012 155 10012 air');
  const hp=e=>e.getComponent('minecraft:health').currentValue;
  const at=(x,z)=>({x,y:151,z});
  op.setGameMode(GameMode.Survival);
  op.teleport(at(10004.5,10004.5),{rotation:{x:0,y:0}});
  await wait(3);
  const eq=op.getComponent('minecraft:equippable');
  const wield=id=>eq.setEquipment(EquipmentSlot.Mainhand,new ItemStack(id));
  const hit=(victim,source,cause='entityAttack')=>victim.applyDamage(2,{damagingEntity:source,cause});
  const spectral='warland:espada_espectral_prueba';
  const cow=d.spawnEntity('minecraft:cow',at(10007,10004));
  const life=hp(cow);
  wield('minecraft:iron_sword');hit(cow,op);
  check('other plot protects pets',hp(cow)===life);
  const threat=d.spawnEntity('minecraft:zombie',at(10007,10006));
  const before=hp(op);hit(op,threat);
  check('hostile melee damages player in claim',hp(op)<before);
  const zh=hp(threat);
  wield(spectral);hit(threat,op);
  check('spectral sword cannot hit ordinary mobs',hp(threat)===zh);
  wield('minecraft:iron_sword');hit(threat,op);
  check('visitor can fight hostile mobs in claim',hp(threat)<zh);
  threat.remove();cow.remove();
  for(const id of ['warland:ghost_creeper','minecraft:phantom']){
   await wait(18);
   op.teleport(at(10004.5,10004.5),{rotation:{x:0,y:0}});
   const e=d.spawnEntity(id,{x:10004.5,y:id==='minecraft:phantom'?152.5:151,z:10006.5});
   const h=hp(e);wield('minecraft:iron_sword');hit(e,op);hit(e,op,'magic');
   check('ordinary damage blocked '+id,hp(e)===h);
   wield(spectral);
   op.setRotation({x:id==='minecraft:phantom'?0:23,y:0});
   const result=strikeWithSpecial(op);
   check('spectral ray damages '+id+' '+JSON.stringify(result),result.hit&&hp(e)<h);
   e.remove();
  }
  wield('minecraft:iron_sword');
  await wait(15);
  op.teleport(at(10004.5,10004.5));
  const thermal=d.spawnEntity('warland:thermal_creeper_prototype',at(10008.5,10004.5));
  await wait(3);
  check('thermal permit in plot',world.scoreboard.getObjective('wl_mob_permit').getScore(thermal.id)>=0);
  const h0=hp(op);hit(op,thermal,'entityExplosion');
  check('thermal damage reaches player inside claim',hp(op)<h0);
  thermal.remove();
  await wait(15);
  op.teleport(at(10004.5,10004.5));
  const blast=d.spawnEntity('minecraft:creeper',at(10007.5,10004.5));
  const h1=hp(op),under={x:10007,y:150,z:10004};
  d.createExplosion(blast.location,2,{source:blast,breaksBlocks:true,causesFire:false});
  await wait(2);
  check('native blast spares terrain',d.getBlock(under).typeId==='minecraft:stone');
  check('native blast still hurts player '+h1+' to '+hp(op),hp(op)<h1);
  if(blast.isValid)blast.remove();
  const pool=new Set();
  for(const id of ['watch','silent','sepulcher','ash','roots']){
   const existing=[];
   for(let i=0;i<4;i++)existing.push({typeId:chooseHabitatMob(id,existing,1,()=>.5)});
   for(let i=0;i<100;i++)pool.add(chooseHabitatMob(id,existing,1,()=>i/100));
  }
  check('three regional variants',Array.from(pool).filter(t=>t.endsWith('_creeper')).sort().join(',')==='warland:ghost_creeper,warland:magma_creeper,warland:sculk_creeper');
  console.warn('[ADMIN_RESULT] '+JSON.stringify({passed:true,checks}));
 }catch(e){console.warn('[ADMIN_RESULT] '+JSON.stringify({passed:false,checks,error:String(e),stack:e.stack}));}
 finally{ActionFormData.prototype.show=original;for(const p of players)try{p.disconnect()}catch{}try{d.runCommand('tickingarea remove wl_admin')}catch{}}
},70);
