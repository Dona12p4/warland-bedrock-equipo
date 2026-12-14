// Disposable server only. No client or official world is accessed.
import {world,system,GameMode,Dimension,ItemStack,Direction,EquipmentSlot} from '@minecraft/server';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {enter,nearbyPopulation,spawnPopulation} from './components/warland_dark_bp/main.js';
import {surfaceAt,isGenerated,naturalGround,generatedBiomeAt,prepareBiome} from './components/warland_dark_bp/terrain.js';
const wait=t=>new Promise(r=>system.runTimeout(r,t));
const checks=[],attempts=[],samples=[];
const check=(name,passed,detail)=>{checks.push({name,passed:!!passed,detail});};
const originalSpawn=Dimension.prototype.spawnEntity;
Dimension.prototype.spawnEntity=function(id,loc,...args){
 try {const e=originalSpawn.call(this,id,loc,...args);if(this.id==='minecraft:the_end')attempts.push({id,loc,tick:system.currentTick,success:true});return e;}
 catch(e){if(this.id==='minecraft:the_end')attempts.push({id,loc,tick:system.currentTick,error:String(e)});throw e;}
};
function sample(p){
 const d=p.dimension,counts={},examples=[];
 for(let a=0;a<32;a++)for(let r=16;r<=32;r+=4){
  const x=Math.floor(p.location.x+Math.cos(a*Math.PI/16)*r)+.5,z=Math.floor(p.location.z+Math.sin(a*Math.PI/16)*r)+.5,t=surfaceAt(x,z),pos={x,y:t.floor+1,z};
  let reason='valid',floor,blocks=[];
  try{
   if(t.solid)reason='predicted pillar';
   else if(!isGenerated(Math.floor(x/16),Math.floor(z/16)))reason='not generated';
   else{
    floor=d.getBlock({...pos,y:pos.y-1})?.typeId;
    for(let y=0;y<5;y++)blocks.push(d.getBlock({...pos,y:pos.y+y})?.typeId);
    if(blocks.some(id=>id!=='minecraft:air'))reason='occupied';
    else if(!naturalGround(floor))reason='floor';
   }
  }catch(e){reason=String(e);}
  counts[reason]=(counts[reason]??0)+1;
  if(examples.length<12&&reason!=='valid')examples.push({pos,reason,floor,blocks,loaded:d.isChunkLoaded(pos),recorded:world.getDynamicProperty(`wl_umbral_c3_${Math.floor(x/16)}_${Math.floor(z/16)}`)});
 }
 return {location:p.location,biome:generatedBiomeAt(p.location.x,p.location.z),counts,examples,mobs:nearbyPopulation([p]).map(e=>({type:e.typeId,location:e.location,tags:e.getTags()}))};
}
// Exercise the same gear and gestures on both sides of a real dimension change.
async function mobility(p,d,base,blocked){
 const x=Math.floor(base.x),y=Math.floor(base.y),z=Math.floor(base.z);
 const origin={x:x+.5,y,z:z+.5},label=blocked?'Umbral':'Overworld';
 d.runCommand(`fill ${x-2} ${y-1} ${z-2} ${x+2} ${y-1} ${z+8} stone`);
 d.runCommand(`fill ${x-2} ${y} ${z-2} ${x+2} ${y+4} ${z+8} air`);
 d.runCommand(`fill ${x-2} ${y} ${z+7} ${x+2} ${y+2} ${z+7} stone`);
 const inv=p.getComponent('inventory').container;
 const reset=()=>p.teleport(origin,{dimension:d,rotation:{x:0,y:0},keepVelocity:false});
 reset();await wait(14);
 p.setGameMode(GameMode.Survival);p.addEffect('resistance',280,{amplifier:10,showParticles:false});
 const eq=p.getComponent('equippable');
 eq.setEquipment(EquipmentSlot.Chest,new ItemStack('warland_meteor:zephyr_cloak'));
 const boots=new ItemStack('minecraft:leather_boots');
 boots.setDynamicProperty('warland_venue:kinetic_leap',2);
 eq.setEquipment(EquipmentSlot.Feet,boots);
 await wait(5);
 check(label+' cloak and kinetic boots remain equipped',eq.getEquipment(EquipmentSlot.Chest)?.typeId==='warland_meteor:zephyr_cloak'&&eq.getEquipment(EquipmentSlot.Feet)?.getDynamicProperty('warland_venue:kinetic_leap')===2);
 for(const [id,key] of [['warland_meteor:shadow_daggers','warland_venue:shadow_step_cd'],['warland_venue:molt_hook','warland_venue:molt_hook_ready']]){
  reset();p.selectedSlotIndex=4;inv.setItem(4,new ItemStack(id));await wait(5);
  const attempted=p.useItemInSlot(4);await wait(6);p.stopUsingItem();await wait(9);
  const cd=p.getDynamicProperty(key),item=inv.getItem(4),damage=item?.getComponent('durability')?.damage;
  check(label+' activation '+id,item?.typeId===id&&(blocked?cd===undefined:typeof cd==='string'),{cd,attempted,damage,pos:p.location});
  if(blocked)check('blocked gear stays undamaged '+id,damage===0);
 }
}
async function emptyPopulation(p,label){
 for(const e of p.dimension.getEntities())if(e.hasTag('wl_umbral_natural'))e.remove();
 const start=system.currentTick,observed=[];
 for(let elapsed=0;elapsed<=420;elapsed+=10){
  const count=nearbyPopulation([p]).length;
  observed.push({tick:system.currentTick-start,count});
  if(count>=4)break;
  await wait(10);
 }
 const first=observed.find(v=>v.count>0)?.tick,full=observed.find(v=>v.count>=4)?.tick;
 check(label+' first mob within 2 seconds',first!==undefined&&first<=40,{first,full,observed});
 check(label+' initial four within 5 seconds',full!==undefined&&full<=100,{first,full});
 check(label+' population cap unchanged',observed.every(v=>v.count<=4),observed);
 await wait(100);
 check(label+' no extra mobs after initial fill',nearbyPopulation([p]).length<=4,nearbyPopulation([p]).map(e=>e.typeId));
}
system.runTimeout(async()=>{
 let p;
 const d=world.getDimension('overworld');
 try{
  d.runCommand('difficulty normal');d.runCommand('gamerule doMobSpawning true');
  d.runCommand('tickingarea add circle 11000 100 11000 1 population_probe true');await wait(30);
  d.runCommand('fill 10995 99 10995 11005 99 11005 stone');
  p=spawnSimulatedPlayer({dimension:d,x:11000.5,y:100,z:11000.5},'Population probe',GameMode.Creative);
  p.setDynamicProperty('warland:first_journey_v1','complete');p.setDynamicProperty('warland:lobby_arrived_v1',true);await wait(30);
  check('enter realm through real arrival',await enter(p));
  // Simulated players do not keep the remote dimension loaded like a client.
  p.dimension.runCommand(`tickingarea add circle ${p.location.x} 80 ${p.location.z} 3 population_arrival true`);await wait(300);
  console.warn("[CHAT_API80] "+JSON.stringify(["chatDisplayName","chatNamePrefix","chatMessagePrefix"].map(k=>[k,k in p,p[k]])));
  const placed=[],inv=p.getComponent('inventory').container;
  world.afterEvents.playerPlaceBlock.subscribe(e=>placed.push(e.block.typeId));
  const floor={x:Math.floor(p.location.x)+2,y:Math.floor(p.location.y)-1,z:Math.floor(p.location.z)};
  const end=p.dimension;
  p.addEffect('resistance',1000,{amplifier:10,showParticles:false});
  p.setGameMode(GameMode.Adventure);await wait(24);
  check('recover survival on Adventure carryover',p.getGameMode()===GameMode.Survival,p.getGameMode());
  end.getBlock(floor).setType('warland:umbral_stone');
  const above={...floor,y:floor.y+1};
  for(const type of ['minecraft:stone','warland:umbral_tile']){
   end.getBlock(above).setType('minecraft:air');
   inv.setItem(3,new ItemStack(type,2));p.selectedSlotIndex=3;
   p.lookAtBlock(floor);await wait(4);
   const ok=p.useItemInSlotOnBlock(3,floor,Direction.Up);await wait(4);p.stopInteracting();
   const got=end.getBlock(above).typeId;
   check('place '+type,got===type,{ok,got,mode:p.getGameMode(),floor,placed});
   console.warn('[PLACEMENT80] '+JSON.stringify({type,ok,got,mode:p.getGameMode(),floor,placed}));
   if(type==='minecraft:stone'){await wait(325);check('foreign material decays',end.getBlock(above).isAir);}
  }
  p.setGameMode(GameMode.Creative);await wait(320);check('local material stays',end.getBlock(above).typeId==='warland:umbral_tile');
  samples.push(sample(p));
  check('arrival automatically has natural mobs',samples[0].mobs.some(e=>e.tags.includes('wl_umbral_natural')),samples[0]);
  await emptyPopulation(p,'saved arrival');
  await emptyPopulation(p,'empty again during cooldown');
  // Try a freshly prepared habitat as well as the saved arrival terrain.
  const pos=await prepareBiome(p.location,'watch');p.teleport(pos);
  p.dimension.runCommand(`tickingarea add circle ${pos.x} 80 ${pos.z} 3 population_habitat true`);await wait(300);
  samples.push(sample(p));
  check('new watch habitat automatically has natural mobs',samples[1].mobs.some(e=>e.tags.includes('wl_umbral_natural')),samples[1]);
  await emptyPopulation(p,'new habitat');
  await mobility(p,end,p.location,true);
  await mobility(p,d,{x:11000.5,y:100,z:11000.5},false);
  console.warn('[UMBRAL_POPULATION_RESULT] '+JSON.stringify({passed:checks.every(c=>c.passed),checks,samples,attempts,visualVerified:false}));
 }catch(e){console.warn('[UMBRAL_POPULATION_RESULT] '+JSON.stringify({passed:false,error:String(e),stack:e.stack,checks,samples,attempts}));}
 finally{Dimension.prototype.spawnEntity=originalSpawn;try{p?.disconnect();d.runCommand('tickingarea remove population_probe');for(const a of ['population_arrival','population_habitat'])world.getDimension('the_end').runCommand('tickingarea remove '+a);}catch{}}
},180);
