import {world,system,BlockVolume,ItemStack,BlockPermutation} from '@minecraft/server';
import {createSmithPreview,clearSmithPreview,smithForgeToken} from './bedrock/SmithPreview.js';
import {SMITH_PREVIEW as C} from './config/SmithPreview.js';
import {SMITH_CAMP_BLOCKS as PLAN} from './config/SmithCampPlan.js';
const KEY='warland_venue:smith_blocks_probe',a={x:544,y:72,z:544};
const wait=n=>new Promise(r=>system.runTimeout(r,n)),check=(v,m)=>{if(!v)throw Error(m);};
const d=()=>world.getDimension('overworld'),block=(x,y,z)=>d().getBlock({x:a.x+x,y:a.y+y,z:a.z+z});
world.afterEvents.worldLoad.subscribe(()=>system.runTimeout(()=>run().catch(e=>console.error('[Venue smith blocks] FAIL '+e.stack)),5));
async function run(){
 try{d().runCommand('tickingarea add circle 544 72 544 1 venue_smith_blocks_probe true');}catch{}
 await wait(20);
 if(world.getDynamicProperty(KEY)==='reload'){
  await wait(40);check(d().getEntities({type:C.npc}).length===0,'NPC retirado tras reinicio');
  for(const c of PLAN)check(block(c.x,c.y,c.z).isAir,'Restauración tras reinicio '+JSON.stringify(c));
  check(!world.tickingAreaManager.hasTickingArea(C.area),'Área temporal liberada');world.setDynamicProperty(KEY,undefined);
  console.warn('[Venue smith blocks] RELOAD_PASS');return;
 }
 clearSmithPreview();await wait(40);
 d().fillBlocks(new BlockVolume({x:540,y:71,z:540},{x:548,y:71,z:548}),'minecraft:stone');
 d().fillBlocks(new BlockVolume({x:540,y:72,z:540},{x:548,y:77,z:548}),'minecraft:air');
 // Resolve every state against this exact BDS before placement.
 for(const c of PLAN)try{BlockPermutation.resolve(c.type,c.states);}catch(e){throw Error(JSON.stringify(c)+' '+e);}
 block(0,0,0).setType('minecraft:chest');block(0,0,0).getComponent('minecraft:inventory').container.setItem(0,new ItemStack('minecraft:diamond',3));
 let rejected=false;try{await createSmithPreview(d(),a);}catch{rejected=true;}check(rejected,'Cofre previo rechazado');check(block(0,0,0).getComponent('minecraft:inventory').container.getItem(0).amount===3,'Cofre previo intacto');block(0,0,0).setType('minecraft:air');
 await createSmithPreview(d(),a);await wait(40);
 check(d().getEntities({type:C.npc}).length===1,'Un NPC');check(d().getEntities({type:C.camp}).length===0,'Ninguna entidad de campamento');
 const npc=d().getEntities({type:C.npc})[0],expected={x:a.x+.5+C.npcOffset.x,y:a.y+C.npcOffset.y,z:a.z+.5+C.npcOffset.z};
 check(typeof smithForgeToken(npc)==='string','Campamento ofrece sesión de forja');
 const hits=d().getEntitiesFromRay({x:expected.x,y:expected.y+1.5,z:expected.z-3},{x:0,y:0,z:1},{maxDistance:5});
 check(hits.some(hit=>hit.entity.id===npc.id),'NPC seleccionable por rayo');
 for(const axis of ['x','y','z'])check(Math.abs(npc.location[axis]-expected[axis])<.01,'Posición NPC '+axis);
 check(block(C.npcOffset.x,C.npcOffset.y,C.npcOffset.z).isAir,'NPC fuera de bloques sólidos');
 check(PLAN.length===30&&PLAN.filter(c=>c.type==='minecraft:barrel').length===1,'Distribución de 30 bloques');
 for(const c of PLAN)check(block(c.x,c.y,c.z).typeId===c.type,'Bloque real '+JSON.stringify(c));
 const barrel=PLAN.find(c=>c.type==='minecraft:barrel'),b=block(barrel.x,barrel.y,barrel.z);b.getComponent('minecraft:inventory').container.setItem(0,new ItemStack('minecraft:diamond',4));
 clearSmithPreview();check(smithForgeToken(npc)===undefined,'Retirada invalida forja');await wait(50);check(b.typeId==='minecraft:barrel'&&b.getComponent('minecraft:inventory').container.getItem(0).amount===4,'Retirada conserva contenido');
 b.getComponent('minecraft:inventory').container.clearAll();clearSmithPreview();await wait(40);
 for(const c of PLAN)check(block(c.x,c.y,c.z).isAir,'Restauración vacía');
 await createSmithPreview(d(),a);await wait(40);world.setDynamicProperty(KEY,'reload');
 console.warn('[Venue smith blocks] PREPARE_PASS '+JSON.stringify({blocks:PLAN.length,npc:1,npcOffset:C.npcOffset,campEntities:0,vanillaStates:true,containerPreserved:true,cleanup:true}));
}
