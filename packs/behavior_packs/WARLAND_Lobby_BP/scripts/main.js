import './siren.js';
import {gateInView} from './lobby-gates.js';
import {previewArrival} from './past-return.js';
import {world,system,MolangVariableMap,Player,CommandPermissionLevel,CustomCommandStatus} from '@minecraft/server';
import {ActionFormData} from '@minecraft/server-ui';
import {lobbyConfig as cfg} from './lobby-config.js';
import {ARRIVED,insideLight,firstArrivalDecision,safeArrival} from './lobby-policy.js';
import {lightVariant,lightTints} from './lobby-timeline-policy.js';
import {beamDay,ensureTimelineLight,lightFrame} from './lobby-timeline-runtime.js';
import {clearArrivalSky,queueArrival,observeArrivalSpawn,arrivalActive,selectArrivalVariant} from './arrival-runtime.js';
const pending=new Map(),sneaking=new Map(),forms=new Set(),visits=new Set();let pulse=0;
const legacyAdmins=['danielgamersc','hatsudemiku'];
const visitArea='wl_lobby_admin_preview';
function endVisit(d,id){
 visits.delete(id);
 if(!visits.size)try{d.runCommand('tickingarea remove '+visitArea);}catch{}
}
const admin=p=>legacyAdmins.includes(p.name.toLowerCase())||typeof world.getDynamicProperty('warland:operator_'+p.id)==='string';
function audit(action,p,extra={}){console.warn('[WARLAND_LOBBY] '+JSON.stringify({action,gamertag:p?.name,displayName:p?.nameTag,at:new Date().toISOString(),dimension:p?.dimension.id,position:p?.location,...extra}));}
let firstJourney=null;
export function registerFirstJourney(handler){firstJourney=handler}
export function arrive(p,initialSpawn,joined=false){
 if(!p.isValid)return 'keep';
 if(initialSpawn&&firstJourney?.(p,joined))return 'journey';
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
  await new ActionFormData().title('WL * Regalos').body('Todavía no hay regalos disponibles.').button('Cerrar','textures/ui/bitacora/gift').show(p);
  return true;
 }catch{return false;}finally{forms.delete(p.id);}
}
system.beforeEvents.startup.subscribe(({customCommandRegistry:r})=>{
 for(const variant of ['reverse','drama']){
  for(const select of [false,true])r.registerCommand({name:'warland:llegada_'+(select?'usar_':'')+variant,description:select?'Elegir audio de llegada para el mundo':'Probar llegada '+variant,permissionLevel:CommandPermissionLevel.Any,cheatsRequired:false},o=>{
   const p=o.sourceEntity;if(!(p instanceof Player)||!admin(p))return{status:CustomCommandStatus.Failure,message:'Solo administradores.'};
   system.run(()=>{if(!p.isValid)return;if(select){selectArrivalVariant(variant);p.sendMessage('§aLlegada elegida: '+(variant==='drama'?'logo y Drama Riser.':'Reverse e impacto.'));}else previewArrival(p,variant).catch(e=>audit('preview_error',p,{error:String(e)}));});
   return{status:CustomCommandStatus.Success};
  });
 }
 for(const [name,description,action]of [
  ['llegada','Administradores: probar la llegada de luz en el lobby',p=>{if(!admin(p)){p.sendMessage('§cSolo administradores.');return;}previewArrival(p).catch(e=>audit('preview_error',p,{error:String(e)}));}],
  ['regalos','Consultar los regalos disponibles en la luz',p=>{if(!insideLight(p.location,p.dimension.id,cfg)){p.sendMessage('§eEntra en la luz de la Cuna para consultar los regalos.');return;}showGifts(p);}],
  ['lobby','Administradores: visitar la Cuna del Último Dios',p=>{
   if(!admin(p)){p.sendMessage('§cEsta visita de revisión es solo para administradores.');return;}
   const d=world.getDimension('overworld');
   // Admin inspection only. The ordinary return/travel mechanic remains undecided.
   const id=p.id;
   if(visits.has(id))return;
   if(!visits.size){
    try{d.runCommand('tickingarea remove '+visitArea);}catch{}
    try{d.runCommand(`tickingarea add circle ${cfg.spawn.x} ${cfg.spawn.y} ${cfg.spawn.z} 1 ${visitArea} true`);}catch{}
   }
   visits.add(id);
   system.runTimeout(()=>{try{if(p.isValid&&admin(p)&&safeArrival(d,cfg.spawn)){p.teleport(cfg.spawn,{dimension:d,rotation:{x:-5,y:180}});audit('admin_visit',p);}}finally{endVisit(d,id);}},30);
  }]
 ])r.registerCommand({name:'warland:'+name,description,permissionLevel:CommandPermissionLevel.Any,cheatsRequired:false},o=>{
  if(!(o.sourceEntity instanceof Player))return{status:CustomCommandStatus.Failure,message:'Requiere un jugador.'};
  system.run(()=>action(o.sourceEntity));return{status:CustomCommandStatus.Success};
 });
});
world.afterEvents.playerSpawn.subscribe(({player,initialSpawn})=>{observeArrivalSpawn(player,initialSpawn);system.run(()=>arrive(player,initialSpawn,initialSpawn));});
world.afterEvents.playerLeave.subscribe(({playerId})=>{pending.delete(playerId);sneaking.delete(playerId);forms.delete(playerId);});
world.afterEvents.worldLoad.subscribe(()=>system.run(()=>{
 const d=world.getDimension('overworld');
 if(!visits.size)try{d.runCommand('tickingarea remove '+visitArea);}catch{}
 for(const n of legacyAdmins)try{d.runCommand('tickingarea remove wl_lobby_visit_'+n);}catch{}
 console.warn('[WARLAND_LOBBY_READY] '+JSON.stringify({version:cfg.version,spawn:cfg.spawn,realGiftsConfigured:false}));
 for(const p of world.getAllPlayers()){observeArrivalSpawn(p,true);arrive(p,true);}
}));
export function beacon(p,inside,change){
 const at={x:cfg.spawn.x,y:cfg.spawn.y+3.8,z:cfg.spawn.z};
 if(change){
  const vars=new MolangVariableMap();
  vars.setFloat('variable.lobby_time',change.seconds);
  vars.setFloat('variable.lobby_alpha',inside ? .22 : .89);
  for(const [index,key] of ['r','g','b'].entries()){
   vars.setFloat('variable.lobby_before_'+key,lightTints[lightVariant(change.from)-1][index]);
   vars.setFloat('variable.lobby_after_'+key,lightTints[lightVariant(change.to)-1][index]);
  }
  p.spawnParticle('warland:lobby_light_shift',at,vars);
  return;
 }
 p.spawnParticle((inside?'warland:lobby_light_inner_d':'warland:lobby_light_d')+lightVariant(beamDay()),at);
}
system.runInterval(()=>{
 const emit=++pulse%4===0,change=lightFrame(emit);
 let skyChecked=false;
 for(const p of world.getAllPlayers()){
  if(emit&&!skyChecked&&p.dimension.id==='minecraft:overworld'&&Math.hypot(p.location.x-cfg.spawn.x,p.location.z-cfg.spawn.z)<=128){
   skyChecked=true;
   try{if(String(p.dimension.getWeather()).toLowerCase()!=='clear')clearArrivalSky(p.dimension)}catch{}
  }
  if(arrivalActive(p))continue;
  const inside=insideLight(p.location,p.dimension.id,cfg),was=sneaking.get(p.id)??false;
  if(inside&&p.isSneaking&&!was)showGifts(p);sneaking.set(p.id,p.isSneaking);
  if(!emit)continue;
  if(p.dimension.id==='minecraft:overworld'&&Math.hypot(p.location.x-cfg.spawn.x,p.location.z-cfg.spawn.z)<48){
   ensureTimelineLight();
   try{beacon(p,inside,change);}catch{}
  }
  if(!forms.has(p.id))try{
   const destination=gateInView(p);
   if(destination||inside)p.onScreenDisplay.setActionBar(destination?destination+(inside?' §8· §eAgáchate':''):'§eAgáchate');
  }catch{}
 }
},5);
