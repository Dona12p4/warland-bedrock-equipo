import {needsBridge} from './past-encounter.js';
import {PAST,inPast,normalPast,offsetPoint} from './past-policy.js';
import {system,world} from '@minecraft/server';
import {CAVE_ROUTE,BRIDGE_ROUTE} from './past-guide-route.js';
import {PAST_ARRIVAL} from './past-arrival-policy.js';
import {createGuidePulse} from './past-guide-motion.js';
import {createPathLighting} from './past-path-lighting.js';

export const PAST_GUIDE={at:{x:245.5,y:63,z:-782.5},radius:1.8,holdTicks:20};
export const PAST_WIND={track:'warland.past.wind',volume:.38,durationSeconds:24,key:'warland:past_wind_v1'};

// Night vision normalizes very dark fog into a bright blue/white veil. Suspend
// only that effect in this dimension, keeping its expiry across reconnects.
export const PAST_VISION_KEY='warland:past_suspended_nv_v1';
export function reconcilePastVision(p,enabled,time){
 let saved=null;
 try{saved=JSON.parse(p.getDynamicProperty(PAST_VISION_KEY)??'null')}catch{}
 if(saved&&(!Number.isFinite(saved.until)||!Number.isFinite(saved.amplifier)))saved=null;
 const native=p.getEffect?.('night_vision');
 if((p.getComponent('minecraft:health')?.currentValue??20)<=0){
  if(saved)p.setDynamicProperty(PAST_VISION_KEY,undefined);
  return;
 }
 if(enabled){
  if(native){
   const next={until:native.duration<0?-1:time+native.duration,amplifier:native.amplifier};
   if(!saved||(saved.until!==-1&&(next.until===-1||next.until>saved.until)))p.setDynamicProperty(PAST_VISION_KEY,JSON.stringify(next));
   p.removeEffect('night_vision');
  }
 }else if(saved){
  const remaining=saved.until===-1?-1:Math.max(0,saved.until-time);
  if(remaining!==0&&(!native||(native.duration>=0&&(remaining===-1||native.duration<remaining)))){
   if(remaining===-1)p.runCommand(`effect @s night_vision infinite ${saved.amplifier} true`);
   else p.addEffect('night_vision',remaining,{amplifier:saved.amplifier,showParticles:false});
  }
  p.setDynamicProperty(PAST_VISION_KEY,undefined);
 }
}

// The intact set is above the ruined set during the film. X alone cannot
// distinguish those acts; use the actual camera state, including preloading.
export function stormActive(p,scene){
 return inPast(p)&&!normalPast(p)&&(!p.hasTag(PAST.filmTag)||!!scene?.playing&&scene.memory===false);
}
export function createPastWind(now=Date.now){
 const due=new Map();
 function stop(p){
  if(due.has(p.id)||p.getDynamicProperty(PAST_WIND.key)){
   p.runCommand('stopsound @s '+PAST_WIND.track);
   due.delete(p.id);p.setDynamicProperty(PAST_WIND.key,undefined);
  }
 }
 function update(p,enabled){
  if(p.isValid===false)return;
  if(!enabled||!inPast(p)||(p.getComponent('minecraft:health')?.currentValue??0)<=0){stop(p);return}
  if(due.has(p.id)&&now()<due.get(p.id))return;
  // Clear any stale persisted playback on reconnect, never restart other audio.
  if(!due.has(p.id))stop(p);
  p.playSound(PAST_WIND.track,{volume:PAST_WIND.volume,pitch:1});
  p.setDynamicProperty(PAST_WIND.key,true);due.set(p.id,now()+PAST_WIND.durationSeconds*1000);
 }
 return {update,stop,forget:id=>due.delete(id)};
}
export function createPastGuide(){
 const arrived=new Map(),pulse=createGuidePulse(),lamps=createPathLighting(()=>world.getDimension(PAST.dimension));
 const visible=p=>inPast(p)&&!normalPast(p)&&!p.hasTag(PAST.filmTag)&&!p.hasTag(PAST_ARRIVAL.tag)&&(p.getComponent('minecraft:health')?.currentValue??0)>0;
 const route=p=>needsBridge(p)?BRIDGE_ROUTE:CAVE_ROUTE;
 function ready(p,tick,eligible=true){
  const at=offsetPoint(PAST_GUIDE.at,normalPast(p)),v=p.location;
  const inside=eligible&&!normalPast(p)&&!needsBridge(p)&&inPast(p)&&!p.hasTag(PAST.filmTag)&&v.y>=at.y-.6&&v.y<=at.y+2.5&&Math.hypot(v.x-at.x,v.z-at.z)<=PAST_GUIDE.radius;
  if(!inside){arrived.delete(p.id);return false}
  if(!arrived.has(p.id)){arrived.set(p.id,tick);return false}
  if(tick-arrived.get(p.id)<PAST_GUIDE.holdTicks)return false;
  arrived.delete(p.id);return true;
 }
 function emit(p,tick=system.currentTick){
  if(!visible(p))return false;
  const unlocked=!needsBridge(p);
  pulse.emit(p,route(p),tick);
  if(!unlocked)return false;
  const at=offsetPoint(PAST_GUIDE.at,normalPast(p));
  // Individual emission excludes every film viewer, even when another player
  // explores the ruins concurrently. Old particles expire during film warmup.
  p.spawnParticle('warland:past_guide_beam',{...at,y:84});
  p.spawnParticle('warland:past_guide_halo',{...at,y:84});
  p.spawnParticle('warland:past_guide_core',{...at,y:at.y+1.8});
  p.spawnParticle('warland:past_guide_sparks',{...at,y:at.y+.2});
  return true;
 }
 return {ready,emit,updateLighting:players=>lamps.update(players.filter(visible).map(player=>({player,route:route(player)}))),forget:id=>{arrived.delete(id);pulse.forget(id);}};
}
