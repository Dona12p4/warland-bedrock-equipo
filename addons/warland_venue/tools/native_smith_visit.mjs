// Sonda exclusivamente del servidor aislado temporal; no requiere ni crea jugadores.
import {world,system,BlockVolume,ItemStack,EnchantmentTypes} from '@minecraft/server';
import {Journal} from './core/Persistence.js';
import {validateCamp} from './core/SmithCamp.js';
import {createSmithPreview,clearSmithPreview,smithForgeToken,smithVisitId} from './bedrock/SmithPreview.js';
import {searchSmith} from './bedrock/EventSchedule.js';
import {eventSettings,saveEventSettings} from './bedrock/EventSettings.js';
import {SMITH_PREVIEW as C} from './config/SmithPreview.js';
import {prepareForgeCandidate,snapshotForgeItem,forgePurchasePort} from './bedrock/Forge.js';
import {makeForgePlan,sameItem} from './equipment/ForgePlan.js';
import {withForgeFuel,applyPurchase,recoverPurchase,assertPurchase,FORGE_RECEIPT} from './equipment/ForgePurchase.js';
import {assertQuota,quotaUsed} from './core/SmithVisit.js';
import {PHASE} from './smith_probe_control.js';
const wait=n=>new Promise(r=>system.runTimeout(r,n));
const check=(v,m)=>{if(!v)throw Error(m);};
const log=(m,d)=>console.warn('[Venue smith probe] '+m+' '+JSON.stringify(d));
const camp=new Journal(world,validateCamp,C.journalKey),key='warland_venue:smith_probe';
world.afterEvents.worldLoad.subscribe(()=>system.runTimeout(()=>run().catch(e=>console.error('[Venue smith probe] FAIL '+e+' '+e.stack)),30));
async function run(){
 const d=world.getDimension('overworld'),area='warland_venue_smith_probe';
 if(!world.tickingAreaManager.hasTickingArea(area))await world.tickingAreaManager.createTickingArea(area,{dimension:d,from:{x:780,y:0,z:780},to:{x:820,y:0,z:820}});
 await wait(20);
 if(PHASE==='search'){
  await searchSmith({state:{settings:{exclusions:[]}},isSearching:()=>false});await wait(40);
  const r=camp.read(),spawn=world.getDefaultSpawnLocation();check(r?.phase==='open'&&r.visit,'Búsqueda produjo visita');
  const distance=Math.hypot(r.anchor.x-spawn.x,r.anchor.z-spawn.z);check(distance>=199&&distance<=801,'Anillo 200–800 redondeado');
  check(!world.tickingAreaManager.hasTickingArea('warland_venue_smith_search'),'Área de búsqueda liberada');
  clearSmithPreview();await wait(30);check(camp.read().phase==='idle','Visita encontrada retirada');
  log('SEARCH_PASS',{distance,anchor:r.anchor,searchAreaRemoved:true,cleaned:true});return;
 }
 if(PHASE==='setup'){
  saveEventSettings({...eventSettings(),smithHours:72,meteorHours:240});
  d.fillBlocks(new BlockVolume({x:780,y:79,z:780},{x:820,y:79,z:820}),'minecraft:stone');
  d.fillBlocks(new BlockVolume({x:780,y:80,z:780},{x:820,y:86,z:820}),'minecraft:air');
  await createSmithPreview(d,{x:800,y:80,z:800},{short:false,minutes:35});await wait(40);
  const r=camp.read();check(r?.phase==='open'&&r.visit?.announced,'Visita abierta y anunciada');
  const actor=d.spawnEntity('minecraft:chest_minecart',{x:810.5,y:80,z:810.5}),box=actor.getComponent('minecraft:inventory').container;
  const base=new ItemStack('minecraft:netherite_axe');base.nameTag='Custodia nativa';base.getComponent('minecraft:enchantable').addEnchantment({type:EnchantmentTypes.get('unbreaking'),level:3});
  box.setItem(0,base);box.setItem(1,new ItemStack('warland_meteor:dark_ingot',6));box.setItem(2,new ItemStack('minecraft:blaze_powder',4));
  const output=prepareForgeCandidate(base,'scythe');output.setDynamicProperty(FORGE_RECEIPT,'smith-native-receipt');
  const slots=Array.from({length:36},(_,i)=>i<box.size?snapshotForgeItem(box.getItem(i)):null);
  const plan=withForgeFuel(makeForgePlan('scythe',0,slots,snapshotForgeItem(output)),slots);
  const record={schema:2,id:'smith-native-receipt',playerId:actor.id,sample:false,visitId:r.visit.id,stage:'prepared',applied:0,plan};assertPurchase(record);
  const port=forgePurchasePort(actor,record,box);let cut=false;
  try{applyPurchase(record,{...port,save:v=>{port.save(v);if(v.stage==='applying'&&v.applied===1){cut=true;throw Error('CUT');}}});}catch(e){if(!cut)throw e;}
  check(cut,'Corte parcial alcanzado');world.setDynamicProperty(key,JSON.stringify({id:r.visit.id,end:r.visit.endsAt,actor:actor.id}));
  log('SETUP_PASS',{visit:r.visit.id,until:r.visit.endsAt,cells:r.cells.length,purchase:'parcial durable; actor chest_minecart, no Player'});return;
 }
 const old=JSON.parse(world.getDynamicProperty(key));
 if(PHASE==='resume'){
  check(eventSettings().smithHours===72&&eventSettings().meteorHours===240&&!eventSettings().smithAuto&&!eventSettings().meteorAuto,'Programación persiste sin encender automatismos');
  const r=camp.read();check(r?.phase==='open'&&r.visit.id===old.id&&r.visit.endsAt===old.end,'Visita conserva identidad y vencimiento');
  const npcs=d.getEntities({type:C.npc});check(npcs.length===1&&smithForgeToken(npcs[0])===old.id&&smithVisitId(npcs[0])===old.id,'Un NPC vinculado a misma visita');
  const actor=world.getEntity(old.actor),box=actor.getComponent('minecraft:inventory').container;
  const j=new Journal(actor,assertPurchase,'warland_venue:forge_purchase'),record=j.read(),port=forgePurchasePort(actor,record,box);
  const done=recoverPurchase(record,port);check(done.stage==='committed','Compra recuperada');
  check(box.getItem(0).typeId==='warland_meteor:void_scythe'&&box.getItem(0).nameTag==='Custodia nativa'&&box.getItem(0).getComponent('minecraft:enchantable').getEnchantments()[0].level===3,'Datos nativos conservados');
  check(box.getItem(1).amount===3&&box.getItem(2).amount===2,'Un solo cobro');
  check(quotaUsed(new Journal(actor,assertQuota,'warland_venue:smith_quota').read(),old.id)===1,'Un solo cupo');recoverPurchase(done,port);
  r.visit={...r.visit,endsAt:Date.now()+20000,durationMs:180000,short:true,warned:false};camp.write(r);
  log('RESUME_PASS',{sameVisit:true,sameDeadline:true,npc:1,costOnce:true,quota:1,nativeMetadata:true});return;
 }
 check(PHASE==='expire','Fase inválida');
 for(let i=0;i<45&&camp.read()?.phase!=='idle';i++)await wait(20);
 const r=camp.read();check(r?.phase==='idle','Retirada completada al vencer');check(d.getEntities({type:C.npc}).length===0,'NPC retirado');
 check(r.cells.every(c=>d.getBlock(c.p).typeId===c.before.type),'Terreno recuperado');
 check(!world.tickingAreaManager.hasTickingArea(C.area),'Carga temporal de campamento retirada');
 log('EXPIRE_PASS',{restored:r.cells.length,npc:0,areaRemoved:true});
}
