import {inHudFilm,badgeSlot,phaseSlot,roomPanels} from './hud-timing.js';
import {system,world} from '@minecraft/server';
import {combatVisualActive} from './java-combat-visuals.js';

export const games=['rodillos','ruleta','memoria','reflejos','sala'];
const visible=roomPanels;
const blocked=p=>phaseSlot(p.id,system.currentTick)||inHudFilm(p)||badgeSlot(p.id,system.currentTick)||
 world.getDynamicProperty('warland:heart_overlay_v1')===true||!!p.getDynamicProperty('warland:devour_recovery')||
 !!p.getDynamicProperty('warland:heart_death_v1')||combatVisualActive(p.id);

export function panel(p,kind,text){
 if(!p.isValid||blocked(p))return;
 const index=games.indexOf(kind);
 if(index<0)return;
 const packet='WL_SALA'+index+'|'+text;
 const prev=visible.get(p.id);
 if(packet===prev?.packet&&system.currentTick-prev.tick<12)return;
 p.onScreenDisplay.setTitle(packet,{fadeInDuration:0,stayDuration:24,fadeOutDuration:0});
 visible.set(p.id,{packet,tick:system.currentTick});
}
export function releasePanel(p){
 if(visible.delete(p.id)&&p.isValid&&!blocked(p))
  p.onScreenDisplay.setTitle(' ',{fadeInDuration:0,stayDuration:1,fadeOutDuration:0});
}
export const inPanel=id=>visible.has(id);
world.afterEvents.playerLeave.subscribe(({playerId})=>visible.delete(playerId));

