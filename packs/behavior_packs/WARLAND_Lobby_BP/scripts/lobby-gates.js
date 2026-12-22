import {world,system,BlockPermutation} from '@minecraft/server';
import {frameStages,frameAt,gateTitles} from './gate-stages.js';
import {lobbyConfig} from './lobby-config.js';
import {oldBlocks,oldGates} from './gate-survey.js';

// From the crystal, clockwise from north. Gold, sports, world, arcade.
let funTravel;
export function registerGames(fn){funTravel=fn}
export const gates=['tienda','juegos','mundo','reserva'];
const origin=lobbyConfig.origin,inside=new Map(),pending=[],protectedCells=new Set();
let started=false,cursor=0;
export function atGate(side,u,v,y){
 const [dx,dz]=[[u,-v],[v,u],[-u,v],[-v,-u]][side];
 return {x:origin.x+dx,y,z:origin.z+dz};
}
export function pattern(side,u,v,y){
 const w=Math.abs(u),h=y-80;
 const stone='stone_bricks',trim='chiseled_stone_bricks',white='smooth_quartz',light='sea_lantern';
 if(h===-1)return w===5?trim:w===4?white:stone;
 if(v===36){
  if(w===5)return [0,4,8].includes(h)?trim:[1,7].includes(h)?light:stone;
  if(h===9)return w===0?light:w===1?white:stone;
  if(h===8&&w>=3)return white;
  if(h===7&&w===4)return white;
  if(w===4&&h<=1)return h===0?trim:light;
  return 'air';
 }
 if(w===5)return h===9?'air':[0,4,8].includes(h)?trim:stone;
 if(h===9)return 'air';
 if(h===8)return w===0?light:stone;
 if(w===4)return [0,6,7].includes(h)?trim:white;
 if(h===7||h===6&&w===3)return w===0?trim:white;
 return 'warland:umbral_lobby_'+gates[side];
}
const xyz=p=>p.x+','+p.y+','+p.z;
const plans=gates.map((key,side)=>{
 const cells=[];
 for(let v=36;v<=37;v++)for(let y=79;y<=89;y++)for(let u=-5;u<=5;u++){
  const at=atGate(side,u,v,y),id=pattern(side,u,v,y);
  const before=oldBlocks[oldGates[side][v-36][y-79].charCodeAt(u+5)-65];
  const target=id.includes(':')?id:'minecraft:'+id;
  protectedCells.add(xyz(at));cells.push({at,before,target,frame:frameStages(id,u,v,y)});
 }
 return {key,side,cells};
});
export function gateOwns(at){return at.y>=79&&at.y<=89&&protectedCells.has(xyz(at))}
const saved=side=>'warland:gate_v1_'+side;
const close=p=>p.dimension.id==='minecraft:overworld'&&Math.abs(p.location.x-origin.x)<64&&Math.abs(p.location.z-origin.z)<64;
export function buildGates(){
 if(!started){
  for(const g of plans)if(!world.getDynamicProperty(saved(g.side)))pending.push(g);
  started=true;
 }
 if(!pending.length)return;
 const g=pending[0],d=world.getDimension('overworld');
 let count=0;
 while(cursor<g.cells.length&&count++<32){
  const {at,before,target}=g.cells[cursor];
  let block;
  try{block=d.getBlock(at)}catch{}
  // Rotate unloaded doors out of the way. Restarted checks are idempotent.
  if(!block){g.resume=cursor;pending.push(pending.shift());cursor=pending[0].resume??0;return;}
  if(block.typeId===before&&before!==target&&!block.getComponent('minecraft:inventory')&&
     !block.isWaterlogged){
   if(target!=='minecraft:air'&&world.getAllPlayers().some(p=>p.dimension.id===d.id&&
      Math.abs(p.location.x-at.x-.5)<.85&&Math.abs(p.location.z-at.z-.5)<.85&&p.location.y<at.y+1&&p.location.y+1.8>at.y)){
    return;
   }
   block.setPermutation(BlockPermutation.resolve(target));
  }
  cursor++;
 }
 if(cursor===g.cells.length){
  world.setDynamicProperty(saved(g.side),true);
  pending.shift();cursor=pending[0]?.resume??0;
 }
}
system.runInterval(()=>{
 if(started&&!pending.length)return;
 if(world.getAllPlayers().some(close))buildGates();
},2);
// Never place minecraft:portal here. It owns Nether travel and ignores
// our destination lock. A portal slab owns exactly one axis and one colour.
let marketGate,atReturn;
const MARKET_HOLD=40;
export function registerMarketGate(travel,returnTest){
 marketGate=travel;atReturn=returnTest;
 return goldCurrent;
}
// The terrain flipbook is the single portal surface. Keep only small sparks
// in front of it; the full-screen spiral belongs exclusively to contact.
export function goldCurrent(p,center){
 const dx=p.location.x-center.x,dz=p.location.z-center.z;
 if(Math.abs(dx)>19||Math.abs(dz)>19||Math.abs(p.location.y-center.y)>15)return;
 if(!inside.has(p.id)&&system.currentTick%6<2){
  const angle=system.currentTick*.14;
  p.spawnParticle('warland:gate_tienda',{x:center.x+1.1*Math.cos(angle),y:center.y+2*Math.sin(angle),z:center.z});
 }
 if(system.currentTick%100<2&&Math.hypot(dx,dz)<9&&!inside.has(p.id))
  p.playSound('portal.portal',{location:center,volume:.23,pitch:1});
}
const tag='warland_lobby_gate';
const cinematic=p=>p.hasTag('warland_lobby_cinematic')||p.hasTag('warland_past_film')||
 p.hasTag('warland_past_arrival')||!!p.getDynamicProperty('warland:heart_death_v1')||!!p.getDynamicProperty('warland:devour_recovery');
// A different source can extend nausea by just one tick during contact.
const gateNausea=(state,fx)=>state.until>0&&fx?.amplifier===0&&fx.duration+system.currentTick===state.until;
function leave(p){
 const state=inside.get(p.id);
 if(!state&&!p.hasTag(tag))return;
 inside.delete(p.id);p.removeTag(tag);p.removeTag('warland_green_charge');
 if(state){
  const fx=p.getEffect('nausea');
  if(gateNausea(state,fx))p.removeEffect('nausea');
  try{p.runCommand('stopsound @s portal.trigger')}catch{}
 }
 if(!cinematic(p)&&world.getDynamicProperty('warland:heart_overlay_v1')!==true)p.onScreenDisplay.setTitle(' ',{fadeInDuration:0,stayDuration:1,fadeOutDuration:0});
}
function contact(p,g,returning=false){
 let s=inside.get(p.id);
 if(s?.key!==g.key||s.returning!==returning){
  leave(p);
  s={key:g.key,returning,start:system.currentTick,level:-1,until:0};
  inside.set(p.id,s);p.addTag(tag);
  p.playSound('portal.trigger',{volume:.65,pitch:1});
  p.spawnParticle('warland:gate_'+g.key,p.getHeadLocation());
 }
 const t=system.currentTick-s.start,level=t<6?0:t<18?1:2;
 // A remote death takes the title channel, never the portal timer.
 if(world.getDynamicProperty('warland:heart_overlay_v1')===true)s.refresh=0;
 else if(s.level!==level||system.currentTick>=s.refresh){
  p.onScreenDisplay.setTitle('WL_GATE|'+g.key+level,{fadeInDuration:0,stayDuration:45,fadeOutDuration:0});
  s.level=level;s.refresh=system.currentTick+36;
 }
 const fx=p.getEffect('nausea');
 if(!fx||(gateNausea(s,fx)&&fx.duration<90)){
  p.addEffect('nausea',150,{amplifier:0,showParticles:false});s.until=system.currentTick+150;
 }
 // Keep the charge tied to this continuous contact, including while chunks load.
 if(g.key==='mundo'&&t>=MARKET_HOLD&&!s.drawn){
  s.drawn=true;
  p.addTag('warland_green_charge');
  p.runCommand('scriptevent warland:green_gate travel');
 }
 if(!returning&&t>=MARKET_HOLD&&funTravel&&(g.key==='juegos'||g.key==='reserva'))funTravel(p,g.key,()=>leave(p),()=>inside.get(p.id)===s);
 if(g.key==='tienda'&&marketGate&&t>=MARKET_HOLD)
  marketGate(p,returning,()=>leave(p),()=>inside.get(p.id)===s);
}
world.afterEvents.playerLeave.subscribe(({playerId})=>inside.delete(playerId));
world.afterEvents.playerSpawn.subscribe(({player:p})=>{if(!p.isValid)return;if(p.hasTag(tag))leave(p);else if(p.hasTag('warland_green_charge'))p.removeTag('warland_green_charge')});
function pulse(p){
 if(atReturn&&p.dimension.id!=='minecraft:overworld'&&!cinematic(p)&&atReturn(p)){
  contact(p,plans[0],true);return;
 }
 if(!close(p)||cinematic(p)){if(inside.has(p.id)||p.hasTag(tag))leave(p);return}
 const {x,y,z}=p.location;
 for(const g of plans){
  const c=atGate(g.side,0,37,80),dx=x-c.x-.5,dz=z-c.z-.5;
  if(Math.abs(dx)>19||Math.abs(dz)>19||Math.abs(y-c.y)>15||!world.getDynamicProperty(saved(g.side)))continue;
  if(g.side===0)goldCurrent(p,{x:c.x+.5,y:c.y+3,z:c.z+.5});
  else if(system.currentTick%6<2){
   const spot=atGate(g.side,Math.floor(Math.random()*7)-3,37,80+Math.random()*5.7);
   p.spawnParticle('warland:gate_'+g.key,{x:spot.x+.5,y:spot.y,z:spot.z+.5});
   if(system.currentTick%100<2&&Math.hypot(dx,dz)<9&&!inside.has(p.id))p.playSound('portal.portal',{location:c,volume:.23,pitch:1});
  }
  if(Math.abs(g.side%2?dx:dz)>.44||Math.abs(g.side%2?dz:dx)>3.5||y<78.4||y>=87)continue;
  const at={x:g.side%2?c.x:Math.floor(x),z:g.side%2?Math.floor(z):c.z,y:Math.max(80,Math.floor(y+.65))};
  if(p.dimension.getBlock(at)?.typeId==='warland:umbral_lobby_'+g.key){contact(p,g);
    return}
 }
 if(inside.has(p.id)||p.hasTag(tag))leave(p);
}
// The same line is shared with the light prompt, so it cannot flicker.
// At minimum render distance the arch may be unloaded. Aim still works.
export function gateInView(p){
 if(!close(p)||cinematic(p)||inside.has(p.id)||p.hasTag(tag))return;
 const {x,y,z}=p.location;
 if(y<68||y>96||Math.hypot(x-origin.x-.5,z-origin.z-.5)>=27)return;
 const v=p.getViewDirection();
 let best=.94*Math.max(.65,Math.hypot(v.x,v.z)),label;
 for(const g of plans){
  const c=atGate(g.side,0,37,80),dx=c.x+.5-x,dz=c.z+.5-z;
  const dot=(dx*v.x+dz*v.z)/Math.hypot(dx,dz);
  if(dot>best){best=dot;label=gateTitles[g.side]}
 }
 return label;
}
system.runInterval(()=>{
 for(const p of world.getAllPlayers())try{pulse(p)}catch(e){
  try{leave(p)}catch{}
  if(system.currentTick%100<2)console.warn('[WL_GATE] '+String(e));
 }
},2);

const frames=plans.map(g=>g.cells.filter(c=>c.frame));
const editsKey='warland:gate_edits_v1';
let edits,turn=0,nextGate=0,lastDay=0;
function gateEdits(){
 if(!edits)edits=new Set(JSON.parse(world.getDynamicProperty(editsKey)??'[]'));
 return edits;
}
function markEdited(e){
 if(e.dimension?.id!=='minecraft:overworld'||!gateOwns(e.block.location))return;
 const k=xyz(e.block.location);
 if(!gateEdits().has(k)){
  edits.add(k);world.setDynamicProperty(editsKey,JSON.stringify([...edits]));
 }
}
world.afterEvents.playerPlaceBlock.subscribe(markEdited);
world.afterEvents.playerBreakBlock.subscribe(markEdited);

const marker='warland:rotulo_portal';
function ensureTitle(d,g){
 const center=atGate(g.side,0,35,88);
 if(!d.isChunkLoaded(center))return;
 const location={x:center.x+.5,y:88.05,z:center.z+.5};
 // Also find and reuse the previous small floating name in a saved lobby.
 const found=d.getEntities({location,maxDistance:4,type:marker});
 const entity=found[0]??d.spawnEntity(marker,location);
 const yaw=[0,90,180,-90][g.side],pos=entity.location;
 if(Math.hypot(location.x-pos.x,location.z-pos.z,location.y-pos.y)>.01||
    Math.abs(Math.sin((entity.getRotation().y-yaw)*Math.PI/360))>.001){
  entity.teleport(location,{rotation:{x:0,y:yaw}});
 }
 if(entity.nameTag)entity.nameTag='';
 if(entity.getProperty('warland:lado')!==g.side)entity.setProperty('warland:lado',g.side);
 for(const extra of found.slice(1))extra.remove();
}
export function maintainGates(day){
 if(!started||pending.length)return;
 if(day!==lastDay){
  lastDay=day;nextGate=0;
  for(const g of plans){g.index=0;g.done=0;}
 }
 if(system.currentTick<nextGate)return;
 // A slice per loaded gate. Never force-load a chunk for decoration.
 const busy=plans.some(g=>g.done!==day);
 nextGate=system.currentTick+(busy?2:30);
 const g=plans[turn++%4];
 if(!world.getAllPlayers().some(close)){nextGate=system.currentTick+40;return;}
 const d=world.getDimension('overworld');
 try{
  ensureTitle(d,g);
  if(g.done!==day){
   const list=frames[g.side],skip=gateEdits();
   for(let n=0;g.index<list.length&&n<24;n++,g.index++){
    const c=list[g.index];
    if(skip.has(xyz(c.at)))continue;
    const block=d.getBlock(c.at);
    if(!block)return;
    const next=frameAt(c.frame,day);
    if(block.typeId!==next&&c.frame.stages.includes(block.typeId)&&!block.isWaterlogged&&!block.getComponent('minecraft:inventory'))
     block.setType(next);
   }
   if(g.index<list.length)return;
   g.done=day;
  }
 }catch(e){
  // A partial arch will finish the next time both sides are loaded.
  if(!String(e).toLowerCase().includes('unloaded')&&!g.warned){
   g.warned=true;console.warn('[WL_GATE_FRAME] '+String(e));
  }
 }
}
