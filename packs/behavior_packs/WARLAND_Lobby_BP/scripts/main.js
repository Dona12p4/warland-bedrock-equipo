import {world,system,Player,CommandPermissionLevel,CustomCommandStatus} from '@minecraft/server';
import {ActionFormData} from '@minecraft/server-ui';
import {lobbyConfig as cfg} from './lobby-config.js';
import {ARRIVED,insideLight,firstArrivalDecision,safeArrival} from './lobby-policy.js';
import {currentDay,ensureTimelineLight} from './lobby-timeline-runtime.js';
import {queueArrival,observeArrivalSpawn,arrivalActive,selectArrivalVariant} from './arrival-runtime.js';
const pending=new Map(),sneaking=new Map(),forms=new Set(),visits=new Set();let pulse=0;
const admin=p=>['danielgamersc','hatsudemiku'].includes(p.name.toLowerCase());
function audit(action,p,extra={}){console.warn('[WARLAND_LOBBY] '+JSON.stringify({action,gamertag:p?.name,displayName:p?.nameTag,at:new Date().toISOString(),dimension:p?.dimension.id,position:p?.location,...extra}));}
let firstJourney=null;
export function registerFirstJourney(handler){firstJourney=handler}
export function arrive(p,initialSpawn){
 if(initialSpawn&&firstJourney?.(p))return 'journey';
 const choice=firstArrivalDecision(p,initialSpawn,{...cfg,freshStart:world.getDynamicProperty('warland:beta_fresh_start_v1')===true});
 if(choice==='keep')return choice;
 if(choice==='existing'){p.setDynamicProperty(ARRIVED,true);return choice;}
 if(pending.has(p.id))return 'pending';
 const token={attempts:0};pending.set(p.id,token);
 const attempt=()=>{
  if(!p.isValid||pending.get(p.id)!==token){pending.delete(p.id);return;}
  const d=world.getDimension('overworld');
  if(safeArrival(d,cfg.spawn)){
   try{p.teleport(cfg.spawn,{dimension:d,rotation:{x:-5,y:180}});p.setDynamicProperty(ARRIVED,true);queueArrival(p,'first');audit('first_arrival',p);pending.delete(p.id);return;}
   catch(e){if(token.attempts>=10)audit('first_arrival_deferred',p,{reason:String(e)});}
  }
  if(++token.attempts<=10)system.runTimeout(attempt,10);else{pending.delete(p.id);audit('first_arrival_deferred',p,{reason:'Spawn floor not loaded or no longer safe'});}
 };
 system.runTimeout(attempt,5);return choice;
}
export async function showGifts(p){
 if(!p.isValid||arrivalActive(p)||!insideLight(p.location,p.dimension.id,cfg)||forms.has(p.id))return false;
 forms.add(p.id);
 try{
  // A real catalog has not been chosen. Never grant the viewer's demonstration gift.
  await new ActionFormData().title('Regalos de Dios').body('EstÃ¡s dentro de la luz.\n\nTodavÃ­a no hay regalos disponibles. Vuelve a este lugar para recibirlos cuando lleguen.').button('Volver').show(p);
  return true;
 }catch{return false;}finally{forms.delete(p.id);}
}
system.beforeEvents.startup.subscribe(({customCommandRegistry:r})=>{
 for(const variant of ['reverse','drama']){
  for(const select of [false,true])r.registerCommand({name:'warland:llegada_'+(select?'usar_':'')+variant,description:select?'Elegir audio de llegada para el mundo':'Probar llegada '+variant,permissionLevel:CommandPermissionLevel.Any,cheatsRequired:false},o=>{
   const p=o.sourceEntity;if(!(p instanceof Player)||!admin(p))return{status:CustomCommandStatus.Failure,message:'Solo administradores.'};
   system.run(()=>{if(!p.isValid)return;if(select){selectArrivalVariant(variant);p.sendMessage('§aLlegada elegida: '+(variant==='drama'?'logo breve y Drama Riser.':'Reverse e impacto.'));}else if(insideLight(p.location,p.dimension.id,cfg))queueArrival(p,'preview',variant);else p.sendMessage('§eEntra en la luz del lobby para probar esta llegada.');});
   return{status:CustomCommandStatus.Success};
  });
 }
 for(const [name,description,action]of [
  ['llegada','Administradores: probar la llegada de luz en el lobby',p=>{if(!admin(p)){p.sendMessage('Â§cSolo administradores.');return;}if(!insideLight(p.location,p.dimension.id,cfg)){p.sendMessage('Â§eEntra en la luz de la Cuna para probar la llegada.');return;}queueArrival(p,'preview');}],
  ['regalos','Recibir los regalos de Dios dentro de la luz',p=>{if(!insideLight(p.location,p.dimension.id,cfg)){p.sendMessage('Â§eEntra en la luz de la Cuna para consultar los regalos.');return;}showGifts(p);}],
  ['lobby','Administradores: visitar la Cuna del Ãšltimo Dios',p=>{
   if(!admin(p)){p.sendMessage('Â§cEsta visita de revisiÃ³n es solo para administradores.');return;}
   const d=world.getDimension('overworld');
   // Admin inspection only. The ordinary return/travel mechanic remains undecided.
   if(visits.has(p.id))return;visits.add(p.id);
   const name='wl_lobby_visit_'+p.name.toLowerCase();try{d.runCommand(`tickingarea add circle ${cfg.spawn.x} ${cfg.spawn.y} ${cfg.spawn.z} 1 ${name} true`);}catch{}
   system.runTimeout(()=>{try{if(p.isValid&&safeArrival(d,cfg.spawn)){p.teleport(cfg.spawn,{dimension:d,rotation:{x:-5,y:180}});audit('admin_visit',p);}}finally{visits.delete(p.id);try{d.runCommand('tickingarea remove '+name);}catch{}}},30);
  }]
 ])r.registerCommand({name:'warland:'+name,description,permissionLevel:CommandPermissionLevel.Any,cheatsRequired:false},o=>{
  if(!(o.sourceEntity instanceof Player))return{status:CustomCommandStatus.Failure,message:'Requiere un jugador.'};
  system.run(()=>action(o.sourceEntity));return{status:CustomCommandStatus.Success};
 });
});
world.afterEvents.playerSpawn.subscribe(({player,initialSpawn})=>{observeArrivalSpawn(player,initialSpawn);system.run(()=>arrive(player,initialSpawn));});
world.afterEvents.playerLeave.subscribe(({playerId})=>{pending.delete(playerId);sneaking.delete(playerId);forms.delete(playerId);});
world.afterEvents.worldLoad.subscribe(()=>system.run(()=>{
 const d=world.getDimension('overworld');for(const n of ['danielgamersc','hatsudemiku'])try{d.runCommand('tickingarea remove wl_lobby_visit_'+n);}catch{}
 console.warn('[WARLAND_LOBBY_READY] '+JSON.stringify({version:cfg.version,spawn:cfg.spawn,realGiftsConfigured:false}));
 for(const p of world.getAllPlayers()){observeArrivalSpawn(p,true);arrive(p,true);}
}));
system.runInterval(()=>{
 const emit=++pulse%4===0;
 for(const p of world.getAllPlayers()){
  if(arrivalActive(p))continue;
  const inside=insideLight(p.location,p.dimension.id,cfg),was=sneaking.get(p.id)??false;
  if(inside&&p.isSneaking&&!was)showGifts(p);sneaking.set(p.id,p.isSneaking);
  if(!emit)continue;
  if(p.dimension.id==='minecraft:overworld'&&Math.hypot(p.location.x-cfg.spawn.x,p.location.z-cfg.spawn.z)<48){
   ensureTimelineLight();
   try{p.spawnParticle((inside?'warland:lobby_light_inner_d':'warland:lobby_light_d')+currentDay(),{x:cfg.spawn.x,y:cfg.spawn.y+3.8,z:cfg.spawn.z});}catch{}
  }
  if(inside&&!forms.has(p.id))try{p.onScreenDisplay.setActionBar('Â§eAgÃ¡chate Â§7Â· Â§fRegalos de Dios');}catch{}
 }
},5);
