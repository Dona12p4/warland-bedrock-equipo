// Imported only in the isolated BDS test world with the simulated-player experiment.
import {world,system,GameMode,ItemStack,EquipmentSlot,BlockVolume} from '@minecraft/server';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {startColossus,clearColossus} from './bedrock/Colossi.js';
const wait=n=>new Promise(resolve=>system.runTimeout(resolve,n));
const check=(condition,message)=>{if(!condition)throw Error(message);};
async function run(){
 const d=world.getDimension('overworld'),at={x:512.5,y:201,z:512.5},players=[];
 await world.tickingAreaManager.createTickingArea('strikes',{dimension:d,from:{x:498,y:195,z:498},to:{x:604,y:206,z:536}});
 try{
  d.fillBlocks(new BlockVolume({x:498,y:200,z:498},{x:604,y:200,z:536}),'stone');
  d.runCommand('gamerule naturalregeneration false');d.runCommand('difficulty peaceful');
  const result={};
  for(const kind of ['geode_colossus','astral_centipede']){
   await startColossus({dimension:d,location:at,getViewDirection:()=>({x:1,y:0,z:0})},kind,true);
   const mob=d.getEntities({type:'warland_meteor:'+kind})[0];
   if(!players.length){
    for(const name of ['SinEquipo','ConHierro','Fuera','Creativo']){
     players.push(spawnSimulatedPlayer({...at,dimension:d},name,name==='Creativo'?GameMode.Creative:GameMode.Survival));
    }
    const equipment=players[1].getComponent('equippable');
    for(const [slot,type] of [[EquipmentSlot.Head,'helmet'],[EquipmentSlot.Chest,'chestplate'],[EquipmentSlot.Legs,'leggings'],[EquipmentSlot.Feet,'boots']]){
      equipment.setEquipment(slot,new ItemStack('minecraft:iron_'+type));
    }
   }
   const hp=p=>p.getComponent('health').currentValue;
   for(const p of players)p.getComponent('health').setCurrentValue(20);
   let hitTick=0,announced=false;
   for(let tick=0;tick<420;tick+=2){
    const pos=mob.location;
    players.forEach((p,i)=>p.teleport({...pos,x:pos.x+(kind==='astral_centipede'?5:0),z:pos.z+(i===2?8:i===1?-1:1)}));
    await wait(2);
    if(mob.getProperty('warland_venue:pose')===3)announced=true;
    if(hp(players[0])<20&&!hitTick){check(announced,'damage before attack');hitTick=tick;}
    if(hitTick&&tick-hitTick>=24)break;
   }
   const health=players.map(hp);
   check(hitTick&&health[0]===8&&health[1]>8&&health[1]<20&&health[2]===20&&health[3]===20,kind+' HP '+JSON.stringify(health)+' tick '+hitTick);
   result[kind]=health;
   for(const p of players)p.teleport(at);
   await clearColossus();await wait(8);
  }
  console.warn('[Colosos] STRIKES_PASS '+JSON.stringify(result));
 }finally{
  for(const p of players)if(p.isValid)p.disconnect();
  world.tickingAreaManager.removeTickingArea('strikes');
 }
}
system.afterEvents.scriptEventReceive.subscribe(e=>{
 if(e.id==='probe:strikes')run().catch(err=>console.warn('[Colosos] FAIL '+err+' '+err.stack));
});
