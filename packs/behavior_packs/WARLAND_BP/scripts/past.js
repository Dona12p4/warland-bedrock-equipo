import {protectedMeal,mealOverGround} from './protected-food.js';
import {passageTick,forgetRoute,away,cleanupRoutes} from './past-passages.js';
import {notifyPlayer} from './chat-notice.js';
import {BRIDGE,needsBridge,bridgeVisible,bridgePoint,bridgeFrame,createBridgeLook} from './past-encounter.js';
import {bridgePath,HANDOFF_TICKS} from './past-bridge-path.js';
import {createColosoRise,COLOSO_RISE} from './past-coloso-rise.js';
import {createPastStorm} from './past-storm.js';
import {world,system,Player,GameMode,HudVisibility,InputPermissionCategory,EasingType,CommandPermissionLevel,CustomCommandStatus} from '@minecraft/server';
import {ActionFormData} from '@minecraft/server-ui';
import {waitingInPast,PAST,SHOTS,ACTOR_SHOT,ACTOR_START,ACTOR_VANISH,ACTOR_DESPAWN,pastAdmin,inPast,normalPast,offsetPoint,inPastBounds,shotAt,cameraAt,cameraAnchor,validReturn} from './past-policy.js';
import {createPastMusic,PAST_MUSIC} from './past-music.js';
import {BRIDGE_ROUTE} from './past-guide-route.js';
import {escapeProbe,safeLanding,originFootprint,safeOrigin} from './past-travel.js';
import {shoreProbe} from './past-shore.js';
import {PAST_INTRO,introFrame,introShot,introPreload,lensPose} from './past-intro-policy.js';
import {createPastLighting} from './past-lighting.js';
import {pastArrivalActive,stopPastArrival} from './past-arrival.js';
import {createPastWind,createPastGuide,stormActive,emitPastAsh,reconcilePastVision} from './past-environment.js';

const wait=t=>new Promise(r=>system.runTimeout(r,t)),v=a=>({x:a[0],y:a[1],z:a[2]});
const permissions=[InputPermissionCategory.Camera,InputPermissionCategory.Movement];
const busy=new Set(),lastSafe=new Map(),regions=new Set(),regionLoads=new Map();let loaded=false;
const reels=new Set(),watching=new Map(),approaches=new Map(),actors=new Set();
const sceneFor=p=>watching.get(p.id);
const music=createPastMusic(),wind=createPastWind(),guide=createPastGuide(),lighting=createPastLighting(),travel=new Map();let travelCursor=0;
const bridgeLook=createBridgeLook();
function personalActor(p,d,bridge){
 const actor=d.spawnEntity(PAST.actor,bridge?BRIDGE.at:PAST.actorAt);
 actors.add(actor.id);
 try{
  actor.setRotation({x:0,y:bridge?BRIDGE.yaw:180});
  p.setPropertyOverrideForEntity(actor,'warland:visible',true);
  return actor;
 }catch(e){dropActor(actor);throw e}
}
function dropActor(a){
 if(!a)return;
 actors.delete(a.id);
 if(a.isValid)a.remove();
}
function forgetApproach(id){
 const old=approaches.get(id);
 approaches.delete(id);bridgeLook.forget(id);dropActor(old?.actor);
}
// An old client save can still contain a cinematic entity. No visitor owns
// that instance after reload. Never remove a different visitor's live actor.
world.afterEvents.entityLoad.subscribe(({entity:e})=>{
 if(e.typeId===PAST.actor)system.run(()=>{if(e.isValid&&!actors.has(e.id))e.remove()});
});
const firstKey='warland:first_journey_v1';
const storyEnabled=()=>world.getDynamicProperty('warland:beta_fresh_start_v1')===true;
const storyPaused=p=>p.getDynamicProperty('warland:journey_paused_v1')===true&&p.getDynamicProperty(firstKey)!=='complete'&&storyEnabled();
const dryGround=new Map(),dryPersistAt=new Map(),dryKey='warland:past_dry_ground_v1';
const canCross=p=>inPast(p)&&!p.hasTag(PAST.filmTag)&&alive(p)&&!heart(p)&&!pastArrivalActive(p)&&!busy.has(p.id);
const filmMember=p=>watching.has(p.id);
// A respawn or an explicit replay may retain a JS sound handle even though
// Bedrock has already dropped the local stream. Retire only this player's bed.
function clearPastBed(p){
 try{music.stop(p)}catch{
  music.forget(p.id);
  try{p.runCommand('stopsound @s '+PAST_MUSIC.track)}catch{}
  p.setDynamicProperty(PAST_MUSIC.key,undefined);
 }
}
// Only silence the local travel cue. Never stop the private music bus,
 // another visitor's sounds or a whole sound category.
function clearPortal(p){
 for(const id of ['portal.travel','portal.trigger','portal.portal']){
  try{p.runCommand('stopsound @s '+id)}catch(e){audit('portal_audio_error',p,{id,error:String(e)})}
 }
}
const preparingIntro=p=>sceneFor(p)?.intro&&!sceneFor(p).playing;
const filmDuration=s=>s.intro?PAST_INTRO.duration:PAST.duration-ACTOR_START;
const filmTimeline=(s,t)=>s.intro?t:t+ACTOR_START;
const filmFrame=(s,t)=>s.bridge?bridgeFrame(t):s.intro?introFrame(t):cameraAt(filmTimeline(s,t));
// The bridge is already loaded. Only the remote preview needs a short,
// self-expiring cover. Keep the live bridge pose while moving the lens.
const PRELOAD=introPreload();
const INTRO_LOAD_TICKS=PRELOAD.length*2,PREVIEW_LOAD_TICKS=60,ACTOR_SETTLE_TICKS=12;
function streamFrame(p,frame){
 const {feet,rotation}=lensPose(frame);
 p.teleport(feet,{rotation});
 p.camera.setCamera('warland:past_film',{location:v(frame.position),facingLocation:v(frame.target)});
 p.camera.setFov({fov:frame.fov});
}
let lobbyTransfer=null;
export function registerPastLobbyTransfer(handler){lobbyTransfer=handler}
export const pastMusicDebug=p=>music.debug(p);
export const pastArrivalMusic={begin:(p,reason)=>reason==='past'&&music.arrival(p),finish:(p,reason)=>music.finish(p,reason)};
const read=(p,k)=>{try{return JSON.parse(p.getDynamicProperty(k)??'null')}catch{return null}};
// A public heart can delay a new action. It never owns another
// viewer's current camera, saved checkpoint or re-entry position.
const ownDeath=p=>!!p.getDynamicProperty('warland:heart_death_v1')||p.hasTag('warland_heart_spectator');
const heart=p=>world.getDynamicProperty('warland:heart_overlay_v1')===true||ownDeath(p);
// Owners and explicit WARLAND appointments only. Display names never grant access.
const pastOperator=p=>pastAdmin(p?.name)||!!p?.id&&typeof world.getDynamicProperty?.('warland:operator_'+p.id)==='string';
const explorationMode=(p,mode=p.getGameMode())=>pastOperator(p)&&Object.values(GameMode).includes(mode)?mode:GameMode.Adventure;
const creativeEditor=p=>pastOperator(p)&&p.getGameMode()===GameMode.Creative&&!p.hasTag(PAST.filmTag)&&!pastArrivalActive(p)&&!heart(p);
const alive=p=>p.isValid&&(p.getComponent('minecraft:health')?.currentValue??0)>0;
const audit=(action,p,detail={})=>console.warn('[WARLAND_PAST] '+JSON.stringify({action,name:p?.name,tick:system.currentTick,...detail}));
const dimension=()=>world.getDimension(PAST.dimension);
function notice(p,text){try{p.sendMessage('§7'+text)}catch{}}
function fog(p,normal,cinematic=false){
 reconcilePastVision(p,inPast(p),world.getAbsoluteTime?.()??system.currentTick,normal);
 for(const id of ['wl_past_ruins','wl_past_intact','wl_past_cinema'])try{p.runCommand('fog @s remove '+id)}catch{}
 const name=normal?'intact':cinematic?'cinema':'ruins';
 if(inPast(p))p.runCommand(`fog @s push warland:past_${name} wl_past_${name}`);
}
async function region(normal,recheck=false){
 const name='wl_past_'+(normal?'normal':'ruins'),d=dimension(),dx=normal?PAST.normalOffset:0;
 if(regionLoads.has(name))return regionLoads.get(name);
 if(regions.has(name)&&!recheck)return d;
 const load=(async()=>{if(!regions.has(name)){
  try{d.runCommand('tickingarea remove '+name)}catch{}
  // Removal settles before recreating the same area name after reconnect.
  await wait(2);
  const result=d.runCommand(`tickingarea add ${208+dx} 40 -864 ${383+dx} 380 -721 ${name} true`);
  if(result.successCount!==1)throw Error('No se pudo reservar la carga del recuerdo.');
  regions.add(name);
 }
 // The pond and crown both fit in this 11 x 9 area. Probe the elevated
 // set before a camera is attached and retry only missing chunk columns.
 const pending=[];
 for(let z=-864;z<=-721;z+=16)for(let x=208;x<=383;x+=16)pending.push({x:x+dx+8,y:normal?64:320,z:z+8});
 for(let i=0;i<160;i++){
  for(let n=Math.min(16,pending.length);n>0;n--){
   const at=pending.shift();
   try{if(d.getBlock(at))continue}catch{}
   pending.push(at);
  }
  if(!pending.length)try{
   const floor=d.getBlock({x:250+dx,y:61,z:-783});
   if(floor&&!floor.isAir)return d;
  }catch{}
  await wait(1);
 }
 regions.delete(name);
 try{d.runCommand('tickingarea remove '+name)}catch{}
 throw Error('El terreno de El Pasado no está instalado o no termina de cargar.');})();
 regionLoads.set(name,load);
 try{return await load}finally{regionLoads.delete(name)}
}
// The vestibule is in El Pasado, outside the playable city. Reserve the
// original footprint while the form is open; release it if the visitor leaves.
export function warmPastIntro(){
 region(false).catch(e=>console.warn('[WARLAND_WARMUP] '+String(e))).finally(releaseRegions);
}
function releaseRegions(){
 if(busy.size||regionLoads.size)return;
 const visitors=world.getAllPlayers().filter(inPast);
 for(const name of [...regions]){
  const normal=name==='wl_past_normal';
  if(visitors.some(p=>normalPast(p)===normal)||(!normal&&(reels.size||world.getAllPlayers().some(waitingInPast))))continue;
  try{dimension().runCommand('tickingarea remove '+name)}catch{}
  regions.delete(name);
 }
}
function canStart(p){return alive(p)&&!heart(p)&&!pastArrivalActive(p)&&!p.hasTag('warland_lobby_arrival')&&!p.hasTag('warland_lobby_cinematic')&&permissions.every(c=>p.inputPermissions.isPermissionCategoryEnabled(c));}
export function saveOrigin(p){
 if(inPast(p)||waitingInPast(p))return;
 const s={dimension:p.dimension.id,location:{...p.location},rotation:p.getRotation(),mode:p.getGameMode()};
 if(!validReturn(s))throw Error('No se pudo guardar el punto de regreso.');
 p.setDynamicProperty(PAST.returnKey,JSON.stringify(s));
}
function rearmBridge(p){
 forgetApproach(p.id);
 p.setDynamicProperty(BRIDGE.key,undefined);bridgeLook.forget(p.id);guide.forget(p.id);
}
// Only the first few steps underneath the cave roof. Never bypass the
// encounter, cross the water or overwrite blocks to rescue an introduction.
function caveLanding(d){
 for(const [x,y,z] of BRIDGE_ROUTE.slice(0,10)){
  const at={x:x+.5,y,z:z+.5};
  if(safeLanding(d,at))return at;
 }
}
// Every automatic rescue checks both empty cells and the floor, including
// a previously valid coordinate. Avoid crossing into the intact set.
function escapeLanding(p,manual=false){
 const d=p.dimension,normal=normalPast(p),entry=offsetPoint(PAST.entrance,normal);
 const safe=v=>v&&(v.x>900)===normal&&inPastBounds(v)&&safeLanding(d,v);
 const prev=lastSafe.get(p.id);
 if(manual&&safe(entry))return entry;
 if(!manual&&safe(prev))return prev;
 if(!normal){
  const at=caveLanding(d);if(at)return at;
  // If the whole room was filled during playback, keep the viewer on the
  // near side of the bridge until the route can be restarted.
  for(const [x,y,z] of BRIDGE_ROUTE.slice(10,20)){
   const step={x:x+.5,y,z:z+.5};
   if(safe(step))return step;
  }
 }
 if(safe(entry))return entry;
 if(manual&&safe(prev))return prev;
}
export function recoverFirstOrigin(p,callerNotifies=false){
 return returnToOrigin(p,true,callerNotifies);
}
// Publish a lease only for missing columns. Share a loaded chunk, never a
// destination, a player object or the result of another player's safety check.
const originJobs=new Map(),originLoads=new Map(),originLocks=new Set(),originAttempts=new Map();
const originArea=i=>'wl_past_origin_'+i,originOwner=i=>'warland:past_origin_area_'+i;
function releaseOrigin(i,d,retry=0){
 // Do not reuse the same name while an earlier removal is retrying.
 originLocks.add(i);
 try{
  d.runCommand('tickingarea remove '+originArea(i));
  world.setDynamicProperty(originOwner(i),undefined);
  originLocks.delete(i);
 }catch(e){
  if(retry<2){system.runTimeout(()=>releaseOrigin(i,d,retry+1),10);return}
  // Keep a durable cleanup marker if the engine still cannot remove the
  // area. A reload retries this name and other slots can still be allocated.
  audit('origin_release_error',null,{error:String(e),area:originArea(i)});
 }
}
world.afterEvents.worldLoad.subscribe(()=>{
 for(let i=0;i<3;i++)try{
  const id=world.getDynamicProperty(originOwner(i));
  if(typeof id==='string')releaseOrigin(i,world.getDimension(id));
 }catch{}
});
// A footprint across a chunk boundary needs both sides pinned through the
// handoff. Equivalent footprints share one lease and independent safety checks.
const originColumns=(d,b)=>d.id+':'+[b.x>>4,b.z>>4,b.right>>4,b.back>>4].join(':');
function overlapsLease(d,box){
 for(const lease of originLoads.values()){
  const b=lease.box;
  if(lease.dimension===d.id&&(b.x>>4)<=(box.right>>4)&&(b.right>>4)>=(box.x>>4)&&
     (b.z>>4)<=(box.back>>4)&&(b.back>>4)>=(box.z>>4))return true;
 }
 return false;
}
function holdOrigin(d,box){
 const {x,y,z,right,back}=box;
 const key=originColumns(d,box);
 let lease=originLoads.get(key);
 if(!lease){
  let i;
  for(const slot of [0,1,2]){
   if(originLocks.has(slot))continue;
   try{
    if(d.runCommand(['tickingarea add',x,y,z,right,y,back,originArea(slot),'true'].join(' ')).successCount===1){i=slot;break}
   }catch{}
  }
  if(i===undefined)return;
  try{world.setDynamicProperty(originOwner(i),d.id)}
  catch(e){releaseOrigin(i,d);throw e}
  lease={i,refs:0,box,dimension:d.id};originLoads.set(key,lease);originLocks.add(i);
 }
 lease.refs++;
 return ()=>{
  if(--lease.refs)return;
  originLoads.delete(key);
  releaseOrigin(lease.i,d);
 };
}
function invalidateOrigin(id){
 if(originJobs.delete(id))busy.delete(id);
}
// One token per idle window. A form answered after a return, reconnect or
// respawn is obsolete even if the visitor is still at the same checkpoint.
const originWindows=new Map();
export function originReturnState(p){
 if(originJobs.has(p.id))return false;
 if(!originWindows.has(p.id))originWindows.set(p.id,{});
 return originWindows.get(p.id);
}
function clearReturnState(id){originWindows.delete(id);originAttempts.delete(id);invalidateOrigin(id)}
world.afterEvents.playerSpawn.subscribe(({player})=>clearReturnState(player.id));
world.afterEvents.playerLeave.subscribe(({playerId})=>clearReturnState(playerId));
function autoOriginRescue(p){
 if(originJobs.has(p.id)||busy.has(p.id)||p.getDynamicProperty(firstKey)!=='film')return;
 const key=p.getDynamicProperty(PAST.returnKey);
 if(!key)return;
 let row=originAttempts.get(p.id);
 if(!row||row.key!==key){row={key,next:0,count:0};originAttempts.set(p.id,row)}
 if(system.currentTick<row.next||row.count>=3)return;
 row.next=system.currentTick+[180,360,720][row.count++];
 recoverFirstOrigin(p).then(ok=>{
  if(originAttempts.get(p.id)!==row||!p.isValid)return;
  if(ok){originAttempts.delete(p.id);return}
  if(row.count===3){
   audit('origin_retry_limit',p);
   notice(p,'No se pudo cargar el origen. Usa /warland:pasado para intentarlo otra vez.');
  }
 });
}
function originLoaded(d,{x,y,z,right,back}){
 try{
  for(let i=x;i<=right;i++)for(let k=z;k<=back;k++)if(!d.getBlock({x:i,y,z:k}))return false;
  return true;
 }catch{return false}
}
async function returnToOrigin(p,automatic,callerNotifies=false){
 if(!p.isValid||busy.has(p.id)||(!inPast(p)&&!waitingInPast(p)))return false;
 const id=p.id,stage=p.getDynamicProperty(firstKey),raw=p.getDynamicProperty(PAST.returnKey);
 const s=read(p,PAST.returnKey),at={...p.location},from=p.dimension.id;
 if(!validReturn(s)||(automatic&&stage!=='film'))return false;
 const active=()=>p.isValid&&originJobs.get(id)===at&&p.dimension.id===from&&
   (inPast(p)||waitingInPast(p))&&canStart(p)&&!filmMember(p)&&!p.hasTag(PAST.filmTag)&&
   !p.getDynamicProperty(PAST.filmKey)&&p.getDynamicProperty(firstKey)===stage&&
   p.getDynamicProperty(PAST.returnKey)===raw&&
   Math.hypot(at.x-p.location.x,at.y-p.location.y,at.z-p.location.z)<1;
 const stopped=(text='No hay un regreso seguro todavía. Tu punto se conserva. Vuelve a intentar con /warland:pasado.')=>{
  if(!automatic&&p.isValid&&originJobs.get(id)===at&&p.dimension.id===from&&!ownDeath(p))notice(p,text);
  return false;
 };
 const cancelled=()=>stopped('Regreso cancelado. Quédate quieto y vuelve a intentarlo al terminar la escena.');
 busy.add(id);originWindows.delete(id);originJobs.set(id,at);
 let release;
 try{
  if(!active())return cancelled();
  const d=world.getDimension(s.dimension);
  const box=originFootprint(s.location);
  if(!box)return stopped();
  if(overlapsLease(d,box)||!originLoaded(d,box)){
   release=holdOrigin(d,box);
   if(!release)return stopped('Las zonas de viaje están ocupadas. Vuelve a intentarlo en unos segundos.');
   for(let i=0;i<60;i++){
    await wait(2);
    if(!active())return cancelled();
    if(originLoaded(d,box))break;
   }
   if(!originLoaded(d,box))return stopped('La carga tardó demasiado. Tu origen sigue guardado.');
  }
  if(!safeOrigin(d,s.location,box))return stopped();
  if(!automatic){
   p.camera.fade({fadeColor:{red:0,green:0,blue:0},fadeTime:{fadeInTime:.15,holdTime:.3,fadeOutTime:.5}});
   await wait(4);
  }
  if(!active())return cancelled();
  if(!safeOrigin(d,s.location,box)||!p.tryTeleport(s.location,{dimension:d,rotation:s.rotation,checkForBlocks:true}))return stopped();
  // Keep the region and the visitor lock while the engine acknowledges
  // cross-dimensional travel. A replacement session owns its own return.
  const current=()=>p.isValid&&originJobs.get(id)===at&&alive(p)&&!ownDeath(p)&&
    p.getDynamicProperty(PAST.returnKey)===raw&&p.getDynamicProperty(firstKey)===stage;
  for(let i=0;i<200&&current()&&p.dimension.id===from;i++)await wait(1);
  if(!current())return false;
  if(p.dimension.id===from){
   // Accepted is not cancelled. Keep the origin for manual recovery and let
   // the normal outside sweep restore the mode if the engine crosses later.
   if(stage==='film')originAttempts.set(id,{key:raw,count:3,next:0});
   if(stage==='film'||stage==='guide'||stage===undefined&&storyEnabled())resumeFirstMovie?.(p,'returned');
   if(!callerNotifies)notice(p,'El regreso aún no se ha confirmado. Conservas tu punto de origen. Usa /warland:pasado para revisar el viaje.');
   audit('origin_unconfirmed',p);return false;
  }
  // A different transfer can also land in the destination dimension.
  if(p.dimension.id!==d.id||Math.hypot(p.location.x-s.location.x,p.location.y-s.location.y,p.location.z-s.location.z)>2)return false;
  originAttempts.delete(id);
  p.clearVelocity();p.setGameMode(s.mode);p.setDynamicProperty(PAST.returnKey,undefined);
  if(stage==='film'||stage==='guide'||stage===undefined&&world.getDynamicProperty('warland:beta_fresh_start_v1')===true)resumeFirstMovie?.(p,'returned');
  lastSafe.delete(id);dryGround.delete(id);dryPersistAt.delete(id);
  p.setDynamicProperty(dryKey,undefined);travel.delete(id);
  clearLightHint(p);guide.forget(id);wind.stop(p);music.stop(p);fog(p,false);
  audit(automatic?'first_intro_origin':'returned',p,{route:'origin'});return true;
 }catch(e){
  if(p.isValid&&!automatic)notice(p,'No se pudo regresar todavía. Repite /warland:pasado_salir.');
  audit('first_origin_error',p.isValid?p:null,{error:String(e)});return false;
 }finally{
  release?.();
  if(originJobs.get(id)===at)invalidateOrigin(id);
  releaseRegions();
 }
}
function rememberCave(p,at){
 dryGround.set(p.id,{...at});p.setDynamicProperty(dryKey,JSON.stringify(at));
 lastSafe.set(p.id,{...at});travel.delete(p.id);
}
export async function recoverFirstGuide(p,valid){
 const ready=()=>p.isValid&&valid()&&p.getDynamicProperty(firstKey)==='film'&&
  !filmMember(p)&&!p.hasTag(PAST.filmTag)&&!p.getDynamicProperty(PAST.filmKey)&&canStart(p);
 if(busy.has(p.id)||!ready())return 'waiting';
 busy.add(p.id);
 try{
  const d=await region(false);
  if(!valid())return false;
  if(!ready())return 'waiting';
  const at=caveLanding(d);
  if(!at)return false;
  saveOrigin(p);
  p.teleport(at,{dimension:d,rotation:PAST_INTRO.rotation});p.clearVelocity();
  p.setGameMode(GameMode.Adventure);rememberCave(p,at);
  rearmBridge(p);p.setDynamicProperty(firstKey,'guide');
  releaseLens(p);fog(p,false);music.update(p);
  notice(p,'No se pudo mostrar la introducción. Sigue la luz desde la cueva.');
  audit('first_intro_recovered',p,{at});
  return true;
 }finally{
  busy.delete(p.id);releaseRegions();
  if(p.isValid&&p.getDynamicProperty(firstKey)==='guide'){retryLens(p);refreshLightHint(p)}
 }
}
export async function enterPast(p,normal=false,preserveCheckpoint=false,deferMusic=false){
 if(busy.has(p.id)||!canStart(p))return false;
 if(storyPaused(p)&&!preserveCheckpoint){notice(p,'Usa /warland:pasado para continuar el recorrido.');return false}
 if(normal&&!pastOperator(p)){notice(p,'Ese recuerdo todavía no está disponible.');return false;}
 busy.add(p.id);
 // The spiral descent belongs to the lobby. Past visitors explore on foot.
 try{
  const d=await region(normal);if(!alive(p)||heart(p))return false;
  if(!normal&&!caveLanding(d)){if(!deferMusic)notice(p,'No hay un paso seco en la cueva.');return false}
  saveOrigin(p);p.camera.fade({fadeColor:{red:0,green:0,blue:0},fadeTime:{fadeInTime:.15,holdTime:.4,fadeOutTime:.6}});
  await wait(4);if(!alive(p)||heart(p))return false;
  // Bedrock may restore the old view after the dimension finishes loading.
  // Align in the source dimension while the fade is black, after saving
  // the return point. Never turn a player already walking in El Pasado.
  if(!normal&&preserveCheckpoint&&!inPast(p)&&p.getDynamicProperty(firstKey)==='guide'){
   const source=p.dimension.id;
   p.teleport(p.location,{rotation:PAST_INTRO.rotation});
   await wait(3);
   if(!alive(p)||heart(p)||p.dimension.id!==source||storyPaused(p)||p.getDynamicProperty(firstKey)!=='guide')return false;
  }
  const target=normal?offsetPoint(PAST.entrance,true):caveLanding(d);
  if(!target||!safeLanding(d,target))return false;
  // A cave return must face the same opening as the last shot. Keep the intact town entrance separate.
  p.teleport(target,{dimension:d,rotation:normal?{x:0,y:-90}:PAST_INTRO.rotation});p.setGameMode(explorationMode(p));
  lastSafe.set(p.id,{...p.location});dryGround.delete(p.id);dryPersistAt.delete(p.id);p.setDynamicProperty(dryKey,undefined);travel.delete(p.id);fog(p,normal);if(!deferMusic)music.update(p);
  wind.update(p,stormActive(p));guide.forget(p.id);
  // Only explicit walks start a new bridge encounter. Internal transfers for
  // reconnects and film previews must preserve progress, even on cancellation.
  if(!normal&&!preserveCheckpoint)rearmBridge(p);
  audit('entered',p,{normal,preserveCheckpoint});return true;
 }catch(e){notice(p,String(e.message??e));audit('entry_error',p,{error:String(e)});return false}
 finally{busy.delete(p.id);releaseRegions()}
}
// A slow client can apply the last free-camera packet after the body is
// playable. Retire it per viewer without moving the player or restarting audio.
const cameraReleases=new Map();
function releaseLens(p){
 try{p.camera.clear()}catch{
  try{p.runCommand('camera @s clear')}catch(e){audit('camera_clear_error',p,{error:String(e)})}
 }
 try{p.camera.resetFov()}catch{}
}
function walkingView(p){return !heart(p)&&freeWalkingCamera(p)}
function freeWalkingCamera(p){
 return alive(p)&&inPast(p)&&!filmMember(p)&&!p.hasTag(PAST.filmTag)&&!p.getDynamicProperty(PAST.filmKey)&&
  !pastArrivalActive(p)&&!ownDeath(p)&&!busy.has(p.id)&&!p.hasTag('warland_lobby_cinematic')&&
  !p.hasTag('warland_lobby_arrival')&&!p.getDynamicProperty('warland:claw_controls_v1')&&
  !p.getDynamicProperty('warland:devour_recovery')&&p.getGameMode()!==GameMode.Spectator;
}
// Only the chat notification rings. Refresh the lower HUD on the existing
// one-second visitor tick, including for a player resuming the guide stage.
const lightHintAt=new Map();
function clearLightHint(p){
 if(lightHintAt.delete(p.id))try{p.onScreenDisplay.setActionBar('')}catch{}
}
function refreshLightHint(p){
 if(storyPaused(p)||p.getDynamicProperty(firstKey)!=='guide'||!walkingView(p)){
  clearLightHint(p);return;
 }
 try{
  p.onScreenDisplay.setActionBar('§fBusca la luz');
  lightHintAt.set(p.id,system.currentTick);
 }catch{} // A reconnecting screen is retried on the next visitor tick.
}
function retryLens(p,manual=false){
 const id=p.id,ticket={manual};
 cameraReleases.set(id,ticket);
 for(const ticks of [4,16,40])system.runTimeout(()=>{
  if(cameraReleases.get(id)!==ticket)return;
  if(!p.isValid||!freeWalkingCamera(p)){cameraReleases.delete(id);return}
  if(ticks===40)cameraReleases.delete(id);
  releaseLens(p);
 },ticks);
}
export function recoverPastCamera(p){
 if(!walkingView(p)){notice(p,'Usa esta opción al terminar la escena, dentro de El Pasado.');return false}
 if(!cameraReleases.get(p.id)?.manual){
  releaseLens(p);retryLens(p,true);
  notice(p,'Cámara de juego restablecida.');
 }
 return true;
}
function restoreFilm(p,releaseCover=false,ownsScene=false){
 const saved=read(p,PAST.filmKey);if(!saved){p.removeTag(PAST.filmTag);return}
 for(const [category,enabled] of saved.permissions??[])if(permissions.includes(category)&&typeof enabled==='boolean')p.inputPermissions.setPermissionCategory(category,enabled);
 p.onScreenDisplay.setHudVisibility(HudVisibility.Reset);
 if(saved.hidden?.length)p.onScreenDisplay.setHudVisibility(HudVisibility.Hide,saved.hidden);
 for(const sound of [PAST.sound,PAST_INTRO.sound,'warland.past.colossus'])try{p.runCommand('stopsound @s '+sound)}catch{}
 const canRestore=ownsScene?!ownDeath(p):!heart(p);
 if(canRestore){
  if(inPast(p)){
   const d=p.dimension,intro=saved.firstEntry||saved.replay;
   let at=saved.location??PAST.spawn;
   if(intro&&!safeLanding(d,at)){
    at=caveLanding(d)??escapeLanding(p);
   }
   if(at)try{p.teleport(at,{rotation:saved.rotation??{x:0,y:-90}});p.clearVelocity()}catch(e){audit('film_position_error',p,{error:String(e)})}
   else audit('no_dry_intro_return',p);
   p.setGameMode(explorationMode(p,saved.mode??read(p,PAST.returnKey)?.mode));fog(p,normalPast(p));music.update(p);
  }
  p.onScreenDisplay.setTitle('WL_PAST|OFF',{subtitle:' ',fadeInDuration:0,stayDuration:1,fadeOutDuration:0});
 }
 // Restore the body before releasing the free camera.
 releaseLens(p);
 if(releaseCover&&canRestore)try{p.camera.fade({fadeColor:{red:0,green:0,blue:0},fadeTime:{fadeInTime:0,holdTime:0,fadeOutTime:.3}})}catch{}
 p.removeTag(PAST.filmTag);
 if(canRestore)p.setDynamicProperty(PAST.filmKey,undefined);
 if(saved.firstEntry&&canRestore&&inPast(p)&&!inPastBounds(p.location)&&!escapeLanding(p))autoOriginRescue(p);
 if((saved.firstEntry||saved.replay)&&freeWalkingCamera(p))retryLens(p);
}
function removeViewer(id){
 const film=watching.get(id);if(!film)return;
 watching.delete(id);
 film.viewers.delete(id);
 if(!film.viewers.size){reels.delete(film);dropActor(film.actor);if(!reels.size)lighting.clear()}
 else if(film.p.id===id)film.p=film.viewers.values().next().value.p;
}
let resumeFirstMovie;
export function registerPastFilmRecovery(retry){resumeFirstMovie=retry}
export function stopPastFilm(p,reason='cancelled'){
 const savedFilm=read(p,PAST.filmKey),first=savedFilm?.firstEntry===true;
 if(savedFilm?.bridge)bridgeLook.forget(p.id);
 if(savedFilm?.bridge&&reason==='finished'){p.setDynamicProperty(BRIDGE.key,true);bridgeLook.forget(p.id);audit('bridge_completed',p);}
 const film=sceneFor(p);
 const ownsScene=filmMember(p)&&reason!=='heart'&&alive(p);
 const releaseCover=ownsScene&&!film.playing&&!film.opening&&!film.bridge;
 removeViewer(p.id);restoreFilm(p,releaseCover,ownsScene);
 // Cohort members can outlive the original preload job. Notify each
 // account once, even if it left before the shared clock started.
 if(first&&ownsScene&&!ownDeath(p))resumeFirstMovie?.(p,reason);
 if(savedFilm?.bridge&&reason==='finished')try{guide.emit(p)}catch(e){audit('guide_return_error',p,{error:String(e)})}
 if((first||savedFilm?.replay)&&reason==='finished'){
  if(inPast(p)&&!ownDeath(p)&&p.getGameMode()!==GameMode.Adventure)p.setGameMode(GameMode.Adventure);
  rearmBridge(p);
  if(savedFilm?.replay)audit('journey_replayed',p);
  p.setDynamicProperty(firstKey,'guide');
  notifyPlayer(p,'Sigue la luz');
 }
 refreshLightHint(p);
 wind.update(p,stormActive(p));audit('cinema_stopped',p,{reason});releaseRegions();
}
function attachViewer(s,p,firstEntry,loading=null){
 clearLightHint(p);
 cameraReleases.delete(p.id);
 // A single self-expiring fade. Late viewers share the same deadline;
 // neither the entrance nor the bridge relies on cancelling an old fade.
 if(!s.bridge&&!loading){
  const remaining=(s.previewReady-system.currentTick)/20;
  if(s.intro){
   // Keep the stationary preload and the camera settling behind black.
   p.camera.fade({fadeColor:{red:0,green:0,blue:0},fadeTime:{fadeInTime:0,holdTime:Math.min(9,Math.max(0,remaining)+ACTOR_SETTLE_TICKS/20+.08),fadeOutTime:1.25}});
  }else if(remaining>.35)p.camera.fade({fadeColor:{red:0,green:0,blue:0},fadeTime:{fadeInTime:0,holdTime:remaining-.35,fadeOutTime:.35}});
 }
 const saved={firstEntry,replay:s.intro&&!firstEntry&&pastOperator(p),bridge:!!s.bridge,mode:p.getGameMode(),location:{...p.location},rotation:p.getRotation(),hidden:p.onScreenDisplay.getHiddenHudElements(),permissions:permissions.map(c=>[c,p.inputPermissions.isPermissionCategoryEnabled(c)])};
 if(loading){
  // Save the pre-spectator controls and a safe cancellation point, not
  // the temporary box or its locked movement.
  Object.assign(saved,loading.saved,{location:{...PAST_INTRO.spawn},rotation:{...PAST_INTRO.rotation}});
 }
 p.setDynamicProperty(PAST.filmKey,JSON.stringify(saved));loading?.handoff();p.addTag(PAST.filmTag);const path=s.bridge?bridgePath(p.getHeadLocation(),p.getViewDirection(),BRIDGE.at,bridgeFrame(0)):null;
 s.viewers.set(p.id,{p,firstEntry,path});watching.set(p.id,s);
 if(s.intro){clearPortal(p);clearPastBed(p)}
 wind.stop(p);guide.forget(p.id);
 permissions.forEach(c=>p.inputPermissions.setPermissionCategory(c,false));p.setGameMode(GameMode.Spectator);p.onScreenDisplay.setHudVisibility(HudVisibility.Hide);
 p.onScreenDisplay.setTitle('WL_PAST|FILM',{fadeInDuration:0,stayDuration:1600,fadeOutDuration:0});
 const first=filmFrame(s,0);
 if(s.bridge){
  // Ease from the actual player lens. The body stays on the path.
  p.camera.setFov({fov:first.fov,easeOptions:{easeTime:HANDOFF_TICKS/20,easeType:EasingType.Linear}});
  return;
 }
 if(s.intro)streamFrame(p,first);
 else p.teleport(cameraAnchor(first),{dimension:dimension()});
 fog(p,first.memory,true);
 if(s.intro)return;
 p.camera.setCamera('warland:past_film',{location:v(first.position),facingLocation:v(first.target)});p.camera.setFov({fov:first.fov});

}
export async function exitPast(p,toLobby=false){
 if(pastArrivalActive(p))stopPastArrival(p,'exit');
 if(!alive(p)||heart(p)){notice(p,'Espera a que termine la reaparición.');return false}
 if(busy.has(p.id))return false;
 if(p.getDynamicProperty(PAST.filmKey))stopPastFilm(p,'exit');
 const s=read(p,PAST.returnKey);
 if(!toLobby&&!validReturn(s)){notice(p,'No hay un punto de regreso guardado.');return false}
 if(!toLobby&&waitingInPast(p)&&!permissions.every(c=>p.inputPermissions.isPermissionCategoryEnabled(c))){
  notice(p,'Termina el aviso inicial antes de volver al origen.');return false;
 }
 if(!toLobby)return returnToOrigin(p,false);
 if(!inPast(p)||typeof lobbyTransfer!=='function'){notice(p,'La llegada al lobby todavía no está disponible.');return false}
 busy.add(p.id);
 try{
  music.hold(p);
  // The guide may survive recovery without its original record. Adventure
  // is the cave restriction, not the player's mode in the survival beta.
  const mode=validReturn(s)?s.mode:storyEnabled()&&p.getDynamicProperty(firstKey)==='guide'&&p.getGameMode()===GameMode.Adventure?GameMode.Survival:explorationMode(p);
  let message='No se pudo completar el traslado. Intenta cruzar de nuevo.';
  if(!await lobbyTransfer(p,mode,()=>alive(p)&&!heart(p)&&inPast(p),{onHold:reason=>{message=reason}})){
   if(p.isValid){music.resume(p);if(inPast(p))notifyPlayer(p,message)}
   return false;
  }
  clearLightHint(p);
  if(p.getDynamicProperty(firstKey)==='guide'){p.setDynamicProperty(firstKey,'complete');p.setDynamicProperty('warland:journey_paused_v1',undefined)}
  p.setDynamicProperty(PAST.returnKey,undefined);lastSafe.delete(p.id);dryGround.delete(p.id);dryPersistAt.delete(p.id);p.setDynamicProperty(dryKey,undefined);travel.delete(p.id);guide.forget(p.id);wind.stop(p);fog(p,false);audit('returned',p,{dimension:p.dimension.id,route:'lobby'});return true;
 }catch(e){music.resume(p);notifyPlayer(p,'No se pudo regresar todavía. Repite /warland:pasado_salir.');audit('return_error',p,{error:String(e)});return false}
 finally{busy.delete(p.id);releaseRegions()}
}
async function joinBridge(s,subject){
 // The rise or breathing continues beneath the incoming pose. The hand
 // clock, its sound and all particle cues still start together at frame zero.
 for(let tick=0;tick<HANDOFF_TICKS;tick+=2){
  if(!reels.has(s))return false;
  if(!subject?.isValid||s.actor!==subject)throw Error('Se perdió el Titán en el puente.');
  subject.setProperty('warland:handoff',(tick+1)/HANDOFF_TICKS);
  for(const viewer of [...s.viewers.values()]){
   const {p,path}=viewer;
   if(!p.isValid){removeViewer(p.id);continue;}
   const c=path((tick+2)/HANDOFF_TICKS);
   viewer.lens=v(c.position);
   try{
    p.camera.setCamera('warland:past_film',{location:v(c.position),facingLocation:v(c.target),easeOptions:{easeTime:.1,easeType:EasingType.Linear}});
   }catch(e){audit('viewer_error',p,{error:String(e)});stopPastFilm(p,'error')}
  }
  await wait(2);
 }
 if(!reels.has(s))return false;
 subject.setProperty('warland:handoff',1);
 return true;
}
export async function startPastFilm(p,firstEntry=false,archive=false,bridge=false,loading=null){
 // Only the internal first-entry coordinator can bypass the administrative preview.
 if(!pastOperator(p)&&!(bridge&&needsBridge(p))&&!(firstEntry&&p.getDynamicProperty(firstKey)==='film')){notice(p,'La cinemática está en revisión por los administradores.');return false}
 if(archive&&!bridge&&!pastOperator(p))return false;
 if(filmMember(p)){notice(p,'La escena está en curso. Espera a que termine.');return false}
 if(pastArrivalActive(p))stopPastArrival(p,'film');
 const fromNotice=()=>firstEntry&&!archive&&waitingInPast(p)&&alive(p)&&!heart(p)&&
  p.getGameMode()===GameMode.Spectator&&!pastArrivalActive(p)&&!p.hasTag('warland_lobby_cinematic')&&!p.hasTag('warland_lobby_arrival');
 if(busy.has(p.id)||!(loading?fromNotice():canStart(p)))return false;
 if(!loading&&(!inPast(p)||normalPast(p))){if(!await enterPast(p,false,true,!archive))return false}
 const d=await region(false,!bridge);
 if(!p.isValid||filmMember(p)||!(loading?fromNotice():canStart(p)&&inPast(p)))return false;
 // Never send a new spectator to a sky anchor with no dry way back.
 if(firstEntry&&!caveLanding(d))return false;
 // Simultaneous arrivals can preload together. Late arrivals always start
 // from frame zero. A bridge never borrows someone else's actor or camera.
 // A new viewer owns a private audio clock. Never join another visitor's
 // half-finished fade or let a later confirmation delay its first frame.
 if(!archive&&!loading){
  const cohort=[...reels].find(r=>r.intro&&!r.playing&&!r.opening&&!r.fromNotice);
  if(cohort){
   forgetApproach(p.id);
   try{attachViewer(cohort,p,firstEntry);return true}
   catch(e){
    audit('viewer_attach_error',p,{error:String(e)});
    if(p.isValid&&p.getDynamicProperty(PAST.filmKey))stopPastFilm(p,'error');
    return false;
   }
  }
 }
 const s={p,bridge,fromNotice:!!loading,intro:!archive,start:0,playing:false,opening:false,previewReady:system.currentTick+(archive?PREVIEW_LOAD_TICKS:INTRO_LOAD_TICKS),index:-1,memory:!archive,fading:false,flashes:0,viewers:new Map(),actor:null};reels.add(s);
 try{
  let actor=bridge?approaches.get(p.id)?.actor:null;
  if(bridge){approaches.delete(p.id);s.actor=actor}
  else forgetApproach(p.id);
  attachViewer(s,p,firstEntry,loading);
  const first=filmFrame(s,0);
  if(!s.intro&&!actor?.isValid){
   s.actor=actor=personalActor(p,d,bridge);
   if(bridge)actor.setProperty('warland:rest_state',3);
  }
  if(bridge){
   s.opening=true;
   if(!await joinBridge(s,actor))return false;
   s.index=ACTOR_SHOT;
  }else{
   // Stream distant cuts under the initial black cover. End on the gate.
   if(s.intro){
    // Run the actual camera path under black. A free camera alone does
    // not move the client's chunk request centre. Keep spectator eyes on it.
    for(const frame of PRELOAD){
     if(!reels.has(s))return false;
     for(const {p:q} of s.viewers.values())if(q.isValid)streamFrame(q,frame);
     await wait(2);
    }
    if(!reels.has(s))return false;
    for(const {p:q} of s.viewers.values())if(q.isValid)streamFrame(q,first);
   }else await wait(PREVIEW_LOAD_TICKS);
   if(!reels.has(s))return false;
   s.checkingChunks=true;
   if(s.intro){
    for(const at of [{x:252,y:318,z:-845},{x:254,y:357,z:-728},{x:250,y:317,z:-783},{x:353,y:63,z:-742}]){
     if(!d.getBlock(at))throw Error('El recuerdo todavía se está cargando.');
    }
   }
   for(const shot of (s.intro?SHOTS:[SHOTS[ACTOR_SHOT]]))for(const a of [shot.a,shot.b,shot.f])if(!d.getBlock(v(a.map((n,i)=>Math.floor(n+(shot.memory&&i===1?256:0))))))throw Error('Falta cargar una toma.');
   s.checkingChunks=false;
   if(s.intro){if(!caveLanding(d))throw Error('No hay suelo seco para aparecer.');actor=null}

   {
    s.opening=true;
    // Only the Colossus preview is uncovered during this short settling period.
    for(const {p:q}of s.viewers.values()){
     q.camera.setCamera('warland:past_film',{location:v(first.position),facingLocation:v(first.target)});
     q.camera.setFov({fov:first.fov});
    }
    await wait(ACTOR_SETTLE_TICKS);
    while(loading&&reels.has(s)&&p.isValid&&!loading.ready())await wait(1);
    if(!reels.has(s)||!s.viewers.size)return false;
    if(loading){
     if(!p.isValid||!inPast(p)||p.getGameMode()!==GameMode.Spectator){
      s.checkingChunks=true;
      throw Error('Carga interrumpida');
     }
     loading.finish(true);
    }
   }
  }
  if(!s.intro){
   if(!actor?.isValid)throw Error('El Titán no está disponible para la toma.');
   actor.setProperty('warland:performance_time',0);
   actor.setProperty('warland:performance',true);
   if(bridge)actor.setProperty('warland:rest_state',0);
   actor.playAnimation('animation.warland.pasado.performance_v2',{blendOutTime:0,controller:'warland_colossus_reel',players:[s.p]});
   audit('actor_playback_started',s.p,{animation:'performance_v2',bridge,settleTicks:bridge?HANDOFF_TICKS:ACTOR_SETTLE_TICKS});
  }
  s.opening=false;s.start=Date.now();s.playing=true;
  for(const {p:q}of s.viewers.values()){
   if(!s.bridge)clearPortal(q);
   q.onScreenDisplay.setActionBar('');music.update(q);if(!s.intro)q.playSound('warland.past.colossus',{volume:PAST_MUSIC.volume,pitch:1});
   audit('cinema_started',q,{duration:filmDuration(s),intro:s.intro,native:true,cohort:s.viewers.size});
  }
  return true;
 }catch(e){audit('cinema_error',s.p,{error:String(e)});for(const {p:q}of [...s.viewers.values()])if(q.isValid)stopPastFilm(q,s.checkingChunks?'loading':'error');if(reels.has(s)&&!s.viewers.size){reels.delete(s);dropActor(s.actor)}return false}
}
export const pastDebug=(p=null)=>{
 const film=(p?sceneFor(p):reels.values().next().value)??null;
 const approach=p?approaches.get(p.id):approaches.values().next().value;
 return {loaded,lightHintAt:p?lightHintAt.get(p.id):undefined,actorId:(approach?.actor??film?.actor)?.id,sceneCount:reels.size,bridgeRest:approach?.rise.debug()??{state:0,start:null},regions:[...regions],film:film&&{player:film.p.name,intro:film.intro,bridge:film.bridge,duration:filmDuration(film),flashes:film.flashes,viewers:[...film.viewers.values()].map(v=>v.p.name),revealed:[...film.viewers.values()].filter(v=>v.revealed).map(v=>v.p.name),presentation:'native',playing:film.playing,elapsed:film.playing?(Date.now()-film.start)/1000:0},visitors:world.getAllPlayers().filter(inPast).map(p=>({name:p.name,normal:normalPast(p),position:p.location,mode:p.getGameMode()}))};
};

// Visitors retain a protected adventure. Only authenticated admins in Creative
// can edit; film/arrival/death retain ownership and no inventory is rewritten.
for(const name of ['playerBreakBlock','playerPlaceBlock','playerInteractWithBlock','playerInteractWithEntity'])world.beforeEvents[name]?.subscribe(e=>{if(inPast(e.player)&&!creativeEditor(e.player)&&!(name==='playerInteractWithBlock'&&canCross(e.player)&&mealOverGround(e)))e.cancel=true});
world.beforeEvents.itemUse.subscribe(e=>{if(inPast(e.source)&&!creativeEditor(e.source)&&!(canCross(e.source)&&protectedMeal(e.itemStack)))e.cancel=true});
world.beforeEvents.explosion.subscribe(e=>{if(e.dimension.id===PAST.dimension)e.cancel=true});
world.beforeEvents.entityHurt.subscribe(e=>{if(inPast(e.hurtEntity)||inPast(e.damageSource.damagingEntity))e.cancel=true});
// The historical containers have no loot. Keep picking up a player's own
// dropped items possible; visiting this museum must not trap their inventory.
world.afterEvents.entitySpawn.subscribe(({entity:e})=>{
 if(inPast(e)&&!['minecraft:player','minecraft:item','minecraft:xp_orb',PAST.actor].includes(e.typeId))system.run(()=>{if(e.isValid&&inPast(e))e.remove()});
});
world.afterEvents.playerSpawn.subscribe(({player:p,initialSpawn})=>system.runTimeout(()=>{
 if(!p.isValid)return;
 if(p.getDynamicProperty(PAST.filmKey)&&!filmMember(p))restoreFilm(p);
 if(initialSpawn&&p.getDynamicProperty(firstKey)==='guide'&&walkingView(p)){
  releaseLens(p);retryLens(p);
 }
 if(inPast(p)&&!filmMember(p)){
  region(normalPast(p)).catch(e=>audit('load_error',p,{error:String(e)}));fog(p,normalPast(p));
  if(!heart(p)&&!pastOperator(p))p.setGameMode(GameMode.Adventure);
  if(!pastArrivalActive(p)&&!busy.has(p.id)){
   if(initialSpawn===false)clearPastBed(p);
   music.update(p);
  }
 }
},10));
world.afterEvents.playerDimensionChange.subscribe(({player:p})=>{
 if(!inPast(p))clearLightHint(p);
 cameraReleases.delete(p.id);
 system.runTimeout(()=>{
 if(!p.isValid)return;
 if(inPast(p)||p.hasTag('warland_lobby_cinematic'))clearPortal(p);
 if(!inPast(p)){if(filmMember(p))stopPastFilm(p,'dimension');wind.stop(p);guide.forget(p.id);music.update(p);fog(p,false);releaseRegions()}
 },4);
});
world.afterEvents.playerLeave.subscribe(({playerId})=>{lightHintAt.delete(playerId);cameraReleases.delete(playerId);forgetRoute(playerId);bridgeLook.forget(playerId);lastSafe.delete(playerId);dryGround.delete(playerId);dryPersistAt.delete(playerId);travel.delete(playerId);music.forget(playerId);wind.forget(playerId);guide.forget(playerId);busy.delete(playerId);forgetApproach(playerId);removeViewer(playerId);releaseRegions()});
world.afterEvents.worldLoad.subscribe(()=>{loaded=true;try{cleanupRoutes(dimension());audit('dimension_loaded',null)}catch(e){audit('dimension_error',null,{error:String(e)})}});
function tickReel(s,sharedSpace){
   const actor=s.actor;
  for(const {p}of [...s.viewers.values()]){
   if(!alive(p)||!inPast(p)||ownDeath(p)){if(p.isValid)stopPastFilm(p,'interrupted');else removeViewer(p.id)}
  }
  if(!reels.has(s))return;
  if(s.playing){const t=(Date.now()-s.start)/1000,timeline=filmTimeline(s,t);
   const duration=filmDuration(s);
   // Even if the clock skips the final 0.9 s, land every viewer before
   // releasing control. Never restore the original camera anchor as a spawn.
   if(t>=duration&&(!s.intro||s.revealed)){for(const {p}of [...s.viewers.values()])stopPastFilm(p,'finished');return}
   const c=filmFrame(s,t),index=s.intro?introShot(t):shotAt(timeline).index,cut=index!==s.index,flash=c.memory!==s.memory;
   if(!sharedSpace&&!s.intro)lighting.update(dimension(),timeline-ACTOR_START,s.bridge?bridgePoint:undefined);
   if(actor?.isValid)actor.setProperty('warland:performance_time',Math.max(0,Math.min(18.933333,timeline-ACTOR_START)));
   if(cut){s.index=index;audit('cut',s.p,{index,time:t,intact:c.memory})}
   if(flash){s.memory=c.memory;s.flashes++;audit('memory',s.p,{visible:c.memory,time:t})}
   const nextTime=Math.min(t+.05,duration),next=filmFrame(s,nextTime);
   const nextIndex=s.intro?introShot(nextTime):shotAt(filmTimeline(s,nextTime)).index;
   const revealCut=!!c.reveal!==!!s.revealed;s.revealed=!!c.reveal;
   // Interpolate only inside one shot. Never fly through the map on a cut.
   const smooth=!cut&&!flash&&!revealCut&&nextIndex===index&&next.memory===c.memory&&!!next.reveal===!!c.reveal;
   for(const viewer of [...s.viewers.values()])try{
    const p=viewer.p;
    if(s.intro&&t>=PAST_INTRO.glitchAt&&!viewer.glitchPlayed){
     viewer.glitchPlayed=true;
     if(t<PAST_INTRO.revealAt)p.playSound('warland.past.glitch',{volume:.65,pitch:1});
     audit('intro_glitch_sound',p,{time:t});
    }
    if(s.intro&&c.reveal&&!viewer.revealed){
     const at=caveLanding(p.dimension);
     if(!at)throw Error('La llegada necesita suelo seco.');
     p.teleport(at,{rotation:PAST_INTRO.rotation});p.setGameMode(GameMode.Adventure);p.clearVelocity();
     const saved=read(p,PAST.filmKey);saved.mode=GameMode.Adventure;saved.location={...at};saved.rotation={...PAST_INTRO.rotation};p.setDynamicProperty(PAST.filmKey,JSON.stringify(saved));
     rememberCave(p,at);viewer.revealed=true;
     // This shot already matches the real eyes. End positional packets
     // here, before unlocking movement, even on a frame with a slow network.
     try{p.camera.setCamera('minecraft:first_person')}catch{releaseLens(p)}
     p.playSound('ambient.weather.thunder',{volume:1,pitch:1});
     p.playSound('warland.past.cave_rumble',{volume:1,pitch:1});
     audit('intro_reveal',p,{at,time:t});
    }
    if(flash){fog(p,c.memory,true);wind.update(p,stormActive(p,s))}
    if(viewer.revealed)continue;
    if(cut)p.camera.setFov({fov:c.fov});
    if(!s.bridge&&(cut||flash||(!c.pan&&system.currentTick%4===0))){
     // No jump six blocks back at the gate on the first visible frame.
     p.teleport(s.intro&&!c.pan&&index<2?lensPose(c).feet:cameraAnchor(c));
    }
    p.camera.setCamera('warland:past_film',{location:v(smooth?next.position:c.position),facingLocation:v(smooth?next.target:c.target),...(smooth?{easeOptions:{easeTime:.05,easeType:EasingType.Linear}}:{})});
    if(!s.intro&&t>=duration-1&&!s.fading)p.camera.fade({fadeColor:{red:0,green:0,blue:0},fadeTime:{fadeInTime:1,holdTime:.1,fadeOutTime:.6}});
   }catch(e){audit('viewer_error',viewer.p,{error:String(e)});stopPastFilm(viewer.p,'error')}
   // Client visibility and departure particles share the animation clock. Keep
   // the hidden actor briefly so packet delivery cannot cut off its last pose.
   if(timeline>=ACTOR_DESPAWN&&actor?.isValid){dropActor(actor);s.actor=null}
   if(!s.intro&&t>=duration-1)s.fading=true;
  }
}
system.runInterval(()=>{
 if(!loaded||!reels.size)return;
 // Lighting blocks are world-wide. Only use the extra dynamic light
 // when alone. The personal animation keeps its emissive orb and effects.
 const sharedSpace=reels.size>1||world.getAllPlayers().filter(inPast).length>1;
 if(sharedSpace)lighting.clear();
 for(const s of [...reels])if(reels.has(s))tickReel(s,sharedSpace);
},1);
system.runInterval(()=>{
 if(!loaded)return;
 const players=world.getAllPlayers(),probePlayer=players.length?players[travelCursor++%players.length]?.id:null;
 for(const p of players)try{
  reconcilePastVision(p,inPast(p),world.getAbsoluteTime?.()??system.currentTick,sceneFor(p)?.memory??normalPast(p));
  if(!preparingIntro(p))music.update(p);
  const storm=!away(p)&&stormActive(p,sceneFor(p)??null);wind.update(p,storm);
  if(!inPast(p)){
   if(lightHintAt.has(p.id))clearLightHint(p);
   if(!heart(p)&&alive(p)&&p.getDynamicProperty(PAST.filmKey)&&!filmMember(p))restoreFilm(p);
   const s=read(p,PAST.returnKey);
   if(s&&!waitingInPast(p)&&!busy.has(p.id)&&!heart(p)&&alive(p)){if(validReturn(s))p.setGameMode(s.mode);p.setDynamicProperty(PAST.returnKey,undefined)}
   continue;
  }
  if(originJobs.has(p.id)||busy.has(p.id))continue;
  refreshLightHint(p);
  if(!p.hasTag(PAST.filmTag)&&!pastArrivalActive(p)&&!heart(p)){
   if(p.getDynamicProperty(PAST.filmKey))restoreFilm(p);
   if(!pastOperator(p)&&p.getGameMode()!==GameMode.Adventure)p.setGameMode(GameMode.Adventure);
   if(away(p))continue;
   if(!creativeEditor(p)&&!inPastBounds(p.location)){
    const at=escapeLanding(p);
    if(at){originAttempts.delete(p.id);p.teleport(at);p.clearVelocity()}
    else autoOriginRescue(p);
   }
   else if(!creativeEditor(p)&&p.id===probePlayer&&!busy.has(p.id)){
    const at=p.location,prev=travel.get(p.id),moved=!prev||Math.hypot(at.x-prev.x,at.z-prev.z)>1.5||Math.abs(at.y-prev.y)>.8;
    if(moved||!prev.checked){
     const check=escapeProbe(p.dimension,at,160);
     if(check.known&&!check.trapped)lastSafe.set(p.id,{...at});
     const recovered=check.trapped&&!moved&&prev.since+40<=system.currentTick&&unstuckPast(p,true)===true;
     if(!recovered)travel.set(p.id,{...at,since:moved?system.currentTick:prev.since,checked:check.known&&!check.trapped});
    }
   }
  }
  if(!pastArrivalActive(p)&&!storyPaused(p))guide.emit(p);
 }catch(e){audit('visitor_error',p,{error:String(e)})}

},20);
// Only compensate the sprint multiplier, never lower walking speed or hunger.
// A saved pair is recoverable even if the player disconnects while sprinting.
const paceKey='warland:past_walk_v1',paced=new Set();
function walkingPace(p,walking){
 const active=walking&&!p.isSwimming&&!p.isFlying&&!p.isGliding;
 if(!active&&!paced.has(p.id))return;
 const movement=p.getComponent('minecraft:movement');
 if(!movement)return;
 const raw=p.getDynamicProperty(paceKey);
 const record=typeof raw==='string'?JSON.parse(raw):null;
 const [base,prior]=record??[movement.currentValue,undefined];
 if(!active){
  if(record&&Math.abs(movement.currentValue-prior)<.00001)movement.setCurrentValue(base);
  p.setDynamicProperty(paceKey,undefined);paced.delete(p.id);return;
 }
 if(!Number.isFinite(base)||base<=0)return;
 // Bedrock can reapply the attribute while the sprint input is held.
 const limit=Math.min(.075,base)/(p.isSprinting?1.3:1);
 if(!record||Math.abs(limit-prior)>.00001){
  p.setDynamicProperty(paceKey,JSON.stringify([base,limit]));paced.add(p.id);
 }
 if(Math.abs(movement.currentValue-limit)>.00001)movement.setCurrentValue(limit);
}
world.afterEvents.playerSpawn.subscribe(({player:p})=>{if(p.isValid&&p.getDynamicProperty(paceKey))paced.add(p.id)});
world.afterEvents.playerLeave.subscribe(({playerId})=>paced.delete(playerId));
// Contact detection is per tick; environment particles remain at one Hz.
system.runInterval(()=>{
 if(!loaded)return;
 for(const p of world.getAllPlayers())try{
  const route=passageTick(p,canCross);
  const exploring=!route&&inPast(p)&&!storyPaused(p)&&!normalPast(p)&&!p.hasTag(PAST.filmTag)&&alive(p)&&!heart(p)&&!pastArrivalActive(p)&&!busy.has(p.id);
  try{walkingPace(p,exploring&&!creativeEditor(p))}catch(e){audit('pace_error',p,{error:String(e)})}
  if(guide.ready(p,system.currentTick,exploring))
   exitPast(p,true).catch(e=>audit('guide_return_error',p,{error:String(e)}));
 }catch(e){audit('guide_return_error',p,{error:String(e)})}
},1);
system.runInterval(()=>{
 if(loaded)guide.updateLighting(world.getAllPlayers().filter(p=>!storyPaused(p)),approaches.size>0||[...reels].some(r=>r.bridge&&r.actor?.isValid));
},5);
const shoreNotices=new Map();
world.afterEvents.playerLeave.subscribe(({playerId})=>shoreNotices.delete(playerId));
// Keep exploring players on the shore without modifying this historical map.
// Film spectators and the lobby handoff retain their own camera/movement logic.
system.runInterval(()=>{
 if(!loaded)return;
 for(const p of world.getAllPlayers())try{
  if(!inPast(p)||!alive(p)||heart(p)||p.hasTag(PAST.filmTag)||pastArrivalActive(p)||busy.has(p.id)||creativeEditor(p)||away(p))continue;
  const at=p.location,probe=shoreProbe(p.dimension,at);
  if(probe.water){
   const saved=dryGround.get(p.id)??read(p,dryKey);
   const target=saved&&inPastBounds(saved)&&Math.abs(saved.x-at.x)<128&&safeLanding(p.dimension,saved)?saved:escapeLanding(p);
   if(target){
    p.teleport(target);p.clearVelocity();lastSafe.set(p.id,{...target});travel.delete(p.id);
    if(system.currentTick>=(shoreNotices.get(p.id)??0)){
     p.sendMessage('§6§l[!]§r §fNo toques el agua.');
     shoreNotices.set(p.id,system.currentTick+160);
    }
   }
  }else if(probe.dry&&p.isOnGround){
   dryGround.set(p.id,{...at});
   // Interval callbacks inherit the loaded world's tick phase; modulo 40
   // can otherwise never match an interval of 2 starting on an odd tick.
   if(system.currentTick>=(dryPersistAt.get(p.id)??0)){p.setDynamicProperty(dryKey,JSON.stringify(at));dryPersistAt.set(p.id,system.currentTick+40);}
  }
 }catch(e){audit('shore_error',p,{error:String(e)})}
},2);
// Four private bursts/second per eligible viewer: dense nearby ash and a light
// outer layer reaching 64 blocks. No terrain scans or forced distant chunks.
system.runInterval(()=>{
 if(!loaded)return;
 for(const p of world.getAllPlayers())try{
  const scene=sceneFor(p)??null;
  if(!alive(p)||pastArrivalActive(p)||away(p)||!stormActive(p,scene))continue;
  let at=scene?.bridge&&scene.opening?scene.viewers.get(p.id)?.lens:null;
  at??={...p.location,y:p.location.y+2};
  if(scene?.playing){const c=filmFrame(scene,(Date.now()-scene.start)/1000);if(c.memory)continue;at=v(c.position)}
  // A returning player can exist before the cave chunk is ticking.
  if(p.dimension.isChunkLoaded&&!p.dimension.isChunkLoaded(at))continue;
  emitPastAsh(p,at,system.currentTick);
 }catch(e){audit('storm_error',p,{error:String(e)})}
},5);
export function unstuckPast(p,automatic=false){
 if(!inPast(p)||pastArrivalActive(p)||p.hasTag(PAST.filmTag)||busy.has(p.id)||heart(p)||!alive(p))return false;
 const target=escapeLanding(p,!automatic);
 if(!target){
  if(automatic){autoOriginRescue(p);return false}
  return recoverFirstOrigin(p).then(done=>{
   if(!done&&!automatic&&p.isValid)notice(p,'No hay un paso seco. Usa /warland:pasado para volver al origen.');
   return done;
  });
 }
 p.teleport(target);travel.delete(p.id);lastSafe.set(p.id,{...target});notice(p,automatic?'Has vuelto al último paso seguro.':'Has vuelto a un punto seguro del recuerdo.');audit('unstuck',p,{automatic,target});return true;
}
async function menu(p){
 const stamp=originReturnState(p);
 if(stamp===false){notice(p,'Espera a que termine el regreso.');return}
 const f=new ActionFormData().title('WL > El Pasado').body('Viajes y recuerdos');
 const actions=[];
 const stage=p.getDynamicProperty(firstKey),paused=storyPaused(p);
 if((stage==='film'&&storyEnabled()||paused)&&!filmMember(p)&&!p.hasTag(PAST.filmTag)){
  f.button(stage==='guide'?'Continuar el recorrido':'Continuar la introducción','textures/ui/bitacora/guide');
  actions.push(()=>{
   if(!p.isValid||busy.has(p.id)||stage!==p.getDynamicProperty(firstKey)||paused!==storyPaused(p))return;
   resumeFirstMovie?.(p,'continue');
  });
 }
 if(pastOperator(p)){f.button('Repetir introducción y recorrido','textures/ui/bitacora/guide');actions.push(()=>startPastFilm(p))}
 if(!paused){f.button('Desde la cueva · repetir el puente','textures/ui/bitacora/sanctuary');actions.push(()=>enterPast(p,false))}
 if(pastOperator(p)){f.button('Solo cinemática del Titán','textures/ui/bitacora/mob_pasado');actions.push(()=>startPastFilm(p,false,true));f.button('Antes de la ceniza · vista previa','textures/ui/bitacora/plot');actions.push(()=>enterPast(p,true))}
 if(read(p,PAST.returnKey)){f.button('Volver','textures/ui/bitacora/back');actions.push(()=>exitPast(p))}
 if(inPast(p)){f.button('Recuperar cámara','textures/ui/bitacora/face');actions.push(()=>recoverPastCamera(p))}
 if(inPast(p)){f.button('Volver a la entrada','textures/ui/bitacora/sanctuary');actions.push(()=>unstuckPast(p))}
 const r=await f.show(p);if(p.isValid&&!r.canceled&&originReturnState(p)===stamp)await actions[r.selection]?.();
}
system.beforeEvents.startup.subscribe(({customCommandRegistry:r})=>{
 for(const [name,description,action] of [['pasado','Entrar al recuerdo de WARLAND I',p=>menu(p)],['pasado_cenizas','Recorrer las ruinas de WARLAND I',p=>enterPast(p,false)],['pasado_intacto','Vista previa administrativa de WARLAND I',p=>enterPast(p,true)],['pasado_salir','Volver desde El Pasado',p=>exitPast(p)],['camara','Recuperar mi vista al terminar la introducción de El Pasado',p=>recoverPastCamera(p)],['pasado_desatascar','Volver a la entrada de El Pasado',p=>unstuckPast(p)],['cinematica','Ver la cinemática nativa de WARLAND I',p=>startPastFilm(p,false,true)],['cinematica_salir','Salir de la cinemática',p=>stopPastFilm(p)]]){
  r.registerCommand({name:'warland:'+name,description,permissionLevel:CommandPermissionLevel.Any,cheatsRequired:false},origin=>{
   const p=origin.sourceEntity;if(!(p instanceof Player))return {status:CustomCommandStatus.Failure,message:'Requiere un jugador.'};
   system.run(()=>Promise.resolve(action(p)).catch(e=>audit('command_error',p,{error:String(e)})));return {status:CustomCommandStatus.Success};
  });
 }
});

const storm=createPastStorm();
export const pastThunderTick=p=>storm.last(p);
system.runInterval(()=>{
 if(!loaded)return;
 try{
  const visitors=world.getAllPlayers().filter(p=>inPast(p)&&!away(p)&&!normalPast(p)&&alive(p)&&!heart(p)&&!busy.has(p.id)&&!pastArrivalActive(p)&&!p.hasTag(PAST.filmTag));
  storm.update(visitors,system.currentTick);
 }catch(e){audit('storm_error',null,{error:String(e)})}
},10);

// Each nearby visitor has their own rise clock and camera handoff.
// The default hidden mesh is revealed only for that visitor.
system.runInterval(()=>{
 if(!loaded)return;
 const players=world.getAllPlayers();
 const candidates=players.filter(p=>alive(p)&&!storyPaused(p)&&needsBridge(p)&&!away(p)&&!heart(p)&&!pastArrivalActive(p)&&
  !filmMember(p)&&!busy.has(p.id)&&!p.hasTag(PAST.filmTag)&&p.getDynamicProperty(firstKey)!=='film'&&
  Math.hypot(p.location.x-BRIDGE.at.x,p.location.z-BRIDGE.at.z)<112);
 const live=new Set(candidates.map(p=>p.id));
 for(const id of approaches.keys())if(!live.has(id))forgetApproach(id);
 for(const p of candidates)try{
  let a=approaches.get(p.id);
  if(!a?.actor?.isValid){
   const d=dimension();if(!d.getBlock(BRIDGE.at))continue;
   forgetApproach(p.id);
   a={actor:personalActor(p,d,true),rise:createColosoRise(),starting:false};
   approaches.set(p.id,a);
  }
  if(a.starting)continue;
  const eligible=canStart(p);
  const standing=a.rise.update(a.actor,eligible?[p]:[],system.currentTick);
  const rest=a.rise.debug(),upright=rest.start!==null&&system.currentTick-rest.start>=COLOSO_RISE.seconds*20;
  const watched=bridgeLook.ready(p,system.currentTick,eligible&&rest.start!==null);
  if(upright&&(watched||(!standing&&eligible&&bridgeVisible(p)))){
   a.starting=true;
   startPastFilm(p,false,true,true).catch(e=>audit('bridge_error',p,{error:String(e)})).finally(()=>{a.starting=false});
  }
 }catch(e){audit('bridge_error',p,{error:String(e)})}
},5);
