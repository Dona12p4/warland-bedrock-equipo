import {world,system,GameMode,InputPermissionCategory} from '@minecraft/server';
import {lobbyConfig as cfg} from './lobby-config.js';
import {ARRIVED,safeArrival} from './lobby-policy.js';
import {ARRIVAL,HEART_TAG,distance} from './arrival-policy.js';
import {startArrival,arrivalDebug,selectedArrivalVariant,clearArrivalSky} from './arrival-runtime.js';

const wait=t=>new Promise(r=>system.runTimeout(r,t)),active=new Set();
const area='wl_lobby_past_return';let areaReady=false,warmVisitors=false;
const alive=p=>p.isValid&&(p.getComponent('minecraft:health')?.currentValue??0)>0;
const free=p=>alive(p)&&!p.hasTag(HEART_TAG)&&!p.getDynamicProperty('warland:heart_death_v1')&&world.getDynamicProperty('warland:heart_overlay_v1')!==true;
let pendingRelease=false,retryPolls=0,misses=0,wasAbsent=false;
function reserve(d){
 if(areaReady)return true;
 if(pendingRelease)return false;
 areaReady=d.runCommand('tickingarea add circle '+cfg.spawn.x+' '+cfg.spawn.y+' '+cfg.spawn.z+' 1 '+area+' true').successCount>0;
 return areaReady;
}
// A rejected remove must not turn an existing area into an untracked one.
// Retry from the existing one-second poll, without callbacks on a new lease.
function retire(d){
 try{
  const n=d.runCommand('tickingarea remove '+area).successCount;
  if(n>0||(n===0&&wasAbsent)){
   pendingRelease=false;wasAbsent=false;misses=0;retryPolls=0;
   return;
  }
  wasAbsent=n===0;
 }catch{wasAbsent=false;}
 pendingRelease=true;
 retryPolls=Math.min(60,2**Math.min(6,misses++));
}
function release(d,initial=false){
 if(!(areaReady||initial)||active.size||warmVisitors)return;
 areaReady=false;
 retire(d);
}

// Wired by the complete-addon entry point. Neither source component imports
// another pack by a brittle filesystem-relative path.
export async function returnFromPast(p,mode,canContinue,options={}){
 const fail=reason=>{options.onHold?.(reason);return false};
 if(!free(p))return fail('Espera a que termine la reaparición.');
 const id=p.id;
 if(active.has(id))return fail('Ya hay un traslado en curso.');
 if(mode===GameMode.Spectator)return fail('Tu origen está en modo espectador. Usa /warland:pasado_salir para volver al origen.');
 const d=world.getDimension('overworld'),back={dimension:p.dimension,location:{...p.location},rotation:p.getRotation(),mode:p.getGameMode()};
 const controls=()=>['Camera','Movement'].every(k=>p.inputPermissions.isPermissionCategoryEnabled(InputPermissionCategory[k]));
 const locked='Espera a recuperar el movimiento y la cámara antes de entrar.';
 if(!controls())return fail(locked);
 const fromLight=!options.reason&&back.dimension.id==='warland:el_pasado';
 const white={red:1,green:1,blue:1};
 active.add(id);let moved=false,started=false;
 const atGate=()=>alive(p)&&!p.hasTag(HEART_TAG)&&!p.getDynamicProperty('warland:heart_death_v1')&&
  p.dimension.id===d.id&&distance(p.location,cfg.spawn)<=4;
 const rollback=async()=>{
  if(!moved||started||!atGate())return;
  moved=false;
  // Do not issue two cross-dimension teleports in one tick. A later trip or
  // a personal death owns the player. Another visitor's overlay does not.
  if(back.dimension.id!==d.id)await wait(1);
  if(!atGate())return;
  p.teleport(back.location,{dimension:back.dimension,rotation:back.rotation});
  p.setGameMode(back.mode);
 };
 try{
  if(fromLight){
   // Render white in El Pasado before requesting chunks or crossing dimensions.
   p.camera.fade({fadeColor:white,fadeTime:{fadeInTime:.1,holdTime:6,fadeOutTime:.35}});
   await wait(3);
   if(!free(p)||!canContinue())return false;
  }
  if(!reserve(d))return fail('Las zonas de viaje están ocupadas. Inténtalo de nuevo en unos segundos.');
  let ready=false;
  for(let i=0;i<20;i++){
   if(!free(p)||!canContinue())return false;
   if(safeArrival(d,cfg.spawn)){ready=true;break}
   await wait(5);
  }
  if(!free(p)||!canContinue()||p.dimension.id!==back.dimension.id)return false;
  if(!ready)return fail('El suelo del lobby aún no está listo. Vuelve a cruzar la luz.');
  if(!controls())return fail(locked);
  if(arrivalDebug().active.length>=ARRIVAL.maxConcurrent)return fail('Todas las llegadas están ocupadas. Vuelve a cruzar la luz en unos segundos.');
  if(fromLight)clearArrivalSky(d);
  const variant=options.variant??selectedArrivalVariant();
  if(!fromLight)p.camera.fade({fadeColor:variant==='drama'?{red:0,green:0,blue:0}:{red:1,green:.96,blue:.84},fadeTime:{fadeInTime:0,holdTime:.2,fadeOutTime:.15}});
  p.teleport(cfg.spawn,{dimension:d,rotation:{x:0,y:180}});moved=true;
  // Keep the common area until Bedrock acknowledges a cross-dimension move.
  // The old dimension predicate is no longer valid once the gate is crossed.
  for(let i=0;i<120&&alive(p)&&p.dimension.id===back.dimension.id&&p.dimension.id!==d.id;i++)await wait(1);
  if(back.dimension.id!==d.id&&alive(p)&&p.dimension.id===back.dimension.id&&free(p)&&canContinue()){
   return fail('El lobby tardó en responder. Si sigues en la luz, vuelve a cruzarla.');
  }
  // A personal death takes ownership. For a different player's death
  // keep this handoff pending instead of sending the traveller back.
  for(let i=0;i<150&&atGate()&&world.getDynamicProperty('warland:heart_overlay_v1')===true;i++)await wait(1);
  if(!atGate())return false;
  if(!controls()){await rollback();return fail(locked)}
  if(!free(p)){await rollback();return fail('Espera a que termine la reaparición.')}
  p.setGameMode(mode);
  if(!startArrival(p,options.reason??'past',variant)){
   await rollback();
   return fail('La llegada no pudo empezar. Intenta cruzar de nuevo.');
  }
  started=true;
  if(fromLight){
   try{p.camera.fade({fadeColor:white,fadeTime:{fadeInTime:0,holdTime:.85,fadeOutTime:.65}})}catch{}
  }
  if(options.reason!=='preview')p.setDynamicProperty(ARRIVED,true);return true;
 }catch(e){
  console.warn('[WARLAND_PAST_LOBBY] '+String(e));
  if(started)return true;
  try{await rollback()}catch(error){console.warn('[WARLAND_PAST_ROLLBACK] '+String(error))}
  return false;
 }finally{
  if(fromLight&&!started&&free(p))try{p.camera.fade({fadeColor:white,fadeTime:{fadeInTime:0,holdTime:0,fadeOutTime:.25}})}catch{}
  active.delete(id);release(d)
 }
}
export async function previewArrival(p,variant){
 const ok=await returnFromPast(p,p.getGameMode(),()=>free(p),{reason:'preview',variant});
 if(!ok&&p.isValid)p.sendMessage('§eNo se pudo iniciar la llegada: espera a que termine la escena actual.');
 return ok;
}
world.afterEvents.worldLoad.subscribe(()=>{areaReady=false;warmVisitors=false;release(world.getDimension('overworld'),true)});
// Preload the destination during exploration, before touching the exit. One
// shared area, released when there are no visitors/transfers; no world edits.
system.runInterval(()=>{
 try{
  // Exploration can warm the exit, but must not affect weather for everyone.
  warmVisitors=world.getAllPlayers().some(p=>p.dimension.id==='warland:el_pasado'&&p.location.x<900&&p.getDynamicProperty('warland:past_bridge_seen_v1')===true);
  const d=world.getDimension('overworld');
  if(pendingRelease&&!active.size&&--retryPolls<=0)retire(d);
  if(warmVisitors)reserve(d);else release(d);
 }catch{}
},20);
