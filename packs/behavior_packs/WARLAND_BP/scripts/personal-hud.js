import {inHudFilm,badgeSlot,phaseSlot,endPhase} from './hud-timing.js';
import {inPanel} from './eclipse-hud.js';
import {combatVisualActive} from './java-combat-visuals.js';
import {world,system,DisplaySlotId,           } from '@minecraft/server';
                                                
                                                   
const sent=new Map(),blockedUntil=new Map(),retryAt=new Map(),suspended=new Set();
export const HUD_PREFIX='WL_HUD|';
export function hudPacket(a,p){
  let pinned='';
  const key=p?.getDynamicProperty('warland:book_pin');
  if(typeof key==='string'){
    const [day,tier]=key.split(':'),m=a.days?.[day]?.[tier];
    if(m&&tier===['easy','medium','hard'].find(t=>!a.days[day][t]?.paid)&&day===new Date(Date.now()-18000000).toISOString().slice(0,10)){
      const elapsed=Math.floor(m.progress/1000);
      const value=tier==='easy'?Math.floor(elapsed/60)+':'+String(elapsed%60).padStart(2,'0')+'/10:00':
          (tier==='medium'?'Mobs ':'Chunks ')+m.progress+'/'+m.target;
      pinned='§e'+value+'  §f';
    }
  }
  return `${HUD_PREFIX}${a.insurance?'K1':'K0'}|${pinned}${Math.max(0,Math.min(2147483647,Math.floor(a.balance)))}`;
}
export function personalHudDebug(){return [...sent].map(([id,s])=>({id,...s}));}
export function registerPersonalHud(account                              ){
  function update(){
    // The top-right corner belongs only to the private balance. Removing the
    // sidebar display does not delete objectives, mission progress or scores.
    if(world.scoreboard.getObjectiveAtDisplaySlot(DisplaySlotId.Sidebar))world.scoreboard.clearObjectiveAtDisplaySlot(DisplaySlotId.Sidebar);
    for(const p of world.getAllPlayers())try{
      if(phaseSlot(p.id,system.currentTick)||inPanel(p.id)||inHudFilm(p)||world.getDynamicProperty('warland:heart_overlay_v1')===true||p.getDynamicProperty('warland:devour_recovery')){suspended.add(p.id);continue;}
      if(combatVisualActive(p.id)||badgeSlot(p.id,system.currentTick))continue;
      // A cinematic can end with the same balance it started with. Publish
      // once on return, including interruption/reconnection, then stay idle.
      if(suspended.delete(p.id)&&sent.has(p.id))sent.set(p.id,{...sent.get(p.id),packet:null});
      if(system.currentTick<(blockedUntil.get(p.id)??0))continue;
      const a=account(p);if(!a)continue;
      const packet=hudPacket(a,p),last=sent.get(p.id),retry=retryAt.get(p.id);
      if(last?.packet===packet&&(retry===undefined||system.currentTick<retry))continue;
      // JSON UI caches this private packet. No continuous title/actionbar loop.
      // Only changes, spawn recovery and dimension recovery publish it.
      p.onScreenDisplay.setTitle(packet,{fadeInDuration:0,stayDuration:20,fadeOutDuration:0});
      sent.set(p.id,{packet,tick:system.currentTick,count:(last?.count??0)+1});
      if(retry!==undefined&&system.currentTick>=retry)retryAt.delete(p.id);
    }catch{ /* Native respawn may briefly make onScreenDisplay unavailable. */ }
  }
  world.afterEvents.playerSpawn.subscribe(({player:p,initialSpawn})=>{
    endPhase(p.id);sent.delete(p.id);blockedUntil.set(p.id,system.currentTick+(initialSpawn?20:5));retryAt.set(p.id,system.currentTick+80);
  });
  world.afterEvents.playerDimensionChange.subscribe(({player:p})=>{
    // Allow the Umbral entrance title to finish; the cached HUD stays visible.
    endPhase(p.id);sent.delete(p.id);blockedUntil.set(p.id,system.currentTick+100);retryAt.set(p.id,system.currentTick+140);
  });
  world.afterEvents.playerLeave.subscribe(({playerId})=>{endPhase(playerId);sent.delete(playerId);blockedUntil.delete(playerId);retryAt.delete(playerId);suspended.delete(playerId);});
  system.runInterval(update,5);
  return {update};
}
