// Disposable dedicated server. Each row measures actual health lost between two survival players.
import {world,system,EquipmentSlot,ItemStack,GameMode,BlockVolume,EntityDamageCause,EnchantmentTypes} from '@minecraft/server';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {ColossusAbilities} from './bedrock/ColossusAbilities.js';
import {abilityTiming,offset} from './core/ColossusAbilities.js';
const wait=n=>new Promise(resolve=>system.runTimeout(resolve,n));
const parts=['helmet','chestplate','leggings','boots'];
const slots=[EquipmentSlot.Head,EquipmentSlot.Chest,EquipmentSlot.Legs,EquipmentSlot.Feet];
function armor(p,material,enchanted=false){
 const eq=p.getComponent('equippable');
 for(const [i,part] of parts.entries()){
  const item=material?new ItemStack((material==='netherite'?'minecraft:':'warland_meteor:')+material+'_'+part):undefined;
  if(item&&enchanted)item.getComponent('enchantable').addEnchantment({type:EnchantmentTypes.get('protection'),level:4});
  eq.setEquipment(slots[i],item);
 }
}
async function run(){
 const d=world.getDimension('overworld'),pos={x:330.5,y:221,z:330.5},foe={...pos,z:332.5};
 await world.tickingAreaManager.createTickingArea('balance',{dimension:d,from:{x:320,y:218,z:320},to:{x:345,y:230,z:345}});
 d.fillBlocks(new BlockVolume({x:323,y:220,z:323},{x:338,y:220,z:338}),'stone');
 d.runCommand('gamerule naturalregeneration false');
 const a=spawnSimulatedPlayer({...pos,dimension:d},'Rojo',GameMode.Survival);
 const b=spawnSimulatedPlayer({...foe,dimension:d},'Azul',GameMode.Survival);
 const rows=[];
 const c=spawnSimulatedPlayer({x:325,y:221,z:326,dimension:d},'Verde',GameMode.Survival);
 const other={x:331.4,y:221,z:332.3};
 const health=b.getComponent('health'),bag=a.getComponent('inventory').container;
 async function hit(attack){
  a.teleport(pos,{rotation:{x:0,y:0}});b.teleport(foe);a.clearVelocity();b.clearVelocity();
  await wait(15);health.setCurrentValue(20);attack();await wait(2);
  return Math.round((20-health.currentValue)*1000)/1000;
 }
 for(const [target,enchanted] of [[undefined,false],['netherite',false],['geode',false],['chitin',false],['chitin',true]]){
  armor(b,target,enchanted);armor(c,target,enchanted);armor(a,undefined);
  bag.setItem(0,new ItemStack('minecraft:netherite_sword'));a.selectedSlotIndex=0;
  const sword=await hit(()=>a.attackEntity(b));await wait(5);
  const knock=Number((b.location.z-foe.z).toFixed(3));bag.setItem(0,undefined);
  const basic=await hit(()=>a.attackEntity(b));
  armor(a,'geode');a.isSneaking=false;a.setDynamicProperty('warland_venue:geode_finisher',undefined);
  const combo=[];
  for(let i=0;i<3;i++){
   c.teleport(other);c.clearVelocity();c.getComponent('health').setCurrentValue(20);
   combo.push(await hit(()=>a.attackEntity(b)));
  }
  const wave=Number((20-c.getComponent('health').currentValue).toFixed(3));
  c.teleport({x:324,y:221,z:324});
  const burn=await hit(()=>b.applyDamage(4,{cause:EntityDamageCause.fireTick}));
  const fire=await hit(()=>b.applyDamage(4,{cause:EntityDamageCause.fire}));
  const lava=await hit(()=>b.applyDamage(4,{cause:EntityDamageCause.lava}));
  const row={target:target??'ninguna',enchanted,armor:b.getComponent('equippable').totalArmor,sword,basic,combo,wave,burn,fire,lava,knock};
  rows.push(row);console.warn('[Colosos] PVP '+JSON.stringify(row));
 }
 const check=(ok,label)=>{if(!ok)throw Error(label);};
 armor(a,undefined);a.selectedSlotIndex=0;
 for(const sharpness of [0,5]){
  armor(b,'netherite',true);
  const losses=[];
  for(const id of ['minecraft:netherite_sword','warland_meteor:chitin_staff','warland_meteor:telluric_hammer']){
   const weapon=new ItemStack(id);
   if(sharpness)weapon.getComponent('enchantable').addEnchantment({type:EnchantmentTypes.get('sharpness'),level:sharpness});
   bag.setItem(0,weapon);losses.push(await hit(()=>a.attackEntity(b)));
  }
  console.warn('[Colosos] ARMAS '+JSON.stringify({sharpness,losses}));
  check(losses[0]>0&&losses[0]<losses[1]&&losses[1]<losses[2],'Ventaja ofensiva con Filo '+sharpness);
 }
 const duel={};
 for(const material of ['netherite','geode','chitin']){
  armor(b,material,true);bag.setItem(0,new ItemStack('minecraft:netherite_sword'));
  const melee=await hit(()=>a.attackEntity(b));
  const arrow=await hit(()=>{
   const entity=d.spawnEntity('minecraft:arrow',{x:pos.x,y:pos.y+1.3,z:pos.z+.55});
   const shot=entity.getComponent('projectile');shot.owner=a;shot.shoot({x:0,y:0,z:1.5});
  });
  duel[material]={melee,arrow};
 }
 console.warn('[Colosos] DUELO '+JSON.stringify(duel));
 check(duel.geode.melee>0&&Math.abs(duel.geode.melee/duel.chitin.melee-.85)<.003&&duel.chitin.melee<duel.netherite.melee,'Geoda cuerpo a cuerpo');
 check(duel.chitin.arrow>0&&Math.abs(duel.chitin.arrow/duel.geode.arrow-.80)<.006&&duel.geode.arrow<duel.netherite.arrow,'Quitina contra flecha del jugador');
 const bossRows=[];
 for(const [material,enchanted,shield=false] of [[undefined,false],['netherite',false],['chitin',false],['chitin',true],['geode',false],['chitin',false,true],['netherite',true],['geode',true],['chitin',true,true]]){
  armor(b,material,enchanted);const results={};
  b.getComponent('equippable').setEquipment(EquipmentSlot.Offhand,shield?new ItemStack('minecraft:shield'):undefined);
  for(const kind of ['latigazo','emboscada','desplome','mortero']){
   const cent=kind==='latigazo'||kind==='emboscada';
   const origin={...pos},heading={dx:1,dz:0},focus=offset(origin,heading,0,2);
   const journey={kind:cent?'astral_centipede':'geode_colossus',...heading,position:origin};
   const mob={dimension:d};const rules=new ColossusAbilities(0,0);const allowed=(_,p)=>p.id===b.id;
   const cast=rules.choose(journey,mob,0,allowed,()=>221,kind,focus);
   b.teleport(cast.marks[0]?.center??focus,{facingLocation:origin});b.clearVelocity();await wait(15);
   b.isSneaking=shield;health.setCurrentValue(20);
   rules.start(cast,0);rules.render(cast,mob,abilityTiming[kind].impact,allowed);await wait(1);
   results[kind]=Number((20-health.currentValue).toFixed(3));
  }
  const row={target:material??'ninguna',enchanted,shield,...results};bossRows.push(row);
  console.warn('[Colosos] JEFE '+JSON.stringify(row));
 }
 const [bare,netherite,geode,chitin,enchanted]=rows;
 check(bare.combo.join(',')==='6,6,7'&&chitin.armor===28&&geode.armor===28,'Armadura o combo sin equipo');
 check(chitin.sword<netherite.sword&&chitin.combo.every((n,i)=>n<netherite.combo[i]&&n>enchanted.combo[i]),'Mitigación de golpes y Protección IV');
 check(chitin.wave<netherite.wave&&enchanted.wave<chitin.wave,'Mitigación del cono');
 check(geode.knock<chitin.knock&&Math.abs(chitin.burn-geode.burn*.65)<.001&&Math.abs(chitin.fire-geode.fire*.65)<.001&&chitin.lava===geode.lava,'Especialización de los dos conjuntos');
 const loadout=(target,enchanted=false,shield=false)=>bossRows.find(row=>
  row.target===target&&row.enchanted===enchanted&&row.shield===shield);
 for(const kind of ['latigazo','emboscada','desplome','mortero']){
  const unarmored=loadout('ninguna')[kind];
  check(unarmored===abilityTiming[kind].damage&&unarmored<20,'Impacto sin armadura '+kind);
  for(const target of ['netherite','geode','chitin']){
   const armored=loadout(target)[kind],protectedHit=loadout(target,true)[kind];
   check(protectedHit>=6&&protectedHit<=8,'Impacto con Protección IV '+target+' '+kind+' '+protectedHit);
   check(protectedHit<armored&&armored<unarmored,'Progresión de defensas '+target+' '+kind);
  }
  for(const enchanted of [false,true]){
   const protectedHit=loadout('chitin',enchanted)[kind],shielded=loadout('chitin',enchanted,true)[kind];
   check(loadout('geode',enchanted)[kind]===protectedHit,'Misma protección en Geoda y Quitina '+kind);
   if(kind==='latigazo'||kind==='mortero')check(shielded>0&&shielded<protectedHit,'Escudo frontal '+kind);
  }
 }
 console.warn('[Colosos] BALANCE_PASS');
}
system.afterEvents.scriptEventReceive.subscribe(e=>{if(e.id==='probe:balance')void run().catch(err=>console.error('[Colosos] FAIL '+err+' '+err.stack));});
