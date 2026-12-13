// Runs in a disposable BDS, including controlled interruptions of native slot writes.
import {world,system,GameMode,ItemStack,BlockVolume,ItemLockMode} from '@minecraft/server';
import {RIFT_ENCHANTMENTS} from './core/RiftEnchantments.js';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {inspectRiftLoot,claimRiftLoot,recoverPendingRiftLoot,materializeRiftLoot} from './bedrock/RiftLoot.js';
const check=(condition,label)=>{if(!condition)throw Error(label);};
const pending='warland_venue:rift_loot_pending';
const book=(book)=>({type:'minecraft:enchanted_book',quantity:1,book});
const drops=[
  {type:'warland_meteor:astral_repair_core',quantity:1},
  {type:'minecraft:wither_rose',quantity:2},
  {type:'minecraft:amethyst_shard',quantity:8},
  {type:'minecraft:enchanted_book',quantity:1,vanilla:{id:'sharpness',level:5}},
  book('counter_aegis'),
];
function blockedAfter(p,bag,predicate){
  let broken=false;
  return {
    getDynamicProperty:k=>p.getDynamicProperty(k),setDynamicProperty:(k,v)=>p.setDynamicProperty(k,v),
    getComponent:()=>({container:{size:36,
      getItem:s=>{if(broken)throw Error('Corte de prueba.');return bag.getItem(s);},
      setItem:(s,v)=>{bag.setItem(s,v);if(predicate(s,v)){broken=true;throw Error('Corte de prueba.');}},
    }}),
  };
}
async function run(){
 const d=world.getDimension('overworld'),at={x:360,y:215,z:360};
 await world.tickingAreaManager.createTickingArea('loot_test',{dimension:d,from:{x:354,y:208,z:354},to:{x:366,y:220,z:366}});
 d.fillBlocks(new BlockVolume({x:354,y:214,z:354},{x:366,y:214,z:366}),'stone');
 const p=spawnSimulatedPlayer({...at,dimension:d},'Tesoro',GameMode.Survival);
 const other=spawnSimulatedPlayer({...at,x:363,dimension:d},'Compañero',GameMode.Survival);
 for(const [id,levels] of [['protection',[4]],['unbreaking',[3]],['sharpness',[4,5]],['power',[4,5]],['looting',[3]]])
   for(const level of levels){
     const item=materializeRiftLoot({type:'minecraft:enchanted_book',quantity:1,vanilla:{id,level}});
     check(item.getComponent('enchantable').getEnchantment(id).level===level,id+level);
   }
 for(const k of Object.keys(RIFT_ENCHANTMENTS)){
   const item=materializeRiftLoot(book(k));check(item.getDynamicProperty('warland_venue:book_enchantment')===k&&item.getDynamicProperty('warland_venue:book_level')===1&&item.getLore().length,k);
 }
 console.warn('[RiftLoot] Siete combinaciones vanilla y cinco libros identificados de nivel I materializados.');
 const bag=p.getComponent('inventory').container;
 const fill=()=>{for(let n=0;n<36;n++)bag.setItem(n,new ItemStack('minecraft:cobblestone',64));};
 const reserve=id=>p.setDynamicProperty(pending,JSON.stringify({id,drops,phase:'rolled'}));
 const legacyTransaction=()=>{
   const journal=JSON.parse(p.getDynamicProperty(pending));delete journal.selected;delete journal.taken;
   p.setDynamicProperty(pending,JSON.stringify(journal));
 };
 const tally=(id)=>Array.from({length:36},(_,n)=>bag.getItem(n)).reduce((n,i)=>n+(i?.typeId===id?i.amount:0),0);
 const prep=()=>{fill();bag.setItem(0,new ItemStack('minecraft:amethyst_shard',60));for(let s=31;s<36;s++)bag.setItem(s);};
 fill();check(claimRiftLoot(p,'no_space').status==='full','lleno');
 const roll=p.getDynamicProperty(pending);
 for(const source of ['provisions','materials']){
   check(claimRiftLoot(p,'no_space',source).status==='full','reserva individual '+source);
 }
 const supplyKey=pending+'_provisions',supplyRoll=p.getDynamicProperty(supplyKey);
 check(claimRiftLoot(p,'no_space','provisions').status==='full'&&supplyRoll===p.getDynamicProperty(supplyKey),'no reroll entre cofres');
 check(roll===p.getDynamicProperty(pending),'cofre final conserva su reserva');
 const apple=materializeRiftLoot({type:'minecraft:golden_apple',quantity:1});
 check(apple.typeId==='minecraft:golden_apple'&&apple.amount===1,'manzana dorada vanilla');
 for(const source of ['provisions','materials']){
   const view=inspectRiftLoot(other,'no_space',source);
   check(view.status==='ready'&&view.rows.length===2,'dos pilas de exploración '+source);
   check(claimRiftLoot(other,'no_space',source,1).status==='delivered'&&inspectRiftLoot(other,'no_space',source).rows[0].index===0,'retiro de la segunda pila de exploración '+source);
   check(claimRiftLoot(other,'no_space',source).status==='delivered'&&claimRiftLoot(other,'no_space',source).status==='already','recibo separado '+source);
 }
 // A one-pile personal exploration roll from the previous release stays one pile.
 other.setDynamicProperty(supplyKey,JSON.stringify({id:'legacy_provisions',source:'provisions',phase:'rolled',drops:[{type:'minecraft:bread',quantity:2}]}));
 const bread=inspectRiftLoot(other,'legacy','provisions');
 check(bread.status==='ready'&&bread.rows.length===1&&bread.rows[0].drop.quantity===2&&bread.rows[0].drop.type==='minecraft:bread','tirada antigua de provisiones');
 check(claimRiftLoot(other,'legacy','provisions',0).status==='delivered'&&claimRiftLoot(other,'legacy','provisions',0).status==='already','una sola entrega de tirada antigua');
 console.warn('[RiftLoot] EXPLORATION_PASS dos reservas independientes y cofre final estable con bolsa llena; otro defensor cobra ambos una vez.');
 check(claimRiftLoot(p,'no_space').status==='full'&&roll===p.getDynamicProperty(pending),'reintento conserva tirada');
 check(!recoverPendingRiftLoot(p)&&tally('minecraft:cobblestone')===36*64,'registro lleno no autoriza fuera de sesión');
 // A paid receipt and an uncollected legacy roll from 0.1.106 retain their identity.
 p.setDynamicProperty('warland_venue:rift_loot_paid_legacy','1');
 check(inspectRiftLoot(p,'legacy').status==='already','recibo previo');
 reserve('pick');fill();
 const offered=()=>inspectRiftLoot(p,'pick');
 const rowIds=()=>offered().rows.map(r=>r.index).join(',');
 check(rowIds()==='0,1,2,3,4'&&JSON.stringify(offered().rows.map(r=>r.drop))===JSON.stringify(drops),'inspección del registro anterior');
 check(tally('minecraft:cobblestone')===36*64&&!recoverPendingRiftLoot(p),'abrir/cerrar sin entregar');
 bag.setItem(35);
 check(claimRiftLoot(p,'pick','altar',4).status==='delivered','retirada de una pila');
 check(bag.getItem(35).getDynamicProperty('warland_venue:book_enchantment')==='counter_aegis','libro elegido');
 check(claimRiftLoot(p,'pick','altar',4).status==='already','índice obsoleto');
 const leftover=p.getDynamicProperty(pending);
 check(rowIds()==='0,1,2,3'&&!recoverPendingRiftLoot(p)&&p.getDynamicProperty(pending)===leftover,'persistencia de sobrantes y reapertura');
 check(claimRiftLoot(p,'pick','altar',3).status==='full'&&claimRiftLoot(p,'pick').status==='full'&&p.getDynamicProperty(pending)===leftover,'inventario lleno tras retirar una fila');
 bag.setItem(0,new ItemStack('minecraft:amethyst_shard',61));bag.setItem(33);
 const split=blockedAfter(p,bag,(slot,item)=>slot===0&&item?.lockMode===ItemLockMode.slot);
 check(claimRiftLoot(split,'pick','altar',2).status==='retry','corte de una pila dividida');
 check(recoverPendingRiftLoot(p)?.status==='delivered'&&tally('minecraft:amethyst_shard')===69&&rowIds()==='0,1,3','recuperación solo de la pila solicitada');
 bag.setItem(31);
 const used=blockedAfter(p,bag,(slot,item)=>slot===31&&item?.lockMode===ItemLockMode.none);
 check(claimRiftLoot(used,'pick','altar',1).status==='retry','corte tras entregar una pila');
 bag.setItem(31);
 check(recoverPendingRiftLoot(p)?.status==='delivered'&&tally('minecraft:wither_rose')===0&&rowIds()==='0,3','pila consumida no se clona al completar el registro');
 bag.setItem(32);
 check(claimRiftLoot(p,'pick').status==='delivered'&&offered().status==='already','retirar todo para cerrar el recibo');
 check(tally('minecraft:enchanted_book')===2&&tally(drops[0].type)===1&&tally('minecraft:amethyst_shard')===69,'saldo exacto');
 console.warn('[RiftLoot] ROWS_PASS abrir y cerrar, retirar por índice estable, bolsa llena tras retiro, sobrantes, cortes antes/después del commit y retirar todo.');
 prep();reserve('interrupted');
 const partial=blockedAfter(p,bag,(_,item)=>item?.lockMode===ItemLockMode.slot);
 check(claimRiftLoot(partial,'interrupted').status==='retry','corte staging');
 check(bag.getItem(31)?.lockMode===ItemLockMode.slot,'marca persistente de staging');
 legacyTransaction();
 const resumed=recoverPendingRiftLoot(p);check(resumed?.status==='delivered','reanudación staging '+JSON.stringify(resumed));
 check(tally('minecraft:amethyst_shard')===68 && tally('minecraft:enchanted_book')===2&&tally('minecraft:wither_rose')===2,'cantidades');
 check(claimRiftLoot(p,'interrupted').status==='already','recibo contra cobro duplicado');
 prep();reserve('committed');
 const first=blockedAfter(p,bag,(s,item)=>s===31&&item?.lockMode===ItemLockMode.none);
 check(claimRiftLoot(first,'committed').status==='retry','corte tras commit');
 legacyTransaction();
 bag.setItem(31); // The first reward was already delivered and used.
 check(recoverPendingRiftLoot(p)?.status==='delivered'&&tally(drops[0].type)===0,'la recuperación no duplica el ítem consumido');
 check(tally('minecraft:amethyst_shard')===68&&claimRiftLoot(p,'committed').status==='already','saldo y recibo finales');
 check(claimRiftLoot(other,'committed').status==='delivered','tirada y recibo independientes por jugador');
 check(!d.getEntities({type:'minecraft:item',location:at,maxDistance:12}).length,'botín caído');
 console.warn('[RiftLoot] PASS lleno sin cambios, tirada estable, fusión 60+8 en dos ranuras, corte antes y después del commit, segundo defensor y cero ítems en el suelo.');
}
world.afterEvents.worldLoad.subscribe(()=>system.runTimeout(()=>run().catch(err=>console.error('[RiftLoot] FAIL '+err+' '+err.stack)),10));
