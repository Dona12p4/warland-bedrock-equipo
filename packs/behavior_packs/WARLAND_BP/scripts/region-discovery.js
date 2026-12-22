import {world,system,GameMode} from '@minecraft/server';
import {regionPages} from './bitacora-guide.js';
import {enqueueDiscovery} from './discovery-hud.js';

export const regionKey='warland:biomas_1';
const pages=new Map(regionPages.map(([id,name])=>[id,name]));
const valid=id=>pages.has(id)?id:undefined;
const caveKeys=new Set(['garden','opal','pool']);
const ticks=200;
const excluded=['warland_lobby_gate','warland_past_film','warland_lobby_cinematic','warland_past_arrival','warland_lobby_arrival'];

export function regionHere(dim,x,y,z,terrain){
 if(dim.id==='minecraft:overworld'){
  // Use the biome at the player, not a distant top block or the nearest biome.
  const id=dim.getBiome({x,y,z})?.id;
  if(id?.startsWith('warland:'))return valid('atlas_'+id.slice(8));
  // Same waterline and floor convention as the admin atlas. Never look down a shaft.
  const below=dim.getBiome({x,y:y-1,z})?.id;
  return below?.startsWith('warland:')?valid('atlas_'+below.slice(8)):undefined;
 }
 if(dim.id!=='minecraft:the_end'||y<=0)return;
 const cx=Math.floor(x/16),cz=Math.floor(z/16);
 if(!terrain.ready(cx,cz))return;
 const site=terrain.caves.saved(cx,cz);
 if(site){
  const room=terrain.caves.column(site,x,z);
  if(room&&y>=room.floor-1&&y<=room.ceiling){
   return caveKeys.has(room.kind)?valid('atlas_'+room.kind):undefined;
  }
 }
 // Match the painted 2x2 terrain column. Older terrain uses its saved biome.
 const id=terrain.habitat(Math.floor(x/2)*2+.5,Math.floor(z/2)*2+.5);
 return caveKeys.has(id)?undefined:valid('atlas_'+id);
}

export function createRegionTracker(terrain,resolve=regionHere){
 const states=new Map();
 const reset=id=>states.delete(id);
 function sample(p,now){
  const id=p.id;
  try{
   if(!p.isValid||p.getGameMode()===GameMode.Spectator||!(p.getComponent('minecraft:health')?.currentValue>0)){
    reset(id);return;
   }
   const dim=p.dimension,place=dim.id;
   if(place!=='minecraft:overworld'&&place!=='minecraft:the_end'){reset(id);return}
   const {x,y,z}=p.location,bx=Math.floor(x),by=Math.floor(y),bz=Math.floor(z);
   let s=states.get(id);
   if(!s||place!==s.dim||now>s.last+1||Math.hypot(x-s.x,y-s.y,z-s.z)>16){
    s={dim:place,review:0};states.set(id,s);
   }
   s.x=x;s.y=y;s.z=z;s.last=now;
   if(s.bx!==bx||s.by!==by||s.bz!==bz||now>=s.review){
    const region=resolve(dim,bx,by,bz,terrain);
    if(s.region!==region){s.region=region;s.started=undefined;s.earned=false}
    s.review=now+20;s.bx=bx;s.by=by;s.bz=bz;
   }
   if(!s.region||s.earned)return;
   if(excluded.some(t=>p.hasTag(t))){s.started=undefined;return}
   if(s.started===undefined){s.started=now;return}
   if(now-s.started<ticks)return;
   const names=new Set((p.getDynamicProperty(regionKey)||'').split('|').filter(Boolean));
   if(!names.has(s.region)){
    names.add(s.region);
    p.setDynamicProperty(regionKey,[...names].join('|'));
   }
   // Shared queue retries after an interrupted notification without replaying earned medals.
   enqueueDiscovery(p,s.region,pages.get(s.region));
   s.earned=true;
  }catch{reset(id)}
 }
 return {sample,reset};
}
export function registerRegionDiscoveries(terrain){
 const tracker=createRegionTracker(terrain);
 world.afterEvents.playerLeave.subscribe(({playerId})=>tracker.reset(playerId));
 world.afterEvents.playerSpawn.subscribe(({player})=>tracker.reset(player.id));
 world.afterEvents.playerDimensionChange.subscribe(({player})=>tracker.reset(player.id));
 world.afterEvents.entityDie.subscribe(e=>{if(e.deadEntity.typeId==='minecraft:player')tracker.reset(e.deadEntity.id)});
 system.runInterval(()=>{
  const now=system.currentTick;
  for(const p of world.getAllPlayers())tracker.sample(p,now);
 },1);
}

