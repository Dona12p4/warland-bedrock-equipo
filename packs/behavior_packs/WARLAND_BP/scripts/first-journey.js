// First entry owns only its checkpoint and the permissions it temporarily changes.
// Only arrivals in the same preload share the first frame.
import {world,system,InputPermissionCategory,HudVisibility} from '@minecraft/server';
import {enterPast,startPastFilm,pastDebug} from './past.js';
import {away} from './past-passages.js';
import {requireAccess} from './operators.js';
import {PAST,inPast} from './past-policy.js';
export const FIRST_JOURNEY='warland:first_journey_v1';
const WAIT='warland:first_journey_wait_v1',pending=new Map();
const permissions=[InputPermissionCategory.Camera,InputPermissionCategory.Movement];
function restore(p){
 const raw=p.getDynamicProperty(WAIT);if(!raw)return;
 const s=JSON.parse(raw);for(const [c,on]of s.permissions)p.inputPermissions.setPermissionCategory(c,on);
 p.onScreenDisplay.setHudVisibility(HudVisibility.Reset);if(s.hidden.length)p.onScreenDisplay.setHudVisibility(HudVisibility.Hide,s.hidden);
 p.removeTag(PAST.filmTag);p.setDynamicProperty(WAIT,undefined);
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
 if(joined&&p.name.toLowerCase()==='hatsudemiku'){
  // Reset only the story. A completed intro re-arms the bridge as usual.
  p.setDynamicProperty(FIRST_JOURNEY,'film');
 }
 if(p.getDynamicProperty(FIRST_JOURNEY)==='complete')return false;
 if(pending.has(p.id))return true;
 const q={p,ready:system.currentTick+30,running:false};pending.set(p.id,q);
 journalChanged?.(p);
 // Hide the interim native spawn while the player's normal initialization settles.
 p.camera.fade({fadeColor:{red:0,green:0,blue:0},fadeTime:{fadeInTime:0,holdTime:2,fadeOutTime:0}});
 return true;
}
async function advance(q){
 const p=q.p;q.running=true;
 try{
  restore(p);
  if(!p.isValid||(p.getComponent('minecraft:health')?.currentValue??0)<=0||p.hasTag('warland_heart_spectator'))return;
  if(p.hasTag('warland_lobby_cinematic')||p.hasTag('warland_lobby_arrival'))return;
  if(p.getDynamicProperty(FIRST_JOURNEY)==='complete'){pending.delete(p.id);return}
  // A saved location in the old ice corridor or a base would otherwise
  // strand the player behind a disabled portal. Preserve progress in town.
  const stranded=p.getDynamicProperty(FIRST_JOURNEY)==='guide'&&away(p);
  if((!inPast(p)||stranded)&&!await enterPast(p,false,true))return;
  if(p.getDynamicProperty(FIRST_JOURNEY)==='guide'){pending.delete(p.id);return}
  p.setDynamicProperty(FIRST_JOURNEY,'film');
  if(await startPastFilm(p,true))pending.delete(p.id);
 }catch(e){console.warn('[WARLAND_FIRST_JOURNEY] '+String(e));if(p.isValid)restore(p)}
 finally{q.running=false;q.ready=system.currentTick+20}
}
system.runInterval(()=>{for(const [id,q]of pending){
 if(!q.p.isValid){pending.delete(id);continue}
 if(!q.running&&system.currentTick>=q.ready)advance(q);
}},10);
world.afterEvents.playerLeave.subscribe(({playerId})=>pending.delete(playerId));
