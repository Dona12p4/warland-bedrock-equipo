// Sólo se importa en la copia desechable de smoke_colossi.py --gear.
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {world,system,ItemStack,EnchantmentTypes,EquipmentSlot,GameMode,BlockVolume,EntityDamageCause} from '@minecraft/server';
import {probeDive} from './bedrock/ColossusGear.js';
import {prepareForgeCandidate,snapshotForgeItem,forgePurchasePort} from './bedrock/Forge.js';
import {FORGE_RECIPES,ASSEMBLY_RECIPES,makeForgePlan,makeAssemblyPlan} from './equipment/ForgePlan.js';
import {FORGE_RECEIPT,applyPurchase,withForgeFuel,recoverPurchase} from './equipment/ForgePurchase.js';
const wait=n=>new Promise(r=>system.runTimeout(r,n));
const check=(ok,label)=>{if(!ok)throw Error(label);};
// Exercise both skills against real species from the feedback, on a one-block sand bank.
async function chitinOnSand(p,d){
 const origin={x:335.5,y:221,z:327.5};
 d.fillBlocks(new BlockVolume({x:332,y:220,z:325},{x:339,y:220,z:333}),'minecraft:sandstone');
 d.fillBlocks(new BlockVolume({x:332,y:221,z:330},{x:339,y:221,z:333}),'minecraft:sand');
 const samples=[
  ['adult','camel',-.35,2.9],['calf','camel',.3,2.7],['sheep','sheep',0,1.9],
  ['saddled','camel',.6,2.7],['named','camel',-.5,2.8],['pet','wolf',-.35,2.2],
  ['grazing','sheep',1.3,1.9],['outside','sheep',4,2],
 ];
 const observed={};
 for(const ability of ['staff','emergence']){
  const fixtures=[];
  let pin;
  try{
   for(const [label,type,dx,dz] of samples){
    const pos={x:origin.x+dx,y:origin.z+dz>=330?222:221,z:origin.z+dz};
    const mob=d.spawnEntity('minecraft:'+type,pos);
    fixtures.push({label,pos,mob});
    if(type==='camel')mob.triggerEvent(label==='calf'?'minecraft:entity_born':'minecraft:spawn_adult');
    if(label==='named')mob.nameTag='Montura de prueba';
    if(label==='saddled')mob.triggerEvent('minecraft:camel_saddled');
    if(label==='pet')check(mob.getComponent('tameable').tame(p),'Domesticar lobo en ensayo');
   }
   // Keep the same coordinates between builds even when the herd flees or mobs bump each other.
   pin=system.runInterval(()=>{for(const {pos,mob} of fixtures)if(mob.isValid){mob.teleport(pos);mob.clearVelocity();}},1);
   await wait(5);
   for(const f of fixtures)f.before=f.mob.getComponent('health').currentValue;
   check(fixtures[0].mob.hasComponent('minecraft:is_tamed')&&fixtures[1].mob.hasComponent('minecraft:is_baby')&&fixtures[3].mob.hasComponent('minecraft:is_saddled'),'Marcadores del camello');
   p.teleport(origin,{rotation:{x:0,y:0}});await wait(3);p.isSneaking=true;
   if(ability==='staff'){
    p.getComponent('inventory').container.setItem(0,new ItemStack('warland_meteor:chitin_staff'));
    p.setDynamicProperty('warland_venue:chitin_jaws',undefined);await wait(2);p.useItemInSlot(0);
    await wait(42);p.stopUsingItem();
   }else{
    p.getComponent('inventory').container.setItem(0,undefined);p.setDynamicProperty('warland_venue:chitin_emerge',undefined);
    await wait(2);probeDive(p);check(!!p.getDynamicProperty('warland_venue:chitin_emerge'),'Inmersión en banco de arena');
    await wait(52);
   }
   observed[ability]=Object.fromEntries(fixtures.map(f=>[f.label,f.before-f.mob.getComponent('health').currentValue]));
  }finally{if(pin!==undefined)system.clearRun(pin);for(const {mob} of fixtures)if(mob.isValid)mob.remove();}
 }
 console.warn('[Colosos] CHITIN_MOBS '+JSON.stringify(observed));
 for(const [ability,damage] of Object.entries(observed))for(const [label,hit] of Object.entries(damage)){
  const expected=['adult','calf','sheep','grazing'].includes(label)?6:0;
  check(hit===expected,ability+' '+label+' dio '+hit+' en vez de '+expected);
 }
}
async function run(){
 const d=world.getDimension('overworld');
 await world.tickingAreaManager.createTickingArea('gear',{dimension:d,from:{x:322,y:218,z:325},to:{x:343,y:226,z:335}});
 await wait(12);
 const position={x:329,y:221,z:330};
 d.fillBlocks(new BlockVolume({x:322,y:220,z:325},{x:343,y:220,z:335}),'minecraft:stone');
 const cart=d.spawnEntity('minecraft:chest_minecart',position);
 const box=cart.getComponent('inventory').container;
 const p=spawnSimulatedPlayer({x:330.5,y:221,z:328.5,dimension:d},'Equipo',GameMode.Survival);
 const slotsByPart={helmet:EquipmentSlot.Head,chestplate:EquipmentSlot.Chest,leggings:EquipmentSlot.Legs,boots:EquipmentSlot.Feet};
 const blessed=spawnSimulatedPlayer({x:326.5,y:221,z:329.5,dimension:d},'Bendicion',GameMode.Survival);
 for(const [part,slot] of Object.entries(slotsByPart))blessed.getComponent('equippable').setEquipment(slot,new ItemStack('warland_meteor:astral_light_'+part));
 const deck=['strength','resistance','absorption','saturation','night_vision','slow_falling'];
 const blessingStart=system.currentTick;
 let purchases=0,equipped=0;
 for(const key of [...Object.keys(FORGE_RECIPES).filter(k=>/^(geode_|chitin_|telluric_|astral_(light|dark)_)/.test(k)),'chitin_staff']){
  box.clearAll();
  const staff=key==='chitin_staff',recipe=staff?ASSEMBLY_RECIPES[key]:FORGE_RECIPES[key];
  const base=new ItemStack(staff?'minecraft:blaze_rod':recipe.baseId,staff?2:1);
  if(!staff){
   base.nameTag='Prueba del herrero';base.getComponent('durability').damage=13;
   base.getComponent('enchantable').addEnchantment({type:EnchantmentTypes.get('unbreaking'),level:3});
   base.getComponent('enchantable').addEnchantment({type:EnchantmentTypes.get(key==='telluric_hammer'?'sharpness':'protection'),level:4});
  }
  const output=staff?new ItemStack(recipe.outputId):prepareForgeCandidate(base,key);
  if(!staff){
   check(output.nameTag===base.nameTag&&output.getComponent('durability').damage===13,key+' nombre/desgaste');
   check(output.getComponent('enchantable').getEnchantments().length===2,key+' encantamientos');
  }
  box.setItem(0,base);box.setItem(1,new ItemStack(staff?recipe.ingredients[1].typeId:recipe.materialId,7));
  box.setItem(2,new ItemStack('minecraft:blaze_powder',2));
  const slots=Array.from({length:36},(_,i)=>i<box.size?snapshotForgeItem(box.getItem(i)):null);
  const id='gear-'+key;output.setDynamicProperty(FORGE_RECEIPT,id);
  const result=snapshotForgeItem(output);
  const plan=withForgeFuel(staff?makeAssemblyPlan(key,slots,result,[3]):makeForgePlan(key,0,slots,result),slots);
  const record={schema:2,id,playerId:cart.id,sample:false,stage:'prepared',applied:0,plan};
  const io=forgePurchasePort(cart,record,box);
  const saved=applyPurchase(record,io);recoverPurchase(saved,io);
  check(box.getItem(0)?.typeId===output.typeId&&!box.getItem(2)&&box.getItem(1).amount===7-(staff?2:recipe.count),'Compra '+key);
  const slot=slotsByPart[key.split('_').at(-1)];
  if(slot){
   const equipment=p.getComponent('equippable');
   equipment.setEquipment(slot,box.getItem(0));check(equipment.getEquipment(slot)?.typeId===output.typeId,'Equipar '+key);equipped++;
  }
  purchases++;
 }
 console.warn('[Colosos] FORGE_PASS '+JSON.stringify({purchases,equipped}));
 const inventory=p.getComponent('inventory').container;
 for(const set of ['geode','chitin','astral_light','astral_dark']){
  const item=new ItemStack('warland_meteor:'+set+'_helmet');
  item.nameTag='Mi casco';item.setLore(['Recuerdo del jugador']);
  item.getComponent('enchantable').addEnchantment({type:EnchantmentTypes.get('protection'),level:4});
  inventory.setItem(12,item);
  await wait(8);
  const described=inventory.getItem(12),lines=described.getRawLore();
  check(lines[0]?.text==='Recuerdo del jugador'&&lines.length===7&&lines.slice(1).every((l,i)=>l.translate==='warland_venue.armor.'+set+'.'+i),'Lore '+set+' '+JSON.stringify(lines));
  check(described.nameTag===item.nameTag&&described.getComponent('enchantable').getEnchantments()[0].level===4,'Datos personales '+set);
  inventory.setItem(13,described);inventory.setItem(12,undefined);await wait(5);
  check(inventory.getItem(13).getRawLore().length===7,'Duplicados '+set);
 }
 console.warn('[Colosos] LORE_PASS descripción de cuatro conjuntos, nombre, encantamiento y traslado');
 const smelters=[];
 for(const [i,name] of ['resonant_geode','tempered_chitin'].entries()){
  for(const [j,kind] of ['blast_furnace','furnace'].entries()){
   const inputs=['raw_'+name+'_alloy',i===0?'colossus_fragment':'centipede_fragment'];
   for(const [k,input] of inputs.entries()){
    const block=d.getBlock({x:332+i*4+j*2,y:220,z:330+2*k});block.setType('minecraft:'+kind);
    const c=block.getComponent('inventory').container;
    c.setItem(0,new ItemStack('warland_meteor:'+input));c.setItem(1,new ItemStack('minecraft:coal',2));
    smelters.push({c,input,kind,output:k===0&&kind==='blast_furnace'?'warland_meteor:'+name+'_ingot':undefined});
   }
  }
 }
 const target=spawnSimulatedPlayer({x:330.5,y:221,z:331.5,dimension:d},'Objetivo',GameMode.Survival);
 d.runCommand('gamerule naturalregeneration false');
 const info=[];
 for(const [id,cost,damage,effect] of [['telluric_hammer',10,5,'slowness'],['chitin_staff',8,6,'weakness']]){
  const bag=p.getComponent('inventory').container;
  bag.setItem(0,new ItemStack('warland_meteor:'+id));p.selectedSlotIndex=0;
  p.teleport({x:330.5,y:221,z:328.5},{rotation:{x:0,y:0}});
  target.teleport({x:330.5,y:221,z:331.5});target.getComponent('health').setCurrentValue(20);
  await wait(5);p.isSneaking=true;p.useItemInSlot(0);
  await wait(35);p.stopUsingItem();
  const equippedWeapon=bag.getItem(0);
  const hp=target.getComponent('health').currentValue,wear=equippedWeapon.getComponent('durability').damage;
  const observed={id,hp,wear,effect:!!target.getEffect(effect)};console.warn('[Colosos] WEAPON '+JSON.stringify(observed));
  check(wear===cost&&hp===20-damage&&observed.effect,'Habilidad '+JSON.stringify(observed));info.push(observed);
 }
 const equipment=p.getComponent('equippable');
 const setSuit=set=>{for(const [part,slot] of Object.entries(slotsByPart))equipment.setEquipment(slot,set?new ItemStack('warland_meteor:'+set+'_'+part):undefined);};
 setSuit(undefined);
 const melee=[];
 p.isSneaking=false;
 for(const [name,expected] of [['telluric_hammer',11],['chitin_staff',10],['astral_spear',9],['void_scythe',11],['shadow_daggers',10]]){
  await wait(15);inventory.setItem(0,new ItemStack('warland_meteor:'+name));
  target.teleport({x:330.5,y:221,z:330.5});target.getComponent('health').setCurrentValue(20);
  p.attackEntity(target);await wait(2);
  const hit=20-target.getComponent('health').currentValue;
  check(hit===expected,'Ataque directo '+name+' '+hit);melee.push(hit);
 }
 console.warn('[Colosos] MELEE_PASS '+melee);
 for(const id of ['minecraft:netherite_sword','warland_meteor:shadow_daggers','warland_meteor:void_scythe']){
  inventory.setItem(0,new ItemStack(id));const observed=[];
  for(const [distance,yaw] of [[1.5,0],[2.8,0],[2.8,4],[2.8,25]]){
   target.teleport({x:330.5,y:221,z:328.5+distance});target.clearVelocity();
   p.teleport({x:330.5,y:221,z:328.5},{rotation:{x:0,y:yaw}});p.clearVelocity();
   await wait(18);target.getComponent('health').setCurrentValue(20);
   p.attack();await wait(2);observed.push(20-target.getComponent('health').currentValue);
  }
  console.warn('[Colosos] PUNTERIA '+id+' '+JSON.stringify(observed));
  check(observed.slice(0,3).every(x=>x>0)&&observed[3]===0,'Puntería '+id);
 }
 // Physical light changes at the attacker's head. Use a sealed room inside the fixture.
 const chamber=new BlockVolume({x:336,y:232,z:326},{x:342,y:237,z:332});
 const inside=new BlockVolume({x:337,y:233,z:327},{x:341,y:236,z:331});
 d.fillBlocks(chamber,'minecraft:stone');d.fillBlocks(inside,'minecraft:air');
 setSuit('astral_dark');inventory.setItem(0,new ItemStack('minecraft:iron_sword'));
 const samples=[];
 for(const [lit,hp] of [[true,20],[false,20],[false,10]]){
  d.getBlock({x:339,y:234,z:328}).setType(lit?'minecraft:sea_lantern':'minecraft:air');
  p.teleport({x:339.5,y:233,z:329.5});target.teleport({x:339.5,y:233,z:331});
  p.getComponent('health').setCurrentValue(hp);await wait(20);
  target.getComponent('health').setCurrentValue(20);
  const light=d.getLightLevel(p.getHeadLocation());p.attackEntity(target);await wait(2);
  samples.push([light,20-target.getComponent('health').currentValue]);
 }
 check(samples[0][0]>samples[1][0]&&samples[0][1]<samples[1][1]&&samples[1][1]<samples[2][1],'Efecto oscuridad '+JSON.stringify(samples));
 setSuit('astral_light');const guard=[];
 for(const hp of [20,10]){
  const life=p.getComponent('health');life.setCurrentValue(hp);await wait(15);
  p.applyDamage(10,{cause:EntityDamageCause.entityAttack,damagingEntity:target});guard.push(hp-life.currentValue);
 }
 check(guard[0]>0&&Math.abs(guard[1]/guard[0]-.85)<.005,'Bono Luz '+guard);
 console.warn('[Colosos] ASTRAL_PASS '+JSON.stringify({lightAndDamage:samples,guard}));
 setSuit(undefined);p.getComponent('health').setCurrentValue(20);
 p.teleport({x:330.5,y:221,z:328.5});d.fillBlocks(chamber,'minecraft:air');
 inventory.setItem(0,undefined);p.isSneaking=false;
 for(const [part,slot] of Object.entries(slotsByPart))equipment.setEquipment(slot,new ItemStack('warland_meteor:geode_'+part));
 p.isSneaking=false;await wait(12);
 const punches=[];
 for(let turn=0;turn<3;turn++){
  target.teleport({x:330.5,y:221,z:330.5});target.getComponent('health').setCurrentValue(20);
  p.attackEntity(target);await wait(12);
  punches.push(20-target.getComponent('health').currentValue);
 }
 check(punches.join(',')==='6,6,7','Combo de geoda '+punches);
 p.addEffect('slowness',40);await wait(6);check(!p.getEffect('slowness'),'Inmunidad a lentitud');
 console.warn('[Colosos] SUIT_GEODE_PASS '+punches);
 for(const [part,slot] of Object.entries(slotsByPart))equipment.setEquipment(slot,new ItemStack('warland_meteor:chitin_'+part));
 const health=p.getComponent('health');health.setCurrentValue(20);p.applyDamage(10,{cause:EntityDamageCause.fall});
 const fall=20-health.currentValue;check(Math.abs(fall-6.5)<.001,'Caída quitina '+fall);
 p.teleport({x:330.5,y:221,z:328.5});target.teleport({x:331.5,y:221,z:328.5});
 target.getComponent('health').setCurrentValue(20);await wait(12);p.isSneaking=true;p.jump();
 await wait(7);
 // Some simulated inputs omit the client button signal. Record it explicitly.
 const dived=p.getDynamicProperty('warland_venue:chitin_emerge')!==undefined;
 if(!dived){
  await wait(22);p.teleport({x:330.5,y:221,z:328.5});await wait(2);p.isSneaking=true;probeDive(p);await wait(3);
 }
 check(!!p.getDynamicProperty('warland_venue:chitin_emerge'),'Inicio de la inmersión en suelo válido');
 const cameraKey='warland_venue:chitin_dive_camera';
 check(p.getDynamicProperty(cameraKey)===true,'Preset de tercera persona aceptado por el servidor');
 {
  const before=health.currentValue;p.applyDamage(3,{cause:EntityDamageCause.entityAttack,damagingEntity:target});
  check(health.currentValue===before,'Inmunidad durante inmersión');
  await wait(52);
  check(target.getComponent('health').currentValue===14&&!!target.getEffect('blindness'),'Salida de la emboscada');
 }
 await wait(5);
 check(p.getDynamicProperty(cameraKey)===undefined,'Devolución de perspectiva después de emerger');
 console.warn('[Colosos] CAMERA_PASS inmersión y devolución');
 console.warn('[Colosos] SUIT_CHITIN '+JSON.stringify({fall,diveFromSimulatedJump:dived,immunity:true,emergenceDamage:6}));
 await wait(150);
 for(const {c,input,kind,output} of smelters){
  check(c.getItem(2)?.typeId===output,'Salida '+input+' '+kind);
  if(!output)check(c.getItem(0)?.typeId==='warland_meteor:'+input&&c.getItem(1)?.amount===2,'Entrada y combustible '+input+' '+kind);
  console.warn('[Colosos] HORNO '+input+' '+kind+' '+(output??'sin producto'));
 }
 const speeds=[];
 p.isSneaking=false;p.teleport({x:330.5,y:221,z:328.5},{rotation:{x:-55,y:90}});
 inventory.setItem(8,new ItemStack('minecraft:arrow',16));
 for(const [weapon,ticks] of [['minecraft:bow',16],['warland_meteor:horizon_bow',16],['minecraft:bow',24],['warland_meteor:horizon_bow',24]]){
  inventory.setItem(0,new ItemStack(weapon));p.selectedSlotIndex=0;await wait(3);
  let speed;
  const callback=world.afterEvents.entitySpawn.subscribe(({entity})=>{
   if(entity.typeId!=='minecraft:arrow'||entity.getComponent('projectile')?.owner?.id!==p.id)return;
   const v=entity.getVelocity();speed=Math.hypot(v.x,v.y,v.z);
  });
  try{p.useItemInSlot(0);await wait(ticks);p.stopUsingItem();await wait(3);}
  finally{world.afterEvents.entitySpawn.unsubscribe(callback);}
  speeds.push(speed);console.warn('[Colosos] DISPARO '+JSON.stringify({weapon,ticks,speed}));
 }
 check(speeds.every(n=>n>0)&&speeds[1]>speeds[0]*1.08&&Math.abs(speeds[1]-speeds[3])<.25,'Carga del arco '+speeds);
 await chitinOnSand(p,d);
 await wait(Math.max(1,blessingStart+1510-system.currentTick));
 const drawn=deck.map(id=>[id,blessed.getEffect(id)]).filter(([,e])=>e);
 check(drawn.length===1&&drawn[0][1].amplifier===0&&drawn[0][1].duration>280&&drawn[0][1].duration<=300,'Bendición de Luz '+JSON.stringify(drawn));
 console.warn('[Colosos] BENDICION_PASS '+drawn[0][0]+' '+drawn[0][1].duration+' ticks restantes');
 console.warn('[Colosos] GEAR_PASS '+JSON.stringify({purchases,equipped,smelters:smelters.length,abilities:info}));
}
system.afterEvents.scriptEventReceive.subscribe(e=>{if(e.id==='probe:gear')void run().catch(err=>console.error('[Colosos] FAIL '+err+' '+err.stack));});
