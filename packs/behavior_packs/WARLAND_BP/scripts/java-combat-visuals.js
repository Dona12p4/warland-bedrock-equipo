import {inHudFilm,badgeSlot,phaseSlot,roomPanels} from './hud-timing.js';
import {world,system,GameMode} from '@minecraft/server';
import {WEAPONS,chargeAt} from './java-combat-rules.js';

const views=new Map(),PREFIX='WL_ATK|';
export function combatVisualDebug(){return [...views].map(([id,v])=>({id,...v}));}
export function combatVisualActive(id){return views.get(id)?.visible===true;}
const publish=(p,text)=>p.onScreenDisplay.setTitle(text,{fadeInDuration:0,stayDuration:8,fadeOutDuration:0});
export function createCombatVisuals(){
 function hide(p,v){
  if(v?.visible||v?.needsClear){if(world.getDynamicProperty('warland:heart_overlay_v1')!==true)publish(p,PREFIX+'OFF');v.visible=false;v.needsClear=false;v.packet=PREFIX+'OFF';v.count++;}
 }
 return {
  update(p,{s,item,weapon},ready){
   let v=views.get(p.id);if(!v){v={last:-1000,visible:false,needsClear:true,count:0,cycles:0};views.set(p.id,v);}
   // The arcade owns this player's title until release, including any initial OFF packet.
   if(roomPanels.has(p.id)||phaseSlot(p.id,system.currentTick)||p.getDynamicProperty('warland:devour_recovery')){
    // Only the indicator yields. Do not touch lastReset or damage readiness.
    v.visible=false;v.needsClear=false;v.last=s.lastReset;v.packet=undefined;return;
   }
   if(inHudFilm(p)){v.needsClear=v.needsClear||v.visible;v.visible=false;v.last=s.lastReset;return;}
   if(badgeSlot(p.id,system.currentTick))return;
   const enabled=ready&&[GameMode.Survival,GameMode.Adventure,GameMode.Creative].includes(p.getGameMode())
    &&(p.getComponent('minecraft:health')?.currentValue??0)>0
    &&(!item||!!WEAPONS[item.typeId])&&!p.isUsingItem;
   if(!enabled||world.getDynamicProperty('warland:heart_overlay_v1')===true){hide(p,v);v.last=s.lastReset;return;}
   // The damage clock also restarts on a slot change. Only carry that
   // restart into a live recovery, never show a sword for an idle swap.
   const start=s.last??s.lastReset;
   if(start>s.lastReset&&start!==v.start){
    const pending=v.last!==s.lastReset&&start-s.lastReset<=2;
    if(!pending&&(!v.visible||v.packet===PREFIX+'100')){hide(p,v);return;}
   }
   const elapsed=system.currentTick-start,ticks=Math.ceil(20/weapon.speed-.5),charge=chargeAt(elapsed,weapon.speed);
   if(s.lastReset<0||elapsed<0||elapsed>ticks+6){hide(p,v);return;}
   if(v.last!==s.lastReset||v.start!==start){
    if(v.last!==s.lastReset)v.cycles++;
    v.start=start;
    v.last=s.lastReset;
    // The first-person item tracks the native swing locally. This packet is
    // authoritative for damage readiness, including slot switches.
    v.durationTicks=Math.max(1,ticks-elapsed);
   }
   const packet=PREFIX+(charge>=1?100:Math.min(95,Math.round(charge*20)*5));
   if(packet!==v.packet||!v.visible){publish(p,packet);v.packet=packet;v.visible=true;v.count++;v.tick=system.currentTick;}
  },
  forget(id){views.delete(id);}
 };
}
