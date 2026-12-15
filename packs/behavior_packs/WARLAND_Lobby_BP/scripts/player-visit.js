import {world,system} from '@minecraft/server';
import {lobbyConfig as cfg} from './lobby-config.js';
import {safeArrival} from './lobby-policy.js';
import {arrivalActive} from './arrival-runtime.js';

// A single temporary ticket for all visitors, regardless of their distance.
const area='wl_book_lobby', queue=new Map();
let task,releaseTimer,ownsArea=false;
const CHARGE=200;
const moved=(origin,at)=>Math.hypot(at.x-origin.x,at.y-origin.y,at.z-origin.z)>.08;
function cue(p,text){try{p.onScreenDisplay.setActionBar(text)}catch{}}
function pulse(p,job,tick){
 const elapsed=tick-job.start;
 if(elapsed%20===0)cue(p,'§f'+Math.ceil((CHARGE-elapsed)/20));
 if(tick<job.nextWave)return;
 job.nextWave=tick+(elapsed<75?14:elapsed<140?9:elapsed<180?6:4);
 const at={...job.origin,y:job.origin.y+.075};
 // Both short emitters fade by themselves. No effect, player lock or global fog.
 try{p.dimension.spawnParticle('warland:lobby_return_wave',at);
     p.dimension.spawnParticle('warland:lobby_return_motes',at);}catch{}
}
function eligible(p,admin){
 return p.isValid && (admin(p)||['minecraft:overworld','minecraft:nether','warland:el_pasado'].includes(p.dimension.id))
  && !['film','guide'].includes(p.getDynamicProperty('warland:first_journey_v1'))
  && !p.getDynamicProperty('warland:heart_death_v1')&&!p.getDynamicProperty('warland:claw_controls_v1')
  && (p.getComponent('minecraft:health')?.currentValue??0)>0 && !arrivalActive(p)
  && !['warland_heart_spectator','warland_lobby_cinematic','warland_past_film','warland_past_arrival'].some(tag=>p.hasTag(tag))
  && !p.getDynamicProperty('warland:devour_recovery') && !p.getDynamicProperty('warland:first_journey_wait_v1');
}
function release(){
 if(queue.size||task===undefined)return;
 system.clearRun(task);task=undefined;
 if(ownsArea)releaseTimer=system.runTimeout(()=>{
  releaseTimer=undefined;
  if(queue.size)return;
  if(ownsArea){try{world.getDimension('overworld').runCommand('tickingarea remove '+area)}catch{}ownsArea=false;}
 },40);
}
function processQueue(){
 const d=world.getDimension('overworld'),tick=system.currentTick;
 let ready;
 for(const [id,job] of queue){
  const {p,until}=job;
  try{
   if(!eligible(p,job.admin)||p.dimension.id!==job.source){queue.delete(id);continue;}
   if(moved(job.origin,p.location)){
    queue.delete(id);cue(p,'§7Viaje cancelado al moverte.');continue;
   }
   if(tick<job.start+CHARGE){pulse(p,job,tick);continue;}
   ready??=safeArrival(d,cfg.spawn);
   if(ready){
    p.teleport(cfg.spawn,{dimension:d,rotation:{x:-5,y:180}});
    queue.delete(id);cue(p,' ');
   }else if(tick>=until){queue.delete(id);p.sendMessage('§7Lobby no disponible.');}
  }catch{queue.delete(id);if(p.isValid)p.sendMessage('§7No se pudo viajar.');}
 }
 release();
}
export function visitLobby(p,admin=()=>false){
 if(p.isValid&&!admin(p)&&p.dimension.id==='minecraft:the_end')throw Error('Busca la grieta para salir del Umbral.');
 if(!eligible(p,admin))throw Error('Viaje no disponible aquí.');
 if(queue.has(p.id))return;
 const d=world.getDimension('overworld'),at=cfg.spawn;
 if(releaseTimer!==undefined){system.clearRun(releaseTimer);releaseTimer=undefined;}
 if(!ownsArea&&!queue.size&&!safeArrival(d,at)){
  try{ownsArea=d.runCommand('tickingarea add circle '+at.x+' '+at.y+' '+at.z+' 1 '+area+' true').successCount>0;}catch{}
 }
 const start=system.currentTick;
 const job={p,admin,source:p.dimension.id,origin:{...p.location},start,until:start+CHARGE+120,nextWave:start};
 queue.set(p.id,job);
 pulse(p,job,start);
 task??=system.runInterval(processQueue,1);
}
world.afterEvents.worldLoad.subscribe(()=>{try{world.getDimension('overworld').runCommand('tickingarea remove '+area)}catch{}});
world.afterEvents.playerLeave.subscribe(({playerId})=>{queue.delete(playerId);release()});
world.afterEvents.playerDimensionChange.subscribe(({player})=>{
 if(queue.has(player.id)){queue.delete(player.id);release()}
});
world.afterEvents.entityDie.subscribe(e=>{if(queue.size&&e.deadEntity.typeId==='minecraft:player'){queue.delete(e.deadEntity.id);release()}});
