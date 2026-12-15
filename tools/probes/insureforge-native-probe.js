// Disposable BDS. Only the modal response is simulated. Actual player,
// gates, structure placement, inventory, lights, travel and ledger are native.
import {world,system,GameMode,ItemStack,EnchantmentTypes} from '@minecraft/server';
import {forgePurchasePort,prepareForgeCandidate,snapshotForgeItem} from './components/warland_venue_bp/bedrock/Forge.js';
import {FORGE_RECIPES,makeForgePlan} from './components/warland_venue_bp/equipment/ForgePlan.js';
import {assertPurchase,withForgeFuel,applyPurchase,recoverPurchase,retryPurchase,FORGE_RECEIPT} from './components/warland_venue_bp/equipment/ForgePurchase.js';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {ActionFormData} from '@minecraft/server-ui';
import {pieces,infuse,mend} from './components/warland_bp/root-forge.js';
import {armourMetals} from './components/warland_bp/forge-metals.js';
import {insuranceMarked, INSURANCE_VALIDATION} from './components/warland_bp/warland3/insurance.js';
import {PAST,inMarket,MARKET as c} from './components/warland_bp/past-policy.js';
import {showStall} from './components/warland_bp/market-sales.js';
const wait=n=>new Promise(r=>system.runTimeout(r,n)),checks=[];
function check(name,passed,detail){checks.push({name,passed:!!passed,detail});if(!passed)throw Error(name+' '+JSON.stringify(detail))}
const at=(x,y,z)=>({x:c.x+.5+x,y:c.y+y,z:c.z+.5+z});
const show=ActionFormData.prototype.show;
system.runTimeout(async()=>{
 let p;
 const home=world.getDimension('overworld'),market=world.getDimension(PAST.dimension);
 try{
  home.runCommand('tickingarea add circle 10000 180 10000 1 forge120h true');
  market.runCommand('tickingarea add circle 4104 160 4104 1 forge120m true');
  await wait(45);
  home.runCommand('fill 9998 179 9998 10002 179 10002 stone');
  market.runCommand('fill 4090 160 4098 4118 160 4110 stone');
  p=spawnSimulatedPlayer({dimension:home,x:10000.5,y:180,z:10000.5},'Herrerias120',GameMode.Survival);
  p.setDynamicProperty('warland:welcome_hud_107',true);
  p.setDynamicProperty('warland:first_journey_v1','complete');p.setDynamicProperty('warland:lobby_arrived_v1',true);
  await wait(40);p.teleport(at(0,1,-3),{dimension:market});await wait(20);
  check('at shop',inMarket(p));
  // Native ItemStacks and the real conversion path. Record the maximums
  // separately from compatibility so a mismatched pair remains visible.
  {
   const sample=new ItemStack(FORGE_RECIPES.spear.baseId);
   const orig=sample.getComponent('minecraft:durability');
   const targetItem=new ItemStack(FORGE_RECIPES.spear.outputId);
   const direct=targetItem.getComponent('minecraft:durability');
   orig.damage=1;
   let wear,error;
   try{const prepared=prepareForgeCandidate(sample,'spear');wear=prepared.getComponent('minecraft:durability').damage}catch(e){error=String(e)}
   check('read native equipment durability',orig.maxDurability>0&&direct.maxDurability>0,{source:orig.maxDurability,target:direct.maxDurability,wear,error});
   const block=home.getBlock({x:10001,y:180,z:10001});
   check('isolated inventory site',block?.isAir);
   block.setType('minecraft:barrel');
   const box=block.getComponent('minecraft:inventory').container;
   try{
    for(const count of [1,4]){
     const recipe='astral_light_helmet',def=FORGE_RECIPES[recipe],id='recovery-'+count;
     const baseItem=new ItemStack(def.baseId);
     baseItem.nameTag='Custodia';
     box.setItem(0,baseItem);box.setItem(1,new ItemStack(def.materialId));
     box.setItem(2,new ItemStack(def.materialId,count));box.setItem(3,new ItemStack('minecraft:blaze_powder',2));
     const out=prepareForgeCandidate(baseItem,recipe);out.setDynamicProperty(FORGE_RECEIPT,id);
     const bag=Array.from({length:box.size},(_,i)=>snapshotForgeItem(box.getItem(i)));
     const plan=withForgeFuel(makeForgePlan(recipe,0,bag,snapshotForgeItem(out)),bag);
     let r={schema:2,id,playerId:p.id,stage:'prepared',applied:0,sample:false,plan};
     // Real container writes, isolated journal, deterministic cut before the second charge.
     const adapter=forgePurchasePort(p,r,box);
     const io={...adapter,save:x=>{assertPurchase(x);r=JSON.parse(JSON.stringify(x))}};
     try{applyPurchase(r,{...io,write:c=>{if(c.slot===2)throw Error('stop before second');adapter.write(c)}})}
     catch(e){if(!String(e).includes('stop before second'))throw e}
     check('first charge only '+count,r.applied===1&&r.stage==='applying'&&!box.getItem(1)&&box.getItem(2)?.amount===count);
     box.setItem(0);r=recoverPurchase(r,io);box.setItem(0,baseItem);
     check('remember cursor across conflict '+count,r.stage==='conflict'&&r.cursorState==='before');
     box.setItem(2,count===1?undefined:new ItemStack(def.materialId,count-1));
     r=retryPurchase(r,io);
     check('reject changed pending charge '+count,r.stage==='conflict'&&box.getItem(0).typeId===def.baseId&&box.getItem(3).amount===2);
     box.setItem(2,new ItemStack(def.materialId,count));r=retryPurchase(r,io);r=recoverPurchase(r,io);
     const result=box.getItem(0);
     check('one verified delivery '+count,r.stage==='committed'&&result.typeId===def.outputId&&result.nameTag==='Custodia'&&result.getDynamicProperty(FORGE_RECEIPT)===id&&!box.getItem(3)&&(box.getItem(2)?.amount??0)===count-1);
     box.clearAll();
    }
   } finally {box.clearAll();block.setType('minecraft:air')}
  }
  const inv=p.getComponent('minecraft:inventory').container;
  const aid=()=>p.getDynamicProperty('warland:player_id'),account=()=>JSON.parse(world.getDynamicProperty('warland3:account_'+aid()));
  const total=id=>Array.from({length:inv.size},(_,i)=>inv.getItem(i)).reduce((v,i)=>v+(i?.typeId==='minecraft:'+id?i.amount:0),0);
  const responses=[];let requests=0;
  ActionFormData.prototype.show=async function(){requests++;return responses.length?{canceled:false,selection:responses.shift()}:{canceled:true}};
  const choose=async(n,...args)=>{responses.push(...args);await showStall(p,n,()=>inMarket(p));responses.length=0};
  p.teleport(at(0,1.5,-2.8));await wait(4);
  world.setDynamicProperty('warland:beta',true);world.setDynamicProperty('warland:beta_free_shop',false);
  world.scoreboard.getObjective('warcoins').setScore(p,180);await wait(22);
  // This validation flag and the fake form selections exist only in this disposable world.
  home.runCommand('gamerule keepinventory false');
  world.setDynamicProperty(INSURANCE_VALIDATION,true);
  p.teleport(at(-10.6,1.5,-2.8));await wait(4);
  const before=account().balance;
  await choose(0,0,0);await wait(3);
  check('paid insurance',account().insurance&&account().balance===before-40,[requests,before,account().balance]);
  await choose(0,0,0);
  check('already insured, no second charge',account().balance===before-40);
  p.teleport({x:10000.5,y:180,z:10000.5},{dimension:home});await wait(20);
  const equip=p.getComponent('equippable');
  const magic=i=>i.getComponent('enchantable');
  const sig=i=>JSON.stringify([i.typeId,i.nameTag,i.getLore(),i.getComponent('durability').damage,magic(i).getEnchantments().map(e=>[e.type.id,e.level]).sort()]);
  const extras=[['respiration','aqua_affinity'],[],['swift_sneak'],['feather_falling','depth_strider','soul_speed']];
  const protectedItem=i=>i.keepOnDeath&&insuranceMarked(i);
  p.selectedSlotIndex=2;
  for(const m of [...armourMetals,{id:'raiz',head:'capucha',material:'ambar_ancestral'}]){
   const mat='warland:'+m.material;
   inv.setItem(2,new ItemStack(mat,6));
   for(const [idx,part] of pieces.entries()){
    const [slot,vanilla,kind]=part,old=new ItemStack('minecraft:netherite_'+vanilla);
    old.nameTag='Luna';old.setLore(['Taller']);old.getComponent('durability').damage=17;
    const name='warland:'+(kind==='capucha'?m.head:kind)+'_'+m.id;
    for(const key of ['protection','unbreaking','mending',...extras[idx]]){
     const ench={type:EnchantmentTypes.get(key),level:key==='protection'?4:1};
     magic(old).addEnchantment(ench);
    }
    equip.setEquipment(slot,old);await wait(3);
    const insured=equip.getEquipment(slot);
    check(name+' covered',protectedItem(insured),insured.getDynamicPropertyIds());
    const amount=inv.getItem(2).amount;
    const foreign=insured.clone();foreign.setDynamicProperty('warland:probe_foreign',true);equip.setEquipment(slot,foreign);
    check(name+' foreign rejected',!infuse(p,part,sig(foreign),8,mat)&&inv.getItem(2).amount===amount);
    const orphan=insured.clone();orphan.keepOnDeath=false;
    equip.setEquipment(slot,orphan);
    check(name+' lost flag',!infuse(p,part,sig(orphan),8,mat)&&inv.getItem(2).amount===amount);
    const permanent=old.clone();permanent.keepOnDeath=true;equip.setEquipment(slot,permanent);
    check(name+' foreign keep',!infuse(p,part,sig(permanent),8,mat)&&inv.getItem(2).amount===amount);
    equip.setEquipment(slot,insured);
    check(name+' day 7',!infuse(p,part,sig(insured),7,mat)&&inv.getItem(2).amount===amount);
    check(name+' day 8',infuse(p,part,sig(insured),8,mat));
    const next=equip.getEquipment(slot);
    check(name+' covered immediately',protectedItem(next)&&next.typeId===name);
    check(name+' enchantments and wear',sig(insured).replace(insured.typeId,name)===sig(next),[sig(insured),sig(next)]);
    if(idx===3){
     const ice=new ItemStack('minecraft:netherite_boots');
     const frost={type:EnchantmentTypes.get('frost_walker'),level:2};
     magic(ice).addEnchantment(frost);
     const fresh=new ItemStack(name);
     check(name+' frost walker supported',magic(fresh).canAddEnchantment(frost));
    }
   }
   check('six '+m.id,!inv.getItem(2));
   const part=pieces[1],read=()=>equip.getEquipment(part[0]);
   inv.setItem(2,new ItemStack('warland:remache_asta',2));await wait(2);
   const ok=mend(p,part,sig(read()),8);
   const checked=read();
   check('repair '+m.id,ok===(m.id!=='raiz')&&inv.getItem(2).amount===(ok?1:2)&&checked.getComponent('durability').damage===(ok?0:17)&&protectedItem(checked));
   check('no waste '+m.id,!mend(p,part,sig(read()),8));
  }
  await wait(20);check('no lost coverage',pieces.every(part=>protectedItem(equip.getEquipment(part[0])))&&account().insurance&&account().balance===before-40);
  const snapshot=pieces.map(part=>sig(equip.getEquipment(part[0])));
  check('survival and keepInventory false',p.getGameMode()===GameMode.Survival&&!world.gameRules.keepInventory);
  p.kill();await wait(4);
  if(p.getComponent('health').currentValue<=0)p.respawn();
  await wait(50);
  check('consumed only once',!account().insurance&&account().balance===before-40);
  for(const [i,[slot]] of pieces.entries()){
   const retained=p.getComponent('equippable').getEquipment(slot);
   check('retained '+slot,!!retained&&sig(retained)===snapshot[i]&&!retained.keepOnDeath&&!insuranceMarked(retained),retained?.typeId);
  }
  console.warn('[MENU_RESULT] '+JSON.stringify({passed:true,checks,visualVerified:false}));
 }catch(e){console.warn('[MENU_RESULT] '+JSON.stringify({passed:false,error:String(e),stack:e.stack,checks}));}
 finally{ActionFormData.prototype.show=show;try{p?.disconnect()}catch{}for(const [dim,k] of [[home,'h'],[market,'m']])try{dim.runCommand('tickingarea remove forge120'+k)}catch{}}
},120);
