// First entry owns only its checkpoint and the permissions it temporarily changes.
// Only arrivals in the same preload share the first frame.
import {world,system,HudVisibility} from '@minecraft/server';
import {openLoading,restoreLoading} from './journey-loading.js';
import {waitingRoom,releaseRoom} from './journey-room.js';
import {saveOrigin,enterPast,startPastFilm,pastDebug,warmPastIntro,registerPastFilmRecovery,recoverFirstGuide,recoverFirstOrigin,originReturnState} from './past.js';
import {setupNotice,SETUP_BODY} from './journey-notice.js';
import {away} from './past-passages.js';
import {requireAccess} from './operators.js';
import {PAST,inPast,waitingInPast} from './past-policy.js';
export const FIRST_JOURNEY='warland:first_journey_v1';
// This round is one-time per account, including visitors offline on install.
// It deliberately does not follow the pack version on future updates.
export const WELCOME_ROUND='warland:welcome_hud_107';
const pending=new Map(),stopped=new Set();
const failuresKey='warland:first_film_failures_v1',limit=2;
const failures=p=>Number(p.getDynamicProperty(failuresKey))||0;
function countFailure(q){
 const p=q.p;
 if(!p.isValid||q.failedAttempt||pending.get(p.id)!==q||p.getDynamicProperty(FIRST_JOURNEY)!=='film')return;
 q.failedAttempt=true;
 p.setDynamicProperty(failuresKey,Math.min(limit,failures(p)+1));
}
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
const pauseKey='warland:journey_paused_v1';
function pauseStory(p){
 const current=pending.get(p.id);
 pending.delete(p.id);stopped.add(p.id);
 current?.loading?.finish(false);releaseRoom(p.id);
 if(p.getDynamicProperty(FIRST_JOURNEY)==='complete')return;
 p.setDynamicProperty(pauseKey,true);
 journalChanged?.(p);
}
export function continueFirstJourney(p){
 if(!p.isValid)return false;
 if(originReturnState(p)===false||restarting.has(p.id)||pending.has(p.id)||p.getDynamicProperty(FIRST_JOURNEY)==='complete'||
    p.hasTag(PAST.filmTag)||p.getDynamicProperty(PAST.filmKey)||p.getDynamicProperty('warland:heart_death_v1')||
    p.hasTag('warland_heart_spectator')||p.hasTag('warland_lobby_cinematic')||p.hasTag('warland_lobby_arrival')||
    world.getDynamicProperty('warland:heart_overlay_v1')===true){
  p.sendMessage('§7Hay una transición en curso. Espera un momento antes de continuar.');return false;
 }
 // Shops and stadiums share the dimension, not the story or its origin.
 if(PAST.dimension&&p.dimension?.id===PAST.dimension&&!inPast(p)&&!waitingInPast(p)){
  p.sendMessage('§7Vuelve al lobby para continuar el recorrido.');return false;
 }
 if(world.getDynamicProperty('warland:beta_fresh_start_v1')!==true){
  p.sendMessage('§7La introducción está desactivada en este mundo. Tu avance se conserva.');return false;
 }
 if(p.getDynamicProperty(pauseKey)===true)p.setDynamicProperty(pauseKey,undefined);
 stopped.delete(p.id);
 if(p.getDynamicProperty(FIRST_JOURNEY)==='film')p.setDynamicProperty(failuresKey,undefined);
 return requestFirstJourney(p);
}
export function registerJourneyJournal(refresh){journalChanged=refresh}
export async function restartFirstJourney(admin,id,name){
 requireAccess(admin);
 const p=world.getAllPlayers().find(q=>q.isValid&&q.id===id&&q.name===name);
 if(!p)throw Error('El jugador ya no está conectado.');
 if(originReturnState(p)===false||pending.has(id)||restarting.has(id)||p.hasTag(PAST.filmTag)||pastDebug().film)
  throw Error('Hay una introducción o una escena en curso. Espera a que termine.');
 if((p.getComponent('minecraft:health')?.currentValue??0)<=0||p.hasTag('warland_heart_spectator')||
    p.hasTag('warland_lobby_cinematic')||p.hasTag('warland_lobby_arrival'))
  throw Error('Espera a que termine la reaparición o la llegada de ese jugador.');
 const previous=p.getDynamicProperty(FIRST_JOURNEY),wasPaused=p.getDynamicProperty(pauseKey);
 restarting.add(id);
 let started=false;
 try{
  if(wasPaused)p.setDynamicProperty(pauseKey,undefined);
  p.setDynamicProperty(FIRST_JOURNEY,'film');
  journalChanged?.(p);
  started=await startPastFilm(p,true);
  if(started){p.setDynamicProperty(failuresKey,undefined);stopped.delete(id)}
  if(!started)throw Error('No se pudo iniciar el recorrido. Vuelve a intentarlo cuando el jugador esté libre.');
 }finally{
  restarting.delete(id);
  if(!started&&p.isValid&&p.getDynamicProperty(FIRST_JOURNEY)==='film'){
   p.setDynamicProperty(FIRST_JOURNEY,previous);if(wasPaused)p.setDynamicProperty(pauseKey,true);journalChanged?.(p);
  }
 }
}
// Only the real initial playerSpawn marks a new connection. The world-load
// sweep, ordinary respawns and checkpoint recovery must never force a replay.
export function requestFirstJourney(p,joined=false){
 if(!p.isValid||world.getDynamicProperty('warland:beta_fresh_start_v1')!==true)return false;
 if(p.getDynamicProperty(pauseKey)===true&&p.getDynamicProperty(FIRST_JOURNEY)!=='complete'){
  stopped.add(p.id);return true;
 }
 if(joined)stopped.delete(p.id);
 if(restarting.has(p.id)||stopped.has(p.id))return true;
 // Reset only the route checkpoint on this round's first real join. An
 // interrupted notice is naturally retried because its checkpoint is empty.
 if(joined&&p.getDynamicProperty(WELCOME_ROUND)!==true){
  p.setDynamicProperty(FIRST_JOURNEY,undefined);
  p.setDynamicProperty(WELCOME_ROUND,true);
  p.setDynamicProperty(failuresKey,undefined);
  const queued=pending.get(p.id);
  if(queued){queued.notice=true;queued.ready=system.currentTick+1}
 }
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
  choice=await setupNotice(p,q.review);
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
  // Returning from settings should not replay the whole opening.
  q.review=true;
  q.delay=160;
  p.onScreenDisplay.setActionBar('§ePausa > Ajustes§r · El aviso volverá solo.');
  return false;
 }
 q.notice=false;
 return true;
}
// A respawn or failed shot can arrive while the same player is already
// waiting. Keep a single job and never open the setup form a second time.
function resumeFirstFilm(p,reason='respawn'){
 if(!p.isValid)return;
 const id=p.id;
 if(reason==='returned'){pauseStory(p);return}
 if(reason==='continue'){continueFirstJourney(p);return}
 if(reason==='finished'){
  if(p.getDynamicProperty(pauseKey)===true)p.setDynamicProperty(pauseKey,undefined);
  stopped.delete(id);p.setDynamicProperty(failuresKey,undefined);pending.delete(id);return;
 }
 if(restarting.has(id)||p.getDynamicProperty(FIRST_JOURNEY)!=='film')return;
 const current=pending.get(id);
 if(reason==='cancelled'||reason==='exit'){
  pauseStory(p);
  p.sendMessage('§7Introducción en pausa. Usa /warland:pasado para continuar.');
  return;
 }
 if(stopped.has(id)||p.getDynamicProperty(pauseKey)===true)return;
 const q=current??{p,ready:system.currentTick+30,running:false,notice:false,resumingFilm:true};
 pending.set(id,q);
 if(reason==='error')countFailure(q);
 else if(['interrupted','dimension','loading'].includes(reason))deferFirst(q);
}
// Chunk timeouts, busy controls and delayed transfers do not prove the
// camera is broken. Back off without consuming the budget for a lost shot.
function deferFirst(q){
 const p=q.p;
 if(!p.isValid||pending.get(p.id)!==q||q.failedAttempt||p.getDynamicProperty(FIRST_JOURNEY)!=='film')return;
 q.failedAttempt=true;
 q.delays=(q.delays??0)+1;
 if(q.delays>=4){
  pauseAndReturn(p);
  return;
 }
 q.delay=40*2**(q.delays-1);q.ready=system.currentTick+q.delay;
}
// The counter outlives the preload ticket and reconnects. Explicitly stopping
// a take, another viewer's death and a busy form do not spend that budget.
async function playFirst(q,loading=null){
 const p=q.p;
 let ok=false;
 try{
  ok=await startPastFilm(p,true,false,false,loading);
  return ok;
 }finally{
  if(!ok&&p.isValid&&!p.hasTag(PAST.filmTag)&&!p.getDynamicProperty('warland:heart_death_v1')&&
     !world.getDynamicProperty('warland:heart_overlay_v1')&&(p.getComponent('minecraft:health')?.currentValue??0)>0)deferFirst(q);
 }
}
async function pauseAndReturn(p){
 pauseStory(p);
 const back=!p.hasTag(PAST.filmTag)&&!p.getDynamicProperty(PAST.filmKey)&&await recoverFirstOrigin(p,true);
 if(p.isValid&&p.getDynamicProperty(pauseKey)===true)
  p.sendMessage('§7'+(back?'Volviste al origen. ':'')+'Introducción en pausa. Usa /warland:pasado para continuar.');
}
async function finishWithoutFilm(q){
 const p=q.p,id=p.id,current=()=>pending.get(id)===q;
 try{
  const result=await recoverFirstGuide(p,current);
  if(result==='waiting'){deferFirst(q);return}
  if(result===true){
   if(current()){p.setDynamicProperty(failuresKey,undefined);pending.delete(id)}
   return;
  }
 }catch(e){console.warn('[WARLAND_FIRST_RECOVERY] '+String(e));deferFirst(q);return}
 if(!current()||!p.isValid)return;
 if(p.getDynamicProperty(FIRST_JOURNEY)!=='film'){pending.delete(id);return}
 if(p.getDynamicProperty('warland:heart_death_v1')||world.getDynamicProperty('warland:heart_overlay_v1')||
    p.hasTag(PAST.filmTag)||p.getDynamicProperty(PAST.filmKey))return;
 await pauseAndReturn(p);
}
registerPastFilmRecovery(resumeFirstFilm);
// A native respawn can move a visitor before the heart overlay is visible.
// Remember that death only for this connection and a single crossing.
const pastDeaths=new Map();
world.afterEvents.entityDie?.subscribe(({deadEntity:p})=>{
 if(p.typeId!=='minecraft:player'||!p.isValid||p.dimension.id!==PAST.dimension)return;
 if(pending.has(p.id)||p.getDynamicProperty(FIRST_JOURNEY)==='film')pastDeaths.set(p.id,{});
});
world.afterEvents.playerSpawn.subscribe(({player:p,initialSpawn})=>{
 if(initialSpawn){pastDeaths.delete(p.id);return}
 if(initialSpawn!==false)return;
 const death=pastDeaths.get(p.id);
 // Dimension change can be emitted on the tick following playerSpawn.
 if(death&&death.until===undefined)death.until=system.currentTick+1;
 resumeFirstFilm(p);
});
async function advance(q){
 const p=q.p;q.running=true;q.delay=20;q.failedAttempt=false;
 try{
  if(q.resumingFilm){
   if(p.getDynamicProperty(FIRST_JOURNEY)!=='film'){pending.delete(p.id);return}
   if(p.getDynamicProperty('warland:heart_death_v1')||world.getDynamicProperty('warland:heart_overlay_v1')===true||
      p.getDynamicProperty(PAST.filmKey)||p.hasTag(PAST.filmTag))return;
  }
  if(!q.loading)restore(p);
  if(!p.isValid||(p.getComponent('minecraft:health')?.currentValue??0)<=0||p.hasTag('warland_heart_spectator'))return;
  if(p.hasTag('warland_lobby_cinematic')||p.hasTag('warland_lobby_arrival'))return;
  if(p.getDynamicProperty(FIRST_JOURNEY)==='complete'){abortWaiting(q);pending.delete(p.id);return}
  if(q.notice){
   if(!q.room||!waitingInPast(p)){
    if(q.loading)abortWaiting(q);
    const valid=()=>p.isValid&&pending.get(p.id)===q&&p.getDynamicProperty(FIRST_JOURNEY)===undefined;
    if(!await waitingRoom(p,valid,saveOrigin)){
     if(valid())throw Error('Sala de entrada no disponible');
     return;
    }
    q.room=true;
    q.loading=openLoading(p);
    // The same 99 columns are shared with the movie, even for two visitors.
    warmPastIntro();
    q.loadErrors=0;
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
    started=await playFirst(q,loading);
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
  if(p.getDynamicProperty(FIRST_JOURNEY)==='film'){
   if(p.hasTag(PAST.filmTag)||p.getDynamicProperty(PAST.filmKey)||p.getDynamicProperty('warland:heart_death_v1')||
      world.getDynamicProperty('warland:heart_overlay_v1')===true)return;
   if(failures(p)>=limit){releaseRoom(p.id);await finishWithoutFilm(q);return}
  }
  const stranded=p.getDynamicProperty(FIRST_JOURNEY)==='guide'&&away(p);
  if((!inPast(p)||stranded)&&!await enterPast(p,false,true,true)){
   if(p.getDynamicProperty(FIRST_JOURNEY)==='film')deferFirst(q);
   else q.delay=120;
   return;
  }
  if(!p.isValid||pending.get(p.id)!==q)return;
  releaseRoom(p.id);
  if(p.getDynamicProperty(FIRST_JOURNEY)==='guide'){pending.delete(p.id);return}
  p.setDynamicProperty(FIRST_JOURNEY,'film');
  if(await playFirst(q)&&pending.get(p.id)===q)pending.delete(p.id);
 }catch(e){
  console.warn('[WARLAND_FIRST_JOURNEY] '+String(e));
  if(!p.isValid||pending.get(p.id)!==q)return;
  abortWaiting(q);
  if(q.notice&&p.getDynamicProperty(FIRST_JOURNEY)===undefined){
   // Reservation failures must not hold a black screen forever. Retain the
   // unaccepted notice and let the same visitor request a fresh attempt.
   q.loadErrors=(q.loadErrors??0)+1;
   if(q.loadErrors>=3){
    pauseStory(p);
    try{p.camera.fade({fadeColor:{red:0,green:0,blue:0},fadeTime:{fadeInTime:0,holdTime:0,fadeOutTime:.25}})}catch{}
    p.sendMessage('§7No se pudo abrir la sala de entrada. Usa /warland:pasado para volver a intentarlo.');
   }else q.delay=20*q.loadErrors;
  }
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
 if(!q.running&&system.currentTick>=q.ready&&originReturnState(q.p)!==false)advance(q);
}},10);
// A deliberate transfer away during a pending retry must not pull the
// visitor back. A death or the expected lobby arrival still owns recovery.
world.afterEvents.playerDimensionChange?.subscribe(({player:p,fromDimension})=>{
 if(!p.isValid||fromDimension?.id!==PAST.dimension||p.dimension.id===PAST.dimension)return;
 const death=pastDeaths.get(p.id);
 pastDeaths.delete(p.id);
 if(death&&(death.until===undefined||system.currentTick<=death.until))return;
 if(!pending.has(p.id)||p.getDynamicProperty(FIRST_JOURNEY)==='complete'||p.hasTag(PAST.filmTag)||p.getDynamicProperty(PAST.filmKey)||
    p.getDynamicProperty('warland:heart_death_v1')||p.hasTag('warland_heart_spectator')||
    p.hasTag('warland_lobby_cinematic')||p.hasTag('warland_lobby_arrival')||
    (p.getComponent('minecraft:health')?.currentValue??0)<=0)return;
 pauseStory(p);
 p.sendMessage('§7El recorrido quedó en pausa. Usa /warland:pasado para continuar.');
});
world.afterEvents.playerLeave.subscribe(({playerId})=>{
 pastDeaths.delete(playerId);
 const q=pending.get(playerId);pending.delete(playerId);stopped.delete(playerId);
 q?.loading?.finish(false);
});
