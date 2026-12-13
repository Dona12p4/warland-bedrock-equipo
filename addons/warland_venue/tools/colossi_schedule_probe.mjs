// BDS aislado: prepara un corredor llano y adelanta solo la fecha de prueba.
import {world,system,GameMode,BlockVolume} from '@minecraft/server';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {saveEventSettings,eventSettings} from './bedrock/EventSettings.js';
import {validateColossi} from './core/Colossi.js';
import {Journal} from './core/Persistence.js';
const wait=n=>new Promise(res=>system.runTimeout(res,n));
async function trial(x,z){
 const d=world.getDimension('overworld'),y=220;
 const m=world.tickingAreaManager,key='schedule_fixture';
 const area=async(lo,hi)=>{
   if(m.hasTickingArea(key))m.removeTickingArea(key);
   await m.createTickingArea(key,{dimension:d,from:{x:x-17,y,z:lo},to:{x:x+17,y,z:hi}});
 };
 await area(z-24,z+30);
 let anchor;
 for(let a=-12;a<=12&&!anchor;a+=2)for(let b=-12;b<=12&&!anchor;b+=2){
   const at={x:x+a,y:y+1,z:z+b};
   if(d.getBiome(at).id==='minecraft:desert'&&d.getBiome({...at,z:at.z+12}).id==='minecraft:desert')anchor=at;
 }
 if(!anchor)throw Error('Falta un origen de desierto en la parcela de prueba');
 x=anchor.x;z=anchor.z;
 for(let i=-8;i<960;i+=64){
   await area(z+i,z+i+63);
   d.fillBlocks(new BlockVolume({x:x-10,y:y-1,z:z+i},{x:x+10,y,z:z+i+63}),'minecraft:sandstone');
 }
 await area(z-16,z+31);
 const p=spawnSimulatedPlayer({...anchor,dimension:d},'Calendario',GameMode.Creative);
 p.teleport({...anchor,x:x+.5,z:z+.5},{rotation:{x:0,y:0}});
 const initial=eventSettings();
 saveEventSettings({...initial,colossiAuto:true,colossiHours:24,colossiSpecies:'astral_centipede',nextColossi:Date.now()-1});
 const journal=new Journal(world,validateColossi,'warland_venue:colossi');
 for(let i=0;i<170;i++){
   await wait(10);const t=journal.read()?.trip;
   if(t?.entityId){
     const actor=world.getEntity(t.entityId);
     if(actor?.typeId!=='warland_meteor:astral_centipede'||t.quick||t.manualTravel!==undefined||t.distance!==900||eventSettings().nextColossi<=Date.now())throw Error('Inicio automático incompatible');
     console.warn('[Colosos] SCHEDULE_PASS '+actor.typeId+' · ruta automática '+t.distance+' · próxima fecha guardada');
     return;
   }
 }
 throw Error('No inició la expedición automática');
}
system.afterEvents.scriptEventReceive.subscribe(e=>{
 if(e.id==='probe:schedule')trial(...e.message.split(' ').map(Number)).catch(err=>console.error('[Colosos] FAIL '+err+' '+err.stack));
});
