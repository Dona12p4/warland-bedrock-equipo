import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
const data=code=>'data:text/javascript,'+encodeURIComponent(code);
const engine=data(`
const signal=()=>({subscribe(fn){this.handler=fn;}});
export class ItemStack {
 constructor(typeId,amount=1){this.typeId=typeId;this.amount=amount;this.keepOnDeath=false;this.lockMode='none';this.props={};this.lore=[];this.destroy=[];this.place=[];this.durability={damage:0,maxDurability:2031,unbreakable:false};}
 clone(){const n=new ItemStack(this.typeId,this.amount);Object.assign(n,JSON.parse(JSON.stringify(this)));return n;}
 getComponent(id){if(id==='minecraft:durability'&&!this.typeId.endsWith('ingot'))return this.durability;if(id==='minecraft:enchantable')return {getEnchantments:()=>[]};}
 getRawLore(){return this.lore;}getLore(){return this.lore.map(x=>typeof x==='string'?x:x.text);}setLore(v){this.lore=v;}
 getDynamicPropertyIds(){return Object.keys(this.props);}getDynamicProperty(k){return this.props[k];}setDynamicProperty(k,v){this.props[k]=v;}
 getCanDestroy(){return this.destroy;}setCanDestroy(v){this.destroy=v;}getCanPlaceOn(){return this.place;}setCanPlaceOn(v){this.place=v;}
}
export const system={run:fn=>fn(),runTimeout:fn=>fn()};
export const world={store:new Map(),camera:false,writes:0,shows:0,
 beforeEvents:{playerInteractWithEntity:signal(),entityHurt:signal()},
 afterEvents:{playerSpawn:signal(),playerLeave:signal(),entityLoad:signal()},
 getDynamicProperty(k){return this.store.get(k);},setDynamicProperty(k,v){this.store.set(k,v);},getAllPlayers(){return [];},
 getDimension(){return this.dimension;},getEntity(){return this.npc;}
};
world.dimension={id:'overworld',getEntities:()=>world.npc?.isValid?[world.npc]:[],
 getBlock:p=>({isAir:p.y>=64,isLiquid:false}),
 spawnEntity(){const npc={id:'npc-1',isValid:true,props:{},tags:new Set(),location:{x:2,y:64,z:0},dimension:this,
 addTag(t){this.tags.add(t);},hasTag(t){return this.tags.has(t);},getDynamicProperty(k){return this.props[k];},setDynamicProperty(k,v){this.props[k]=v;},remove(){this.isValid=false;}};world.npc=npc;return npc;}
};
`);
const forms=data(`import {world} from ${JSON.stringify(engine)};
export const FormCancelationReason={UserBusy:'busy'};
export class ActionFormData {
 constructor(){this.buttons=[];}title(v){this.heading=v;return this;}body(v){this.text=v;return this;}button(v,icon){this.buttons.push({text:v,icon});return this;}
 async show(){world.shows++;world.forms?.push(this);world.onShow?.(this);return world.answers?.shift()??{selection:0,canceled:false};}
}
`);
const camera=data(`import {world} from ${JSON.stringify(engine)};export const isCameraActive=()=>world.camera;`);
const smith=data(`import {world} from ${JSON.stringify(engine)};export const smithVisitId=e=>world.camp?.visitId;export const smithForgeToken=e=>e.isValid&&world.camp?.id===e.id?world.camp.token:undefined;`);
const permissions=data('export const isVenueOperator=p=>p.operator===true;export const requireVenueOperator=p=>{if(p.operator===false)throw Error("Sin permiso");};');
registerHooks({resolve(specifier,context,next){
 if(specifier==='@minecraft/server')return {url:engine,shortCircuit:true};
 if(specifier==='@minecraft/server-ui')return {url:forms,shortCircuit:true};
 if(context.parentURL?.endsWith('/src/bedrock/Forge.js')){
  const url={'./Presentation.js':camera,'./Permissions.js':permissions,'./SmithPreview.js':smith}[specifier];if(url)return {url,shortCircuit:true};
 }
 return next(specifier,context);
}});
const {world,ItemStack}=await import('@minecraft/server');
const {registerForge,openForgeLaboratory,closeForgeLaboratory,giveForgeSamples,getForgeSamplesStatus,snapshotForgeItem,armForgeRecoveryTest,retryForgeRecovery}=await import('../src/bedrock/Forge.js');
const {Journal}=await import('../src/core/Persistence.js');
const {assertForgeRecord}=await import('../src/equipment/ForgeRecovery.js');
const {makeForgePlan}=await import('../src/equipment/ForgePlan.js');
const {FORGE_SAMPLE_LORE}=await import('../src/config/ForgeMessages.js');
const {FORGE_OFFERS}=await import('../src/config/ForgeCatalog.js');
const sampleKey='warland_venue:forge_sample';
function mark(item,base=false){item.setLore([FORGE_SAMPLE_LORE]);if(base)item.setDynamicProperty(sampleKey,'test-sample');return item;}
registerForge();
const flush=()=>new Promise(resolve=>setImmediate(resolve));
test('Adaptador real: cámara impide abrir y confirmar forja; sin cámara conserva el flujo',async()=>{
 for(const mode of ['before','during','none']){
  world.store.clear();world.camera=mode==='before';world.writes=0;world.shows=0;
  world.onShow=()=>{if(mode==='during')world.camera=true;};
  const slots=Array(36).fill(undefined);slots[0]=mark(new ItemStack('minecraft:netherite_axe'),true);slots[1]=mark(new ItemStack('warland_meteor:dark_ingot',3));
  const container={size:36,getItem:i=>slots[i]?.clone(),setItem(i,item){world.writes++;slots[i]=item?.clone();}};
  const player={id:'camera-'+mode,isValid:true,selectedSlotIndex:0,dimension:world.dimension,location:{x:0,y:64,z:0},messages:[],
   props:{},getDynamicProperty(k){return this.props[k];},setDynamicProperty(k,v){this.props[k]=v;},getViewDirection:()=>({x:1,y:0,z:0}),sendMessage(text){this.messages.push(text);},getComponent:id=>id==='minecraft:inventory'?{container}:id==='minecraft:health'?{currentValue:20}:undefined};
  openForgeLaboratory(player);
  const interaction={player,target:world.npc,cancel:false};world.beforeEvents.playerInteractWithEntity.handler(interaction);await flush();
  assert.equal(interaction.cancel,true);
  if(mode==='none'){assert.equal(world.writes,2);assert.equal(slots[0].typeId,'warland_meteor:void_scythe');assert.equal(slots[1],undefined);}
  else {assert.equal(world.writes,0);assert.equal(slots[0].typeId,'minecraft:netherite_axe');assert.equal(slots[1].amount,3);assert.equal(world.store.size,0);assert.ok(player.messages.includes('[Venue] El Herrero no está disponible ahora.'));}
  assert.equal(world.shows,mode==='before'?0:1);closeForgeLaboratory(player);
 }
});
function setup(id){
 world.store.clear();world.camera=false;world.writes=0;world.shows=0;world.onShow=undefined;world.answers=undefined;world.forms=[];world.camp=undefined;world.testVisitId=undefined;world.campFuel=64;
 const slots=Array(36).fill(undefined),state={failAt:Infinity,beforeWrite:undefined};
 const container={size:36,getItem:i=>slots[i]?.clone(),setItem(i,item){world.writes++;state.beforeWrite?.();if(world.writes===state.failAt)throw Error('inventory write');slots[i]=item?.clone();}};
 const player={id,isValid:true,selectedSlotIndex:0,dimension:world.dimension,location:{x:0,y:64,z:0},messages:[],
  props:{},getDynamicProperty(k){return this.props[k];},setDynamicProperty(k,v){this.props[k]=v;},getViewDirection:()=>({x:1,y:0,z:0}),sendMessage(text){this.messages.push(text);},getComponent:id=>id==='minecraft:inventory'?{container}:id==='minecraft:health'?{currentValue:20}:undefined};
 return {slots,player,state};
}
async function visit(player){openForgeLaboratory(player);world.beforeEvents.playerInteractWithEntity.handler({player,target:world.npc,cancel:false});await flush();closeForgeLaboratory(player);}
test('Muestras: ocho ranuras libres, recibo anterior al primer ítem y entrega única',()=>{
 const {slots,player,state}=setup('sample-delivery');state.beforeWrite=()=>assert.ok(world.store.has('warland_venue:forge_samples:'+player.id));
 giveForgeSamples(player);assert.equal(world.writes,8);
 assert.deepEqual(slots.slice(0,7).map(x=>[x.typeId,x.amount]),[['minecraft:netherite_spear',1],['minecraft:netherite_axe',1],['warland_meteor:light_ingot',2],['warland_meteor:dark_ingot',5],['minecraft:bow',1],['minecraft:arrow',64],['minecraft:stick',2]]);
 for(const item of slots.slice(0,7))assert.ok(item.getLore().includes(FORGE_SAMPLE_LORE));
 assert.equal(typeof slots[0].getDynamicProperty(sampleKey),'string');assert.equal(typeof slots[1].getDynamicProperty(sampleKey),'string');
 assert.equal(slots[2].getDynamicProperty(sampleKey),undefined);assert.equal(slots[3].getDynamicProperty(sampleKey),undefined);
 giveForgeSamples(player);assert.equal(world.writes,8);assert.equal(JSON.parse(world.store.get('warland_venue:forge_samples:'+player.id)).stage,'delivered');
});
test('Muestras: espacio insuficiente y jugador no operador no reciben ni registran entrega',()=>{
 const {slots,player}=setup('sample-full');for(let i=0;i<33;i++)slots[i]=new ItemStack('minecraft:stone',64);
 giveForgeSamples(player);assert.equal(world.writes,0);assert.equal(world.store.size,0);
 slots.fill(undefined);player.operator=false;assert.throws(()=>giveForgeSamples(player),/permiso/);assert.equal(world.writes,0);assert.equal(world.store.size,0);
});
test('Muestras: fallo parcial conserva recibo y nunca repite ni completa automáticamente',()=>{
 const {slots,player,state}=setup('sample-failure');state.failAt=2;
 const old=console.warn;console.warn=()=>{};try{giveForgeSamples(player);}finally{console.warn=old;}
 assert.equal(slots.filter(Boolean).length,1);assert.equal(JSON.parse(world.store.get('warland_venue:forge_samples:'+player.id)).applied,1);
 state.failAt=Infinity;giveForgeSamples(player);assert.equal(world.writes,2);assert.equal(slots.filter(Boolean).length,1);
});
test('Forja pública rechaza base personal, marca incompleta y lingotes personales',async()=>{
 for(const mode of ['personal','lore-only','property-only','personal-ingots','mixed-short']){
  const {slots,player}=setup('reject-'+mode);slots[0]=new ItemStack('minecraft:netherite_axe');slots[1]=new ItemStack('warland_meteor:dark_ingot',64);
  if(mode==='lore-only')mark(slots[0]);
  if(mode==='property-only')slots[0].setDynamicProperty(sampleKey,'test');
  if(mode==='personal-ingots'||mode==='mixed-short')mark(slots[0],true);
  if(mode==='mixed-short')slots[2]=mark(new ItemStack('warland_meteor:dark_ingot',1));
  await visit(player);assert.equal(world.writes,0);assert.equal(world.store.size,0);assert.equal(slots[0].typeId,'minecraft:netherite_axe');assert.equal(slots[1].amount,64);
  assert.equal(world.shows,0);assert.ok(player.messages.some(x=>x.includes('equipo personal')||x.includes('materiales de muestra')));
 }
});
test('Forja pública solo consume lingotes marcados y conserva marca en arma resultante',async()=>{
 const {slots,player}=setup('sample-forge');slots[0]=mark(new ItemStack('minecraft:netherite_axe'),true);slots[1]=new ItemStack('warland_meteor:dark_ingot',64);slots[2]=mark(new ItemStack('warland_meteor:dark_ingot',3));
 const bag=player.getComponent('minecraft:inventory').container,get=bag.getItem;
 let reads=0,previewReads=0;
 bag.getItem=i=>{reads++;return get(i);};world.onShow=()=>{previewReads=reads;};
 await visit(player);assert.equal(world.writes,2);assert.equal(slots[1].amount,64);assert.equal(slots[2],undefined);
 assert.equal(previewReads,37);assert.ok(reads>previewReads);
 assert.equal(slots[0].typeId,'warland_meteor:void_scythe');assert.ok(slots[0].getLore().includes(FORGE_SAMPLE_LORE));assert.equal(slots[0].getDynamicProperty(sampleKey),'test-sample');
});
test('Repetir muestras exige confirmación vigente aunque se haya vaciado el inventario',()=>{
 const {slots,player}=setup('repeat-cleared');giveForgeSamples(player);
 const key='warland_venue:forge_samples:'+player.id,old=world.store.get(key),status=getForgeSamplesStatus(player);
 assert.equal(status.state,'delivered');slots.fill(undefined);
 giveForgeSamples(player);assert.equal(world.writes,8);assert.equal(slots.filter(Boolean).length,0);
 const options={repeatCompleted:true,expectedReceiptId:status.repeatToken};giveForgeSamples(player,options);
 assert.equal(world.writes,16);assert.equal(slots.filter(Boolean).length,8);
 assert.equal(world.store.get(key+':history:'+status.repeatToken),old);
 assert.equal(JSON.parse(world.store.get(key)).previousId,status.repeatToken);
 giveForgeSamples(player,options);assert.equal(world.writes,16,'Doble clic con confirmación vieja no entrega otro kit');
 assert.ok(player.messages.at(-1).includes('cambió'));
});
test('Repetir no retira muestras anteriores y conserva todos los recibos previos',()=>{
 const {slots,player}=setup('repeat-keep');giveForgeSamples(player);
 const first=slots.slice(0,7).map(x=>JSON.stringify(x)),key='warland_venue:forge_samples:'+player.id;
 const receipts=[];
 for(let i=0;i<2;i++){
  const {repeatToken}=getForgeSamplesStatus(player);receipts.push([repeatToken,world.store.get(key)]);
  giveForgeSamples(player,{repeatCompleted:true,expectedReceiptId:repeatToken});
 }
 assert.equal(slots.filter(Boolean).length,24);assert.deepEqual(slots.slice(0,7).map(x=>JSON.stringify(x)),first);
 for(const [id,raw] of receipts)assert.equal(world.store.get(key+':history:'+id),raw);
});
test('Repetir revalida permisos, cámara y ocho ranuras al confirmar',()=>{
 const {slots,player}=setup('repeat-gates');giveForgeSamples(player);
 const options={repeatCompleted:true,expectedReceiptId:getForgeSamplesStatus(player).repeatToken};
 player.operator=false;assert.throws(()=>giveForgeSamples(player,options),/permiso/);assert.equal(world.writes,8);
 player.operator=true;world.camera=true;giveForgeSamples(player,options);assert.equal(world.writes,8);
 world.camera=false;for(let i=8;i<33;i++)slots[i]=new ItemStack('minecraft:stone',64);
 giveForgeSamples(player,options);assert.equal(world.writes,8);assert.equal(world.store.size,1,'No archiva ni reemplaza recibo sin espacio');
});
test('Repetir permanece bloqueado con entrega parcial, issuing completo o recibo corrupto',()=>{
 for(const mode of ['partial','all-written','corrupt','conflict']){
  const {slots,player}=setup('repeat-invalid-'+mode);giveForgeSamples(player);
  const key='warland_venue:forge_samples:'+player.id,options={repeatCompleted:true,expectedReceiptId:getForgeSamplesStatus(player).repeatToken};
  const receipt=JSON.parse(world.store.get(key));receipt.stage=mode==='conflict'?'conflict':'issuing';receipt.applied=mode==='all-written'?7:1;
  world.store.set(key,mode==='corrupt'?'broken':JSON.stringify(receipt));slots.fill(undefined);
  giveForgeSamples(player,options);assert.equal(world.writes,8);assert.equal(slots.filter(Boolean).length,0);
  assert.ok(['pending','invalid'].includes(getForgeSamplesStatus(player).state));
 }
});
test('Repetir parcial no permite reutilizar token y mantiene historial anterior',()=>{
 const {slots,player,state}=setup('repeat-failure');giveForgeSamples(player);
 const key='warland_venue:forge_samples:'+player.id,status=getForgeSamplesStatus(player),old=world.store.get(key);
 const options={repeatCompleted:true,expectedReceiptId:status.repeatToken};state.failAt=10;
 const warn=console.warn;console.warn=()=>{};try{giveForgeSamples(player,options);}finally{console.warn=warn;}
 assert.equal(slots.filter(Boolean).length,9);assert.equal(world.store.get(key+':history:'+status.repeatToken),old);
 assert.equal(getForgeSamplesStatus(player).state,'pending');state.failAt=Infinity;
 giveForgeSamples(player,options);assert.equal(world.writes,10);assert.equal(slots.filter(Boolean).length,9);
});
test('Repetir no se autoriza si apareció una forja pendiente tras abrir confirmación',()=>{
 const {slots,player}=setup('repeat-forge-pending');giveForgeSamples(player);
 const options={repeatCompleted:true,expectedReceiptId:getForgeSamplesStatus(player).repeatToken};
 const plan=makeForgePlan('scythe',1,slots.map(snapshotForgeItem),{...snapshotForgeItem(slots[1]),typeId:'warland_meteor:void_scythe'});
 new Journal(world,assertForgeRecord,'warland_venue:forge:'+player.id).write({schema:1,id:'pending-forge',playerId:player.id,stage:'prepared',applied:0,plan});
 giveForgeSamples(player,options);assert.equal(world.writes,8);assert.equal(getForgeSamplesStatus(player).state,'pending');
});
test('Arco: conserva recibos anteriores de cuatro muestras y los archiva antes del kit ampliado',()=>{
 const {player}=setup('legacy-four');giveForgeSamples(player);
 const key='warland_venue:forge_samples:'+player.id,record=JSON.parse(world.store.get(key));
 record.slots=record.slots.slice(0,4);record.items=record.items.slice(0,4);record.applied=4;
 const old=JSON.stringify(record);world.store.set(key,old);
 const status=getForgeSamplesStatus(player);assert.equal(status.state,'delivered');
 giveForgeSamples(player,{repeatCompleted:true,expectedReceiptId:status.repeatToken});
 assert.equal(world.store.get(key+':history:'+record.id),old);
 assert.equal(JSON.parse(world.store.get(key)).items.length,8);
});
test('Arco: una muestra se transforma en Horizonte y consume solo un lingote marcado',async()=>{
 const {player,slots}=setup('bow-forge');slots[0]=mark(new ItemStack('minecraft:bow'),true);slots[1]=mark(new ItemStack('warland_meteor:light_ingot',2));
 await visit(player);assert.equal(slots[0].typeId,'warland_meteor:horizon_bow');assert.equal(slots[1].amount,1);assert.equal(world.writes,2);
});
test('Dagas: forja desde palos, cobra solo muestras y entrega en la pila consumida',async()=>{
 const {player,slots}=setup('daggers-forge');
 slots[0]=mark(new ItemStack('minecraft:stick',2));slots[1]=mark(new ItemStack('warland_meteor:dark_ingot',5));
 slots[2]=new ItemStack('warland_meteor:dark_ingot',64);
 await visit(player);assert.equal(world.writes,2);assert.equal(slots[0].typeId,'warland_meteor:shadow_daggers');
 assert.equal(slots[1].amount,3);assert.equal(slots[2].amount,64);assert.ok(slots[0].getLore().includes(FORGE_SAMPLE_LORE));
 assert.equal(typeof slots[0].getDynamicProperty(sampleKey),'string');
});
test('Dagas: entrega en hueco real si quedan sobrantes, sin pisar equipo personal filtrado',async()=>{
 const {player,slots}=setup('daggers-empty');slots[0]=mark(new ItemStack('minecraft:stick',64));
 slots[1]=new ItemStack('minecraft:diamond',64);slots[2]=mark(new ItemStack('warland_meteor:dark_ingot',64));
 await visit(player);assert.equal(world.writes,3);assert.equal(slots[0].amount,62);assert.equal(slots[2].amount,62);
 assert.equal(slots[1].typeId,'minecraft:diamond');assert.equal(slots[3].typeId,'warland_meteor:shadow_daggers');
});
test('Dagas: inventario lleno con sobrantes rechaza sin consumir ni abrir confirmación',async()=>{
 const {player,slots}=setup('daggers-full');slots.fill(new ItemStack('minecraft:stone',64));
 slots[0]=mark(new ItemStack('minecraft:stick',64));slots[1]=mark(new ItemStack('warland_meteor:dark_ingot',64));
 await visit(player);assert.equal(world.writes,0);assert.equal(world.shows,0);assert.equal(slots[0].amount,64);
 assert.ok(player.messages.some(m=>m.includes('ranura vacía')));
});
test('Dagas: inventario lleno entrega sobre lingotes consumidos, lejos del slot sostenido',async()=>{
 const {player,slots}=setup('daggers-full-output');slots.fill(new ItemStack('minecraft:stone',64));
 slots[0]=mark(new ItemStack('minecraft:stick',64));slots[20]=mark(new ItemStack('warland_meteor:dark_ingot',2));
 await visit(player);assert.equal(world.writes,2);assert.equal(slots[0].typeId,'minecraft:stick');assert.equal(slots[0].amount,62);
 assert.equal(slots[20].typeId,'warland_meteor:shadow_daggers');assert.equal(slots[1].typeId,'minecraft:stone');
});
test('Dagas: cambio de materiales durante confirmación rechaza sin cobrar',async()=>{
 const {player,slots}=setup('daggers-changed');slots[0]=mark(new ItemStack('minecraft:stick',2));slots[1]=mark(new ItemStack('warland_meteor:dark_ingot',2));
 world.onShow=()=>{slots[1]=new ItemStack('minecraft:diamond',64);};
 await visit(player);assert.equal(world.writes,0);assert.equal(slots[0].amount,2);assert.equal(slots[1].typeId,'minecraft:diamond');
});
test('Dagas: palos o lingotes personales no participan en el cobro',async()=>{
 for(const mode of ['sticks','ingots']){
  const {player,slots}=setup('daggers-personal-'+mode);slots[0]=new ItemStack('minecraft:stick',2);slots[1]=new ItemStack('warland_meteor:dark_ingot',2);
  mark(slots[mode==='sticks'?1:0]);await visit(player);assert.equal(world.writes,0);assert.equal(world.shows,0);
 }
});
test('Dagas: recibos anteriores de seis muestras siguen admitidos sin repetir automáticamente',()=>{
 const {player}=setup('legacy-six');giveForgeSamples(player);const key='warland_venue:forge_samples:'+player.id;
 const receipt=JSON.parse(world.store.get(key));receipt.slots=receipt.slots.slice(0,6);receipt.items=receipt.items.slice(0,6);receipt.applied=6;
 world.store.set(key,JSON.stringify(receipt));assert.equal(getForgeSamplesStatus(player).state,'delivered');
 giveForgeSamples(player);assert.equal(world.writes,8);
});

async function visitCamp(player,answers){
 if(world.campFuel){const fuel=new ItemStack('minecraft:blaze_powder',world.campFuel);if(player.operator!==true)mark(fuel);player.getComponent('minecraft:inventory').container.setItem(35,fuel);world.writes--;}
 const npc=world.dimension.spawnEntity();world.camp={id:npc.id,token:'camp-'+player.id,visitId:world.testVisitId};world.answers=answers;
 const event={player,target:npc,cancel:false};world.beforeEvents.playerInteractWithEntity.handler(event);await flush();
 assert.equal(event.cancel,true);return npc;
}
const answer=selection=>({selection,canceled:false});
test('Catálogo: mano vacía elige segunda pieza fuera del hotbar sin consumir la primera',async()=>{
 const {player,slots}=setup('catalog-choose');
 slots[12]=mark(new ItemStack('minecraft:netherite_axe'),true);slots[12].nameTag='Primera';
 slots[25]=mark(new ItemStack('minecraft:netherite_axe'),true);slots[25].nameTag='Elegida';slots[25].durability.damage=21;
 slots[31]=mark(new ItemStack('warland_meteor:dark_ingot',5));
 world.onShow=()=>{player.selectedSlotIndex=7;};
 await visitCamp(player,[answer(1),answer(1),answer(0)]);
 assert.equal(slots[12].typeId,'minecraft:netherite_axe');assert.equal(slots[25].typeId,'warland_meteor:void_scythe');
 assert.equal(slots[25].nameTag,'Elegida');assert.equal(slots[25].durability.damage,21);assert.equal(slots[31].amount,2);
 assert.equal(world.shows,3);assert.match(world.forms[1].buttons[1].text,/Elegida · ranura 26/);
 assert.match(world.forms[2].text,/Pieza elegida \(ranura 26\)/);assert.match(world.forms[2].buttons[0].text,/Recibes: Guadaña/);
 assert.ok(world.forms[0].buttons.slice(0,4).every(b=>b.icon?.startsWith('textures/items/warland_meteor_')));
});
test('Catálogo: cancelar en cualquiera de las tres ventanas no cobra ni crea diario',async()=>{
 for(let stage=0;stage<3;stage++){
  const {player,slots}=setup('catalog-cancel-'+stage);slots[16]=mark(new ItemStack('minecraft:netherite_spear'),true);slots[15]=mark(new ItemStack('minecraft:netherite_spear'),true);slots[30]=mark(new ItemStack('warland_meteor:light_ingot',1));
  const answers=Array.from({length:stage},()=>answer(0));answers.push({canceled:true});
  await visitCamp(player,answers);assert.equal(world.writes,0);assert.equal(world.store.size,0);assert.equal(slots[30].amount,1);
 }
});
test('Catálogo: sin pieza base permite volver sin elegir',async()=>{
 const {player,slots}=setup('catalog-personal');slots[0]=new ItemStack('minecraft:diamond_sword');
 await visitCamp(player,[answer(0),answer(0),answer(FORGE_OFFERS.length)]);
 assert.equal(world.forms[1].buttons.length,1);assert.match(world.forms[1].text,/No tienes una pieza admitida/);
 assert.equal(world.writes,0);assert.equal(world.store.size,0);
});
test('Catálogo: mover, sustituir o modificar la pieza durante selección/confirmación no cobra',async()=>{
 for(const stage of [2,3])for(const change of ['move','rename','wear']){
  const {player,slots}=setup('catalog-stale-'+stage+change);slots[18]=mark(new ItemStack('minecraft:netherite_spear'),true);slots[15]=mark(new ItemStack('minecraft:netherite_spear'),true);slots[30]=mark(new ItemStack('warland_meteor:light_ingot',1));
  world.onShow=()=>{if(world.shows!==stage)return;if(change==='move'){slots[16]=slots[15];slots[15]=undefined;}else if(change==='rename')slots[15].nameTag='Cambiada';else slots[15].durability.damage=1;};
  await visitCamp(player,[answer(0),answer(0),answer(0)]);assert.equal(world.writes,0);assert.equal(slots[30].amount,1);assert.ok(player.messages.some(m=>m.includes('cambiaron')));
 }
});
test('Catálogo: cierre/reemplazo del campamento, cámara, distancia y muerte invalidan confirmación',async()=>{
 for(const condition of ['close','replace','camera','distance','death']){
  const {player,slots}=setup('catalog-invalid-'+condition);slots[15]=mark(new ItemStack('minecraft:netherite_spear'),true);slots[30]=mark(new ItemStack('warland_meteor:light_ingot',1));
  world.onShow=()=>{if(world.shows!==2)return;
   if(condition==='close')world.camp=undefined;if(condition==='replace')world.camp.token='other';
   if(condition==='camera')world.camera=true;if(condition==='distance')player.location.x=40;
   if(condition==='death'){const get=player.getComponent;player.getComponent=id=>id==='minecraft:health'?{currentValue:0}:get(id);}
  };
  await visitCamp(player,[answer(0),answer(0),answer(0)]);assert.equal(world.writes,0);assert.equal(world.store.size,0);assert.ok(player.messages.some(m=>m.includes('no está disponible')));
 }
});
test('Catálogo: Dagas con mano vacía y pilas repartidas entrega sin sobrescribir personales',async()=>{
 const {player,slots}=setup('catalog-daggers');slots[0]=new ItemStack('minecraft:diamond',64);
 slots[15]=mark(new ItemStack('minecraft:stick',1));slots[25]=mark(new ItemStack('minecraft:stick',3));slots[30]=mark(new ItemStack('warland_meteor:dark_ingot',2));
 await visitCamp(player,[answer(3),answer(0)]);
 assert.equal(slots[0].amount,64);assert.equal(slots[0].typeId,'minecraft:diamond');assert.equal(slots[25].amount,2);
 assert.equal(slots.filter(x=>x?.typeId==='warland_meteor:shadow_daggers').length,1);assert.equal(world.shows,2);
});
test('Catálogo: Dagas no mezcla muestras y materiales propios ni inventa huecos cuando está lleno',async()=>{
 for(const condition of ['personal','full','changed']){
  const {player,slots}=setup('catalog-daggers-'+condition);
  if(condition==='full')slots.fill(new ItemStack('minecraft:stone',64));
  slots[15]=mark(new ItemStack('minecraft:stick',64));slots[30]=new ItemStack('warland_meteor:dark_ingot',64);
  if(condition!=='personal')mark(slots[30]);
  world.onShow=()=>{if(condition==='changed'&&world.shows===2)slots[30]=new ItemStack('minecraft:diamond',2);};
  await visitCamp(player,[answer(3),answer(0)]);assert.equal(world.writes,0);assert.equal(slots[15].amount,64);
 }
});
test('Catálogo: doble interacción pendiente no abre segunda transacción',async()=>{
 const {player,slots}=setup('catalog-double');slots[15]=mark(new ItemStack('minecraft:netherite_spear'),true);slots[30]=mark(new ItemStack('warland_meteor:light_ingot',2));
 world.onShow=()=>{if(world.shows===1)world.beforeEvents.playerInteractWithEntity.handler({player,target:world.npc,cancel:false});};
 await visitCamp(player,[answer(0),answer(0)]);assert.equal(world.shows,2);assert.equal(world.writes,3);assert.equal(slots[30].amount,1);
});
test('Catálogo: UserBusy reintenta sin cobrar; cancelar libera el bloqueo para otra visita',async()=>{
 const {player,slots}=setup('catalog-busy');slots[15]=mark(new ItemStack('minecraft:bow'),true);slots[30]=mark(new ItemStack('warland_meteor:light_ingot',1));
 await visitCamp(player,[{canceled:true,cancelationReason:'busy'},answer(2),{canceled:true}]);assert.equal(world.writes,0);
 await visitCamp(player,[answer(2),answer(0)]);assert.equal(slots[15].typeId,'warland_meteor:horizon_bow');assert.equal(world.writes,3);
});
test('Catálogo breve: una sola pieza pasa directamente a una confirmación, incluso fuera del hotbar',async()=>{
 for(const [index,base,result,material,count] of [[0,'netherite_spear','astral_spear','light_ingot',1],[1,'netherite_axe','void_scythe','dark_ingot',3],[2,'bow','horizon_bow','light_ingot',1]]){
  const {player,slots}=setup('catalog-short-'+index);slots[20]=mark(new ItemStack('minecraft:'+base),true);slots[31]=mark(new ItemStack('warland_meteor:'+material,count));
  await visitCamp(player,[answer(index),answer(0)]);
  assert.equal(world.shows,2);assert.match(world.forms[1].text,/Pieza elegida \(ranura 21\)/);
  assert.equal(slots[20].typeId,'warland_meteor:'+result);assert.equal(world.writes,3);
 }
});
test('Catálogo breve: cancelar o cambiar la pieza única durante confirmación no cobra',async()=>{
 for(const change of [false,true]){
  const {player,slots}=setup('catalog-short-cancel-'+change);slots[20]=mark(new ItemStack('minecraft:netherite_axe'),true);slots[31]=mark(new ItemStack('warland_meteor:dark_ingot',3));
  if(change)world.onShow=()=>{if(world.shows===2)slots[20].nameTag='Modificada';};
  await visitCamp(player,[answer(1),change?answer(0):answer(1)]);
  assert.equal(world.shows,2);assert.equal(world.writes,0);assert.equal(slots[31].amount,3);
 }
});
test('Compra personal: operador conserva nombre/desgaste y paga materiales sin marca y dos polvos',async()=>{
 const {player,slots}=setup('personal-op');player.operator=true;
 slots[12]=new ItemStack('minecraft:netherite_axe');slots[12].nameTag='Mi hacha';slots[12].durability.damage=42;slots[25]=new ItemStack('warland_meteor:dark_ingot',5);
 await visitCamp(player,[answer(1),answer(0)]);
 assert.equal(slots[12].typeId,'warland_meteor:void_scythe');assert.equal(slots[12].nameTag,'Mi hacha');assert.equal(slots[12].durability.damage,42);
 assert.equal(slots[25].amount,2);assert.equal(slots[35].amount,62);assert.equal(slots[12].getLore().includes(FORGE_SAMPLE_LORE),false);
 assert.match(world.forms[1].text,/2 polvos de blaze/);assert.match(world.forms[1].text,/equipo propio/);
 assert.ok(player.props['warland_venue:forge_purchase']);assert.equal(world.store.size,0,'Recibo nuevo en el jugador');
});
test('Combustible 0/1 no cobra; dos polvos en pilas separadas sí, sin segunda confirmación',async()=>{
 for(const count of [0,1,2]){
  const {player,slots}=setup('fuel-'+count);world.campFuel=0;player.operator=true;
  slots[12]=new ItemStack('minecraft:netherite_axe');slots[25]=new ItemStack('warland_meteor:dark_ingot',3);
  if(count)slots[30]=new ItemStack('minecraft:blaze_powder',1);if(count===2)slots[31]=new ItemStack('minecraft:blaze_powder',1);
  await visitCamp(player,[answer(1),answer(0)]);
  if(count===2){assert.equal(world.shows,2);assert.equal(slots[30],undefined);assert.equal(slots[31],undefined);assert.equal(slots[12].typeId,'warland_meteor:void_scythe');}
  else{assert.equal(world.writes,0);assert.equal(slots[25].amount,3);assert.ok(player.messages.some(m=>m.includes('combustible')));}
 }
});
test('Compra pública: perder permisos de operador durante la confirmación permite comprar',async()=>{
 const {player,slots}=setup('public-demoted');player.operator=true;
 slots[12]=new ItemStack('minecraft:netherite_axe');slots[25]=new ItemStack('warland_meteor:dark_ingot',3);
 world.onShow=()=>{if(world.shows===2)player.operator=false;};
 await visitCamp(player,[answer(1),answer(0)]);
 assert.equal(slots[12].typeId,'warland_meteor:void_scythe');assert.equal(slots[25],undefined);assert.equal(slots[35].amount,62);
});
test('Compra pública: jugador sin permisos fabrica las cuatro armas y conserva su nombre/desgaste',async()=>{
 for(const [offer,base,output,material,count] of [[0,'netherite_spear','astral_spear','light_ingot',1],[1,'netherite_axe','void_scythe','dark_ingot',3],[2,'bow','horizon_bow','light_ingot',1],[3,'stick','shadow_daggers','dark_ingot',2]]){
  const {player,slots}=setup('public-'+offer);player.operator=false;world.campFuel=0;
  slots[12]=new ItemStack('minecraft:'+base,offer===3?2:1);
  if(offer!==3){slots[12].nameTag='Mi arma';slots[12].durability.damage=42;}
  slots[25]=new ItemStack('warland_meteor:'+material,count+2);slots[35]=new ItemStack('minecraft:blaze_powder',4);
  await visitCamp(player,[answer(offer),answer(0)]);
  const result=slots.find(x=>x?.typeId==='warland_meteor:'+output);assert.ok(result);
  if(offer!==3){assert.equal(result.nameTag,'Mi arma');assert.equal(result.durability.damage,42);}
  assert.equal(slots[25].amount,2);assert.equal(slots[35].amount,2);assert.equal(world.shows,2);
  assert.equal(result.getLore().includes(FORGE_SAMPLE_LORE),false);
  assert.ok(player.props['warland_venue:forge_purchase']);
 }
});
test('Compra pública: muestras de lingote o combustible no pagan una pieza propia; cancelar no cobra',async()=>{
 for(const mode of ['sample-material','sample-fuel','cancel','no-fuel']){
  const {player,slots}=setup('public-block-'+mode);player.operator=false;world.campFuel=0;
  slots[12]=new ItemStack('minecraft:netherite_axe');slots[25]=new ItemStack('warland_meteor:dark_ingot',3);
  if(mode!=='no-fuel')slots[35]=new ItemStack('minecraft:blaze_powder',2);
  if(mode==='sample-material')mark(slots[25]);if(mode==='sample-fuel')mark(slots[35]);
  await visitCamp(player,[answer(1),answer(mode==='cancel'?1:0)]);
  assert.equal(world.writes,0);assert.equal(slots[12].typeId,'minecraft:netherite_axe');assert.equal(slots[25].amount,3);
  assert.equal(player.props['warland_venue:forge_purchase'],undefined);
 }
});
test('Compra: fallo transitorio tras cobro de lingotes recupera combustible/salida sin cobrar dos veces',async()=>{
 const {player,slots,state}=setup('personal-resume');player.operator=true;state.failAt=2;
 slots[12]=new ItemStack('minecraft:netherite_axe');slots[25]=new ItemStack('warland_meteor:dark_ingot',5);
 const warn=console.warn;console.warn=()=>{};try{await visitCamp(player,[answer(1),answer(0)]);}finally{console.warn=warn;}
 assert.equal(slots[12].typeId,'warland_meteor:void_scythe');assert.equal(slots[25].amount,2);assert.equal(slots[35].amount,62);
 assert.ok(player.messages.some(m=>m.includes('pendiente se ha completado')));
});
test('Kit nuevo añade combustible para cuatro trabajos y conserva la pieza marcada',()=>{
 const {player,slots}=setup('fuel-kit');giveForgeSamples(player);assert.equal(world.writes,8);
 assert.equal(slots[7].typeId,'minecraft:blaze_powder');assert.equal(slots[7].amount,8);assert.ok(slots[7].getLore().includes(FORGE_SAMPLE_LORE));
});
test('Dos jugadores sin permisos simultáneos: inventarios y recibos de compra separados',async()=>{
 const a=setup('parallel-A'),b=setup('parallel-B');
 for(const [fixture,name] of [[a,'A'],[b,'B']]){
  fixture.player.operator=false;fixture.slots[12]=new ItemStack('minecraft:netherite_spear');fixture.slots[12].nameTag=name;
  fixture.slots[25]=new ItemStack('warland_meteor:light_ingot',3);fixture.slots[35]=new ItemStack('minecraft:blaze_powder',4);
 }
 const npc=world.dimension.spawnEntity();world.camp={id:npc.id,token:'parallel'};
 for(const fixture of [a,b])world.beforeEvents.playerInteractWithEntity.handler({player:fixture.player,target:npc,cancel:false});
 await flush();assert.equal(world.writes,6);
 for(const [fixture,name] of [[a,'A'],[b,'B']]){
  assert.equal(fixture.slots[12].typeId,'warland_meteor:astral_spear');assert.equal(fixture.slots[12].nameTag,name);
  assert.equal(fixture.slots[25].amount,2);assert.equal(fixture.slots[35].amount,2);assert.ok(fixture.player.props['warland_venue:forge_purchase']);
 }
 assert.notEqual(a.slots[12].props['warland_venue:forge_purchase_id'],b.slots[12].props['warland_venue:forge_purchase_id']);
});
test('Recibo antiguo de siete muestras no se completa solo; repetición explícita entrega kit de ocho',()=>{
 const {player}=setup('legacy-seven-fuel');giveForgeSamples(player);
 const key='warland_venue:forge_samples:'+player.id,r=JSON.parse(world.store.get(key));r.slots=r.slots.slice(0,7);r.items=r.items.slice(0,7);r.applied=7;world.store.set(key,JSON.stringify(r));
 const old=getForgeSamplesStatus(player);assert.equal(old.state,'delivered');giveForgeSamples(player);assert.equal(world.writes,8);
 giveForgeSamples(player,{repeatCompleted:true,expectedReceiptId:old.repeatToken});assert.equal(world.writes,16);assert.equal(JSON.parse(world.store.get(key)).items.length,8);
});

test('Visita: dos compras por miembro, tercera rechazada; reconexión no devuelve cupos y visita nueva sí',async()=>{
 const {player,slots}=setup('quota-member');player.operator=false;world.campFuel=0;world.testVisitId='visit-A';
 slots[12]=new ItemStack('minecraft:netherite_axe');slots[13]=new ItemStack('minecraft:netherite_axe');slots[25]=new ItemStack('warland_meteor:dark_ingot',12);slots[35]=new ItemStack('minecraft:blaze_powder',8);
 await visitCamp(player,[answer(1),answer(0),answer(0)]);await visitCamp(player,[answer(1),answer(0)]);
 assert.equal(slots[25].amount,6);assert.equal(slots[35].amount,4);slots[14]=new ItemStack('minecraft:netherite_axe');const writes=world.writes;
 world.afterEvents.playerSpawn.handler({player,initialSpawn:true});await flush();
 await visitCamp(player,[answer(1),answer(0)]);assert.equal(world.writes,writes);assert.ok(player.messages.some(m=>m.includes('2 forjas')));
 world.testVisitId='visit-B';await visitCamp(player,[answer(1),answer(0)]);assert.equal(slots[14].typeId,'warland_meteor:void_scythe');assert.equal(slots[25].amount,3);
});
test('Ensayo explícito: muestra pausada después del primer cobro, reconexión completa y solo consume un cupo',async()=>{
 const {player,slots}=setup('pause-sample');player.operator=true;world.testVisitId='visit-pause';world.campFuel=0;
 slots[12]=mark(new ItemStack('minecraft:netherite_axe'),true);slots[25]=mark(new ItemStack('warland_meteor:dark_ingot',6));slots[35]=mark(new ItemStack('minecraft:blaze_powder',4));
 armForgeRecoveryTest(player);await visitCamp(player,[answer(1),answer(0)]);
 assert.equal(slots[25].amount,3);assert.equal(slots[12].typeId,'minecraft:netherite_axe');assert.equal(slots[35].amount,4);
 assert.ok(player.props['warland_venue:forge_test_paused']);
 world.afterEvents.playerSpawn.handler({player,initialSpawn:true});await flush();
 assert.equal(slots[12].typeId,'warland_meteor:void_scythe');assert.equal(slots[35].amount,2);
 const writes=world.writes;retryForgeRecovery(player,player);assert.equal(world.writes,writes);
 const quota=new Journal(player,()=>{},'warland_venue:smith_quota').read();assert.equal(quota.visits[0].receipts.length,1);
});

test('Herrero ofrece los dos conjuntos y ambas armas con un único cobro, combustible y recibo',async()=>{
 const armor=[['helmet',2],['chestplate',3],['leggings',2],['boots',1]];
 for(const [branch,bar] of [['geode','resonant_geode_ingot'],['chitin','tempered_chitin_ingot']]){
  const jobs=armor.map(([slot,count])=>[branch+'_'+slot,'netherite_'+slot,count]);
  jobs.push(branch==='geode'?['telluric_hammer','netherite_axe',3]:['chitin_staff','blaze_rod',2]);
  for(const [name,base,count] of jobs){
   const {player,slots}=setup('gear-'+name);world.campFuel=0;world.testVisitId='test-visit';
   const staff=name==='chitin_staff',id=FORGE_OFFERS.indexOf(name);assert.ok(id>=0);
   slots[12]=new ItemStack('minecraft:'+base,staff?2:1);
   if(!staff){slots[12].nameTag='Pieza personal';slots[12].durability.damage=42;}
   slots[25]=new ItemStack('warland_meteor:'+bar,count+1);slots[35]=new ItemStack('minecraft:blaze_powder',2);
   await visitCamp(player,[answer(id),answer(0)]);
   assert.equal(slots[12].typeId,'warland_meteor:'+name);
   if(!staff){assert.equal(slots[12].nameTag,'Pieza personal');assert.equal(slots[12].durability.damage,42);}
   assert.equal(slots[25].amount,1);assert.equal(slots[35],undefined);assert.equal(world.shows,2);
   const receipt=new Journal(player,()=>{},'warland_venue:forge_purchase').read();
   assert.equal(receipt.stage,'committed');assert.equal(receipt.visitId,'test-visit');assert.equal(receipt.plan.recipe,name);
  }
 }
});

test('Forja ocupada cuatro veces avisa al salir sin cobrar',async()=>{
 const {player}=setup('busy-final');
 await visitCamp(player,Array(4).fill({canceled:true,cancelationReason:'busy'}));
 assert.equal(world.shows,4);assert.equal(world.writes,0);
 assert.ok(player.messages.some(m=>m.includes('La forja sigue ocupada')));
});
