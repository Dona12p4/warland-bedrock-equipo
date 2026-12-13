// Only loaded by smoke_smith_preview.py into the isolated world.
import {world,system,BlockVolume,ItemStack} from '@minecraft/server';
import {createSmithPreview,clearSmithPreview} from './bedrock/SmithPreview.js';
import {SMITH_PREVIEW as C} from './config/SmithPreview.js';
const KEY='warland_venue:smith_preview_probe',anchor={x:512.5,y:72,z:512.5};
const check=(c,m)=>{if(!c)throw Error(m);},wait=n=>new Promise(resolve=>system.runTimeout(resolve,n));
world.afterEvents.worldLoad.subscribe(()=>system.runTimeout(()=>run().catch(e=>console.error('[Venue smith probe] FAIL '+e.stack)),5));
async function run(){
 const d=world.getDimension('overworld'),count=()=>[...d.getEntities({type:C.npc}),...d.getEntities({type:C.camp})].length;
 try{d.runCommand('tickingarea add circle 512 72 512 1 venue_smith_probe true');}catch{}
 await wait(15);
 if(world.getDynamicProperty(KEY)==='reload'){
  await wait(25);check(count()===0,'Limpieza tras recarga');check(world.getDynamicProperty(C.sessionKey)===undefined,'Registro liberado');
  world.setDynamicProperty(KEY,undefined);console.warn('[Venue smith probe] RELOAD_PASS');return;
 }
 clearSmithPreview();
 d.fillBlocks(new BlockVolume({x:508,y:71,z:508},{x:516,y:71,z:516}),'minecraft:stone');
 d.fillBlocks(new BlockVolume({x:508,y:72,z:508},{x:516,y:76,z:516}),'minecraft:air');
 const chest=d.getBlock({x:512,y:72,z:512});chest.setType('minecraft:chest');
 chest.getComponent('minecraft:inventory').container.setItem(0,new ItemStack('minecraft:diamond',3));
 let rejected=false;try{createSmithPreview(d,anchor);}catch{rejected=true;}
 check(rejected&&count()===0,'No coloca sobre cofre');check(chest.getComponent('minecraft:inventory').container.getItem(0).amount===3,'Cofre intacto');
 chest.setType('minecraft:air');
 const before=[];for(let x=509;x<=515;x++)for(let z=509;z<=515;z++)for(let y=71;y<=74;y++)before.push([x,y,z,d.getBlock({x,y,z}).typeId]);
 createSmithPreview(d,anchor);await wait(5);check(count()===2,'Dos entidades cargadas');
 let duplicate=false;try{createSmithPreview(d,anchor);}catch{duplicate=true;}check(duplicate&&count()===2,'No duplica');
 const npc=d.getEntities({type:C.npc})[0];npc.applyDamage(7);await wait(2);check(npc.getComponent('minecraft:health').currentValue===20,'Daño bloqueado');
 npc.remove();await wait(25);check(count()===0,'Retirada de escena incompleta');
 createSmithPreview(d,anchor);clearSmithPreview();await wait(2);check(count()===0,'Retirada manual');
 for(const [x,y,z,id] of before)check(d.getBlock({x,y,z}).typeId===id,'Terreno intacto');
 createSmithPreview(d,anchor);world.setDynamicProperty(KEY,'reload');
 console.warn('[Venue smith probe] PREPARE_PASS '+JSON.stringify({entities:count(),blocksUnchanged:before.length,duplicateRejected:true,containerPreserved:true,damageBlocked:true,incompleteSceneRemoved:true}));
}
