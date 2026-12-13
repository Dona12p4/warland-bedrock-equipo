// Import only in an empty disposable BDS world. Creates fixtures above natural terrain.
import {world,system,BlockVolume,ItemStack,CommandPermissionLevel} from '@minecraft/server';
import {clearSmithPreview,createSmithPreview,smithCampStatus} from './bedrock/SmithPreview.js';
import {manualSmithSites} from './core/SmithPreviewPlacement.js';
import {inspectRiftSite,openRift} from './bedrock/VoidRift.js';
import {VOID_RIFT_CONFIG as C,chamberBounds} from './core/RiftLayout.js';
import {SMITH_PREVIEW as S} from './config/SmithPreview.js';

const wait=ticks=>new Promise(done=>system.runTimeout(done,ticks));
const check=(value,message)=>{if(!value)throw Error(message);};
async function run(){
  const d=world.getDimension('overworld'),x=512,z=512,y=205;
  const block=(dx,dy,dz)=>d.getBlock({x:x+dx,y:y+dy,z:z+dz});
  const fill=(a,b,type)=>d.fillBlocks(new BlockVolume(a,b),type);
  const area='venue_placement_probe';
  if(!world.tickingAreaManager.hasTickingArea(area)){
    await world.tickingAreaManager.createTickingArea(area,{dimension:d,from:{x:x-20,y:-46,z:z-22},to:{x:x+18,y:y+6,z:z+16}});
  }
  const contents=(b)=>b.getComponent('inventory').container;
  if(world.getDynamicProperty('venue_probe:restart')){
    for(let i=0;i<40&&world.getDynamicProperty(C.journal);i++)await wait(5);
    check(!world.getDynamicProperty(C.journal),'diario de grieta pendiente tras reinicio');
    check(block(0,-2,0).typeId==='minecraft:iron_ore'&&block(0,-1,0).typeId==='minecraft:purple_wool'&&d.getBlock(chamberBounds({x,y,z}).min).typeId==='minecraft:gray_wool'&&block(3,1,0).typeId==='minecraft:dirt'&&block(3,6,0).typeId==='minecraft:blue_concrete','relieve restaurado');
    check(contents(block(13,0,0)).getItem(0)?.amount===3,'cofre de salida intacto');
    check(!world.tickingAreaManager.hasTickingArea(C.area),'área de la grieta liberada');
    console.warn('[Venue/Colocacion] RESTAURADA grieta y cofre tras reiniciar');return;
  }
  fill({x:x-17,y:y-1,z:z-16},{x:x+16,y:y-1,z:z+16},'minecraft:grass_block');
  const sites=manualSmithSites({x,y:y-2,z:z-7},{x:0,y:0,z:1});
  const chest=block(0,0,0);chest.setType('minecraft:chest');contents(chest).setItem(0,new ItemStack('minecraft:diamond',3));
  await createSmithPreview(d,sites[0],undefined,{sites,exclusions:[]});await wait(25);
  check(d.getEntities({type:S.npc}).length===1&&smithCampStatus().startsWith('open'),'apertura del campamento: '+smithCampStatus());
  check(contents(chest).getItem(0)?.amount===3,'cofre intacto durante la visita');
  clearSmithPreview();await wait(35);
  check(!d.getEntities({type:S.npc}).length&&!world.tickingAreaManager.hasTickingArea(S.area),'retirada del herrero');
  check(contents(chest).getItem(0)?.amount===3,'cofre intacto tras retirada');chest.setType('minecraft:air');
  console.warn('[Venue/Colocacion] HERRERO cambió de centro, corrigió dos bloques de altura, conservó el cofre y se retiró');

  block(-2,0,-1).setType('minecraft:grass_block');
  block(-2,1,-1).setType('minecraft:poppy');
  block(2,-2,1).setType('minecraft:stone');block(2,-1,1).setType('minecraft:air');
  await createSmithPreview(d,{x,y,z});await wait(30);
  check(block(-2,0,-1).isAir&&block(2,-1,1).typeId==='minecraft:dirt','recorte y relleno durante la visita');
  clearSmithPreview();await wait(35);
  check(block(-2,0,-1).typeId==='minecraft:grass_block'&&block(-2,1,-1).typeId==='minecraft:poppy'&&block(2,-1,1).isAir,'devolver pasto, flor y depresión');
  block(-2,1,-1).setType('minecraft:air');block(-2,0,-1).setType('minecraft:air');block(2,-1,1).setType('minecraft:grass_block');
  const s={x,y,z},chamber=chamberBounds(s);
  fill(chamber.min,chamber.max,'minecraft:stone');
  const east=block(13,0,0);east.setType('minecraft:chest');contents(east).setItem(0,new ItemStack('minecraft:diamond',3));
  fill({x:x+3,y,z},{x:x+4,y:y+1,z},'minecraft:dirt');
  const rejected=block(-11,0,-6);rejected.setType('minecraft:chest');
  check(inspectRiftSite(x,z)==='surface','proteger cofre en el volumen superficial');rejected.setType('minecraft:air');
  const under=d.getBlock(chamber.min);under.setType('minecraft:chest');
  check(inspectRiftSite(x,z)==='chamber','proteger cofre subterráneo');under.setType('minecraft:stone');
  under.setType('minecraft:gray_wool');
  d.getBlock({...chamber.min,x:chamber.min.x+1}).setType('minecraft:deepslate_bricks');
  block(0,-2,0).setType('minecraft:iron_ore');block(0,-1,0).setType('minecraft:purple_wool');
  fill({x:x+3,y:y+2,z},{x:x+4,y:y+6,z},'minecraft:blue_concrete');
  const plan=inspectRiftSite(x,z);
  check(typeof plan==='object'&&plan.exit.x<x,'salida oeste disponible: '+JSON.stringify(plan));
  const operator={dimension:d,isValid:true,commandPermissionLevel:CommandPermissionLevel.GameDirectors,
    location:{x:x-24,y,z},getViewDirection:()=>({x:1,y:0,z:0}),sendMessage:()=>{}};
  await openRift(operator);
  const r=JSON.parse(world.getDynamicProperty(C.journal));
  check(r.phase==='open'&&r.s.x===x&&r.s.z===z&&r.exit.x<x,'apertura real con salida oeste');
  check(block(3,6,0).isAir&&r.band.above>3,'corte superior cubierto por el respaldo');
  world.setDynamicProperty('venue_probe:restart',true);
  console.warn('[Venue/Colocacion] ABIERTA grieta con relieve y salida oeste, ambos volúmenes protegidos');
}
world.afterEvents.worldLoad.subscribe(()=>system.runTimeout(()=>run().catch(e=>console.error('[Venue/Colocacion] FAIL '+e+' '+e.stack)),10));
