// First entry owns only its checkpoint and the permissions it temporarily changes.
// The existing Past film keeps one shared actor/timeline for a joining cohort.
import {world,system,InputPermissionCategory,HudVisibility} from '@minecraft/server';
import {enterPast,startPastFilm,pastDebug} from './past.js';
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
function hold(p){
 if(!p.getDynamicProperty(WAIT))p.setDynamicProperty(WAIT,JSON.stringify({permissions:permissions.map(c=>[c,p.inputPermissions.isPermissionCategoryEnabled(c)]),hidden:p.onScreenDisplay.getHiddenHudElements()}));
 p.addTag(PAST.filmTag);for(const c of permissions)p.inputPermissions.setPermissionCategory(c,false);
 p.onScreenDisplay.setHudVisibility(HudVisibility.Hide);
 p.onScreenDisplay.setTitle('WL_PAST|FILM',{fadeInDuration:0,stayDuration:1600,fadeOutDuration:0});
 p.camera.fade({fadeColor:{red:0,green:0,blue:0},fadeTime:{fadeInTime:0,holdTime:2,fadeOutTime:0}});
}
export function requestFirstJourney(p){
 if(world.getDynamicProperty('warland:beta_fresh_start_v1')!==true||p.getDynamicProperty(FIRST_JOURNEY)==='complete')return false;
 if(pending.has(p.id))return true;
 const q={p,ready:system.currentTick+30,running:false};pending.set(p.id,q);
 // Hide the interim native spawn while the player's normal initialization settles.
 p.camera.fade({fadeColor:{red:0,green:0,blue:0},fadeTime:{fadeInTime:0,holdTime:2,fadeOutTime:0}});
 return true;
}
async function advance(q){
 const p=q.p;q.running=true;
 try{
  restore(p);
  if(!p.isValid||(p.getComponent('minecraft:health')?.currentValue??0)<=0||p.hasTag('warland_heart_spectator'))return;
  if(p.getDynamicProperty(FIRST_JOURNEY)==='complete'){pending.delete(p.id);return}
  if(!inPast(p)&&!await enterPast(p,false,true))return;
  if(p.getDynamicProperty(FIRST_JOURNEY)==='guide'){pending.delete(p.id);return}
  p.setDynamicProperty(FIRST_JOURNEY,'film');
  if(pastDebug().film?.playing){hold(p);return}
  if(await startPastFilm(p,true))pending.delete(p.id);
 }catch(e){console.warn('[WARLAND_FIRST_JOURNEY] '+String(e));if(p.isValid)restore(p)}
 finally{q.running=false;q.ready=system.currentTick+20}
}
system.runInterval(()=>{for(const [id,q]of pending){
 if(!q.p.isValid){pending.delete(id);continue}
 if(!q.running&&system.currentTick>=q.ready)advance(q);
}},10);
world.afterEvents.playerLeave.subscribe(({playerId})=>pending.delete(playerId));
