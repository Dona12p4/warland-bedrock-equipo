// Disposable BDS, complete addon. Never writes to an official world.
import {system,world,ItemStack,ItemTypes,EntityTypes,GameMode} from '@minecraft/server';
import {movementDebug,setPace} from './components/warland_impostor_bp/movement.js';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
const eggs=["warland:apagavelas_prototype", "warland:astado", "warland:cajero", "warland:candil", "warland:cascajo", "warland:claw_machine", "warland:coloso_pasivo", "warland:ender_creeper", "warland:fundidor", "warland:garganta_abierta_prototype", "warland:ghost_creeper", "warland:impostor", "warland:magma_creeper", "warland:mordebrote", "warland:mummy_creeper", "warland:palpador_prototype", "warland:peluche_caballo", "warland:peluche_conejo", "warland:peluche_gato", "warland:peluche_hamster", "warland:peluche_perro", "warland:peluche_rata", "warland:pescador", "warland:quebramareas", "warland:rastreador_prototype", "warland:regente", "warland:sculk_creeper", "warland:shadow_boss_prototype", "warland:sierpe", "warland:skeleton_creeper", "warland:test_dummy", "warland:test_dummy_blue", "warland:test_dummy_red", "warland:thermal_creeper_prototype", "warland:voltaica", "warland_meteor:astral_centipede", "warland_meteor:geode_colossus", "warland_meteor:golden_owl", "warland_meteor:gorilla", "warland_venue:coastal_crab", "warland_venue:rift_archer", "warland_venue:rift_brute", "warland_venue:rift_herald", "warland_venue:rift_invoker", "warland_venue:rift_ravager", "warland_venue:rift_stalker"];
const checks=[],wait=t=>new Promise(resolve=>system.runTimeout(resolve,t));
function check(name,ok,detail){
 checks.push({name,passed:!!ok,detail});console.warn('[MENU_STEP] '+name+' '+!!ok);
 if(!ok)throw Error(name+' '+JSON.stringify(detail));
}
system.runTimeout(async()=>{
 const d=world.getDimension('overworld'),pos={x:10000.5,y:202,z:10000.5};
 let a,player;
 try{
  d.runCommand('tickingarea add circle 10000 202 10000 3 imp_test true');
  await wait(50);
  d.runCommand('fill 9970 201 9970 10030 201 10030 stone');
  d.runCommand('fill 9970 202 9970 10030 207 10030 air');
  d.runCommand('gamerule doMobSpawning false');
  for (const id of eggs) {
   const key=id+'_spawn_egg';
   let ok=false;try{ok=!!EntityTypes.get(id)&&!!ItemTypes.get(key)&&new ItemStack(key,1).typeId===key;}catch{}
   check('egg '+id,ok);
  }
  player=spawnSimulatedPlayer({dimension:d,x:10000.5,y:202,z:10002.5},'AtlasCritter',GameMode.Creative);
  player.setDynamicProperty('warland:welcome_hud_107',true);
  player.setDynamicProperty('warland:first_journey_v1','complete');
  player.setDynamicProperty('warland:lobby_arrived_v1',true);
  await wait(8);
  const inv=player.getComponent('minecraft:inventory').container;
  const target={x:10000,y:201,z:10000};
  player.teleport({x:10000.5,y:202,z:10002.5},{dimension:d});
  player.selectedSlotIndex=0;player.lookAtBlock(target);
  inv.setItem(0,new ItemStack('warland:impostor_spawn_egg',1));await wait(6);
  const used=player.useItemInSlotOnBlock(0,target);await wait(5);player.stopInteracting();
  a=d.getEntities({type:'warland:impostor',location:pos,maxDistance:15})[0];
  check('egg used on block creates Impostor',!!a,{used});
  await wait(5);
  const speed=()=>a.getProperty('warland:stride_speed'),air=()=>a.getProperty('warland:airborne');
  check('spawn tracked by full addon',!!movementDebug(a)&&Number.isInteger(speed())&&typeof air()==='boolean',{mode:movementDebug(a),speed:speed(),air:air()});
  setPace(a,'walk',system.currentTick,()=>.99);
  let walk=0,maxSpeed=0,moving=0,stationary=0;
  for(let i=0;i<148;i++){
   const p=a.location;await wait(1);const q=a.location,dx=Math.hypot(q.x-p.x,q.z-p.z);
   walk+=dx;maxSpeed=Math.max(speed(),maxSpeed);
   if(dx>.03&&speed()>0&&!air())moving++;
   if(dx<.005&&speed()===0)stationary++;
   if(moving>=20)break;
  }
  check('native displacement drives ground stride',walk>1&&moving>4&&!a.getProperty('warland:running'),{walk,moving,maxSpeed,stationary});
  setPace(a,'rest');await wait(15);
  check('stride stops with feet stationary',speed()===0&&!air(),{speed:speed(),air:air()});
  // A short stroll can end less than 1.3 blocks from the arena centre.
  // Use a guaranteed discontinuity, independent of the random path taken.
  const from=a.location;
  const far={...pos,x:pos.x+(from.x<pos.x?10:-10)};
  a.teleport(far);await wait(5);
  check('large teleport does not create false motion',Math.abs(from.x-far.x)>=10&&speed()===0,{speed:speed(),from,far});
  a.teleport(pos);await wait(5);
  check('return teleport does not create false motion',speed()===0,{speed:speed()});
  setPace(a,'run',system.currentTick,()=>0);
  let top=0,apex=0,free=0,running=0,landed=false;
  for(let i=0;i<195;i++){
   await wait(1);
   const y=a.location.y-pos.y;
   top=Math.max(top,speed());apex=Math.max(apex,y);
   if(a.getProperty('warland:running')&&speed()>0)running++;
   if(y>.15&&air()){free++;if(free===3)setPace(a,'walk');}
   if(free>2&&a.isOnGround&&!air()){landed=true;break;}
  }
  check('sprint and actual takeoff',running>0&&apex>.8&&free>=3,{running,top,apex,free});
  check('air flag clears on landing',landed&&!air(),{landed,air:air()});
  setPace(a,'inspect');await wait(12);
  check('inspection clears gait',a.getProperty('warland:inspecting')&&speed()===0&&!air(),{speed:speed()});
  const id=a.id;
  a.remove();await wait(6);
  check('unload releases sampling',!movementDebug({id}));
  // Test the actual Creative action for every newly exposed creature, one at a time.
  // This arena has no live campaign or players.
  const previouslyHidden=eggs.filter(k=>!k.startsWith('warland:')||['candil','pescador','regente','astado','cascajo','mordebrote','sierpe','voltaica','fundidor','quebramareas'].includes(k.slice(8)));
  check('21 new eggs',previouslyHidden.length===21);
  const spawned=new Set();
  const count=world.afterEvents.entitySpawn.subscribe(e=>spawned.add(e.entity.typeId));
  try{
   for(const type of previouslyHidden){
    const slot=0;player.selectedSlotIndex=slot;
    player.teleport({x:10000.5,y:202,z:10002.5},{dimension:d});
    player.lookAtBlock(target);
    inv.setItem(slot,new ItemStack(type+'_spawn_egg'));await wait(12);
    const action=player.useItemInSlotOnBlock(slot,target);await wait(5);player.stopInteracting();
    const entities=d.getEntities({type,location:pos,maxDistance:18});
    check('spawned with egg '+type,spawned.has(type)||entities.length>0,{action,live:entities.length,mode:player.getGameMode(),at:player.location,ground:d.getBlock(target)?.typeId,item:inv.getItem(slot)?.typeId});
    for(const mob of entities)if(mob.isValid)mob.remove();
    inv.setItem(slot);await wait(4);
   }
  }finally{world.afterEvents.entitySpawn.unsubscribe(count);}

  console.warn('[MENU_RESULT] '+JSON.stringify({passed:true,checks,visualVerified:false}));
 }catch(e){console.warn('[MENU_RESULT] '+JSON.stringify({passed:false,error:String(e),stack:e.stack,checks}));}
 finally{try{if(player?.isValid)player.disconnect();if(a?.isValid)a.remove();d.runCommand('tickingarea remove imp_test');}catch{}}
},120);
