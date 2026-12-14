import {world,system} from '@minecraft/server';
import {draw,safeLanding} from './wild-destination.js';

// One short-lived, bounded ticket for all players, including simultaneous arrivals.
const ticket='wl_green_gate',charge='warland_green_charge';
const offsets=[0,4,-4,8,-8,12,-12];
export function registerWildGate(protectedAt){
 const queue=new Map();
 let active,job;
 function valid(p){
  try{
   if(!p.isValid||p.dimension.id!=='minecraft:overworld'||!p.hasTag(charge)||!p.hasTag('warland_lobby_gate')||
      p.hasTag('warland_lobby_cinematic')||p.hasTag('warland_past_film')||p.hasTag('warland_past_arrival')||
      p.getDynamicProperty('warland:heart_death_v1')||p.getComponent('minecraft:health').currentValue<=0)return false;
   const {x,y,z}=p.location;
   return Math.abs(z+1330.5)<=.44&&Math.abs(x-1240.5)<=3.5&&y>=78.4&&y<87&&
    p.dimension.getBlock({x:Math.floor(x),y:Math.max(80,Math.floor(y+.65)),z:-1331})?.typeId==='warland:umbral_lobby_mundo';
  }catch{return false}
 }
 function release(){
  if(active?.area){
   try{active.d.runCommand('tickingarea remove '+ticket)}catch{}
   active.area=null;
  }
 }
 function finish(failed=false){
  release();
  const p=active?.p;active=null;
  if(!p?.isValid)return;
  p.removeTag(charge);
  if(failed)p.onScreenDisplay.setActionBar('§fVuelve a entrar al portal');
 }
 function update(){
  if(!active){
   const first=queue.entries().next().value;
   if(!first){system.clearRun(job);job=undefined;return;}
   queue.delete(first[0]);
   if(!valid(first[1]))return;
   active={p:first[1],d:first[1].dimension,attempts:0};
  }
  const a=active;
  // The player's own chunk ticket can lag behind the teleport.
  if(a.arrived!==undefined){
   if(!a.p.isValid||system.currentTick-a.arrived>=16)finish();
   return;
  }
  if(!valid(a.p)){finish();return;}
  if(!a.area){
   if(a.attempts++>=6){finish(true);return;}
   const t=draw();
   if(protectedAt(t.x,t.z))return;
   if(!a.d.runCommand('tickingarea add circle '+t.x+' 80 '+t.z+' 1 '+ticket+' true').successCount){finish(true);return;}
   a.area=t;a.index=0;a.start=system.currentTick;
   return;
  }
  if(system.currentTick-a.start>80){release();return;}
  if(!a.d.isChunkLoaded({...a.area,y:80}))return;
  if(a.index===0&&system.currentTick-a.start<6)return;
  for(let n=0;n<7;n++){
   const i=a.index++,x=a.area.x+offsets[i%7],z=a.area.z+offsets[Math.floor(i/7)];
   const spot=safeLanding(a.d,x,z,protectedAt);
   if(!spot)continue;
   if(!valid(a.p)){finish();return;}
   if(a.p.tryTeleport(spot,{dimension:a.d,checkForBlocks:true})){
    a.arrived=system.currentTick;
    a.p.removeTag(charge);
    a.p.playSound('portal.travel',{volume:.45});
    return;
   }
  }
  if(a.index===49)release();
 }
 world.afterEvents.worldLoad.subscribe(()=>system.run(()=>{
  try{world.getDimension('overworld').runCommand('tickingarea remove '+ticket)}catch{}
 }));
 system.afterEvents.scriptEventReceive.subscribe(e=>{
  const p=e.sourceEntity;
  if(e.id!=='warland:green_gate'||p?.typeId!=='minecraft:player'||!valid(p)||p.id===active?.p.id)return;
  queue.set(p.id,p);
  if(job===undefined)job=system.runInterval(()=>{
   try{update()}catch(error){finish(true);console.warn('[WL_GATE_TRAVEL] '+String(error))}
  },2);
 },{namespaces:['warland']});
 world.afterEvents.playerLeave.subscribe(e=>queue.delete(e.playerId));
}
