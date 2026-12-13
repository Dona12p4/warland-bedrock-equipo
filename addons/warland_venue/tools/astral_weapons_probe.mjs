// Ensayo en mundo desechable con entradas de jugadores simulados.
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {world,system,ItemStack,GameMode,BlockVolume} from '@minecraft/server';
const wait=n=>new Promise(r=>system.runTimeout(r,n));
const check=(ok,s)=>{if(!ok)throw Error(s)};
async function run(){
 const d=world.getDimension('overworld');
 await world.tickingAreaManager.createTickingArea('weapons',{dimension:d,from:{x:318,y:220,z:318},to:{x:348,y:250,z:348}});
 d.fillBlocks(new BlockVolume({x:318,y:220,z:318},{x:348,y:220,z:348}),'minecraft:stone');
 const p=spawnSimulatedPlayer({x:325.5,y:221,z:325.5,dimension:d},'Paso',GameMode.Survival),bag=p.getComponent('inventory').container;
 p.teleport(p.location,{rotation:{x:0,y:0}});bag.setItem(0,new ItemStack('warland_meteor:shadow_daggers'));await wait(10);
 const moves=[],stamps=[];
 for(const yaw of [0,-90,-90]){
  p.setRotation({x:0,y:yaw});const before=p.location;p.useItemInSlot(0);await wait(4);p.stopUsingItem();await wait(9);
  moves.push(Math.hypot(p.location.x-before.x,p.location.z-before.z));stamps.push(p.getDynamicProperty('warland_venue:shadow_step_cd'));
 }
 console.warn('[Colosos] DASH '+JSON.stringify({moves,stamps}));
 check(moves.every(n=>n>1)&&stamps[0]&&stamps.every(s=>s===stamps[0]),'Encadenamiento real');
 const archer=spawnSimulatedPlayer({x:335.5,y:221,z:335.5,dimension:d},'Anclaje',GameMode.Survival);
 const arrows=archer.getComponent('inventory').container;arrows.setItem(0,new ItemStack('warland_meteor:horizon_bow'));arrows.setItem(8,new ItemStack('minecraft:arrow',16));
 const near=spawnSimulatedPlayer({x:339,y:221,z:335.5,dimension:d},'Dentro',GameMode.Survival),far=spawnSimulatedPlayer({x:340.7,y:221,z:335.5,dimension:d},'Fuera',GameMode.Survival);
 const room=new BlockVolume({x:331,y:220,z:331},{x:340,y:227,z:340});
 d.fillBlocks(room,'minecraft:stone');d.fillBlocks(new BlockVolume({x:332,y:221,z:332},{x:339,y:226,z:339}),'minecraft:air');
 const impact=world.afterEvents.projectileHitBlock.subscribe(e=>{
  if(e.source?.id!==archer.id)return;
  const v=e.location;
  console.warn('[Colosos] IMPACTO '+JSON.stringify(v));
  near.teleport({x:v.x+3.5,y:v.y,z:v.z});far.teleport({x:v.x+5,y:v.y,z:v.z});
 });
 archer.teleport(archer.location,{rotation:{x:89,y:0}});archer.isSneaking=true;await wait(5);archer.useItemInSlot(0);await wait(25);archer.stopUsingItem();
 await wait(10);world.afterEvents.projectileHitBlock.unsubscribe(impact);
 const effect=near.getEffect('slowness');
 console.warn('[Colosos] ARCO '+JSON.stringify({level:effect?.amplifier,duration:effect?.duration,out:!!far.getEffect('slowness')}));
 check(effect?.amplifier===2&&effect.duration>45&&!far.getEffect('slowness'),'Radio del anclaje');
 console.warn('[Colosos] GEAR_PASS armas');
}
system.afterEvents.scriptEventReceive.subscribe(e=>{if(e.id==='probe:gear')void run().catch(err=>console.error('[Colosos] FAIL '+err+' '+err.stack))});
