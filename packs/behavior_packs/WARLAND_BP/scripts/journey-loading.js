import {system,GameMode,InputPermissionCategory} from '@minecraft/server';

// The private build supplies the audio. Public source alone uses the same
// camera timing but never issues an event for a missing recording.
const LOCAL_CUE=false;
export const LOAD_SOUND='warland.past.loading',LOAD_SECONDS=4;
export const WAIT='warland:first_journey_wait_v1';
const black={red:0,green:0,blue:0};
const movement=InputPermissionCategory.Movement;
function stopTrack(p,handle){
 try{if(handle){handle.stop();return}}catch{}
 if(p.isValid&&LOCAL_CUE)try{p.runCommand('stopsound @s '+LOAD_SOUND)}catch{}
}
// A preview plays the same private sound, without a waiting room, camera,
// game-mode switch, global audio command or checkpoint mutation.
export function previewTrack(p){
 if(!LOCAL_CUE)return ()=>{};
 let sound;
 try{sound=p.playSound(LOAD_SOUND,{volume:.8,pitch:1,loopCount:-1})}catch{}
 return ()=>{if(sound)stopTrack(p,sound)};
}
export function openLoading(p){
 const saved={mode:p.getGameMode(),hidden:p.onScreenDisplay.getHiddenHudElements(),
  permissions:[InputPermissionCategory.Camera,movement].map(c=>[c,p.inputPermissions.isPermissionCategoryEnabled(c)])};
 p.setDynamicProperty(WAIT,JSON.stringify(saved));
 p.setGameMode(GameMode.Spectator);
 p.inputPermissions.setPermissionCategory(movement,false);
 let handle,until=0,endTick=0,phase='notice',lastCover=-Infinity;
 // A server-side sound id does not establish that the client heard a
 // packet sent while switching dimension. Let the room settle first.
 const settleTick=system.currentTick+30,settleTime=Date.now()+1300;
 let due=Infinity,attempts=0,issued=false,accepted=false,warned=false;
 function settled(){
  return !LOCAL_CUE||(system.currentTick>=settleTick&&Date.now()>=settleTime);
 }
 function prompt(){
  if(!LOCAL_CUE||phase!=='notice'||issued)return;
  issued=true;
  // A busy client can dismiss the form immediately. Wait for that reply.
  due=system.currentTick+6;
 }
 function busy(){
  if(phase!=='notice'||accepted)return;
  if(handle)stopTrack(p,handle);
  handle=null;issued=false;due=Infinity;
 }
 function audio(){
  if(!LOCAL_CUE||!p.isValid||phase!=='notice'||!issued||!settled()||system.currentTick<due)return;
  if(handle){
   try{if(handle.isValid!==false)return}catch{}
   stopTrack(p,handle);handle=null;
  }
  // The existing first-journey interval checks this even while show() waits.
  due=system.currentTick+20;
  attempts++;
  try{
   handle=p.playSound(LOAD_SOUND,{volume:.8,pitch:1,loopCount:-1});
   if(!handle||handle.isValid===false)throw Error('unavailable');
  }catch(error){
   if(handle)stopTrack(p,handle);
   handle=null;
   if(!warned)console.warn('[WARLAND_LOADING_AUDIO] '+String(error));
   warned=true;
  }
 }
 function acknowledge(){
  if(phase!=='notice'||accepted)return;
  accepted=true;issued=true;due=system.currentTick;
  audio();
 }
 function cover(){
  if(phase==='notice'){audio();return}
  // The interval runs every ten ticks. A click may land just before
  // its next pass. Skip only a duplicate sent on the very same tick.
  if(phase!=='fading'||system.currentTick===lastCover)return;
  p.camera.fade({fadeColor:black,fadeTime:{fadeInTime:0,holdTime:2,fadeOutTime:0}});
  lastCover=system.currentTick;
 }
 function start(){
  if(phase!=='notice')return;
  acknowledge();phase='fading';cover();
  until=Date.now()+LOAD_SECONDS*1000;endTick=system.currentTick+LOAD_SECONDS*20;
  if(handle)try{handle.fade(LOAD_SECONDS,0)}catch{stopTrack(p,handle);handle=null}
 }
 function finish(reveal){
  if(phase==='closed')return;
  const covered=phase==='fading';
  phase='closed';stopTrack(p,handle);handle=null;
  if(covered&&p.isValid)p.camera.fade({fadeColor:black,fadeTime:{fadeInTime:0,holdTime:0,fadeOutTime:reveal?1.25:.25}});
 }
 return {
  saved,start,cover,finish,settled,prompt,busy,acknowledge,
  ready:()=>phase==='fading'&&Date.now()>=until&&system.currentTick>=endTick,
  handoff:()=>p.setDynamicProperty(WAIT,undefined),
  debug:()=>({phase,soundId:handle?.id,until,endTick,lastCover,attempts,settleTick,issued,accepted})
 };
}
export function restoreLoading(p){
 const raw=p.getDynamicProperty(WAIT);if(!raw)return;
 const s=JSON.parse(raw);
 stopTrack(p);
 for(const [category,enabled] of s.permissions)p.inputPermissions.setPermissionCategory(category,enabled);
 if(s.mode&&p.getGameMode()===GameMode.Spectator)p.setGameMode(s.mode);
 p.setDynamicProperty(WAIT,undefined);return s;
}
