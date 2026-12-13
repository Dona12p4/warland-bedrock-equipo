// Ensayo desechable estable. Los daños se miden en un mob real, sin jugadores simulados.
import {world,system,BlockVolume,ItemStack} from '@minecraft/server';
import {startColossus,clearColossus} from './bedrock/Colossi.js';
import {GorillaEncounter} from './bedrock/Gorilla.js';
import {GORILLA as G} from './core/Gorilla.js';
import {Journal} from './core/Persistence.js';
import {validateColossi} from './core/Colossi.js';
const j=new Journal(world,validateColossi,'warland_venue:colossi');
const wait=n=>new Promise(resolve=>system.runTimeout(resolve,n));
const check=(ok,label)=>{if(!ok)throw Error(label);};
system.afterEvents.scriptEventReceive.subscribe(e=>{
 if(e.id==='probe:gorilla')run().catch(err=>console.warn('[Colosos] FAIL '+err+' '+err.stack));
});
async function run(){
 const d=world.getDimension('overworld'),at={x:32,y:101,z:32};
 await world.tickingAreaManager.createTickingArea('gorilla_probe',{dimension:d,from:{x:0,y:0,z:0},to:{x:95,y:0,z:95}});
 await wait(4);
 for(let x=0;x<96;x+=8){
   d.fillBlocks(new BlockVolume({x,y:101,z:0},{x:x+7,y:120,z:95}),'air');
   d.fillBlocks(new BlockVolume({x,y:100,z:0},{x:x+7,y:100,z:95}),'grass_block');
 }
 await startColossus({dimension:d,location:at,getViewDirection:()=>({x:1,y:0,z:0})},'gorilla',true);
 await wait(3);
 const t=j.read().trip,mob=world.getEntity(t.entityId),hp=mob.getComponent('minecraft:health');
 check(mob.typeId===G.id&&hp.currentValue===500,'spawn/short HP');
 const item=new ItemStack(G.totem);
 check(item.typeId===G.totem,'item construct');
 check(d.getEntities({families:['warland_colossus']}).some(e=>e.id===mob.id),'colossus family');
 console.warn('[Colosos] GORILLA_ITEM cooldown='+JSON.stringify(item.getComponent('minecraft:cooldown')?.cooldownTicks));
 const origin={...mob.location};
 await wait(30);
 check(Math.hypot(mob.location.x-origin.x,mob.location.z-origin.z)>.2,'walking');
 hp.setCurrentValue(101);await wait(4);check(j.read().trip.paid===0,'reward before20%');
 hp.setCurrentValue(100);await wait(4);check(j.read().trip.paid===1,'reward at20%');
 const drops=()=>d.getEntities({type:'minecraft:item'}).filter(e=>e.getComponent('minecraft:item')?.itemStack.typeId===G.totem);
 check(drops().length===1,'one totem');
 hp.setCurrentValue(80);await wait(4);check(drops().length===1,'no duplicate');
 await clearColossus();await wait(6);check(!j.read().trip,'cleanup');
 const dummy=d.spawnEntity('minecraft:iron_golem',{x:36,y:101,z:32});
 const fighter=d.spawnEntity(G.id,{x:34,y:101,z:32});
 const encounter=new GorillaEncounter(()=>true,()=>{},0);
 // Substitute only target discovery in this disposable probe; the action and native damage are unchanged.
 encounter.targets=()=>[dummy];
 for(const kind of ['manotazo','carga','salto']){
   dummy.teleport({x:36,y:101,z:32});dummy.getComponent('minecraft:health').setCurrentValue(100);
   const trip={...t,position:{x:34,y:101,z:32},dx:1,dz:0};
   fighter.teleport(trip.position);fighter.setProperty(G.pose,G.attacks[kind].pose);
   const cast={kind,start:system.currentTick,origin:{...trip.position},distance:0,hit:new Set(),released:false};
   const start=cast.start;
   for(let age=0;age<=G.attacks[kind].ticks;age+=2){
      encounter.action(trip,fighter,cast,start+age,(x,z)=>({x,y:101,z}));
      await wait(2);
   }
   const damage=100-dummy.getComponent('minecraft:health').currentValue;
   check(damage>0&&damage<=G.attacks[kind].cap+.01,kind+' damage '+damage);
   check(cast.hit.size===1,kind+' once');
   console.warn('[Colosos] GORILLA_STRIKE '+kind+' damage='+damage+' end='+JSON.stringify(trip.position));
 }
 dummy.remove();fighter.remove();
 console.warn('[Colosos] GORILLA_PASS spawn, walk, 20% reward once, cleanup, three contacts on native mob; player armour pending');
}
