import {protectedMeal,mealOverGround} from './protected-food.js';
import {world,system,GameMode,BlockVolume,BlockPermutation} from '@minecraft/server';
import {MARKET as C,PAST,inMarket} from './past-policy.js';
import {operator} from './operators.js';
import {palette,spans} from './market-upgrade.js';
import {scenery} from './market-sky.js';
import {anchors,retired} from './market-anchors.js';
import {showStall,marketTrail} from './market-sales.js';

const COUNTERS='warland:market_counter_v3';
const BLOCKS='warland:market_blocks_v2';
const KEY='warland:market_built_v1', PAD={x:C.x+.5,y:C.y,z:C.z+10.5};
const STOCK=new Set(anchors.map(a=>a.type)), jobs=new Map(),retry=new Map(),nearby=new Map();
const wait=n=>new Promise(resolve=>system.runTimeout(resolve,n));
const base={x:C.x-21,y:C.y-12,z:C.z-16},corner={x:C.x+21,y:C.y+13,z:C.z+16};
const pos=a=>({x:C.x+.5+a.x,y:C.y+a.y,z:C.z+.5+a.z});
const alive=p=>p?.isValid&&p.getComponent('minecraft:health')?.currentValue>0;
export const allowed=p=>alive(p)&&p.getGameMode()!==GameMode.Spectator&&!p.getDynamicProperty('warland:devour_recovery')&&!p.getDynamicProperty('warland:heart_death_v1')&&!['warland_past_film','warland_past_arrival','warland_lobby_cinematic','warland_heart_spectator','warland_lobby_arrival'].some(tag=>p.hasTag(tag));
const editor=p=>p.getGameMode()===GameMode.Creative&&operator(p)&&allowed(p);
const warn=e=>console.warn('[WARLAND_MARKET] '+String(e));
const AREA='wl_market_isle',BACK='wl_market_cuna';
const SKY='warland:market_sky_v1',SKY_AREA='wl_market_skyline';
let back,ready=false;
function hue(p,arriving){
 try{p.runCommand('fog @s remove wl_market_sky')}catch{}
 if(arriving)try{p.runCommand('fog @s push warland:mercado wl_market_sky')}catch{}
}
function clear(d,key){try{d.runCommand('tickingarea remove '+key)}catch{}}
const tasks=new Map();
export function ticket(key,d,lo,hi,prepare){
 if(tasks.has(key))return tasks.get(key);
 let owned=false;
 const run=(async()=>{
   const cmd='tickingarea add '+[lo.x,lo.y,lo.z,hi.x,hi.y,hi.z,key,'true'].join(' ');
   if(d.runCommand(cmd).successCount!==1)throw Error('No se pudo cargar la zona.');
   owned=true;
   for(let i=0;i<90;i++){
    await wait(2);
    let loaded=true;
    try{for(let x=lo.x>>4;x<=hi.x>>4;x++)for(let z=lo.z>>4;z<=hi.z>>4;z++)
     if(!d.getBlock({x:x*16+8,y:lo.y,z:z*16+8}))loaded=false;
    }catch{loaded=false}
    if(loaded)return await prepare(d);
   }
   throw Error('La zona tardó demasiado en cargar.');
 })();
 tasks.set(key,run);
 // Only a prepared destination gets a landing grace period. A rejected
 // promise cannot poison a later visitor or remove a replacement's area.
 const release=()=>{
  if(tasks.get(key)!==run)return;
  if(owned)clear(d,key);
  tasks.delete(key);
 };
 run.then(()=>system.runTimeout(release,50),release);
 return run;
}
export function dry(d,q){
 const at={x:Math.floor(q.x),y:q.y,z:Math.floor(q.z)};
 return d.getBlock({...at,y:at.y-1})?.isSolid&&[0,1].every(n=>d.getBlock({...at,y:at.y+n})?.isAir);
}
// Both the pristine structure and upgraded islands have the v2 floor.
// Lower just the original shop bays once. Preserve custom surfaces and edits on return.
function lowerCounters(d){
 if(world.getDynamicProperty(COUNTERS))return;
 for(const a of anchors){
  if(a.shop===undefined)continue;
  const w=a.shop===1?6:3;
  for(let i=1-w;i<w;i++){
   const cell=(y,z)=>d.getBlock({x:C.x+a.x+i,y:C.y+y,z:C.z+z});
   const front=cell(1,-3),bottom=cell(1,-4),top=cell(2,-4),lamp=cell(3,-4);
   const material=i===0?'minecraft:chiseled_sandstone':'minecraft:spruce_planks';
   if(bottom.typeId==='minecraft:spruce_planks'&&top.typeId===material&&
       (lamp.isAir||Math.abs(i)===w-1&&lamp.typeId==='minecraft:lantern')){
    const light=lamp.isAir?null:lamp.permutation;
    if(light)lamp.setType('minecraft:air');
    if(i===0)bottom.setPermutation(top.permutation);
    if(light)top.setPermutation(light);else top.setType('minecraft:air');
   }
   if(['minecraft:smooth_stone_slab','minecraft:stone_block_slab'].includes(front.typeId))front.setType('minecraft:air');
   for(let z=-8;z<=-5;z++){
    const floor=cell(1,z);
    if(floor.typeId==='minecraft:spruce_planks'&&cell(0,z).isSolid&&cell(2,z).isAir)floor.setType('minecraft:air');
   }
  }
 }
 world.setDynamicProperty(COUNTERS,true);
}
// Small fittings stand on the existing worktops, preserving every occupied cell.
function dressStalls(d){
 const key='warland:market_fittings_105';
 if(world.getDynamicProperty(key))return;
 const fit=(x,y,z,material)=>{
  const block=d.getBlock({x:C.x+x,y:C.y+y,z:C.z+z});
  if(!block)throw Error('Puesto sin cargar');
  if(block.isAir)block.setType('minecraft:'+material);
 };
 for(const a of anchors){
  if(a.shop===undefined)continue;
  const width=a.shop===1?5:2,trim=['red_concrete','green_concrete','purple_concrete'][a.shop];
  for(const sign of [-1,1]){
   const x=a.x+sign*width;
   for(let y=1;y<=3;y++)fit(x,y,-7,y===1?'spruce_planks':y===2?trim:'bookshelf');
   fit(x,4,-7,'pearlescent_froglight');
   fit(x-sign,1,-7,['quartz_block','hay_block','loom'][a.shop]);
   fit(x-sign,2,-7,['brewing_stand','pumpkin','magenta_wool'][a.shop]);
   // Leave the six original lanterns and the air above them free.
   fit(x,4,-4,'stripped_spruce_log');
  }
  for(let dx=-width;dx<=width;dx++){
   fit(a.x+dx,5,-4,dx%2?trim:'white_wool');
   fit(a.x+dx,5,-3,dx%2?'white_wool':trim);
  }
 }
 world.setDynamicProperty(key,true);
}
const retiredKey=type=>'warland:retired_'+type.split(':')[1];
function models(d){
 const known=d.getEntities({families:['wl_market_set'],location:PAD,maxDistance:50});
 for(const e of known)if(retired.has(e.typeId))e.remove();
 for(const a of anchors){
  if(world.getDynamicProperty(retiredKey(a.type)))continue;
  const at=pos(a),same=known.filter(e=>e.typeId===a.type);
  if(a.shop!==undefined&&!d.getBlock(at).isAir)at.y++;
  const e=same.shift()??d.spawnEntity(a.type,at);
  if(Math.hypot(e.location.x-at.x,e.location.z-at.z,e.location.y-at.y)>.05)e.teleport(at);
  e.setRotation({x:0,y:0});
  for(const other of same)other.remove();
 }
}
// One conversion per island, even when two players request the same ticket.
// Replays after interruption skip previously completed cells. Do not erase player edits.
const alias=id=>id==='minecraft:stonebrick'?'minecraft:stone_bricks':id;
const gateId='warland:umbral_lobby_tienda';
const gate={x:C.x+18.5,y:C.y+1,z:C.z-1.5};
async function convertIsland(d){
 const resolved=palette.map(id=>BlockPermutation.resolve(alias(id)));
 for(const p of world.getAllPlayers()){
  if(inMarket(p)&&alive(p)&&dry(d,PAD)){p.teleport(PAD);p.clearVelocity()}
 }
 let changed=0,protectedCells=0;
 for(const [x0,x1,y,z,old,next] of spans)for(let x=x0;x<=x1;x++){
  const block=d.getBlock({x:C.x+x,y:C.y+y,z:C.z+z});
  if(!block)throw Error('No se cargó la isla completa.');
  const current=alias(block.typeId);
  if(current===alias(palette[next]))continue;
  if(current!==alias(palette[old])&&!block.isAir){protectedCells++;continue}
  block.setPermutation(resolved[next]);
  if(++changed%160===0)await wait(1);
 }
 if(protectedCells)console.info('[WARLAND_MARKET] Ediciones conservadas: '+protectedCells);
 await wait(2);
}
function clearGate(d){
 for(let x=17;x<=19;x++)for(let y=1;y<=5;y++){
  const cell=z=>d.getBlock({x:C.x+x,y:C.y+y,z:C.z+z});
  if(cell(-2)?.typeId!==gateId||!cell(-1)?.isAir||!cell(-3)?.isAir)return false;
 }
 return true;
}
// Independent of the trading floor and its conversion. Do not delay the portal
// or rebuild the plaza if a distant chunk or a temporary area is unavailable.
const skyPoint=([x,y,z])=>({x:C.x+x,y:C.y+y,z:C.z+z});
const skyLow=skyPoint([0,1,2].map(i=>Math.min(...scenery.map(row=>row[1][i]))));
const skyHigh=skyPoint([0,1,2].map(i=>Math.max(...scenery.map(row=>row[2][i]))));
async function placeScenery(d){
 if(world.getDynamicProperty(SKY))return;
 for(const [id,start,end] of scenery){
  const at=skyPoint(start),box=new BlockVolume(at,skyPoint(end));
  // Skip the whole model on collision. Also handles an interrupted first visit.
  if(d.getBlocks(box,{excludeTypes:['minecraft:air']}).getCapacity()!==0)continue;
  world.structureManager.place(id,d,at,{includeEntities:false,includeBlocks:true});
 }
 world.setDynamicProperty(SKY,true);
}
async function prepare(d){
 if(!world.getDynamicProperty(KEY)){
  // The structure is only placed once, after checking the entire volume for earlier builds.
  for(let y=base.y;y<=corner.y;y+=13){
   const volume=new BlockVolume({...base,y},{...corner,y:y+12});
   if(d.getBlocks(volume,{excludeTypes:['minecraft:air']}).getCapacity()!==0)throw Error('El emplazamiento del mercado ya está ocupado.');
  }
  world.structureManager.place('warland:mercado',d,base,{includeEntities:false,includeBlocks:true});
  await wait(3);
  if(!dry(d,PAD)||d.getBlock(pos({x:0,y:-1,z:0})).isAir)throw Error('Falta el suelo del mercado.');
  world.setDynamicProperty(KEY,true);
 }else if(!world.getDynamicProperty(BLOCKS))await convertIsland(d);
 if(!world.getDynamicProperty(BLOCKS)){
  if(!clearGate(d))throw Error('El arco dorado tiene una obstrucción.');
  world.setDynamicProperty(BLOCKS,true);
 }
 if(!dry(d,PAD))throw Error('Paso de entrada ocupado.');
 lowerCounters(d);
 dressStalls(d);
 models(d);
 if(!world.getDynamicProperty(SKY))ticket(SKY_AREA,d,skyLow,skyHigh,placeScenery).catch(warn);
 return d;
}
function enter(){
 const d=world.getDimension(PAST.dimension);
 return ticket(AREA,d,base,corner,prepare);
}
function home(){
 const d=world.getDimension('overworld'),q={x:back.x+.5,y:back.y,z:back.z+.5};
 return ticket(BACK,d,back,back,async()=>{
  if(!dry(d,q))throw Error('El regreso está obstruido.');
  return d;
 });
}
function travel(p,returning,leave,stillInside){
 if(!ready||!allowed(p)||jobs.has(p.id)||system.currentTick<(retry.get(p.id)??0))return;
 const id=p.id,job={},from=p.dimension.id;
 jobs.set(id,job);
 (async()=>{
  try{
   const d=await (returning?home():enter());
   if(jobs.get(id)!==job||!stillInside()||!allowed(p)||p.dimension.id!==from)return;
   if(returning?(!inMarket(p)||!touchesGate(p)):Math.abs(p.location.z-back.z+.5)>.44)return;
   const target=returning?{x:back.x+.5,y:back.y,z:back.z+.5}:PAD;
   if(!dry(d,target))throw Error('Paso ocupado.');
   leave?.();
   p.teleport(target,{dimension:d,rotation:{x:returning?5:-8,y:returning?0:180}});
   p.clearVelocity();hue(p,!returning);
   retry.set(id,system.currentTick+14);
   p.playSound('random.orb',{pitch:.82,volume:.52});
  }catch(e){
   if(jobs.get(id)!==job||!stillInside())return;
   warn(e);
   if(p.isValid){
    leave?.();retry.set(id,system.currentTick+80);
    p.sendMessage('§eEl portal no pudo abrirse. Vuelve a cruzar en unos segundos.');
   }
  }finally{if(jobs.get(id)===job)jobs.delete(id)}
 })();
}
export function portalAt(v){
 return Math.abs(v.x-gate.x)<1.5&&Math.abs(v.z-gate.z)<.46&&v.y>=gate.y-.08&&v.y<gate.y+5;
}
function touchesGate(p){
 if(!portalAt(p.location))return false;
 const v=p.location;
 return p.dimension.getBlock({x:Math.floor(v.x),y:Math.min(C.y+5,Math.floor(v.y+.5)),z:C.z-2})?.typeId===gateId;
}
function positionShop(p){
 if(!inMarket(p))return -1;
 const {x,y,z}=p.location;
 if(z<C.z-3.1||z>C.z+.28||y<C.y||y>C.y+4)return -1;
 return anchors.find(a=>a.shop!==undefined&&Math.abs(x-C.x-.5-a.x)<(a.shop===1?4.9:3.18))?.shop??-1;
}
function prompt(p,n){if(allowed(p)&&n>=0&&n===positionShop(p))showStall(p,n,()=>allowed(p)&&positionShop(p)===n)}
export function registerMarket(connect,landing){
 back=landing;
 const goldCurrent=connect(travel,p=>inMarket(p)&&touchesGate(p)&&allowed(p));
 world.afterEvents.worldLoad.subscribe(()=>{
  for(const [dim,key] of [['overworld',BACK],[PAST.dimension,AREA],[PAST.dimension,SKY_AREA]])try{clear(world.getDimension(dim),key)}catch{}
  ready=true;
 });
 world.afterEvents.playerLeave.subscribe(({playerId:id})=>{jobs.delete(id);nearby.delete(id);retry.delete(id)});
 world.afterEvents.playerSpawn.subscribe(({player:p})=>{
  if(!inMarket(p))return;
  system.run(()=>{if(inMarket(p)){hue(p,true);enter().catch(warn)}});
 });
 world.afterEvents.playerDimensionChange.subscribe(({player:p,fromDimension})=>{
  if(fromDimension.id===PAST.dimension&&p.isValid&&!inMarket(p))hue(p,false);
 });
 world.beforeEvents.playerInteractWithEntity.subscribe(e=>{
  if(!inMarket(e.player))return;
  e.cancel=true;const p=e.player,n=anchors.find(a=>a.type===e.target.typeId)?.shop;
  if(editor(p)&&p.isSneaking&&STOCK.has(e.target.typeId)){
   const actor=e.target;
   if(e.isFirstEvent!==false)system.run(()=>{
    if(!actor.isValid||!p.isValid||!editor(p)||!inMarket(p)||p.dimension.id!==actor.dimension.id||Math.hypot(p.location.x-actor.location.x,p.location.z-actor.location.z)>7)return;
    const key=retiredKey(actor.typeId);
    actor.remove();world.setDynamicProperty(key,true);
    p.onScreenDisplay.setActionBar('Retirado · usa el mostrador agachado con la mano vacía para restaurar');
   });
   return;
  }
  if(n!==undefined)system.run(()=>prompt(p,n));
 });
 for(const name of ['playerBreakBlock','playerPlaceBlock','playerInteractWithBlock','itemUse'])world.beforeEvents[name]?.subscribe(e=>{
  const p=e.player??e.source;
  if(name==='playerInteractWithBlock'&&inMarket(p)&&editor(p)&&p.isSneaking&&!e.itemStack&&e.isFirstEvent!==false){
   const b=e.block.location;
   if(b.z===C.z-4&&b.y===C.y+1){
    const keys=anchors.filter(a=>Math.abs(b.x-C.x-a.x)<(a.shop===1?6:3)&&world.getDynamicProperty(retiredKey(a.type)));
    if(keys.length){
     e.cancel=true;
     system.run(()=>{
      if(!p.isValid||!inMarket(p)||!editor(p))return;
      for(const a of keys)world.setDynamicProperty(retiredKey(a.type),undefined);
      models(p.dimension);
     });
     return;
    }
   }
  }
  if(!inMarket(p)||editor(p)||(name==='itemUse'&&protectedMeal(e.itemStack))||(name==='playerInteractWithBlock'&&mealOverGround(e)))return;
  e.cancel=true;
  if(name==='playerInteractWithBlock'&&e.isFirstEvent!==false&&e.block.location.z<=C.z-3){
   const n=positionShop(p);if(n>=0)system.run(()=>prompt(p,n));
  }
 });
 world.beforeEvents.entityHurt.subscribe(e=>{if(inMarket(e.hurtEntity)||inMarket(e.damageSource.damagingEntity))e.cancel=true});
 world.afterEvents.entitySpawn.subscribe(({entity:e})=>{
  if(!inMarket(e)||STOCK.has(e.typeId)||['minecraft:player','minecraft:item','minecraft:xp_orb'].includes(e.typeId))return;
  system.run(()=>{if(inMarket(e))e.remove()});
 });
 system.runInterval(()=>{
  for(const p of world.getAllPlayers())try{
   if(!inMarket(p)){nearby.delete(p.id);continue}
   if(!alive(p))continue;
   const loc=p.location,x=Math.abs(loc.x-C.x-.5),z=Math.abs(loc.z-C.z-.5);
   const building=editor(p);
   if(loc.y<C.y-10||!building&&(x>21.6||z>16.6||x+z>32||loc.y<C.y-1||loc.y>C.y+24)){
    if(dry(p.dimension,PAD)){p.teleport(PAD);p.clearVelocity()}
    continue;
   }
   goldCurrent?.(p,{...gate,y:gate.y+2.5});
   if(building||portalAt(loc)){nearby.delete(p.id);continue}
   const n=positionShop(p),old=nearby.get(p.id);
   if(n<0){nearby.delete(p.id);continue}
   if(n!==old?.n||system.currentTick>=old.next){
    p.onScreenDisplay.setActionBar('§6'+['Salud','Provisiones','Estilo'][n]+' §f· Interactúa o agáchate');
   }
   if(p.isSneaking&&!old?.down)prompt(p,n);
   nearby.set(p.id,{n,down:p.isSneaking,next:n!==old?.n||system.currentTick>=old.next?system.currentTick+42:old.next});
  }catch(e){if(system.currentTick%80<2)warn(e)}
 },2);
 system.runInterval(()=>{for(const p of world.getAllPlayers())marketTrail(p)},8);
}
