import {world,system,GameMode,InputPermissionCategory,EasingType,MolangVariableMap,WeatherType} from '@minecraft/server';
import {lobbyConfig as cfg} from './lobby-config.js';
import {safeArrival} from './lobby-policy.js';
import {ARRIVAL,ARRIVAL_TITLE,ARRIVAL_THUNDER,CINEMATIC_TAG,RESPAWN_TAG,HEART_TAG,RECOVERY,arrivalFrame,lobbyRespawn,distance} from './arrival-policy.js';
import {ARRIVAL_AUDIO_KEY,ARRIVAL_AUDIO,ARRIVAL_IMPACT,ARRIVAL_INTRO_PACKET,ARRIVAL_DEATH_PACKET,ARRIVAL_OFF_PACKET,ARRIVAL_SCENE_PACKET,ARRIVAL_SOUNDS,arrivalVariant} from './arrival-audio-policy.js';

const jobs=new Map(),requests=new Map();
let pastMusic=null,afterLanding=null;
export function registerLandingJournal(fn){afterLanding=fn}
export function registerArrivalMusic(handler){pastMusic=handler}
const permissions=[InputPermissionCategory.Camera,InputPermissionCategory.Movement];
const visualController='wl_arrival_player';
const revealPlayer=p=>p.playAnimation('animation.warland.arrival.restore',{controller:visualController,blendOutTime:0,stopExpression:'query.any_animation_finished'});
const alive=p=>p.isValid&&(p.getComponent('minecraft:health')?.currentValue??0)>0;
const audit=(action,p,extra={})=>console.warn('[WARLAND_ARRIVAL] '+JSON.stringify({action,gamertag:p?.name,tick:system.currentTick,...extra}));
export const arrivalActive=p=>jobs.has(p.id)||p.hasTag(CINEMATIC_TAG);
export const selectedArrivalVariant=()=>arrivalVariant(world.getDynamicProperty(ARRIVAL_AUDIO_KEY));
export function selectArrivalVariant(value){world.setDynamicProperty(ARRIVAL_AUDIO_KEY,arrivalVariant(value));return selectedArrivalVariant();}
// These native bolts originate in open air, well above the lobby. Never
// aim at a surface or at a player, and coalesce simultaneous arrivals.
const lastBolt=[-100,-100];
function strikeCloud(s,t,slot,dx,dz){
 const mark=1<<slot;
 if((s.bolts??0)&mark)return;
 s.bolts=(s.bolts??0)|mark;
 if(system.currentTick-lastBolt[slot]<60)return;
 const d=s.p.dimension,at={x:s.at.x+dx,y:ARRIVAL.cloudY-6,z:s.at.z+dz};
 try{
  if(!d.getBlock(at)?.isAir||!d.getBlock({...at,y:at.y-1})?.isAir||d.getPlayers({location:at,maxDistance:12}).length)return;
  d.spawnEntity('minecraft:lightning_bolt',at);
  lastBolt[slot]=system.currentTick;audit('sky_bolt',s.p,{elapsed:t,slot});
 }catch(e){audit('sky_bolt_skipped',s.p,{message:String(e)})}
}
export const arrivalDebug=()=>({active:[...jobs.values()].map(s=>({id:s.p.id,reason:s.reason,variant:s.variant,elapsed:system.currentTick-s.start,intro:system.currentTick<s.start,emissions:s.emissions,thunder:Number(s.thunder),spiralBursts:s.spiralBursts,sound:s.audio.sound,continuousMusic:!!s.continuousMusic,impactPlayed:!!s.impact,descentStarted:!!s.descent,visualHidden:!s.revealed})),pending:requests.size});

export function recoverArrival(p){
 // Persisted ownership lets a disconnect, script reload or failed camera call
 // restore ONLY permissions this sequence changed. Never change mode or spawn.
 const raw=p.getDynamicProperty(RECOVERY);if(typeof raw!=='string'){p.removeTag(CINEMATIC_TAG);return;}
 let s;try{s=JSON.parse(raw);}catch{p.setDynamicProperty(RECOVERY,undefined);p.removeTag(CINEMATIC_TAG);return;}
 if(!alive(p))return;
 for(const sound of ARRIVAL_SOUNDS)try{p.runCommand('stopsound @s '+sound)}catch{}
 p.onScreenDisplay.setTitle(ARRIVAL_OFF_PACKET,{subtitle:' ',fadeInDuration:0,stayDuration:1,fadeOutDuration:0});
 if(s.visualOwned)revealPlayer(p);
 if(s.cameraOwned)p.camera.clear();
 for(const [category,enabled]of s.permissions??[])p.inputPermissions.setPermissionCategory(category,enabled);
 p.setDynamicProperty(RECOVERY,undefined);p.removeTag(CINEMATIC_TAG);jobs.delete(p.id);
 audit('recovered',p);
}
function finish(p,reason){
 const s=jobs.get(p.id);if(!s)return;
 jobs.delete(p.id);
 try{recoverArrival(p);}catch(e){audit('recovery_deferred',p,{error:String(e)});}
 if(s.continuousMusic)pastMusic?.finish(p,reason);
 if(p.isValid&&(s.reason==='past'||s.reason==='first')){
  // Run after recovery has returned control and removed the cinematic tag.
  try{afterLanding?.(p)}catch(e){audit('journal_delivery_error',p,{error:String(e)})}
 }
 audit('finished',p,{reason,emissions:s.emissions});
}
function emit(s,name,at=s.at){
 try{
  const vars=new MolangVariableMap();vars.setFloat('variable.arrival_height',ARRIVAL.cloudY-s.at.y-1.1);vars.setFloat('variable.arrival_cloud_y',ARRIVAL.cloudY-at.y);vars.setFloat('variable.arrival_phase',(system.currentTick-s.start)*4.2);
  // Explicitly target the cinematic player so sky effects reach the camera
  // over 120 blocks above the grounded player, without global storm broadcasts.
  s.p.spawnParticle('warland:arrival_'+name,at,vars);s.emissions++;
 }catch(e){audit('particle_error',s.p,{name,error:String(e)});}
}
// Bedrock takes several seconds to fade an existing storm. Pre-clear on
// the way to the exit, then cover direct transfers/arrival previews too.
export function clearArrivalSky(d){
 try{d.setWeather(WeatherType.Clear,6000)}
 catch(e){audit('weather_clear_error',null,{error:String(e)})}
}
export function startArrival(p,reason='preview',variant=selectedArrivalVariant()){
 if(jobs.has(p.id)||!alive(p)||p.hasTag(HEART_TAG)||p.getGameMode()===GameMode.Spectator||p.dimension.id!=='minecraft:overworld'||distance(p.location,cfg.spawn)>4||!safeArrival(p.dimension,cfg.spawn))return false;
 if(jobs.size>=ARRIVAL.maxConcurrent)return false;
 const saved=permissions.map(c=>[c,p.inputPermissions.isPermissionCategoryEnabled(c)]);
 if(saved.some(([,enabled])=>!enabled))return false;
 requests.delete(p.id);p.removeTag(RESPAWN_TAG);
 variant=arrivalVariant(variant);const audio=ARRIVAL_AUDIO[variant];
 const s={p,reason,variant,audio,start:system.currentTick+audio.intro,at:{...cfg.spawn},permissions:saved,cameraOwned:true,emissions:0,spiralBursts:0,nextSpiral:0,thunder:false};
 // Hide the rendered bones, including head and attachments. Never move items,
 // change skin, add invisibility or change physical scale/game mode.
 p.setDynamicProperty(RECOVERY,JSON.stringify({permissions:saved,cameraOwned:true,visualOwned:true}));jobs.set(p.id,s);p.addTag(CINEMATIC_TAG);
 try{
  // In Bedrock this affects the Overworld. Clear once, never lock its cycle.
  if(jobs.size===1||reason==='past')clearArrivalSky(p.dimension);
  if(reason==='past')for(const id of ['portal.travel','portal.trigger','portal.portal']){
   try{p.runCommand('stopsound @s '+id)}catch(e){audit('portal_audio_error',p,{id,error:String(e)})}
  }
  s.continuousMusic=!!pastMusic?.begin(p,reason);
  p.playAnimation('animation.warland.arrival.'+(audio.intro?'hidden_intro':'hidden'),{controller:visualController,blendOutTime:0,stopExpression:'query.any_animation_finished'});
  for(const c of permissions)p.inputPermissions.setPermissionCategory(c,false);
  p.onScreenDisplay.setActionBar('');
  // One fresh title per logo. The client fades the artwork over the unchanged camera.
  if(!audio.intro)p.onScreenDisplay.setTitle(ARRIVAL_SCENE_PACKET,{subtitle:' ',fadeInDuration:0,stayDuration:ARRIVAL.ticks,fadeOutDuration:0});
  p.teleport(s.at,{rotation:{x:0,y:180}});
  const frame=arrivalFrame(0,s.at);p.camera.setCamera('minecraft:free',{location:frame.location,facingLocation:frame.facingLocation});
  if(audio.intro)p.onScreenDisplay.setTitle(reason==='respawn'?ARRIVAL_DEATH_PACKET:ARRIVAL_INTRO_PACKET,{subtitle:' ',fadeInDuration:16,stayDuration:audio.intro-38,fadeOutDuration:20});
  else {emit(s,'vortex',{x:s.at.x,y:ARRIVAL.cloudY+2.1,z:s.at.z});s.scene=true;}
  p.playSound(audio.sound,{volume:audio.volume*(s.continuousMusic ? .35 : 1),pitch:1});
  audit('soundtrack',p,{variant,sound:audio.sound,landingTick:audio.intro+ARRIVAL.impact});
  audit('started',p,{reason,variant});return true;
 }catch(e){audit('start_error',p,{error:String(e)});finish(p,'start_error');return false;}
}
export function queueArrival(p,reason,variant){
 if(!p.isValid||jobs.has(p.id)||requests.has(p.id))return false;
 requests.set(p.id,{p,reason,variant,created:system.currentTick,readyAt:system.currentTick+ARRIVAL.settle});return true;
}
export function observeArrivalSpawn(p,initialSpawn){
 // Run AFTER the native spawn tick. Death overlay owns its six-second flow.
 system.runTimeout(()=>{
  if(!p.isValid)return;
  try{if(!jobs.has(p.id))recoverArrival(p);if(p.hasTag(RESPAWN_TAG)&&!jobs.has(p.id))queueArrival(p,'respawn');}catch(e){audit('spawn_error',p,{error:String(e)});}
 },ARRIVAL.settle);
}
function eligible(p,reason){
 if(reason!=='respawn')return distance(p.location,cfg.spawn)<=4&&p.dimension.id==='minecraft:overworld';
 return lobbyRespawn(p.location,p.dimension.id,world.getDefaultSpawnLocation(),p.getSpawnPoint(),cfg);
}
system.runInterval(()=>{
 for(const [id,q]of requests){
  const p=q.p;
  try{
   if(!p.isValid){requests.delete(id);continue;}
   if(system.currentTick-q.created>ARRIVAL.maxWait){requests.delete(id);p.removeTag(RESPAWN_TAG);audit('skipped',p,{reason:'timeout'});continue;}
   if(!alive(p)||p.hasTag(HEART_TAG)||p.getGameMode()===GameMode.Spectator){q.readyAt=system.currentTick+ARRIVAL.settle;continue;}
   if(system.currentTick<q.readyAt)continue;
   if(!eligible(p,q.reason)){requests.delete(id);p.removeTag(RESPAWN_TAG);continue;}
   if(startArrival(p,q.reason,q.variant)){requests.delete(id);p.removeTag(RESPAWN_TAG);}
  }catch(e){requests.delete(id);audit('request_error',p,{error:String(e)});}
 }
 for(const s of [...jobs.values()]){
  const p=s.p,t=system.currentTick-s.start;
  try{
   if(!p.isValid){jobs.delete(p.id);continue;}
   if(!alive(p)||p.hasTag(HEART_TAG)||p.dimension.id!=='minecraft:overworld'||distance(p.location,s.at)>2){finish(p,'interrupted');continue;}
   if(t%20===0&&p.dimension.getWeather?.()!==undefined&&p.dimension.getWeather()!==WeatherType.Clear)clearArrivalSky(p.dimension);
   if(t>=ARRIVAL.ticks){finish(p,'complete');continue;}
   if(t<0)continue;
   if(!s.scene){s.scene=true;p.onScreenDisplay.setTitle(ARRIVAL_SCENE_PACKET,{subtitle:' ',fadeInDuration:0,stayDuration:ARRIVAL.ticks,fadeOutDuration:0});emit(s,'vortex',{x:s.at.x,y:ARRIVAL.cloudY+2.1,z:s.at.z});}
   if(t<=96&&t>=s.nextSpiral){emit(s,'vortex_sparks',{x:s.at.x,y:ARRIVAL.cloudY+2.1,z:s.at.z});s.spiralBursts++;s.nextSpiral=t+12;}
   if(t>=6&&t<19)strikeCloud(s,t,0,9,-4);
   if(t>=27&&t<44)strikeCloud(s,t,1,-3,7);
   if(t>=ARRIVAL_THUNDER.tick&&!s.thunder){
    s.thunder=true;
    const {id,volume,pitch}=ARRIVAL_THUNDER;
    p.playSound(id,{volume,pitch});audit('thunder',p,{id,elapsed:t});
   }
   if(t>=ARRIVAL.descent&&!s.descent){s.descent=true;emit(s,'core');emit(s,'trail');audit('descent',p,{elapsed:t});}
   if(t>=ARRIVAL.impact&&!s.impact){s.impact=true;emit(s,'body');emit(s,'ring');emit(s,'converge');p.playSound(ARRIVAL_IMPACT,{volume:s.audio.impactVolume,pitch:1});audit('impact_sound',p,{elapsed:t,sound:ARRIVAL_IMPACT});}
   if(t>=ARRIVAL_TITLE.tick&&!s.title){s.title=true;p.onScreenDisplay.setTitle(ARRIVAL_TITLE.packet,{subtitle:' ',fadeInDuration:ARRIVAL_TITLE.fadeInDuration,stayDuration:ARRIVAL_TITLE.stayDuration,fadeOutDuration:ARRIVAL_TITLE.fadeOutDuration});audit('beta_title',p,{elapsed:t,text:ARRIVAL_TITLE.text});}
   if(t>=ARRIVAL.reveal&&!s.revealed){s.revealed=true;revealPlayer(p);emit(s,'embers');p.playSound('random.orb',{volume:.3,pitch:.7});audit('revealed',p,{elapsed:t});}
   if(t>=ARRIVAL.returnView&&!s.returning){s.returning=true;p.camera.fade({fadeColor:{red:1,green:.96,blue:.84},fadeTime:{fadeInTime:.12,holdTime:.04,fadeOutTime:.3}});}
   if(t>=ARRIVAL.returnView+4&&!s.cleared){p.camera.clear();s.cleared=true;}
   // This interval already runs every two ticks. A second modulo against the
   // scene start would freeze every camera whose start has opposite parity.
   else if(t<ARRIVAL.returnView){const f=arrivalFrame(t,s.at);p.camera.setCamera('minecraft:free',{location:f.location,facingLocation:f.facingLocation,easeOptions:{easeTime:.1,easeType:EasingType.Linear}});}
  }catch(e){audit('sequence_error',p,{error:String(e)});finish(p,'error');}
 }
},2);
world.afterEvents.entityDie.subscribe(({deadEntity:p})=>{
 if(p.typeId!=='minecraft:player')return;
 try{p.addTag(RESPAWN_TAG);requests.delete(p.id);finish(p,'death');}catch{}
});
world.afterEvents.playerLeave.subscribe(({playerId})=>{jobs.delete(playerId);requests.delete(playerId);});
for(const event of [world.beforeEvents.playerInteractWithBlock,world.beforeEvents.playerInteractWithEntity,world.beforeEvents.playerBreakBlock])event.subscribe(e=>{if(jobs.has(e.player.id))e.cancel=true;});
world.beforeEvents.itemUse.subscribe(e=>{if(jobs.has(e.source.id))e.cancel=true;});
