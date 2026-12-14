// WARLAND_POWERS_PROBE=1 only in the disposable Bedrock lab.
import {world,system,ItemStack,GameMode,EquipmentSlot} from '@minecraft/server';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {forgePowers,labTeams} from './components/warland_bp/main.js';
import {wornSuit} from './components/warland_bp/forge-powers.js';
import {reconcileNightVision,clearSightActive} from './components/warland_dark_bp/umbral-clear-sight.js';
import {combatVisualDebug} from './components/warland_bp/java-combat-visuals.js';
const wait=t=>new Promise(r=>system.runTimeout(r,t));
const checks=[],players=[],values={};
function check(name,value){checks.push({name,passed:!!value});}
const hp=p=>p.getComponent('minecraft:health');
const put=(p,x,z)=>{p.teleport({x:10000.5+x,z:10000.5+z,y:151});p.clearVelocity();hp(p).resetToMaxValue();};
const eq=p=>p.getComponent('minecraft:equippable');
const equip=(p,set)=>{
 const head={raiz:'capucha',eco:'yelmo',brasa:'casco',corona:'diadema'}[set];
 for(const [slot,name] of [['Feet','botas'],['Chest','coraza'],['Legs','grebas'],['Head',head]])
  eq(p).setEquipment(slot,set?new ItemStack('warland:'+name+'_'+set):undefined);
};
system.runTimeout(async()=>{
 const d=world.getDimension('overworld'),dark=world.getDimension('the_end');
 let team;
 try{
  d.runCommand('difficulty normal');d.runCommand('weather clear');d.runCommand('gamerule doweathercycle false');
  d.runCommand('gamerule domobspawning false');
  d.runCommand('tickingarea add circle 10000 151 10000 2 power_pad true');await wait(30);
  d.runCommand('fill 9984 150 9984 10016 150 10016 stone');
  d.runCommand('fill 9984 151 9984 10016 158 10016 air');
  for(const [i,name] of ['Forge Alpha','Forge Beta','Forge Gamma'].entries()){
   const p=spawnSimulatedPlayer({dimension:d,x:9999.5+3*i,y:151,z:10000.5},name,GameMode.Survival);
   players.push(p);p.setDynamicProperty('warland:first_journey_v1','complete');p.setDynamicProperty('warland:lobby_arrived_v1',true);
  }
  await wait(30);
  const [a,b,c]=players;
  for(const p of players){p.setGameMode(GameMode.Survival);equip(p);p.getComponent('minecraft:inventory').container.clearAll();}
  put(a,0,0);put(b,2,0);put(c,4,0);
  for(const set of ['raiz','brasa','eco','corona']){
   equip(a,set);await wait(6);
   check(set+' full',wornSuit(a)===set);
   for(const slot of ['Head','Chest','Legs','Feet']){
    const piece=eq(a).getEquipment(slot);eq(a).setEquipment(slot);
    check(set+' missing '+slot,!wornSuit(a));eq(a).setEquipment(slot,piece);
   }
  }
  equip(a,'raiz');await wait(6);
  check('roots no silence',a.getProperty('warland:echo_worn')===false);
  let amount;
  world.afterEvents.entityHurt.subscribe(e=>{if(e.hurtEntity.id===a.id)amount=e.damage;});
  const receive=async(cause,attacker)=>{
   await wait(14);hp(a).resetToMaxValue();amount=undefined;
   a.applyDamage(4,{cause,damagingEntity:attacker});await wait(1);return amount;
  };
  values.fall=await receive('fall');check('fall 25%',Math.abs(values.fall-3)<.03);
  for(let i=0;i<3;i++){put(a,0,0);put(c,2,0);await receive('entityAttack',c);}
  check('third hit roots',!!c.getEffect('slowness'));
  check('no recovery',!a.getEffect('regeneration')&&hp(a).currentValue<20);
  equip(a,'brasa');
  values.fire=await receive('fire');values.lava=await receive('lava');
  eq(a).setEquipment('Head',new ItemStack('warland:yelmo_eco'));
  values.firePlain=await receive('fire');values.lavaPlain=await receive('lava');
  check('fire 60%',Math.abs(values.fire/values.firePlain-.4)<.04);
  check('lava 30%',Math.abs(values.lava/values.lavaPlain-.7)<.04);
  equip(a,'brasa');a.selectedSlotIndex=1;
  const weapon=id=>a.getComponent('minecraft:inventory').container.setItem(1,new ItemStack(id));
  weapon('minecraft:diamond_sword');await wait(22);
  const strike=async()=>{
   put(a,0,0);put(c,2,0);put(b,9,4);
   a.setRotation({x:0,y:-90});a.attackEntity(c);await wait(3);
  };
  values.heat=[];
  for(let i=0;i<6;i++){await strike();values.heat.push(a.getProperty('warland:brasa_heat'));
   if(i===5)values.fireState=[c.getComponent('minecraft:onfire')?.onFireTicksRemaining,c.isOnFire,c.getEffects().map(e=>e.typeId),c.location,a.location,c.getComponents().map(c=>c.typeId).filter(id=>/fire/.test(id))];
   await wait(15);}
  check('five stages then discharge',values.heat.join()==='1,2,3,4,5,0');
  check('burst burns victim',values.fireState[0]>=55&&values.fireState[0]<=60&&!!c.getComponent('minecraft:onfire'));values.burn=[c.getComponent('minecraft:onfire')?.onFireTicksRemaining,c.getComponent('minecraft:health')?.currentValue,c.extinguishFire()];
  check('floor intact',d.getBlock({x:10002,y:150,z:10000}).typeId==='minecraft:stone');
  check('real cooldown',a.getDynamicProperty('warland:cd_brasa')>world.getAbsoluteTime());
  for(const id of ['shadow_daggers','chitin_staff','telluric_hammer','void_scythe','astral_spear']){
   weapon('warland_meteor:'+id);await wait(26);await strike();
   values[id]=[hp(c).currentValue,combatVisualDebug().find(m=>m.id===a.id)?.packet];
   check(id+' hits',hp(c).currentValue<20);
   check(id+' meter',/^WL_ATK\|\d+/.test(values[id][1]??''));
  }
  a.getComponent('minecraft:inventory').container.clearAll();
  equip(a,'corona');put(a,0,0);put(b,6,0);put(c,10,2);await wait(10);
  const ids=[a,b].map(p=>p.getDynamicProperty('warland:player_id'));
  check('team members',ids[0]&&ids[1]&&ids[0]!==ids[1]);
  team={id:'probe',name:'Probe',members:ids,leader:ids[0],claims:[]};labTeams.push(team);
  const mob=d.spawnEntity('minecraft:husk',{x:10004,y:151,z:10003});
  mob.addEffect('slowness',150,{amplifier:10});
  const hurt=(p)=>{const n=hp(p).currentValue;p.applyDamage(4,{cause:'entityAttack',damagingEntity:mob});return n-hp(p).currentValue;};
  values.ally=hurt(b);values.other=hurt(c);
  check('team mitigation',Math.abs(values.ally/values.other-.9)<.025);
  check('first tap',!forgePowers.crownTap(a));await wait(3);
  check('second tap',forgePowers.crownTap(a));await wait(1);
  check('speed nearby ally',!!b.getEffect('speed')&&!c.getEffect('speed'));
  check('repulse',Math.hypot(mob.getVelocity().x,mob.getVelocity().z)>.05);
  check('no repeat',!forgePowers.crownTap(a));mob.remove();
  labTeams.splice(labTeams.indexOf(team),1);team=undefined;
  equip(a,'eco');put(a,-3,0);put(b,12,8);put(c,12,12);await wait(20);
  check('only wearer silent',a.getProperty('warland:echo_worn')===true&&!b.getProperty('warland:echo_worn'));
  const sensor=d.getBlock({x:10000,y:151,z:10000});sensor.setType('minecraft:sculk_sensor');await wait(50);
  const walk=async p=>{
   const readings=[];
   p.moveToLocation({x:9998.5,y:151,z:10004.5},{speed:1});
   for(let i=0;i<30;i++){await wait(1);readings.push(sensor.getRedstonePower()??0);}
   p.stopMoving();return [Math.max(...readings),p.location.z];
  };
  values.quiet=await walk(a);await wait(55);put(b,-3,0);await wait(50);values.normal=await walk(b);
  check('sensor quiet wearer',values.quiet[0]===0&&values.quiet[1]>10002);
  check('sensor hears second player',values.normal[0]>0);
  sensor.setType('minecraft:air');
  put(b,12,10);put(a,-3,0);await wait(6);
  d.runCommand('gamerule domobspawning true');
  d.runCommand('setblock 10000 150 10000 sculk_shrieker ["can_summon"=true]');
  const shr=d.getBlock({x:10000,y:150,z:10000});
  const across=async p=>{
   p.teleport({x:10000.5,y:152.5,z:10000.5});p.clearVelocity();
   let active=false,armed=false;
   for(let i=0;i<26;i++){
    await wait(1);
    if(shr.permutation.getState('active')){
     active=true;
     if(shr.permutation.getState('can_summon'))armed=true;
    }
   }
   return {active,armed,ground:p.isOnGround,summon:shr.permutation.getState('can_summon')};
  };
  values.shriekerEco=await across(a);put(a,-6,0);
  check('direct contact damped',!values.shriekerEco.armed&&!values.shriekerEco.summon&&values.shriekerEco.ground);
  await wait(90);
  check('unarmed step no darkness',!a.getEffect('darkness'));
  check('same shrieker ready for others',shr.permutation.getState('can_summon')&&!shr.permutation.getState('active'));
  put(b,-3,0);await wait(12);values.shriekerOther=await across(b);
  check('ordinary landing armed',values.shriekerOther.armed&&values.shriekerOther.summon);
  await wait(80);
  check('ordinary landing warns',!!b.getEffect('darkness'));
  d.runCommand('gamerule domobspawning false');
  shr.setType('minecraft:stone');
  dark.runCommand('tickingarea add circle 8 86 8 3 wl_eco_sight true');await wait(26);
  a.teleport({x:8.5,y:114,z:8.5},{dimension:dark});await wait(12);
  reconcileNightVision(a);await wait(1);
  check('Umbral sight no potion',a.dimension.id==='minecraft:the_end'&&clearSightActive(a)&&a.getEffect('night_vision')&&!a.getEffect('blindness'));
  eq(a).setEquipment('Legs');await wait(8);reconcileNightVision(a);await wait(2);
  values.afterSight=[a.getProperty('warland:echo_worn'),clearSightActive(a),a.dimension.id,a.location,a.getEffects().map(e=>[e.typeId,e.duration]),a.getGameMode(),a.getDynamicProperty('warland:clear_sight_until'),a.getDynamicProperty('warland:clear_sight_native_until'),a.getDynamicProperty('warland:ambient_blind_until'),world.getAbsoluteTime()];
  check('fog without permanent blindness on unequip',!clearSightActive(a)&&!a.getEffect('night_vision')&&!a.getEffect('blindness')&&!a.getProperty('warland:echo_worn'));
  console.warn('[MENU_RESULT] '+JSON.stringify({passed:checks.every(c=>c.passed),checks,values}));
 }catch(e){console.warn('[MENU_RESULT] '+JSON.stringify({passed:false,error:String(e)+' '+e.stack,checks,values}));}
 finally{
  try{dark.runCommand('tickingarea remove wl_eco_sight');}catch{}
  if(team&&labTeams.includes(team))labTeams.splice(labTeams.indexOf(team),1);
  for(const p of players)try{p.disconnect()}catch{}
  try{d.runCommand('tickingarea remove power_pad');}catch{}
 }
},130);
