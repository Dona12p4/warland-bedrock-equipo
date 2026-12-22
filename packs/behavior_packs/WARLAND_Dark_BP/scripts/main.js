import './fundidor.js';
import {installGuardians} from './guardianes.js';
import {caveTrails,spectatorSupport} from './cave-trails.js';
import {caveHabitats} from './umbral-caverns.js';
import {installUnderground} from './cave-life.js';
import {umbralMusic,setUmbralMusicLoading} from './umbral-music.js';
import {routeNotice} from './route-notice.js';
import './umbral-building-rules.js';
import {echoFogTransitioning} from './umbral-clear-sight.js';
import {CLEAR_POTION,BASIC_POTION,remainingClearSight,remainingBasicSight,clarityLevel} from './umbral-clear-sight.js';
import {generationFogFor} from './umbral-generation-visibility.js';
import './umbral-chorus-cleanup.js';
import './umbral-wardens.js';
import './umbral-native-end-cleanup.js';
import {installCompass} from './umbral-compass.js';
import {installDecay} from './umbral-decay.js';
import {prepareRiftArrival} from './umbral-rift-route.js';
import {installRift} from './umbral-rift.js';
import {returnToSpawn} from './umbral-rift-return.js';
import {habitatForSpawn,chooseResidentMob} from './umbral-habitat-population.js';
import {createPopulationCadence} from './umbral-population-cadence.js';
import './shriekers.js';
import {world,system,ItemStack,ItemTypes,CommandPermissionLevel,CustomCommandStatus} from '@minecraft/server';
import {ActionFormData} from '@minecraft/server-ui';
import {cfg} from './void-config.js';
import {setTerrainArrivalGuard,caverns,biomeAt,terrainAt,surfaceAt,generatedBiomeAt,naturalGround,prepareSilentBiome,prepareBiome,prepareCavern,isGenerated,prepareArrival,requestAround} from './terrain.js';
import {installDevour} from './devour.js';
import {POTION} from './atmosphere.js';
import {remainingVision,reconcileNightVision,drinkUmbralVision,clearUmbralVision} from './vision.js';
import './habitat-atmosphere.js';
export const inUmbral=e=>e.dimension.id==='minecraft:the_end';
const mobs=['warland:shadow_boss_prototype','warland:thermal_creeper_prototype','warland:palpador_prototype','warland:rastreador_prototype','warland:apagavelas_prototype','warland:garganta_abierta_prototype',"warland:ghost_creeper","warland:magma_creeper","warland:sculk_creeper"];
export const residentForBiome=id=>cfg.biomes.catalog.find(b=>b.id===(id==='forest'?'roots':id))?.mob??mobs[1];
export function chooseHabitatMob(id,existing,players=1,random=Math.random){return chooseResidentMob(cfg,mobs,id,existing,players,random);}

const FOG='warland_dark_zone',RETURN='warland:dark_return',fog=new Map();let ready=null;
const arriving=new Map(),distantNatural=new Map();
setUmbralMusicLoading(p=>arriving.has(p.id));
const deathSpectator=p=>p.hasTag('warland_heart_spectator')||String(p.getGameMode()).toLowerCase()==='spectator';
setTerrainArrivalGuard(p=>arriving.has(p.id)&&!deathSpectator(p));
function protectArrival(p){
 if(deathSpectator(p)||arriving.has(p.id))return;
 arriving.set(p.id,p);
 ensureRealm().then(pos=>{if(p.isValid&&inUmbral(p)&&!deathSpectator(p))p.teleport(pos);arriving.delete(p.id);}).catch(e=>{arriving.delete(p.id);console.warn('[UMBRAL] Llegada: '+e);});
}
world.beforeEvents.entityHurt.subscribe(e=>{if(arriving.has(e.hurtEntity.id))e.cancel=true;});
system.runInterval(()=>{for(const [id,p]of arriving){if(!p.isValid||!inUmbral(p)||deathSpectator(p)){arriving.delete(id);continue;}p.teleport({x:cfg.arrival.x,y:53,z:cfg.arrival.z});}},1);
const admin=p=>cfg.admins.some(n=>n.toLowerCase()===p.name.toLowerCase())||typeof world.getDynamicProperty('warland:operator_'+p.id)==='string';
// Share work only while in progress. A previous visit does not keep the
// destination loaded or guarantee that the next landing is still clear.
export function ensureRealm(){
 if(!ready)ready=prepareArrival(prepareRiftArrival).finally(()=>{ready=null;});
 return ready;
}
function clearFog(p){try{p.runCommand(`fog @s remove ${FOG}`);}catch{}fog.delete(p.id);}
function applyGenerationFog(p){if(!inUmbral(p)){if(fog.has(p.id))clearFog(p);return;}const mode=generationFogFor(p);if(fog.get(p.id)!==mode){clearFog(p);p.runCommand(`fog @s push warland:dark_${mode} ${FOG}`);fog.set(p.id,mode);}}
export async function enter(p,returnPoint,stillValid=()=>true){
 const alreadyHere=inUmbral(p);
 const arrival=await ensureRealm();if(!p.isValid||!stillValid())return false;
 const back=returnPoint??{dimension:p.dimension.id,location:p.location,rotation:p.getRotation()};
 if(!alreadyHere)p.setDynamicProperty(RETURN,JSON.stringify(back));p.teleport(arrival,{dimension:world.getDimension('the_end'),rotation:{x:0,y:0}});
 applyGenerationFog(p);routeNotice(p,'Consulta la brújula. Materiales del Umbral: permanentes. Otros bloques: 15 s.');return true;
}
export async function leave(p){
 const ok=await returnToSpawn(p);
 if(ok){clearFog(p);reconcileNightVision(p);p.setDynamicProperty(RETURN,undefined);}
 return ok;
}

export function forbidden(e){
 if(!inUmbral(e)||e.typeId==='minecraft:player'||e.typeId==='minecraft:warden'||e.typeId.startsWith('warland:'))return false;
 return !!e.getComponent('minecraft:health')||['minecraft:ender_crystal','minecraft:dragon_fireball','minecraft:shulker_bullet'].includes(e.typeId);
}
export function suppressVanilla(entities=world.getDimension('the_end').getEntities()){for(const e of entities)try{if(forbidden(e))e.remove();}catch{}}
world.afterEvents.entitySpawn.subscribe(({entity})=>{try{if(forbidden(entity))entity.remove();}catch{}});
const distanceTo=(e,p)=>Math.hypot(e.location.x-p.location.x,e.location.y-p.location.y,e.location.z-p.location.z);
// A pack left on another storey or far behind a runner is not an encounter.
const sameArea=(a,b,radius)=>Math.abs(a.location.y-b.location.y)<=10&&distanceTo(a,b)<=radius;
export function nearbyPopulation(players,entities=world.getDimension('the_end').getEntities()){
 return entities.filter(e=>e.isValid!==false&&mobs.includes(e.typeId)&&players.some(p=>sameArea(e,p,cfg.population.activeRadius)));
}
// Older builds selected these three from the End pool. Keep manual and named mobs.
const retiredResidents=new Set(['warland:ender_creeper','warland:mummy_creeper','warland:skeleton_creeper']);
export function retireDistantNatural(players,tick,entities=world.getDimension('the_end').getEntities()){
 const present=players.filter(inUmbral),d=world.getDimension('the_end'),seen=new Set();let removed=0;
 for(const e of entities)if(e.isValid&&e.hasTag('wl_umbral_natural')){
  if(retiredResidents.has(e.typeId)&&inUmbral(e)&&!e.nameTag){e.remove();removed++;continue;}
  if(!mobs.includes(e.typeId))continue;
  seen.add(e.id);
  if(e.nameTag||present.some(p=>distanceTo(e,p)<=cfg.population.despawnDistance)){distantNatural.delete(e.id);continue;}
  if(!distantNatural.has(e.id))distantNatural.set(e.id,tick);
  else if(tick-distantNatural.get(e.id)>=cfg.population.despawnDelayTicks){e.remove();distantNatural.delete(e.id);removed++;}
 }
 for(const id of distantNatural.keys())if(!seen.has(id))distantNatural.delete(id);return removed;
}
const trail=caveTrails(caverns,isGenerated,spectatorSupport(world,system));
const guardians=installGuardians({caverns,isGenerated});
const caveUpdate=installUnderground({caverns,isGenerated});
const populationClocks=new Map();
let nextAnchor=0;
function encounterFloor(x,z,y,cx,cz){
 // Caverns are carved below surfaceAt. Resolve the actual room we are walking in.
 const site=caverns.saved(cx,cz);
 const room=site&&caverns.column(site,Math.floor(x),Math.floor(z));
 if(room&&Math.abs(room.floor+1-y)<=6)return site.version>=2?undefined:room.floor;
 const t=surfaceAt(x,z);
 if(!t.solid&&Math.abs(t.floor+1-y)<=8)return t.floor;
}
export function spawnPopulation(players,tick,random=Math.random,entities){
 const present=players.filter(p=>inUmbral(p)&&!deathSpectator(p)&&!arriving.has(p.id));
 for(const id of populationClocks.keys())if(!present.some(p=>p.id===id))populationClocks.delete(id);
 if(!present.length)return null;
 const d=world.getDimension('the_end'),pool=nearbyPopulation(present,entities),c=cfg.population;
 // At most one search and one spawn per pass, even with many separate parties.
 for(let j=0;j<present.length;j++){
  const anchor=present[nextAnchor++%present.length];
  const group=present.filter(p=>sameArea(anchor,p,c.activeRadius));
  const existing=nearbyPopulation(group,pool),cap=Math.min(c.maximum,c.cap+group.length-1);
  let clock=populationClocks.get(anchor.id);
  if(!clock){clock=createPopulationCadence(c);populationClocks.set(anchor.id,clock);}
  const velocity=anchor.getVelocity(),running=anchor.isSprinting||Math.hypot(velocity.x,velocity.z)>.16;
  if(!clock.ready(tick,existing.length,cap,group.length,running))continue;
  const heading=Math.atan2(velocity.z,velocity.x);
  for(let i=0;i<48;i++){
   // Give runners a chance to see danger ahead. Keep a full-circle fallback.
   const a=running&&i<32?heading+(random()-.5)*1.35:random()*Math.PI*2;
   const r=c.minimumDistance+random()*(c.maximumDistance-c.minimumDistance);
   const x=Math.floor(anchor.location.x+Math.cos(a)*r)+.5,z=Math.floor(anchor.location.z+Math.sin(a)*r)+.5;
   const cx=Math.floor(x/16),cz=Math.floor(z/16);
   if(present.some(p=>Math.hypot(p.location.x-x,p.location.z-z)<c.minimumDistance))continue;
   try{
    if(!isGenerated(cx,cz))continue;
    const floor=encounterFloor(x,z,anchor.location.y,cx,cz);
    if(floor===undefined)continue;
    const pos={x,y:floor+1,z},ground=d.getBlock({x,y:floor,z})?.typeId;
    if(!naturalGround(ground)&&ground!=='minecraft:calcite')continue;
    if(existing.some(e=>distanceTo(e,{location:pos})<3))continue;
    const biome=habitatForSpawn(x,z,generatedBiomeAt,biomeAt),type=chooseHabitatMob(biome,existing,group.length,random);
    const clearance=type==='warland:shadow_boss_prototype'?5:3;
    let clear=true;
    for(let y=0;y<clearance;y++)if(!d.getBlock({...pos,y:pos.y+y})?.isAir){clear=false;break;}
    if(!clear)continue;
    const e=d.spawnEntity(type,pos);e.addTag('wl_umbral_natural');e.addTag('wl_habitat_'+biome);
    for(const p of group){
     let local=populationClocks.get(p.id);
     if(!local){local=createPopulationCadence(c);populationClocks.set(p.id,local);}
     local.spawned(tick,existing.length+1,cap,biome);
    }
    return e;
   }catch{} // Simulation edge can unload between the floor and the spawn.
  }
  return null;
 }
 return null;
}
// The journal, legacy item and command all use the same native action indices.
export async function menu(p,backToDimensions){
 if(!p?.isValid)return;
 const dimension=p.dimension.id,here=inUmbral(p),privileged=admin(p);
 if(!here&&!privileged)return;
 const allowed=()=>p.isValid&&p.dimension.id===dimension&&(!privileged||admin(p));
 const art='textures/ui/bitacora/',items='textures/items/';
 let page='main';
 while(allowed()){
  const f=new ActionFormData(),actions=[];
  const button=(label,icon,action)=>{
   f.button(label,icon.startsWith('textures/')?icon:art+icon);
   actions.push(action);
  };
  const back=parent=>button('Volver','back',()=>{page=parent});
  if(page==='main'){
   let status='Viaje y objetos\nde prueba';
   if(here){
    const level=clarityLevel(p),seconds=Math.ceil((level===2?remainingClearSight(p):remainingBasicSight(p))/20);
    const vision=level?'Claridad '+(level===2?'II':'I')+' · '+seconds+' s':'Sin claridad';
    status=generatedBiomeAt(p.location.x,p.location.z).name+'\nCriaturas · '+nearbyPopulation([p]).length+'\n'+vision;
   }
   f.title('WL > El Umbral').body(status);
   if(privileged){
    if(!here)button('Entrar al Umbral','viaje_umbral',()=>enter(p));
    else button('Salir · Prueba','back',()=>leave(p));
   }
   if(here)button('Brújula · Prueba',items+'brujula_umbral_prueba_00',()=>compass.provide(p,true));
   if(privileged&&here){
    button('Ver grieta · Prueba','sanctuary',()=>rift.preview(p));
    button('Explorar biomas','viaje_umbral',()=>{page='biomes'});
    button('Probar pulso','sensor',()=>remainingVision(p)>0?clearUmbralVision(p):drinkUmbralVision(p));
    button('Invocar criaturas','creature',()=>{page='creatures'});
   }
   if(privileged){
    for(const [label,icon,item] of [['Claridad I · Prueba','claridad_i',BASIC_POTION],['Claridad II · Prueba','claridad_ii',CLEAR_POTION],['Ecolocalizador · Reutilizable','vision_umbral',POTION]]){
     button(label,items+icon,()=>{
      const left=p.getComponent('inventory').container.addItem(new ItemStack(item));
      if(left)p.sendMessage('§7Libera un hueco del inventario.');
      else if(item===POTION)p.sendMessage('§3Ecolocalizador entregado. Úsalo para emitir un pulso.');
     });
    }
   }
   if(here)button('Reanudar música','alarma',()=>{
    try{
     if(umbralMusic.restart(p))p.sendMessage('§7Música reiniciada solo para ti. Revisa el volumen de ambiente.');
     else p.sendMessage('§7La pista se iniciará al terminar la carga.');
    }catch{p.sendMessage('§7Reintentando la reproducción en unos segundos.');}
   });
   if(backToDimensions&&privileged)button('Volver','back',backToDimensions);
   else button('Cerrar','close',()=>{});
  }else if(page==='creatures'){
   f.title('WL > Criaturas del Umbral').body('Invocar a\n8 bloques');
   for(const [i,[name,icon]] of [['Sombra','shadow'],['Creeper térmico','thermal'],['Palpador','tendrils'],['Cucaracha Umbral','beetle'],['Espectro','ghost'],['Aullador','jaw']].entries()){
    button(name,'mob_'+icon,()=>{
     const v=p.getViewDirection(),x=p.location.x+v.x*8,z=p.location.z+v.z*8,t=surfaceAt(x,z);
     if(!t.solid)p.dimension.spawnEntity(mobs[i],{x,y:t.floor+1,z});
    });
   }
   back('main');
  }else{
   const caves=page==='caves';
   f.title(caves?'WL > Cuevas del Vacío':'WL > Biomas del Umbral').body('Elige un destino');
   for(const b of caves?caveHabitats:cfg.biomes.catalog){
    button(b.name,'viaje_'+b.id,async()=>{
     if(!caves)p.sendMessage('§7Preparando '+b.name+'…');
     const pos=await adminBiomeTrip(p,b.id,caves);
     if(!caves&&pos&&allowed())p.sendMessage('§7'+b.name+' · '+Math.floor(pos.x)+', '+pos.y+', '+Math.floor(pos.z));
    });
   }
   if(!caves)button('Cuevas del Vacío','viaje_cuevas',()=>{page='caves'});
   back(caves?'biomes':'main');
  }
  const a=await f.show(p);
  if(a.canceled||!allowed()||!Number.isInteger(a.selection))return;
  // Only explicit navigation selects a next page. X and gameplay actions close.
  page=null;
  await actions[a.selection]?.();
  if(!page)return;
 }
}
// After the construction ticket closes a long jump can lose its chunk before
// the client starts streaming it. Hand over only a small landing area.
const atlasTickets=['wl_dark_landing_0','wl_dark_landing_1'];
const atlasHolds=new Map();
function removeLanding(key){
 try{world.getDimension('the_end').runCommand('tickingarea remove '+key)}catch{}
 atlasHolds.delete(key);
}
world.afterEvents.worldLoad.subscribe(()=>atlasTickets.forEach(removeLanding));
world.afterEvents.playerLeave.subscribe(({playerId})=>{
 for(const [key,hold] of atlasHolds)if(hold.id===playerId)removeLanding(key);
});
function bufferLanding(p,dimension,at){
 for(const [key,hold] of atlasHolds)if(hold.id===p.id)removeLanding(key);
 const key=atlasTickets.find(k=>!atlasHolds.has(k));
 if(!key)throw Error('Llegadas en curso. Inténtalo en unos segundos.');
 const x=Math.floor(at.x),z=Math.floor(at.z);
 const r=dimension.runCommand('tickingarea add circle '+x+' '+at.y+' '+z+' 1 '+key+' true');
 if(!r.successCount)throw Error('No hay una zona de carga libre.');
 const hold={id:p.id};atlasHolds.set(key,hold);
 const release=()=>{if(atlasHolds.get(key)===hold)removeLanding(key)};
 system.runTimeout(release,100);
 return release;
}
let atlasBuilding=false;
export async function adminBiomeTrip(p,id,cave){
 if(atlasBuilding)throw Error('Ya hay una visita al Umbral en curso.');
 atlasBuilding=true;
 try{return await travelDark(p,id,cave)}finally{atlasBuilding=false}
}
async function travelDark(p,id,cave){
 const source=p.dimension.id,sourceAt=p.location;
 const verify=()=>{if(!p.isValid||!admin(p)||p.dimension.id!==source)throw Error('Visita cancelada.')};
 verify();
 if(!(cave?caveHabitats:cfg.biomes.catalog).some(row=>row.id===id))throw Error('Destino incorrecto.');
 const origin=inUmbral(p)?sourceAt:await ensureRealm();
 verify();
 const result=cave?await prepareCavern(origin,id):{location:await prepareBiome(origin,id)};
 verify();
 const {location,facingLocation}=result;
 const old=p.getDynamicProperty(RETURN);
 const away=!inUmbral(p);
 const dimension=world.getDimension('the_end'),release=bufferLanding(p,dimension,location);
 try{
  const x=Math.floor(location.x),z=Math.floor(location.z),y=location.y;
  if(!naturalGround(dimension.getBlock({x,y:y-1,z})?.typeId)||![y,y+1].every(h=>dimension.getBlock({x,y:h,z})?.isAir))
   throw Error('La llegada está ocupada.');
  if(away)p.setDynamicProperty(RETURN,JSON.stringify({dimension:source,location:sourceAt,rotation:p.getRotation()}));
  p.teleport(location,{dimension,...(facingLocation?{facingLocation}:{})});
 }catch(e){release();if(away)p.setDynamicProperty(RETURN,old);throw e}
 applyGenerationFog(p);
 return location;
}
system.beforeEvents.startup.subscribe(e=>e.customCommandRegistry.registerCommand({name:'warland:umbral',description:'Viajar a la dimensión oscura o regresar',permissionLevel:CommandPermissionLevel.Any,cheatsRequired:false},o=>{if(o.sourceEntity?.typeId==='minecraft:player')system.run(()=>menu(o.sourceEntity).catch(err=>o.sourceEntity.sendMessage('§c'+err)));return {status:CustomCommandStatus.Success};}));
world.afterEvents.itemUse.subscribe(e=>{if(e.itemStack.typeId==='warland:umbral')menu(e.source).catch(console.warn);});
world.afterEvents.worldLoad.subscribe(()=>ensureRealm().catch(e=>console.warn('[UMBRAL] Preparación: '+e)));
// A v3 basin can be below the old rescue altitude. Swimming, jumping or
// mining here is safe above its sealed bedrock, even without a solid footing.
function belowMap(p){
 const {x,y,z}=p.location;
 if(y>=22)return false;
 const cx=Math.floor(x/16),cz=Math.floor(z/16);
 if(y<1||!isGenerated(cx,cz)||caverns.saved(cx,cz)?.version!==3)return true;
 return p.dimension.getBlock({x:Math.floor(x),y:0,z:Math.floor(z)})?.typeId!=='minecraft:bedrock';
}
function safeUnderground(p){
 try{
  const l=p.location,x=Math.floor(l.x),y=Math.floor(l.y),z=Math.floor(l.z);
  const site=caverns.saved(Math.floor(x/16),Math.floor(z/16));
  if(!site)return false;
  const c=caverns.column(site,x,z);
  if(!c||y<c.floor||y+1>c.ceiling)return false;
  const at=dy=>p.dimension.getBlock({x,y:y+dy,z});
  return (at(-1)?.isSolid||(c.wet&&at(-1)?.isLiquid&&at(-2)?.isSolid))&&[0,1].every(i=>{const b=at(i);return b&&(b.isAir||b.isLiquid)});
 }catch{return false}
}
world.afterEvents.playerDimensionChange.subscribe(({player:p})=>{
 applyGenerationFog(p);
 if(!inUmbral(p))return;
 const q=p.location;
 if(!isGenerated(Math.floor(q.x/16),Math.floor(q.z/16))||
    (q.y<terrainAt(q.x,q.z).floor+1&&!safeUnderground(p)))protectArrival(p);
});
world.afterEvents.playerSpawn.subscribe(({player:p})=>system.run(()=>{
 if(!p.isValid)return;
 clearFog(p);applyGenerationFog(p);if(inUmbral(p)&&(!isGenerated(Math.floor(p.location.x/16),Math.floor(p.location.z/16))||belowMap(p)))protectArrival(p);
 if(!ItemTypes.get('warland:administracion')&&admin(p)&&!p.getDynamicProperty('warland:umbral_book')){const left=p.getComponent('inventory').container.addItem(new ItemStack('warland:umbral'));if(!left)p.setDynamicProperty('warland:umbral_book',true);}
}));
system.runInterval(()=>{
 const players=world.getAllPlayers(),entities=world.getDimension('the_end').getEntities();suppressVanilla(entities);
 for(const p of players)try{
  if(!inUmbral(p)){if(fog.has(p.id))clearFog(p);continue;}
  if(arriving.has(p.id))continue;
  requestAround(p);
  if(belowMap(p)&&!deathSpectator(p)){const t=terrainAt(p.location.x,p.location.z);if(isGenerated(Math.floor(p.location.x/16),Math.floor(p.location.z/16))&&!t.solid)p.teleport({...p.location,y:t.floor+1});else protectArrival(p);}
  applyGenerationFog(p);
  if(system.currentTick%20<10&&!p.hasTag('warland_heart_spectator')&&!p.getDynamicProperty('warland:devour_recovery'))
   trail(p,system.currentTick,admin(p)&&String(p.getGameMode()).toLowerCase()==='spectator');
 }catch(e){console.warn('[UMBRAL] '+e);}
 caveUpdate(players,entities,system.currentTick);
 guardians(players,entities,system.currentTick);
 retireDistantNatural(players,system.currentTick,entities);spawnPopulation(players,system.currentTick,Math.random,entities.filter(e=>e.isValid));
},10);
const rift=installRift({leave,canJoin:p=>!arriving.has(p.id)});
installDevour({enter,ready:ensureRealm});

const compass=installCompass({getVisit:rift.state,canJoin:p=>!arriving.has(p.id)});
const decay=installDecay();
export {rift,compass,decay};

// Only transition frames need a faster fog update; terrain work remains cached.
system.runInterval(()=>{for(const p of world.getAllPlayers())if(inUmbral(p)&&echoFogTransitioning(p))try{applyGenerationFog(p);}catch{}},2);
