import {BRIDGE,needsBridge,bridgeVisible,bridgePoint,bridgeFrame,createBridgeLook} from './past-encounter.js';
import {world,system,Player,GameMode,HudVisibility,InputPermissionCategory,EasingType,CommandPermissionLevel,CustomCommandStatus} from '@minecraft/server';
import {ActionFormData} from '@minecraft/server-ui';
import {PAST,SHOTS,ACTOR_SHOT,ACTOR_START,ACTOR_VANISH,ACTOR_DESPAWN,pastAdmin,inPast,normalPast,offsetPoint,inPastBounds,shotAt,cameraAt,cameraAnchor,validReturn} from './past-policy.js';
import {createPastMusic,PAST_MUSIC} from './past-music.js';
import {escapeProbe,safeLanding} from './past-travel.js';
import {shoreProbe} from './past-shore.js';
import {PAST_INTRO,introFrame} from './past-intro-policy.js';
import {createPastLighting} from './past-lighting.js';
import {pastArrivalActive,stopPastArrival} from './past-arrival.js';
import {createPastWind,createPastGuide,stormActive,emitPastAsh,reconcilePastVision} from './past-environment.js';

const wait=t=>new Promise(r=>system.runTimeout(r,t)),v=a=>({x:a[0],y:a[1],z:a[2]});
const permissions=[InputPermissionCategory.Camera,InputPermissionCategory.Movement];
const busy=new Set(),lastSafe=new Map(),regions=new Set(),regionLoads=new Map();let film=null,actor=null,loaded=false;
const music=createPastMusic(),wind=createPastWind(),guide=createPastGuide(),lighting=createPastLighting(),travel=new Map();let travelCursor=0;
const bridgeLook=createBridgeLook();let idleBridge=false;
const firstKey='warland:first_journey_v1';
const dryGround=new Map(),dryPersistAt=new Map(),dryKey='warland:past_dry_ground_v1';
const filmMember=p=>film?.viewers.has(p.id);
const filmDuration=s=>s.intro?PAST_INTRO.duration:PAST.duration-ACTOR_START;
const filmTimeline=(s,t)=>s.intro?t:t+ACTOR_START;
const filmFrame=(s,t)=>s.bridge?bridgeFrame(t):s.intro?introFrame(t):cameraAt(filmTimeline(s,t));
let lobbyTransfer=null;
export function registerPastLobbyTransfer(handler){lobbyTransfer=handler}
export const pastMusicDebug=p=>music.debug(p);
export const pastArrivalMusic={begin:(p,reason)=>reason==='past'&&music.arrival(p),finish:(p,reason)=>music.finish(p,reason)};
const read=(p,k)=>{try{return JSON.parse(p.getDynamicProperty(k)??'null')}catch{return null}};
const heart=p=>world.getDynamicProperty('warland:heart_overlay_v1')===true||!!p.getDynamicProperty('warland:heart_death_v1');
// Authenticated gamertag only: display names and operator status do not grant WARLAND administration.
const explorationMode=(p,mode=p.getGameMode())=>pastAdmin(p.name)&&Object.values(GameMode).includes(mode)?mode:GameMode.Adventure;
const creativeEditor=p=>pastAdmin(p?.name)&&p.getGameMode()===GameMode.Creative&&!p.hasTag(PAST.filmTag)&&!pastArrivalActive(p)&&!heart(p);
const alive=p=>p.isValid&&(p.getComponent('minecraft:health')?.currentValue??0)>0;
const audit=(action,p,detail={})=>console.warn('[WARLAND_PAST] '+JSON.stringify({action,name:p?.name,tick:system.currentTick,...detail}));
const dimension=()=>world.getDimension(PAST.dimension);
function notice(p,text){try{p.sendMessage('§7'+text)}catch{}}
function fog(p,normal,cinematic=false){
 reconcilePastVision(p,inPast(p),world.getAbsoluteTime?.()??system.currentTick);
 for(const id of ['wl_past_ruins','wl_past_intact','wl_past_cinema'])try{p.runCommand('fog @s remove '+id)}catch{}
 const name=normal?'intact':cinematic?'cinema':'ruins';
 if(inPast(p))p.runCommand(`fog @s push warland:past_${name} wl_past_${name}`);
}
async function region(normal){
 const name='wl_past_'+(normal?'normal':'ruins'),d=dimension(),dx=normal?PAST.normalOffset:0;
 if(regionLoads.has(name))return regionLoads.get(name);
 const load=(async()=>{if(!regions.has(name)){
  try{d.runCommand('tickingarea remove '+name)}catch{}
  // Removal settles before recreating the same area name after reconnect.
  await wait(2);
  const result=d.runCommand(`tickingarea add ${208+dx} 40 -848 ${415+dx} 160 -737 ${name} true`);
  if(result.successCount!==1)throw Error('No se pudo reservar la carga del recuerdo.');
  regions.add(name);
 }
 for(let i=0;i<100;i++){
  try{if(d.getBlock({x:250+dx,y:61,z:-783})&&!d.getBlock({x:250+dx,y:61,z:-783}).isAir)return d}catch{}
  await wait(2);
 }
 throw Error('El terreno de El Pasado no está instalado o no termina de cargar.');})();
 regionLoads.set(name,load);
 try{return await load}finally{regionLoads.delete(name)}
}
function releaseRegions(){
 if(busy.size||regionLoads.size)return;
 const visitors=world.getAllPlayers().filter(inPast);
 for(const name of [...regions]){
  const normal=name==='wl_past_normal';
  if(visitors.some(p=>normalPast(p)===normal)||(!normal&&film))continue;
  try{dimension().runCommand('tickingarea remove '+name)}catch{}
  regions.delete(name);
 }
}
function canStart(p){return alive(p)&&!heart(p)&&!pastArrivalActive(p)&&!p.hasTag('warland_lobby_arrival')&&!p.hasTag('warland_lobby_cinematic')&&permissions.every(c=>p.inputPermissions.isPermissionCategoryEnabled(c));}
function saveOrigin(p){
 if(inPast(p))return;
 const s={dimension:p.dimension.id,location:{...p.location},rotation:p.getRotation(),mode:p.getGameMode()};
 if(!validReturn(s))throw Error('No se pudo guardar el punto de regreso.');
 p.setDynamicProperty(PAST.returnKey,JSON.stringify(s));
}
export async function enterPast(p,normal=false,skipArrival=false){
 if(busy.has(p.id)||!canStart(p))return false;
 if(normal&&!pastAdmin(p.name)){notice(p,'Ese recuerdo todavía no está disponible.');return false;}
 busy.add(p.id);
 // The spiral descent belongs to the lobby. Past visitors explore on foot.
 try{
  const d=await region(normal);if(!alive(p)||heart(p))return false;
  saveOrigin(p);p.camera.fade({fadeColor:{red:0,green:0,blue:0},fadeTime:{fadeInTime:.15,holdTime:.4,fadeOutTime:.6}});
  await wait(4);if(!alive(p)||heart(p))return false;
  p.teleport(offsetPoint(normal?PAST.entrance:PAST.spawn,normal),{dimension:d,rotation:{x:0,y:-90}});p.setGameMode(explorationMode(p));
  lastSafe.set(p.id,{...p.location});dryGround.delete(p.id);dryPersistAt.delete(p.id);p.setDynamicProperty(dryKey,undefined);travel.delete(p.id);fog(p,normal);music.update(p);
  wind.update(p,stormActive(p));guide.forget(p.id);
  notice(p,needsBridge(p)?'Sigue el camino entre las ruinas hasta el puente.':'Busca la luz blanca para volver al lobby.');audit('entered',p,{normal});return true;
 }catch(e){notice(p,String(e.message??e));audit('entry_error',p,{error:String(e)});return false}
 finally{busy.delete(p.id);releaseRegions()}
}
function restoreFilm(p,releaseCover=false){
 const saved=read(p,PAST.filmKey);if(!saved){p.removeTag(PAST.filmTag);return}
 for(const [category,enabled] of saved.permissions??[])if(permissions.includes(category)&&typeof enabled==='boolean')p.inputPermissions.setPermissionCategory(category,enabled);
 p.onScreenDisplay.setHudVisibility(HudVisibility.Reset);
 if(saved.hidden?.length)p.onScreenDisplay.setHudVisibility(HudVisibility.Hide,saved.hidden);
 for(const sound of [PAST.sound,PAST_INTRO.sound,'warland.past.colossus'])try{p.runCommand('stopsound @s '+sound)}catch{}
 if(!heart(p)){
  if(inPast(p)){p.setGameMode(explorationMode(p,saved.mode??read(p,PAST.returnKey)?.mode));p.teleport(saved.location??PAST.spawn,{rotation:saved.rotation??{x:0,y:-90}});fog(p,normalPast(p));music.update(p)}
  p.onScreenDisplay.setTitle('WL_PAST|OFF',{subtitle:' ',fadeInDuration:0,stayDuration:1,fadeOutDuration:0});
 }
 // Restore the body before releasing the free camera.
 p.camera.clear();try{p.camera.resetFov()}catch{}
 if(releaseCover&&!heart(p))p.camera.fade({fadeColor:{red:0,green:0,blue:0},fadeTime:{fadeInTime:0,holdTime:0,fadeOutTime:.3}});
 p.removeTag(PAST.filmTag);
 if(!heart(p))p.setDynamicProperty(PAST.filmKey,undefined);
}
function removeViewer(id){
 if(!film)return;
 film.viewers.delete(id);
 if(!film.viewers.size){film=null;lighting.clear();if(actor?.isValid)actor.remove();actor=null}
 else if(film.p.id===id)film.p=film.viewers.values().next().value.p;
}
export function stopPastFilm(p,reason='cancelled'){
 const savedFilm=read(p,PAST.filmKey),first=savedFilm?.firstEntry===true;
 if(savedFilm?.bridge)bridgeLook.forget(p.id);
 if(savedFilm?.bridge&&reason==='finished'){p.setDynamicProperty(BRIDGE.key,true);bridgeLook.forget(p.id);audit('bridge_completed',p);}
 const releaseCover=filmMember(p)&&!film.playing;removeViewer(p.id);restoreFilm(p,releaseCover);
 if(savedFilm?.replay&&reason==='finished'){
  // Only this player's explicit, completed preview re-arms the whole route.
  // Cancellation/errors leave existing checkpoints and other players intact.
  p.setDynamicProperty(BRIDGE.key,undefined);bridgeLook.forget(p.id);guide.forget(p.id);
  audit('journey_replayed',p);
 }
 if((first||savedFilm?.replay)&&reason==='finished'){
  p.setDynamicProperty(firstKey,'guide');
  notice(p,'Sigue el camino entre las ruinas hasta el puente.');
 }
 wind.update(p,stormActive(p));audit('cinema_stopped',p,{reason});releaseRegions();
}
function attachViewer(s,p,firstEntry){
 // Cover before mode, body or camera changes; release explicitly after warmup.
 p.camera.fade({fadeColor:{red:0,green:0,blue:0},fadeTime:{fadeInTime:0,holdTime:10,fadeOutTime:0}});
 const saved={firstEntry,replay:s.intro&&!firstEntry&&pastAdmin(p.name),bridge:!!s.bridge,mode:p.getGameMode(),location:{...p.location},rotation:p.getRotation(),hidden:p.onScreenDisplay.getHiddenHudElements(),permissions:permissions.map(c=>[c,p.inputPermissions.isPermissionCategoryEnabled(c)])};
 p.setDynamicProperty(PAST.filmKey,JSON.stringify(saved));p.addTag(PAST.filmTag);s.viewers.set(p.id,{p,firstEntry});
 wind.stop(p);guide.forget(p.id);
 permissions.forEach(c=>p.inputPermissions.setPermissionCategory(c,false));p.setGameMode(GameMode.Spectator);p.onScreenDisplay.setHudVisibility(HudVisibility.Hide);
 p.onScreenDisplay.setTitle('WL_PAST|FILM',{fadeInDuration:0,stayDuration:1600,fadeOutDuration:0});
 const first=filmFrame(s,0);p.teleport(cameraAnchor(first),{dimension:dimension()});fog(p,first.memory,true);
 p.camera.setCamera('warland:past_film',{location:v(first.position),facingLocation:v(first.target)});p.camera.setFov({fov:first.fov});

}
export async function exitPast(p,toLobby=false){
 if(pastArrivalActive(p))stopPastArrival(p,'exit');
 if(!alive(p)||heart(p)){notice(p,'Espera a que termine la reaparición.');return false}
 if(busy.has(p.id))return false;
 if(p.getDynamicProperty(PAST.filmKey))stopPastFilm(p);
 const s=read(p,PAST.returnKey);
 if(!toLobby&&!validReturn(s)){notice(p,'No hay un punto de regreso guardado.');return false}
 if(toLobby&&(!inPast(p)||typeof lobbyTransfer!=='function')){notice(p,'La llegada al lobby todavía no está disponible.');return false}
 busy.add(p.id);
 try{
  if(toLobby){
   music.hold(p);
   if(!await lobbyTransfer(p,validReturn(s)?s.mode:explorationMode(p),()=>alive(p)&&!heart(p)&&inPast(p))){music.resume(p);notice(p,'La llegada está ocupada o aún está cargando. Vuelve a cruzar la luz.');return false}
  }else{
   p.camera.fade({fadeColor:{red:0,green:0,blue:0},fadeTime:{fadeInTime:.15,holdTime:.3,fadeOutTime:.5}});await wait(4);
   if(!alive(p)||heart(p))return false;
   p.teleport(s.location,{dimension:world.getDimension(s.dimension),rotation:s.rotation});p.setGameMode(s.mode);
  }
  if(toLobby&&p.getDynamicProperty(firstKey)==='guide')p.setDynamicProperty(firstKey,'complete');
  p.setDynamicProperty(PAST.returnKey,undefined);lastSafe.delete(p.id);dryGround.delete(p.id);dryPersistAt.delete(p.id);p.setDynamicProperty(dryKey,undefined);travel.delete(p.id);guide.forget(p.id);wind.stop(p);if(!toLobby)music.stop(p);fog(p,false);audit('returned',p,{dimension:p.dimension.id,route:toLobby?'lobby':'origin'});return true;
 }catch(e){music.resume(p);notice(p,'No se pudo regresar todavía. Repite /warland:pasado_salir.');audit('return_error',p,{error:String(e)});return false}
 finally{busy.delete(p.id);releaseRegions()}
}
export async function startPastFilm(p,firstEntry=false,archive=false,bridge=false){
 // Only the internal first-entry coordinator can bypass the administrative preview.
 if(!pastAdmin(p.name)&&!(bridge&&needsBridge(p))&&!(firstEntry&&p.getDynamicProperty(firstKey)==='film')){notice(p,'La cinemática está en revisión por los administradores.');return false}
 if(archive&&!bridge&&!pastAdmin(p.name))return false;
 if(film?.playing||filmMember(p)){notice(p,'La escena está en curso. Espera a que termine.');return false}
 if(pastArrivalActive(p))stopPastArrival(p,'film');
 if(!canStart(p)||busy.has(p.id))return false;
 if(!inPast(p)||normalPast(p)){if(!await enterPast(p,false,true))return false}
 const d=await region(false);if(!canStart(p)||film?.playing)return false;
 if(film){if(!!film.bridge!==bridge||film.intro===archive)return false;attachViewer(film,p,firstEntry);return true}
 const s={p,bridge,intro:!archive,start:0,playing:false,index:-1,memory:!archive,fading:false,flashes:0,coverAt:Date.now()+5000,viewers:new Map()};film=s;
 try{
  attachViewer(s,p,firstEntry);
  if(bridge)for(const q of world.getAllPlayers())if(q.id!==p.id&&needsBridge(q)&&canStart(q)&&bridgeVisible(q))attachViewer(s,q,false);
  const first=filmFrame(s,0);
  // Load both acts before starting the shared clock. Joining viewers get the
  // entire film, never a mid-scene start or an independently animated Colossus.
  if(!bridge){for(const e of d.getEntities({type:PAST.actor}))e.remove();actor=null;}
  if(!s.intro){if(!actor?.isValid)actor=d.spawnEntity(PAST.actor,bridge?BRIDGE.at:PAST.actorAt);actor.setRotation({x:0,y:bridge?BRIDGE.yaw:180});actor.setProperty('warland:performance',false);actor.setProperty('warland:performance_time',0)}
  idleBridge=false;
  p.teleport(cameraAnchor(first),{dimension:d});await wait(bridge?1:s.intro?60:40);
  if(film!==s)return false;
  if(p.isValid&&filmMember(p))p.teleport(cameraAnchor(first),{dimension:d});await wait(bridge?1:s.intro?120:20);
  if(film!==s)return false;
  for(const shot of (bridge?[]:s.intro?SHOTS:[SHOTS[ACTOR_SHOT]]))for(const a of [shot.a,shot.b,shot.f])if(!d.getBlock(v(a.map((n,i)=>Math.floor(n+(shot.memory&&i===1?256:0))))))throw Error('Falta cargar una toma.');
  if(s.intro){if(!safeLanding(d,PAST_INTRO.spawn))throw Error('No hay suelo seco para aparecer.');actor=null}

  s.start=Date.now();s.playing=true;
  for(const {p:q}of s.viewers.values()){
   q.onScreenDisplay.setActionBar('');music.update(q);if(!s.intro)q.playSound('warland.past.colossus',{volume:PAST_MUSIC.volume,pitch:1});
   q.camera.fade({fadeColor:{red:0,green:0,blue:0},fadeTime:{fadeInTime:0,holdTime:0,fadeOutTime:.6}});
   audit('cinema_started',q,{duration:filmDuration(s),intro:s.intro,native:true,cohort:s.viewers.size});
  }
  return true;
 }catch(e){audit('cinema_error',s.p,{error:String(e)});for(const {p:q}of [...s.viewers.values()])if(q.isValid)stopPastFilm(q,'error');if(film===s&&!s.viewers.size)film=null;return false}
}
export const pastDebug=()=>({loaded,regions:[...regions],film:film&&{player:film.p.name,intro:film.intro,bridge:film.bridge,duration:filmDuration(film),flashes:film.flashes,viewers:[...film.viewers.values()].map(v=>v.p.name),revealed:[...film.viewers.values()].filter(v=>v.revealed).map(v=>v.p.name),presentation:'native',playing:film.playing,elapsed:film.playing?(Date.now()-film.start)/1000:0},visitors:world.getAllPlayers().filter(inPast).map(p=>({name:p.name,normal:normalPast(p),position:p.location,mode:p.getGameMode()}))});

// Visitors retain a protected adventure. Only authenticated admins in Creative
// can edit; film/arrival/death retain ownership and no inventory is rewritten.
for(const name of ['playerBreakBlock','playerPlaceBlock','playerInteractWithBlock','playerInteractWithEntity'])world.beforeEvents[name]?.subscribe(e=>{if(inPast(e.player)&&!creativeEditor(e.player))e.cancel=true});
world.beforeEvents.itemUse.subscribe(e=>{if(inPast(e.source)&&!creativeEditor(e.source))e.cancel=true});
world.beforeEvents.explosion.subscribe(e=>{if(e.dimension.id===PAST.dimension)e.cancel=true});
world.beforeEvents.entityHurt.subscribe(e=>{if(inPast(e.hurtEntity)||inPast(e.damageSource.damagingEntity))e.cancel=true});
// The historical containers have no loot. Keep picking up a player's own
// dropped items possible; visiting this museum must not trap their inventory.
world.afterEvents.entitySpawn.subscribe(({entity:e})=>{
 if(inPast(e)&&!['minecraft:player','minecraft:item','minecraft:xp_orb',PAST.actor].includes(e.typeId))system.run(()=>{if(e.isValid&&inPast(e))e.remove()});
});
world.afterEvents.playerSpawn.subscribe(({player:p})=>system.runTimeout(()=>{
 if(!p.isValid)return;
 if(p.getDynamicProperty(PAST.filmKey)&&!filmMember(p))restoreFilm(p);
 if(inPast(p)&&!filmMember(p)){region(normalPast(p)).catch(e=>audit('load_error',p,{error:String(e)}));fog(p,normalPast(p));if(!heart(p)&&!pastAdmin(p.name))p.setGameMode(GameMode.Adventure)}
},10));
world.afterEvents.playerDimensionChange.subscribe(({player:p})=>system.runTimeout(()=>{
 if(!p.isValid)return;
 if(!inPast(p)){if(filmMember(p))stopPastFilm(p,'dimension');wind.stop(p);guide.forget(p.id);music.update(p);fog(p,false);releaseRegions()}
},4));
world.afterEvents.playerLeave.subscribe(({playerId})=>{bridgeLook.forget(playerId);lastSafe.delete(playerId);dryGround.delete(playerId);dryPersistAt.delete(playerId);travel.delete(playerId);music.forget(playerId);wind.forget(playerId);guide.forget(playerId);busy.delete(playerId);removeViewer(playerId);releaseRegions()});
world.afterEvents.worldLoad.subscribe(()=>{loaded=true;try{dimension();audit('dimension_loaded',null)}catch(e){audit('dimension_error',null,{error:String(e)})}});
system.runInterval(()=>{
 if(!loaded)return;
 if(film){const s=film;
  for(const {p}of [...s.viewers.values()]){
   if(!alive(p)||!inPast(p)||heart(p)){if(p.isValid)stopPastFilm(p,'interrupted');else removeViewer(p.id)}
  }
  if(film!==s)return;
  if(!s.playing&&Date.now()>=s.coverAt){
   for(const {p}of s.viewers.values())p.camera.fade({fadeColor:{red:0,green:0,blue:0},fadeTime:{fadeInTime:0,holdTime:10,fadeOutTime:0}});
   s.coverAt=Date.now()+5000;
  }
  if(s.playing){const t=(Date.now()-s.start)/1000,timeline=filmTimeline(s,t);
   const duration=filmDuration(s);
   if(t>=duration){for(const {p}of [...s.viewers.values()])stopPastFilm(p,'finished');return}
   const c=filmFrame(s,t),index=s.intro&&t>=PAST_INTRO.glitchAt?3:shotAt(timeline).index,cut=index!==s.index,flash=c.memory!==s.memory;
   if(!s.intro)lighting.update(dimension(),timeline-ACTOR_START,s.bridge?bridgePoint:undefined);
   if(actor?.isValid)actor.setProperty('warland:performance_time',Math.max(0,Math.min(18.933333,timeline-ACTOR_START)));
   if(cut){s.index=index;if(index===ACTOR_SHOT&&actor?.isValid){
    actor.setProperty('warland:performance',true);
    // Start an explicit client clip after the actor has been replicated during warmup.
    // No conditional blend weight or custom client clock can leave it at frame zero.
    actor.playAnimation('animation.warland.pasado.performance_v2',{blendOutTime:0,controller:'warland_colossus_reel'});
    audit('actor_playback_started',s.p,{animation:'performance_v2'});
   }audit('cut',s.p,{index,time:t,intact:c.memory})}
   if(flash){s.memory=c.memory;s.flashes++;audit('memory',s.p,{visible:c.memory,time:t})}
   const nextTime=Math.min(t+.05,duration),next=filmFrame(s,nextTime);
   const nextIndex=s.intro&&nextTime>=PAST_INTRO.glitchAt?3:shotAt(filmTimeline(s,nextTime)).index;
   const revealCut=!!c.reveal!==!!s.revealed;s.revealed=!!c.reveal;
   // Interpolate only inside one shot. Never fly through the map on a cut.
   const smooth=!cut&&!flash&&!revealCut&&nextIndex===index&&next.memory===c.memory&&!!next.reveal===!!c.reveal;
   for(const viewer of [...s.viewers.values()])try{
    const p=viewer.p;
    if(s.intro&&t>=PAST_INTRO.glitchAt&&!viewer.glitchPlayed){
     viewer.glitchPlayed=true;
     if(t<PAST_INTRO.revealAt)p.playSound('warland.past.glitch',{volume:.65,pitch:1});
     audit('intro_glitch_sound',p,{time:t});
    }
    if(s.intro&&c.reveal&&!viewer.revealed){
     if(!safeLanding(p.dimension,PAST_INTRO.spawn))throw Error('La llegada necesita suelo seco.');
     p.teleport(PAST_INTRO.spawn,{rotation:PAST_INTRO.rotation});p.setGameMode(GameMode.Adventure);p.clearVelocity();
     const saved=read(p,PAST.filmKey);saved.location={...PAST_INTRO.spawn};saved.rotation={...PAST_INTRO.rotation};p.setDynamicProperty(PAST.filmKey,JSON.stringify(saved));
     dryGround.set(p.id,{...PAST_INTRO.spawn});p.setDynamicProperty(dryKey,JSON.stringify(PAST_INTRO.spawn));lastSafe.set(p.id,{...PAST_INTRO.spawn});viewer.revealed=true;
     p.playSound('ambient.weather.thunder',{volume:.85,pitch:.9});
     audit('intro_reveal',p,{at:PAST_INTRO.spawn,time:t});
    }
    if(cut)p.camera.setFov({fov:c.fov});
    if(flash){fog(p,c.memory,true);wind.update(p,stormActive(p,s))}
    if(!viewer.revealed&&(cut||flash||system.currentTick%4===0))p.teleport(cameraAnchor(c));
    p.camera.setCamera('warland:past_film',{location:v(smooth?next.position:c.position),facingLocation:v(smooth?next.target:c.target),...(smooth?{easeOptions:{easeTime:.05,easeType:EasingType.Linear}}:{})});
    if(!s.intro&&t>=duration-1&&!s.fading)p.camera.fade({fadeColor:{red:0,green:0,blue:0},fadeTime:{fadeInTime:1,holdTime:.1,fadeOutTime:.6}});
   }catch(e){audit('viewer_error',viewer.p,{error:String(e)});stopPastFilm(viewer.p,'error')}
   // Client visibility and departure particles share the animation clock. Keep
   // the hidden actor briefly so packet delivery cannot cut off its last pose.
   if(timeline>=ACTOR_DESPAWN&&actor?.isValid){actor.remove();actor=null}
   if(!s.intro&&t>=duration-1)s.fading=true;
  }
 }

},1);
system.runInterval(()=>{
 if(!loaded)return;
 const players=world.getAllPlayers(),probePlayer=players.length?players[travelCursor++%players.length]?.id:null;
 for(const p of players)try{
  reconcilePastVision(p,inPast(p),world.getAbsoluteTime?.()??system.currentTick);
  music.update(p);
  const storm=stormActive(p,filmMember(p)?film:null);wind.update(p,storm);
  if(!inPast(p)){
   if(!heart(p)&&alive(p)&&p.getDynamicProperty(PAST.filmKey)&&!filmMember(p))restoreFilm(p);
   const s=read(p,PAST.returnKey);
   if(s&&!busy.has(p.id)&&!heart(p)&&alive(p)){if(validReturn(s))p.setGameMode(s.mode);p.setDynamicProperty(PAST.returnKey,undefined)}
   continue;
  }
  if(!p.hasTag(PAST.filmTag)&&!pastArrivalActive(p)&&!heart(p)){
   if(p.getDynamicProperty(PAST.filmKey))restoreFilm(p);
   if(!pastAdmin(p.name)&&p.getGameMode()!==GameMode.Adventure)p.setGameMode(GameMode.Adventure);
   if(!creativeEditor(p)&&!inPastBounds(p.location))p.teleport(lastSafe.get(p.id)??offsetPoint(normalPast(p)?PAST.entrance:PAST.spawn,normalPast(p)));
   else if(!creativeEditor(p)&&p.id===probePlayer&&!busy.has(p.id)){
    const at=p.location,prev=travel.get(p.id),moved=!prev||Math.hypot(at.x-prev.x,at.z-prev.z)>1.5||Math.abs(at.y-prev.y)>.8;
    if(moved||!prev.checked){
     const check=escapeProbe(p.dimension,at,160);
     if(check.known&&!check.trapped)lastSafe.set(p.id,{...at});
     const recovered=check.trapped&&!moved&&prev.since+40<=system.currentTick&&unstuckPast(p,true);
     if(!recovered)travel.set(p.id,{...at,since:moved?system.currentTick:prev.since,checked:check.known&&!check.trapped});
    }
   }
  }
  if(!pastArrivalActive(p))guide.emit(p);
 }catch(e){audit('visitor_error',p,{error:String(e)})}

},20);
// Contact detection is per tick; environment particles remain at one Hz.
system.runInterval(()=>{
 if(!loaded)return;
 for(const p of world.getAllPlayers())try{
  if(guide.ready(p,system.currentTick,alive(p)&&!heart(p)&&!pastArrivalActive(p)&&!busy.has(p.id)))
   exitPast(p,true).catch(e=>audit('guide_return_error',p,{error:String(e)}));
 }catch(e){audit('guide_return_error',p,{error:String(e)})}
},1);
system.runInterval(()=>{
 if(loaded)guide.updateLighting(world.getAllPlayers(),!!actor?.isValid&&(idleBridge||!!film?.bridge));
},5);
// Keep exploring players on the shore without modifying this historical map.
// Film spectators and the lobby handoff retain their own camera/movement logic.
system.runInterval(()=>{
 if(!loaded)return;
 for(const p of world.getAllPlayers())try{
  if(!inPast(p)||!alive(p)||heart(p)||p.hasTag(PAST.filmTag)||pastArrivalActive(p)||busy.has(p.id)||creativeEditor(p))continue;
  const at=p.location,probe=shoreProbe(p.dimension,at);
  if(probe.water){
   const saved=dryGround.get(p.id)??read(p,dryKey),fallback=offsetPoint(normalPast(p)?PAST.entrance:PAST.spawn,normalPast(p));
   const target=saved&&inPastBounds(saved)&&Math.abs(saved.x-at.x)<128&&safeLanding(p.dimension,saved)?saved:fallback;
   if(safeLanding(p.dimension,target)){p.teleport(target);p.clearVelocity();lastSafe.set(p.id,{...target});travel.delete(p.id)}
  }else if(probe.dry&&p.isOnGround){
   dryGround.set(p.id,{...at});
   // Interval callbacks inherit the loaded world's tick phase; modulo 40
   // can otherwise never match an interval of 2 starting on an odd tick.
   if(system.currentTick>=(dryPersistAt.get(p.id)??0)){p.setDynamicProperty(dryKey,JSON.stringify(at));dryPersistAt.set(p.id,system.currentTick+40);}
  }
 }catch(e){audit('shore_error',p,{error:String(e)})}
},2);
// Four private bursts/second per eligible viewer: dense nearby ash and a light
// outer layer reaching 64 blocks. No terrain scans or forced distant chunks.
system.runInterval(()=>{
 if(!loaded)return;
 for(const p of world.getAllPlayers())try{
  const scene=filmMember(p)?film:null;
  if(!alive(p)||pastArrivalActive(p)||!stormActive(p,scene))continue;
  let at={...p.location,y:p.location.y+2};
  if(scene?.playing){const c=filmFrame(scene,(Date.now()-scene.start)/1000);if(c.memory)continue;at=v(c.position)}
  emitPastAsh(p,at,system.currentTick);
 }catch(e){audit('storm_error',p,{error:String(e)})}
},5);
export function unstuckPast(p,automatic=false){
 if(!inPast(p)||pastArrivalActive(p)||p.hasTag(PAST.filmTag)||busy.has(p.id)||heart(p)||!alive(p))return false;
 const previous=lastSafe.get(p.id),fallback=offsetPoint(PAST.entrance,normalPast(p)),target=automatic&&previous&&safeLanding(p.dimension,previous)?previous:fallback;
 // Manual recovery always reaches the entrance: a large sealed room may exceed
 // the bounded local search, so its last walking point is not a reliable exit.
 p.teleport(target);travel.delete(p.id);lastSafe.set(p.id,{...target});notice(p,automatic?'Has vuelto al último paso seguro.':'Has vuelto a la entrada del recuerdo.');audit('unstuck',p,{automatic,target});return true;
}
async function menu(p){
 const f=new ActionFormData().title('El Pasado').body('Un lugar que permanece en la memoria.').button('Recorrer las cenizas');
 const actions=[()=>enterPast(p,false)];
 if(pastAdmin(p.name)){f.button('Repetir introducción y recorrido');actions.push(()=>startPastFilm(p));f.button('Ver el Coloso');actions.push(()=>startPastFilm(p,false,true));f.button('Antes de la ceniza · vista previa');actions.push(()=>enterPast(p,true))}
 if(read(p,PAST.returnKey)){f.button('Volver');actions.push(()=>exitPast(p))}
 if(inPast(p)){f.button('Volver a la entrada');actions.push(()=>unstuckPast(p))}
 const r=await f.show(p);if(!r.canceled)await actions[r.selection]?.();
}
system.beforeEvents.startup.subscribe(({customCommandRegistry:r})=>{
 for(const [name,description,action] of [['pasado','Entrar al recuerdo de WARLAND I',p=>menu(p)],['pasado_cenizas','Recorrer las ruinas de WARLAND I',p=>enterPast(p,false)],['pasado_intacto','Vista previa administrativa de WARLAND I',p=>enterPast(p,true)],['pasado_salir','Volver desde El Pasado',p=>exitPast(p)],['pasado_desatascar','Volver a la entrada de El Pasado',p=>unstuckPast(p)],['cinematica','Ver la cinemática nativa de WARLAND I',p=>startPastFilm(p,false,true)],['cinematica_salir','Salir de la cinemática',p=>stopPastFilm(p)]]){
  r.registerCommand({name:'warland:'+name,description,permissionLevel:CommandPermissionLevel.Any,cheatsRequired:false},origin=>{
   const p=origin.sourceEntity;if(!(p instanceof Player))return {status:CustomCommandStatus.Failure,message:'Requiere un jugador.'};
   system.run(()=>Promise.resolve(action(p)).catch(e=>audit('command_error',p,{error:String(e)})));return {status:CustomCommandStatus.Success};
  });
 }
});

// One shared actor and a bounded sight test four times/second. A completed
// visitor keeps control; a newcomer can receive a later encounter. Never mark
// completion on cancellation, death or disconnect, and never unlock remotely.
system.runInterval(()=>{
 if(!loaded||film||busy.size||regionLoads.size)return;
 const pending=world.getAllPlayers().filter(p=>alive(p)&&needsBridge(p)&&!heart(p)&&!pastArrivalActive(p));
 try{
  if(!pending.length){if(idleBridge&&actor?.isValid)actor.remove();if(idleBridge)actor=null;idleBridge=false;return;}
  if(!actor?.isValid){
   const d=dimension();if(!d.getBlock(BRIDGE.at))return;
   for(const e of d.getEntities({type:PAST.actor}))e.remove();
   for(const p of pending)bridgeLook.forget(p.id);
   actor=d.spawnEntity(PAST.actor,BRIDGE.at);actor.setRotation({x:0,y:BRIDGE.yaw});
   actor.setProperty('warland:performance',false);actor.setProperty('warland:performance_time',0);idleBridge=true;
  }
  for(const p of pending){
   if(bridgeLook.ready(p,system.currentTick,canStart(p))){
    startPastFilm(p,false,true,true).catch(e=>audit('bridge_error',p,{error:String(e)}));break;
   }
  }
 }catch(e){audit('bridge_error',null,{error:String(e)})}
},5);
