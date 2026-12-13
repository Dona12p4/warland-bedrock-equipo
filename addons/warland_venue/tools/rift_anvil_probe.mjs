// Run real Bedrock interaction events. GameTest can tap the block but cannot drag items in a GUI.
import {world,system,ItemStack,GameMode,Direction,BlockVolume,EnchantmentTypes} from '@minecraft/server';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {makeRiftBook} from './bedrock/RiftBooks.js';
const wait=t=>new Promise(done=>system.runTimeout(done,t));
const log=m=>console.warn('[RiftAnvil] '+m);
async function run(){
  const dim=world.getDimension('overworld'),at={x:360,y:214,z:360};
  await world.tickingAreaManager.createTickingArea('anvil_test',{dimension:dim,from:{...at,x:356},to:{...at,x:364}});
  dim.fillBlocks(new BlockVolume({x:357,y:213,z:357},{x:363,y:213,z:363}),'stone');
  const p=spawnSimulatedPlayer({...at,z:362,dimension:dim},'Forjadora',GameMode.Survival);
  await wait(5);
  const inv=p.getComponent('inventory').container;
  inv.setItem(1,makeRiftBook('astral_siphon',1));inv.setItem(2,new ItemStack('warland_meteor:astral_repair_core'));
  inv.setItem(0,new ItemStack('minecraft:stick'));p.addLevels(15);
  const taps=[];
  world.beforeEvents.playerInteractWithBlock.subscribe(e=>{if(e.player.id===p.id&&e.block.x===at.x&&e.block.y===at.y&&e.block.z===at.z)taps.push(e.cancel);});
  for(const type of ['anvil','chipped_anvil','damaged_anvil']){
    const block=dim.getBlock(at);block.setType('minecraft:'+type);
    if(block.getComponent('minecraft:inventory'))throw Error('El motor cambió la API del yunque');
    for(const [slot,sneak] of [[0,false],[1,false],[2,false],[1,true]]){
      p.selectedSlotIndex=slot;
      const start=taps.length;
      for(let tries=0;tries<3&&taps.length===start;tries++){
        p.stopUsingItem();p.stopInteracting();
        p.teleport({...at,x:360.5,z:362},{facingLocation:at});p.isSneaking=sneak;
        await wait(10);p.useItemOnBlock(inv.getItem(slot),at,Direction.South,{x:.5,y:.5,z:1});await wait(3);
      }
      if(taps.length===start||taps.slice(start).some(Boolean))throw Error('Uso no observado o interceptado: '+type+'/'+slot+'/'+sneak);
    }
    log(type+': uso ordinario con libro en mochila, libro y núcleo en mano, y uso agachado sin cancelar.');
  }
  if(p.level!==15||!inv.getItem(1)||!inv.getItem(2))throw Error('Se consumieron materiales o XP al tocar.');
  if(!EnchantmentTypes.get('sharpness')||['astral_siphon','kinetic_leap','counter_aegis'].some(id=>EnchantmentTypes.get('warland_venue:'+id)))throw Error('Cambió el catálogo de encantamientos.');
  log('PASS El motor recibió los 12 gestos. Sin cobro automático. Registros de encantamientos especiales ausentes en BDS.');
}
system.runTimeout(()=>void run().catch(e=>log('FAIL '+e+' '+e.stack)),25);
