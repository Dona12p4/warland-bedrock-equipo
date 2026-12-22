import {world,system,BlockVolume,GameMode} from '@minecraft/server';
import {createDeposits,NETHER,DARK,HOME,ORES} from './forge-veins.js';
import {START} from './root-veins.js';
import {ORE as AMBER} from './root-grotto.js';

// The raw materials unlock the next pick. The native loot table alone
// awards items, so a blocked break or a second listener cannot duplicate them.
const needs=new Map([[AMBER,0],['warland:ambar_en_raiz',0],...ORES.map((id,i)=>[id,i+1])]);
const picks=['minecraft:netherite_pickaxe','warland:pico_raiz','warland:pico_brasa','warland:pico_eco','warland:pico_corona'];
const names=['netherita','Raíz','Brasa','Eco'];
const feedback=new Map();
export function protectDeposit(e,day){
 const id=e.block.typeId,tier=needs.get(id);
 if(tier===undefined)return;
 const when=day(),open=when>=START&&(tier===0||e.block.dimension.id!==HOME);
 if(open&&picks.indexOf(e.itemStack?.typeId)>=tier)return;
 e.cancel=true;
 const p=e.player;
 if(system.currentTick<(feedback.get(p.id)??-1))return;
 feedback.set(p.id,system.currentTick+25);
 const note=when<START?'Las vetas se abren el día '+START+'.':!open?'Extrae esta veta en '+(tier===1?'el Nether.':'el Umbral.'):'Pico de '+names[tier]+' o superior';
 system.run(()=>{if(p.isValid)p.onScreenDisplay.setActionBar('§f'+note);});
}

// This engine does not consume custom pick durability for our ore blocks.
// Only charge a completed break, and never charge twice if Bedrock already did.
function wearPick({player,itemStackBeforeBreak:before,itemStackAfterBreak:after}){
 if(!before||picks.indexOf(before.typeId)<1||after?.typeId!==before.typeId||player.getGameMode()!==GameMode.Survival)return;
 const bag=player.getComponent('minecraft:inventory').container;
 const slot=player.selectedSlotIndex,held=bag.getItem(slot);
 if(held?.typeId!==before.typeId)return;
 const durability=held.getComponent('minecraft:durability');
 if(durability.damage!==before.getComponent('minecraft:durability').damage||
    durability.damage!==after.getComponent('minecraft:durability').damage)return;
 const level=held.getComponent('minecraft:enchantable')?.getEnchantment('unbreaking')?.level??0;
 if(level&&Math.random()>=1/(level+1))return;
 if(durability.damage+1>=durability.maxDurability){
  bag.setItem(slot);player.playSound('random.break');return;
 }
 durability.damage++;
 bag.setItem(slot,held);
}

export function veinAdapter(d,terrain,store,day,enqueue,onError,salt){
 return createDeposits({
  store,dimension:d.id,terrain,salt,day,enqueue,onError,
  loaded:(x,z)=>d.isChunkLoaded({x:x*16+8,y:64,z:z*16+8})&&(d.id!==DARK||terrain.isReady(x,z)),
  read:p=>d.getBlock(p).typeId,
  write:({p,id})=>d.getBlock(p).setType(id),
  legacyCells:(x,z)=>d.getBlocks(new BlockVolume(
   {x:x*16+1,y:-52,z:z*16+1},{x:x*16+14,y:-8,z:z*16+14}
  ),{includeTypes:ORES}).getBlockLocationIterator()
 });
}
const ring=[];
for(let r=0;r<=3;r++)for(let dx=-r;dx<=r;dx++)for(let dz=-r;dz<=r;dz++)
 if(Math.max(Math.abs(dx),Math.abs(dz))===r)ring.push([dx,dz]);

export function registerVeins(terrain,getDay){
 let tick=-1,day=0,turn=0,draining=false,warning=-200;
 const engines=new Map(),cursors=new Map(),jobs=[];
 function today(){
  if(system.currentTick!==tick){tick=system.currentTick;day=getDay();}
  return day;
 }
 function warn(e){
  if(system.currentTick-warning>=200){console.warn('[VETAS] '+e);warning=system.currentTick;}
 }
 function enqueue(it){
  jobs.push(it);
  if(draining)return;
  draining=true;
  system.runJob((function*(){try{while(jobs.length)yield* jobs.shift();}finally{draining=false;}})());
 }
 function engine(d){
  if(!engines.has(d.id)){
   const key='warland:forja_salt_v2';
   let salt=world.getDynamicProperty(key);
   if(salt===undefined){salt=Math.floor(Math.random()*2147483647);world.setDynamicProperty(key,salt);}
   engines.set(d.id,veinAdapter(d,terrain,world,today,enqueue,warn,salt));
  }
  return engines.get(d.id);
 }
 function edited({block}){
  const d=block.dimension;
  if(d.id===NETHER||d.id===DARK)engine(d).place(block.location);
 }
 world.afterEvents.playerPlaceBlock.subscribe(edited);
 world.afterEvents.playerBreakBlock.subscribe(edited);
 world.afterEvents.playerBreakBlock.subscribe(wearPick);
 world.beforeEvents.playerBreakBlock.subscribe(e=>protectDeposit(e,today));
 world.afterEvents.playerLeave.subscribe(e=>{cursors.delete(e.playerId);feedback.delete(e.playerId)});
 // Shared budget, no ticking areas, retry unloaded chunks after streaming.
 system.runInterval(()=>{
  const players=world.getAllPlayers();
  if(!players.length)return;
  const active=today()>=START;
  for(let n=0;n<Math.min(players.length,4);n++){
   const player=players[turn++%players.length],d=player.dimension;
   if(![HOME,DARK,NETHER].includes(d.id))continue;
   const p=player.location,x=Math.floor(p.x/16),z=Math.floor(p.z/16);
   const key=d.id+':'+x+':'+z+':'+active;
   let c=cursors.get(player.id);
   if(!c||c.key!==key){c={key,i:0,next:0};cursors.set(player.id,c);}
   if(c.next>system.currentTick)continue;
   const a=engine(d);
   for(let j=0;j<12&&c.i<ring.length&&a.pending.size<2;j++){
    const [dx,dz]=ring[c.i++];a.request(x+dx,z+dz);
   }
   if(c.i===ring.length){c.i=0;c.next=system.currentTick+60;}
  }
 },5);
}
