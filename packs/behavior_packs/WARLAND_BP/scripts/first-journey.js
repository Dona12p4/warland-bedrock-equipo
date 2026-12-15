// First entry owns only its checkpoint and the permissions it temporarily changes.
// Only arrivals in the same preload share the first frame.
import {world,system,HudVisibility} from '@minecraft/server';
import {openLoading,restoreLoading} from './journey-loading.js';
import {waitingRoom,releaseRoom} from './journey-room.js';
import {saveOrigin,enterPast,startPastFilm,pastDebug,warmPastIntro} from './past.js';
import {setupNotice,SETUP_BODY} from './journey-notice.js';
import {away} from './past-passages.js';
import {requireAccess} from './operators.js';
import {PAST,inPast,waitingInPast} from './past-policy.js';
export const FIRST_JOURNEY='warland:first_journey_v1';
const pending=new Map();
function abortWaiting(q){
 q.loading?.finish(false);q.loading=null;q.room=false;
 if(q.p.isValid){restore(q.p);releaseRoom(q.p.id)}
}
export const loadingDebug=p=>pending.get(p.id)?.loading?.debug();
function restore(p){
 const s=restoreLoading(p);if(!s)return;
 p.onScreenDisplay.setHudVisibility(HudVisibility.Reset);if(s.hidden.length)p.onScreenDisplay.setHudVisibility(HudVisibility.Hide,s.hidden);
 p.removeTag(PAST.filmTag);
}
// Match the confirmed identity again, never a position in a changing roster.
// An administrative reset must not interrupt an active cinematic.
const restarting=new Set();
let journalChanged;
export function registerJourneyJournal(refresh){journalChanged=refresh}
export async function restartFirstJourney(admin,id,name){
 requireAccess(admin);
 const p=world.getAllPlayers().find(q=>q.isValid&&q.id===id&&q.name===name);
 if(!p)throw Error('El jugador ya no está conectado.');
 if(pending.has(id)||restarting.has(id)||p.hasTag(PAST.filmTag)||pastDebug().film)
  throw Error('Hay una introducción o una escena en curso. Espera a que termine.');
 if((p.getComponent('minecraft:health')?.currentValue??0)<=0||p.hasTag('warland_heart_spectator')||
    p.hasTag('warland_lobby_cinematic')||p.hasTag('warland_lobby_arrival'))
  throw Error('Espera a que termine la reaparición o la llegada de ese jugador.');
 const previous=p.getDynamicProperty(FIRST_JOURNEY);
 restarting.add(id);
 let started=false;
 try{
  p.setDynamicProperty(FIRST_JOURNEY,'film');
  journalChanged?.(p);
  started=await startPastFilm(p,true);
  if(!started)throw Error('No se pudo iniciar el recorrido. Vuelve a intentarlo cuando el jugador esté libre.');
 }finally{
  restarting.delete(id);
  if(!started&&p.isValid&&p.getDynamicProperty(FIRST_JOURNEY)==='film'){
   p.setDynamicProperty(FIRST_JOURNEY,previous);journalChanged?.(p);
  }
 }
}
// Only the real initial playerSpawn marks a new connection. The world-load
// sweep, ordinary respawns and checkpoint recovery must never force a replay.
export function requestFirstJourney(p,joined=false){
 if(!p.isValid||world.getDynamicProperty('warland:beta_fresh_start_v1')!==true)return false;
 if(restarting.has(p.id))return true;
 // Only a new journey needs the sound and video check. Resuming a film
 // or the guided walk must not interrupt the existing checkpoint.
 const fresh=p.getDynamicProperty(FIRST_JOURNEY)===undefined;
 if(!fresh&&joined&&p.name.toLowerCase()==='hatsudemiku'){
  // Reset only the story. A completed intro re-arms the bridge as usual.
  p.setDynamicProperty(FIRST_JOURNEY,'film');
 }
 if(p.getDynamicProperty(FIRST_JOURNEY)==='complete'){
  if(!pending.has(p.id))restore(p);
  return false;
 }
 if(pending.has(p.id))return true;
 const q={p,ready:system.currentTick+(fresh?1:30),running:false,notice:fresh};pending.set(p.id,q);
 journalChanged?.(p);
 // Hide the interim native spawn while the player's normal initialization settles.
 p.camera.fade({fadeColor:{red:0,green:0,blue:0},fadeTime:{fadeInTime:0,holdTime:2,fadeOutTime:0}});
 return true;
}
async function beforeIntro(q){
 const p=q.p,id=p.id,loading=q.loading;
 const current=()=>pending.get(id)===q&&p.isValid&&q.loading===loading;
 let choice;
 try{
  q.loading.prompt();
  choice=await setupNotice(p);
 }catch(error){
  if(!current())return false;
  // A broken form must never strand a fresh account. Try once more before
  // falling back to the same instructions in chat with time to read them.
  if(!q.failed){q.loading.busy();q.failed=true;q.delay=40;return false}
  console.warn('[WARLAND_SETUP] '+String(error));
  q.notice=false;q.delay=240;
  p.sendMessage('§6WARLAND · Antes de empezar§r\n'+SETUP_BODY);
  return false;
 }
 if(!current())return false;
 if(choice==='busy'){q.loading.busy();q.delay=40;return false}
 q.loading.acknowledge();
 if(choice==='adjust'){
  q.delay=160;
  p.onScreenDisplay.setActionBar('§ePausa > Ajustes§r · El aviso volverá solo.');
  return false;
 }
 q.notice=false;
 return true;
}
async function advance(q){
 const p=q.p;q.running=true;q.delay=20;
 try{
  if(!q.loading)restore(p);
  if(!p.isValid||(p.getComponent('minecraft:health')?.currentValue??0)<=0||p.hasTag('warland_heart_spectator'))return;
  if(p.hasTag('warland_lobby_cinematic')||p.hasTag('warland_lobby_arrival'))return;
  if(p.getDynamicProperty(FIRST_JOURNEY)==='complete'){abortWaiting(q);pending.delete(p.id);return}
  if(q.notice){
   if(!q.room||!waitingInPast(p)){
    if(q.loading)abortWaiting(q);
    const valid=()=>p.isValid&&pending.get(p.id)===q&&p.getDynamicProperty(FIRST_JOURNEY)===undefined;
    if(!await waitingRoom(p,valid,saveOrigin))return;
    q.room=true;
    q.loading=openLoading(p);
    // The same 99 columns are shared with the movie, even for two visitors.
    warmPastIntro();
   }
   if(!q.loading.settled()){q.delay=10;return}
   if(!await beforeIntro(q))return;
   // A modal can stay open for minutes. Recheck the player before travel.
   if(!p.isValid||pending.get(p.id)!==q||(p.getComponent('minecraft:health')?.currentValue??0)<=0||
      p.hasTag('warland_heart_spectator')||p.hasTag('warland_lobby_cinematic')||p.hasTag('warland_lobby_arrival'))return;
   if(p.getDynamicProperty(FIRST_JOURNEY)==='complete'){abortWaiting(q);pending.delete(p.id);return}
  }
  if(q.loading){
   // The form owns no camera. From the click through the last loaded shot
   // the same player stays in spectator, including while the music fades.
   const id=p.id,loading=q.loading;
   let started=false;
   try{
    if(!waitingInPast(p))return;
    loading.start();
    p.setDynamicProperty(FIRST_JOURNEY,'film');
    started=await startPastFilm(p,true,false,false,loading);
   }finally{
    loading.finish(started);
    if(pending.get(id)===q){
     releaseRoom(id);q.loading=null;q.room=false;
     if(started)pending.delete(id);
     else if(p.isValid)restore(p);
    }
   }
   return;
  }
  // A saved location in the old ice corridor or a base would otherwise
  // strand the player behind a disabled portal. Preserve progress in town.
  const stranded=p.getDynamicProperty(FIRST_JOURNEY)==='guide'&&away(p);
  if((!inPast(p)||stranded)&&!await enterPast(p,false,true,true))return;
  releaseRoom(p.id);
  if(p.getDynamicProperty(FIRST_JOURNEY)==='guide'){pending.delete(p.id);return}
  p.setDynamicProperty(FIRST_JOURNEY,'film');
  if(await startPastFilm(p,true))pending.delete(p.id);
 }catch(e){
  console.warn('[WARLAND_FIRST_JOURNEY] '+String(e));
  abortWaiting(q);
 }
 finally{q.running=false;q.ready=system.currentTick+q.delay}
}
system.runInterval(()=>{for(const [id,q]of pending){
 if(!q.p.isValid){q.loading?.finish(false);pending.delete(id);continue}
 if(q.loading)try{
  if(q.notice&&!waitingInPast(q.p)){abortWaiting(q);continue}
  q.loading.cover();
 }catch{}
 if(q.notice&&!q.room)try{q.p.camera.fade({fadeColor:{red:0,green:0,blue:0},fadeTime:{fadeInTime:0,holdTime:1,fadeOutTime:0}})}catch{}
 if(!q.running&&system.currentTick>=q.ready)advance(q);
}},10);
world.afterEvents.playerLeave.subscribe(({playerId})=>{
 const q=pending.get(playerId);pending.delete(playerId);
 q?.loading?.finish(false);
});
