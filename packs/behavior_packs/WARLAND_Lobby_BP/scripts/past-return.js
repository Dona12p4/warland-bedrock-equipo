import {world,system,GameMode,InputPermissionCategory} from '@minecraft/server';
import {lobbyConfig as cfg} from './lobby-config.js';
import {ARRIVED,safeArrival} from './lobby-policy.js';
import {ARRIVAL,HEART_TAG,distance} from './arrival-policy.js';
import {startArrival,arrivalDebug,selectedArrivalVariant,clearArrivalSky} from './arrival-runtime.js';

const wait=t=>new Promise(r=>system.runTimeout(r,t)),active=new Set();
const area='wl_lobby_past_return';let areaReady=false,warmVisitors=false;
const alive=p=>p.isValid&&(p.getComponent('minecraft:health')?.currentValue??0)>0;
const free=p=>alive(p)&&!p.hasTag(HEART_TAG)&&!p.getDynamicProperty('warland:heart_death_v1')&&world.getDynamicProperty('warland:heart_overlay_v1')!==true;
function reserve(d){if(areaReady)return true;areaReady=!!d.runCommand(`tickingarea add circle ${cfg.spawn.x} ${cfg.spawn.y} ${cfg.spawn.z} 1 ${area} true`).successCount;return areaReady;}
function release(d){if(!active.size&&!warmVisitors){try{d.runCommand('tickingarea remove '+area)}catch{}areaReady=false;}}

// Wired by the complete-addon entry point. Neither source component imports
// another pack by a brittle filesystem-relative path.
export async function returnFromPast(p,mode,canContinue,options={}){
 if(active.has(p.id)||!free(p)||mode===GameMode.Spectator)return false;
 const d=world.getDimension('overworld'),back={dimension:p.dimension,location:{...p.location},rotation:p.getRotation(),mode:p.getGameMode()};
 if(!['Camera','Movement'].every(k=>p.inputPermissions.isPermissionCategoryEnabled(InputPermissionCategory[k])))return false;
 const fromLight=!options.reason&&back.dimension.id==='warland:el_pasado';
 const white={red:1,green:1,blue:1};
 active.add(p.id);let moved=false,started=false;
 try{
  if(fromLight){
   // Render white in El Pasado before requesting chunks or crossing dimensions.
   p.camera.fade({fadeColor:white,fadeTime:{fadeInTime:.1,holdTime:6,fadeOutTime:.35}});
   await wait(3);
   if(!free(p)||!canContinue())return false;
   clearArrivalSky(d);
  }
  if(!reserve(d))return false;
  let ready=false;
  for(let i=0;i<20;i++){
   if(!free(p)||!canContinue())return false;
   if(safeArrival(d,cfg.spawn)){ready=true;break}
   await wait(5);
  }
  if(!ready||arrivalDebug().active.length>=ARRIVAL.maxConcurrent)return false;
  const variant=options.variant??selectedArrivalVariant();
  if(!fromLight)p.camera.fade({fadeColor:variant==='drama'?{red:0,green:0,blue:0}:{red:1,green:.96,blue:.84},fadeTime:{fadeInTime:0,holdTime:.2,fadeOutTime:.15}});
  p.teleport(cfg.spawn,{dimension:d,rotation:{x:0,y:180}});moved=true;p.setGameMode(mode);
  if(!free(p)||p.dimension.id!==d.id||distance(p.location,cfg.spawn)>4)return false;
  if(!startArrival(p,options.reason??'past',variant)){
   p.teleport(back.location,{dimension:back.dimension,rotation:back.rotation});p.setGameMode(back.mode);moved=false;return false;
  }
  started=true;
  if(fromLight){
   try{p.camera.fade({fadeColor:white,fadeTime:{fadeInTime:0,holdTime:.85,fadeOutTime:.65}})}catch{}
  }
  if(options.reason!=='preview')p.setDynamicProperty(ARRIVED,true);return true;
 }catch(e){
  console.warn('[WARLAND_PAST_LOBBY] '+String(e));
  // Only undo our own transfer, never move a dead player or override new travel.
  if(moved&&free(p)&&p.dimension.id===d.id&&distance(p.location,cfg.spawn)<=4){p.teleport(back.location,{dimension:back.dimension,rotation:back.rotation});p.setGameMode(back.mode)}
  return false;
 }finally{
  if(fromLight&&!started&&free(p))try{p.camera.fade({fadeColor:white,fadeTime:{fadeInTime:0,holdTime:0,fadeOutTime:.25}})}catch{}
  active.delete(p.id);release(d)
 }
}
export async function previewArrival(p,variant){
 const ok=await returnFromPast(p,p.getGameMode(),()=>free(p),{reason:'preview',variant});
 if(!ok&&p.isValid)p.sendMessage('§eNo se pudo iniciar la llegada: espera a que termine la escena actual.');
 return ok;
}
world.afterEvents.worldLoad.subscribe(()=>{areaReady=false;warmVisitors=false;release(world.getDimension('overworld'))});
// Preload the destination during exploration, before touching the exit. One
// shared area, released when there are no visitors/transfers; no world edits.
system.runInterval(()=>{
 try{
  const wasWarm=warmVisitors;
  warmVisitors=world.getAllPlayers().some(p=>p.dimension.id==='warland:el_pasado'&&p.location.x<900&&p.getDynamicProperty('warland:past_bridge_seen_v1')===true);
  const d=world.getDimension('overworld');if(warmVisitors)reserve(d);else release(d);
  if(warmVisitors&&(!wasWarm||String(d.getWeather()).toLowerCase()!=='clear'))clearArrivalSky(d);
 }catch{}
},20);
