// Solo Venue Smoke. Mismo adaptador de compra, entidad con inventario y DP nativos.
import {world,system,ItemStack,EnchantmentTypes} from '@minecraft/server';
import {PHASE,CUT,RECIPE} from './forge_purchase_control.js';
import {prepareForgeCandidate,snapshotForgeItem,forgePurchasePort} from './bedrock/Forge.js';
import {FORGE_RECIPES,DAGGERS_FORGE_RECIPE,makeForgePlan,makeDaggersForgePlan,sameItem} from './equipment/ForgePlan.js';
import {FORGE_RECEIPT,withForgeFuel,assertPurchase,applyPurchase,recoverPurchase} from './equipment/ForgePurchase.js';
import {Journal} from './core/Persistence.js';
const KEY='warland_venue:forge_purchase_probe',area='venue_forge_purchase_probe',at={x:608.5,y:73,z:608.5};
const wait=n=>new Promise(r=>system.runTimeout(r,n)),check=(ok,message)=>{if(!ok)throw Error(message);};
const log=(stage,data)=>console.warn('[Venue purchase probe] '+stage+' '+JSON.stringify(data));
world.afterEvents.worldLoad.subscribe(()=>system.runTimeout(()=>run().catch(e=>console.error('[Venue purchase probe] FAIL '+String(e)+' '+e.stack)),5));
async function run(){
 const d=world.getDimension('overworld');
 if(!world.tickingAreaManager.hasTickingArea(area))await world.tickingAreaManager.createTickingArea(area,{dimension:d,from:{x:608,y:71,z:608},to:{x:611,y:76,z:611}});
 await wait(25);
 const actorId=world.getDynamicProperty(KEY);let actor=typeof actorId==='string'?world.getEntity(actorId):undefined;
 if(PHASE==='setup'){
  if(actor?.isValid)actor.remove();
  d.getBlock({x:608,y:72,z:608}).setType('minecraft:stone');
  actor=d.spawnEntity('minecraft:chest_minecart',at);world.setDynamicProperty(KEY,actor.id);
  const box=actor.getComponent('minecraft:inventory').container;
  const base=new ItemStack(RECIPE==='daggers'?'minecraft:stick':FORGE_RECIPES[RECIPE].baseId,RECIPE==='daggers'?2:1);
  if(RECIPE!=='daggers'){
   base.nameTag='Prueba nativa de forja';base.getComponent('minecraft:durability').damage=30;
   base.getComponent('minecraft:enchantable').addEnchantment({type:EnchantmentTypes.get('unbreaking'),level:3});
   if(RECIPE==='scythe')base.getComponent('minecraft:enchantable').addEnchantment({type:EnchantmentTypes.get('sharpness'),level:4});
  }
  base.setLore(['Datos del propietario']);if(RECIPE!=='daggers')base.setDynamicProperty('warland_venue:probe_custom','conservar');
  box.setItem(0,base);box.setItem(1,new ItemStack(RECIPE==='daggers'?'warland_meteor:dark_ingot':FORGE_RECIPES[RECIPE].materialId,5));
  box.setItem(2,new ItemStack('minecraft:blaze_powder',4));box.setItem(12,new ItemStack('minecraft:diamond',7));
  const output=RECIPE==='daggers'?new ItemStack(DAGGERS_FORGE_RECIPE.outputId):prepareForgeCandidate(base,RECIPE);
  output.setDynamicProperty(FORGE_RECEIPT,'native-purchase');
  const slots=Array.from({length:36},(_,i)=>i<box.size?snapshotForgeItem(box.getItem(i)):null);
  const plan=withForgeFuel(RECIPE==='daggers'?makeDaggersForgePlan(slots,snapshotForgeItem(output),[3]):makeForgePlan(RECIPE,0,slots,snapshotForgeItem(output)),slots);
  const record={schema:2,id:'native-purchase',playerId:actor.id,sample:false,stage:'prepared',applied:0,plan};assertPurchase(record);
  actor.setDynamicProperty('warland_venue:probe_expected',JSON.stringify(record));
  log('SETUP_PASS',{recipe:RECIPE,actor:actor.typeId});return;
 }
 check(actor?.isValid,'Fixture nativa conservada');const box=actor.getComponent('minecraft:inventory').container;
 const expected=JSON.parse(actor.getDynamicProperty('warland_venue:probe_expected'));assertPurchase(expected);
 const journal=new Journal(actor,assertPurchase,'warland_venue:forge_purchase'),port=forgePurchasePort(actor,expected,box);
 if(PHASE==='cut'){
  let stopped=false;
  try{applyPurchase(expected,{...port,save:r=>{
   port.save(r);
   if((CUT==='committed'&&r.stage==='committed')||(r.stage==='applying'&&r.applied===Number(CUT))){stopped=true;throw Error('INJECTED_CUT');}
  }});}catch(e){if(!stopped)throw e;}
  check(stopped,'Punto de corte alcanzado');log('CUT_READY',{recipe:RECIPE,cut:CUT});return;
 }
 check(PHASE==='check','Fase conocida');
 const saved=journal.read();
 const result=saved?recoverPurchase(saved,forgePurchasePort(actor,saved,box)):undefined;
 const after=expected.plan.changes.every(c=>sameItem(snapshotForgeItem(box.getItem(c.slot)),c.after));
 const before=expected.plan.changes.every(c=>sameItem(snapshotForgeItem(box.getItem(c.slot)),c.before));
 check(after||before,'Saldo mixto tras recuperar');
 if(result?.stage==='committed')check(after,'Recibo terminado coincide con inventario después del corte');
 if(result?.stage==='aborted'||!result)check(before,'Sin transacción cobrada conserva antes');
 check(box.getItem(12)?.typeId==='minecraft:diamond'&&box.getItem(12).amount===7,'Objetos ajenos intactos');
 if(result){const snapshot=Array.from({length:box.size},(_,i)=>snapshotForgeItem(box.getItem(i)));recoverPurchase(result,forgePurchasePort(actor,result,box));check(JSON.stringify(snapshot)===JSON.stringify(Array.from({length:box.size},(_,i)=>snapshotForgeItem(box.getItem(i)))),'Segunda recuperación no repite');}
 log('CHECK_PASS',{recipe:RECIPE,cut:CUT,record:saved?.stage??'absent',result:result?.stage??'no-charge',outcome:after?'after':'before',nameAndEnchants:after&&RECIPE!=='daggers'?box.getItem(0).nameTag:undefined,foreign:7,actor:'chest_minecart; no es Player'});
}
