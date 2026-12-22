import {system,world} from '@minecraft/server';
// Private title packets are cached by different JSON UI controls. Keep their
// send windows disjoint; never pause combat progression or reset its state.
const cinematicTags=['warland_lobby_gate','warland_past_film','warland_lobby_cinematic','warland_past_arrival','warland_lobby_arrival'];
export const inHudFilm=p=>cinematicTags.some(t=>p.hasTag(t));
export const roomPanels=new Map();
const phases=new Map(),scheduled=new Map();
export function endPhase(id){phases.delete(id);scheduled.delete(id)}
export function phaseSlot(id,now){
 // Include the two-tick tail of any badge closing just before the timer.
 const due=scheduled.get(id);
 if(due&&now>=due.at-3&&now<=due.at+1)return true;
 const until=phases.get(id);
 if(until===undefined)return false;
 if(now<until)return true;
 phases.delete(id);
 return false;
}
// The boss announcement is a native title, not a cached HUD value. Hold
// the title channel only for its actual fade-in, stay and fade-out times.
export function showBossPhase(p,title,opts,defer=true){
 if(!p.isValid||inHudFilm(p)||roomPanels.has(p.id)||
    world.getDynamicProperty('warland:heart_overlay_v1')===true||
    p.getDynamicProperty('warland:devour_recovery')||p.getDynamicProperty('warland:heart_death_v1')||
    (p.getComponent('minecraft:health')?.currentValue??0)<=0||phaseSlot(p.id,system.currentTick))return;
 // A single retry lets an already scheduled badge open or close finish.
 // Do not send a stale announcement into another dimension or an overlay.
 if(scheduled.has(p.id))return;
 if(badgeSlot(p.id,system.currentTick)){
  if(!defer)return;
  const id=p.id,dim=p.dimension.id,job={at:system.currentTick+4};
  scheduled.set(id,job);
  system.runTimeout(()=>{
   if(scheduled.get(id)!==job)return;
   scheduled.delete(id);
   try{if(p.isValid&&p.dimension.id===dim)showBossPhase(p,title,opts,false)}catch{}
  },4);
  return;
 }
 p.onScreenDisplay.setTitle(title,opts);
 phases.set(p.id,system.currentTick+opts.fadeInDuration+opts.stayDuration+opts.fadeOutDuration);
}
const windows=new Map();
export function planBadge(id,start,end){windows.set(id,{start,end})}
export function freeBadge(id){windows.delete(id)}
export function badgeSlot(id,now){
 const w=windows.get(id);
 if(!w)return false;
 if(now>w.end+2){windows.delete(id);return false}
 return now<=w.start+1||now>=w.end-1;
}
