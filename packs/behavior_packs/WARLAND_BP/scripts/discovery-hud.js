import {inHudFilm,badgeSlot,planBadge,freeBadge,phaseSlot,roomPanels} from './hud-timing.js';
import {world,system} from '@minecraft/server';
import {combatVisualActive} from './java-combat-visuals.js';

// This ledger records delivery, separately from old, silent Safari sightings.
// A returning player gets a badge on the next encounter, never a login flood.
const medals='warland:discovery_medals_1',prefix='WL_BADGE|';
const pending=new Map(),previews=new Map(),switches=new Map();
const resumeKey='warland:discovery_resume_v1';
const MIN_REPLAY=10;
function pause(job,now){
 if(!job.current||job.remaining!==undefined||now>=job.until)return;
 const remaining=job.until-now;
 job.remaining=remaining>=MIN_REPLAY?remaining:0;
 freeBadge(job.p.id);
 if(job.remaining&&!job.preview){
  // One interrupted receipt, not a second reward. A spectator preview
  // is never persisted. Avoid writes on every hidden tick.
  job.p.setDynamicProperty(resumeKey,JSON.stringify([job.current,job.label,job.remaining]));
 }
}
export function switchDiscoveryDimension(p){
 const now=system.currentTick;
 switches.set(p.id,now+5);
 const job=pending.get(p.id);
 if(job)pause(job,now);
}
export function resumeDiscovery(p){
 const raw=p.getDynamicProperty(resumeKey);
 if(!raw||pending.get(p.id)?.current)return;
 let value;
 try{value=JSON.parse(raw)}catch{}
 const [id,label,left]=Array.isArray(value)?value:[];
 if(typeof id!=='string'||typeof label!=='string'||!label||label.length>80||
    !Number.isInteger(left)||left<MIN_REPLAY||left>76||!displayed(p).has(receipt(id))){
  p.setDynamicProperty(resumeKey,undefined);return;
 }
 const queue=pending.get(p.id)?.queue??new Map();
 queue.delete(id);
 pending.set(p.id,{p,current:id,label,remaining:left,until:0,queue,preview:false});
 switches.set(p.id,system.currentTick+5);
}
// Redeliver just the repaired Impostor portrait once, including for a previously blank medal.
const receipt=id=>id==='warland:impostor'?'warland:impostor@portrait2':id;
const displayed=p=>new Set((p.getDynamicProperty(medals)||'').split('|').filter(Boolean));
export function enqueueDiscovery(p,id,name,preview=false){
 if(!name||!p?.isValid||displayed(p).has(receipt(id))||(preview&&previews.get(p.id)?.has(id)))return;
 let job=pending.get(p.id);
 if(!job){job={p,queue:new Map(),until:0};pending.set(p.id,job)}
 if(!job.queue.has(id)||!preview)job.queue.set(id,{name,preview});
}
export function discoveryStatus(id){
 const job=pending.get(id);
 return job&&{current:job.current,waiting:[...job.queue.keys()],until:job.until};
}
export function leaveDiscovery(id){freeBadge(id);switches.delete(id);pending.delete(id);previews.delete(id)}
function packet(p,text){
 p.onScreenDisplay.setTitle(prefix+text,{fadeInDuration:0,stayDuration:10,fadeOutDuration:0});
}
export function updateDiscoveries(){
 if(!pending.size)return;
 const now=system.currentTick,heart=world.getDynamicProperty('warland:heart_overlay_v1')===true;
 for(const [key,job] of pending){
  const {p,queue}=job;
  try{
   if(!p.isValid){leaveDiscovery(key);continue}
   if(!job.current&&now<job.until)continue;
   const ready=switches.get(key);
   if(ready!==undefined&&now>=ready)switches.delete(key);
   const hidden=heart||inHudFilm(p)||phaseSlot(key,now)||roomPanels.has(key)||now<ready||
      p.getDynamicProperty('warland:devour_recovery')||
      p.getDynamicProperty('warland:heart_death_v1')||(p.getComponent('minecraft:health')?.currentValue??0)<=0;
   if(hidden){
    // The death overlay is global. Other interruptions affect just this
    // viewer. Keep the same badge and the amount of visible time it lost.
    // A combat extension may end during the two ticks just before the
    // deferred phase. Its old reservation must not consume that retry.
    if(job.current&&now>=job.until&&phaseSlot(key,now))freeBadge(key);
    pause(job,now);
    continue;
   }
   if(job.remaining===0){
    // Do not flash a nearly expired card after a long interruption.
    job.remaining=undefined;job.until=now;
   }
   if(job.remaining!==undefined){
    if(combatVisualActive(key))continue;
    // The client may have rebuilt its HUD. Restore the picture once,
    // without firing the sound or recording a second discovery.
    packet(p,job.label);
    job.until=now+job.remaining;
    if(!job.preview)p.setDynamicProperty(resumeKey,undefined);
    job.remaining=undefined;
    planBadge(key,now,job.until);
    continue;
   }
   if(now<job.until||(!job.current&&combatVisualActive(key)))continue;
   if(job.current){
    // The deadline is reserved when a card opens, independent of tick parity.
    // Re-arm it if a film or recovery outlasted the original window.
    if(combatVisualActive(key)&&!badgeSlot(key,now)){job.until=now+2;planBadge(key,now,job.until);continue}
    packet(p,'OFF');
    planBadge(key,now,now);
    job.current=undefined;job.label=undefined;
    if(!queue.size)pending.delete(key);
    else job.until=now+6;
    continue;
   }
   const [id,{name,preview}]=queue.entries().next().value;
   packet(p,name);
   if(preview){
    if(!previews.has(key))previews.set(key,new Set());
    previews.get(key).add(id);
   }else{
    const saved=displayed(p);saved.add(id);saved.add(receipt(id));
    p.setDynamicProperty(medals,[...saved].join('|'));
   }
   queue.delete(id);
   job.current=id;job.label=name;job.preview=preview;job.until=now+76;planBadge(key,now,job.until);
   try{p.playSound('random.levelup',{volume:.52,pitch:1.16})}catch{}
  }catch{/* Keep an unsent badge through short dimension or spawn transitions. */}
 }
}
