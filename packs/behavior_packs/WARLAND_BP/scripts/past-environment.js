import {needsBridge} from './past-encounter.js';
import {PAST,inPast,normalPast,offsetPoint} from './past-policy.js';
import {system,world} from '@minecraft/server';
import {CAVE_ROUTE,BRIDGE_ROUTE} from './past-guide-route.js';
import {PAST_ARRIVAL} from './past-arrival-policy.js';
import {createPathLighting} from './past-path-lighting.js';

export const PAST_GUIDE={at:{x:245.5,y:63,z:-782.5},radius:.92,holdTicks:0};
export const PAST_WIND={track:'warland.past.wind',volume:.6,durationSeconds:24,key:'warland:past_wind_v1'};

// Night vision normalizes very dark fog into a bright blue/white veil. Suspend
// only that effect in this dimension, keeping its expiry across reconnects.
export const PAST_VISION_KEY='warland:past_suspended_nv_v1';
const daylightKey='warland:past_local_day_until';
export function reconcilePastVision(p,enabled,time,daylight=false){
 let saved=null;
 try{saved=JSON.parse(p.getDynamicProperty(PAST_VISION_KEY)??'null')}catch{}
 if(saved&&(!Number.isFinite(saved.until)||!Number.isFinite(saved.amplifier)))saved=null;
 let native=p.getEffect?.('night_vision');
 const lightUntil=Number(p.getDynamicProperty(daylightKey)??0);
 const ourLight=lightUntil>0&&native?.amplifier===0&&native.duration>=0&&Math.abs(native.duration-(lightUntil-time))<=12;
 if((p.getComponent('minecraft:health')?.currentValue??20)<=0){
  if(lightUntil)p.setDynamicProperty(daylightKey,undefined);
  if(saved)p.setDynamicProperty(PAST_VISION_KEY,undefined);
  return;
 }
 // Isolate daylight from concurrent visitors, saved potions and the server clock.
 if(ourLight&&enabled&&daylight&&native.duration>360)return;
 if(ourLight){p.removeEffect('night_vision');native=undefined}
 if(lightUntil)p.setDynamicProperty(daylightKey,undefined);
 if(enabled){
  if(native){
   const next={until:native.duration<0?-1:time+native.duration,amplifier:native.amplifier};
   if(!saved||(saved.until!==-1&&(next.until===-1||next.until>saved.until)))p.setDynamicProperty(PAST_VISION_KEY,JSON.stringify(next));
   p.removeEffect('night_vision');
  }
  if(daylight){
   p.addEffect('night_vision',1500,{amplifier:0,showParticles:false});
   p.setDynamicProperty(daylightKey,time+1500);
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
 const visible=scene?.playing||(scene?.bridge&&scene.opening);
 return inPast(p)&&!normalPast(p)&&(!p.hasTag(PAST.filmTag)||!!visible&&scene.memory===false);
}
// World-space particles sent only to this viewer. Other players never multiply
// the local density, and the fifth distant visitor no longer loses the storm.
export function emitPastAsh(p,at,tick){
 const above={...at,y:at.y+3};
 p.spawnParticle('warland:past_ash',above);
 p.spawnParticle('warland:past_ash_near',at);
 p.spawnParticle('warland:past_ash_far',above);
 if(tick%60<5)p.spawnParticle('warland:past_drift',{...at,y:Math.max(62.4,at.y-1.5)});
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
 const arrived=new Map(),lamps=createPathLighting(()=>world.getDimension(PAST.dimension));
 const visible=p=>inPast(p)&&!normalPast(p)&&!p.hasTag(PAST.filmTag)&&!p.hasTag(PAST_ARRIVAL.tag)&&(p.getComponent('minecraft:health')?.currentValue??0)>0;
 const route=p=>needsBridge(p)?BRIDGE_ROUTE:CAVE_ROUTE;
 function ready(p,tick,eligible=true){
  const at=offsetPoint(PAST_GUIDE.at,normalPast(p)),v=p.location;
  if(!eligible||normalPast(p)||!inPast(p)||p.hasTag(PAST.filmTag)||
     (needsBridge(p)&&p.getDynamicProperty('warland:first_journey_v1')!=='guide')){arrived.delete(p.id);return false}
  const previous=arrived.get(p.id);arrived.set(p.id,{...v,tick});
  let point=v;
  // Swept crossing catches sprint/jump across the visible core between ticks.
  // Do not interpret distant teleports or stale samples as a portal crossing.
  if(previous&&tick-previous.tick<=3&&Math.hypot(v.x-previous.x,v.y-previous.y,v.z-previous.z)<8){
   const dx=v.x-previous.x,dz=v.z-previous.z,n=dx*dx+dz*dz;
   const u=n?Math.max(0,Math.min(1,((at.x-previous.x)*dx+(at.z-previous.z)*dz)/n)):1;
   point={x:previous.x+dx*u,y:previous.y+(v.y-previous.y)*u,z:previous.z+dz*u};
  }
  return point.y>=at.y-1.1&&point.y<=at.y+3.5&&Math.hypot(point.x-at.x,point.z-at.z)<=PAST_GUIDE.radius;
 }
 function emit(p,tick=system.currentTick){
  if(!visible(p))return false;
  const unlocked=!needsBridge(p);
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
 return {ready,emit,updateLighting:(players,actorVisible=false)=>lamps.update(players.filter(visible).map(player=>({player,route:route(player)})),system.currentTick,actorVisible),forget:id=>arrived.delete(id)};
}
