import {createCaverns,localToWorld} from './umbral-caverns.js';
import {createTerrainStreaming,verifyChunkShell} from './umbral-streaming.js';
import {cityFilter,createCitySurvey,rememberCityEdit,moveCityEdits} from './umbral-end-city.js';
import {createChunkIntegrity,preservingDimension,shellPresent,chunkDraft} from './umbral-chunk-integrity.js';
import {safeArrivalBiome} from './umbral-warden-policy.js';
import {createUmbralRelief} from './umbral-relief.js';
import {decorateUmbralLandmarks} from './umbral-landmarks.js';
import {BlockPermutation} from '@minecraft/server';
import {createTerrainQueue} from './mobile-terrain-queue.js';
import {world,system,BlockVolume} from '@minecraft/server';
import {cfg} from './void-config.js';
import {decorate} from './biome-features.js';
const pending=new Map(),DIM='the_end',enqueueTerrain=createTerrainQueue(system);
export const terrainQueueSize=()=>pending.size;
const fade=t=>t*t*(3-2*t),lerp=(a,b,t)=>a+(b-a)*t;
const hash=(x,z,s=0)=>{const n=Math.sin(x*127.1+z*311.7+cfg.seed+s*19.1)*43758.5453;return n-Math.floor(n);};
function noise(x,z,scale,s=0){x/=scale;z/=scale;const ix=Math.floor(x),iz=Math.floor(z),u=fade(x-ix),v=fade(z-iz);return lerp(lerp(hash(ix,iz,s),hash(ix+1,iz,s),u),lerp(hash(ix,iz+1,s),hash(ix+1,iz+1,s),u),v);}
export function biomeAt(x,z){
 if(Math.hypot(x-cfg.arrival.x,z-cfg.arrival.z)<30)return {id:'ash',name:biomeName('ash')};
 // Jittered region cells keep each habitat broad and recognizable. Warping
 // their edges avoids straight chunk borders without changing ground height.
 const scale=cfg.biomes.scale,wx=x+(noise(x,z,55,175)-.5)*36,wz=z+(noise(x,z,55,176)-.5)*36;
 let nearest=Infinity,id='ash';
 for(let gx=Math.floor(wx/scale)-1;gx<=Math.floor(wx/scale)+1;gx++)for(let gz=Math.floor(wz/scale)-1;gz<=Math.floor(wz/scale)+1;gz++){
  const px=(gx+.2+hash(gx,gz,177)*.6)*scale,pz=(gz+.2+hash(gx,gz,178)*.6)*scale,d=(px-wx)**2+(pz-wz)**2;
  if(d<nearest){nearest=d;id=cfg.biomes.catalog[Math.floor(hash(gx,gz,179)*cfg.biomes.catalog.length)].id;}
 }
 id=safeArrivalBiome(id,x,z,cfg);
 return {id,name:biomeName(id)};
}
const biomeName=id=>cfg.biomes.catalog.find(b=>b.id===id)?.name??(id==='forest'?cfg.biomes.forestName:'Cavernas de Ceniza');
export function surfaceAt(x,z){
 // Generation writes 2x2 columns. Sample the SAME position for path/spawn height.
 return terrainAt(Math.floor(x/2)*2+.5,Math.floor(z/2)*2+.5);
}
export const naturalGround=id=>['warland:umbral_stone','warland:umbral_tile','warland:umbral_moss','warland:umbral_soil','warland:umbral_root_soil','warland:umbral_ash_ground','warland:umbral_slate','warland:umbral_black_soil','minecraft:sculk','minecraft:deepslate','minecraft:deepslate_tiles','minecraft:cobbled_deepslate'].includes(id);
const mobileTerrainRevisions=new Map();
function terrainRevision(x,z){const k=`wl_umbral_c3_${Math.floor(x/16)}_${Math.floor(z/16)}`;if(!mobileTerrainRevisions.has(k))mobileTerrainRevisions.set(k,Number(world.getDynamicProperty(k+'_revision'))||(world.getDynamicProperty(k)===true?7:8));if(mobileTerrainRevisions.size>4096)mobileTerrainRevisions.delete(mobileTerrainRevisions.keys().next().value);return mobileTerrainRevisions.get(k);}
const relief=createUmbralRelief(world,cfg,noise,legacyTerrainAt,{"version":[0,8,0],"generationRevision":cfg.biomes.generationRevision,"transitionBlocks":32,"arrivalQuietRadius":24,"arrivalBlendBlocks":40,"floorMinimum":36,"floorMaximum":112,"minimumHeadroom":48,"reset":false});
export const reliefBlendAt=relief.blendAt;
export const terrainAt=relief.terrainAt;
function legacyTerrainAt(x,z,originalPlan=false){
 let floor=Math.floor(43+noise(x,z,88)*23+noise(x,z,22,2)*8),ceiling=Math.floor(143+noise(x,z,105,4)*33+noise(x,z,31,5)*9);
 // Quiet arrival; continuous terrain outside it, never separate floating islands.
 const arrivalDistance=Math.hypot(x-cfg.arrival.x,z-cfg.arrival.z),arrivalBlend=fade(Math.min(1,Math.max(0,(arrivalDistance-7)/12)));
 floor=Math.round(52+(floor-52)*arrivalBlend);
 let pillar=0;
 for(let gx=Math.floor(x/64)-1;gx<=Math.floor(x/64)+1;gx++)for(let gz=Math.floor(z/64)-1;gz<=Math.floor(z/64)+1;gz++){
  const px=gx*64+12+hash(gx,gz,11)*40,pz=gz*64+12+hash(gx,gz,12)*40,rad=4+hash(gx,gz,13)*6;
  if(Math.hypot(px-cfg.arrival.x,pz-cfg.arrival.z)<24)continue;
  const distance=Math.hypot(x-px,z-pz);pillar=Math.max(pillar,Math.max(0,1-distance/(rad*2)));
 }
 // Broad walkable forest clearings in new terrain; saved revision-7 floors remain exact.
 if((originalPlan||terrainRevision(x,z)>=8)&&biomeAt(x,z).id==='roots')pillar*=.2;
 const solid=pillar>.53;
 if(!solid){floor+=Math.floor(pillar*24);ceiling-=Math.floor(pillar*33);}
 return {floor,ceiling,solid};
}
const key=(x,z)=>`wl_umbral_c3_${x}_${z}`;
export const hasGeneratedRecord=(x,z)=>world.getDynamicProperty(key(x,z))===true;
export const caverns=createCaverns({store:world,recorded:hasGeneratedRecord,surfaceAt,hash,arrival:cfg.arrival});
export const oreTerrain={isReady:(cx,cz)=>isGenerated(cx,cz),surfaceAt,
 silent(x,z){
  const s=generatedBiomeAt(x,z);
  return s.revision>=7&&biomeAt(Math.floor(x/2)*2+.5,Math.floor(z/2)*2+.5).id==='silent'&&biomeAt(x+.5,z+.5).id==='silent'&&biomeAt(x,z).id==='silent';
 },
 pockets:(x,z)=>caverns.pockets(x,z)};
const cities=createCitySurvey({world,system,BlockVolume,dimension:()=>world.getDimension(DIM),surfaceAt,
 blocked:(cx,cz)=>pending.has(key(cx,cz)),converted:(d,cx,cz)=>world.getDynamicProperty(key(cx,cz)+'_revision')!==0 && shellPresent(d,cx,cz)});
const drafts=new Map();
// Snapshot once per tick across concurrent terrain jobs. Check the actual
// footprint, including feet straddling chunk edges. Only the arrival script's
// own pinned, damage-protected visitors are already safe during construction.
let visitorsTick,visitors=[],arrivalHeld=()=>false;
export function setTerrainArrivalGuard(check){arrivalHeld=check;}
function requireVacant(d,x0,z0){
 if(!d.getPlayers)return;
 if(visitorsTick!==system.currentTick || visitorsTick===undefined){
  // Spectators need the chunk beneath the camera to keep streaming.
  // Creative flight and temporary tags alone do not imply no collision.
  visitors=d.getPlayers().filter(p=>!arrivalHeld(p)&&String(p.getGameMode?.()).toLowerCase()!=='spectator').map(p=>p.location);
  visitorsTick=system.currentTick;
 }
 if(visitors.some(p=>p.x+.31>=x0&&p.x-.31<x0+16&&p.z+.31>=z0&&p.z-.31<z0+16))
  throw Error('Chunk ocupado. Se reintentará al quedar libre.');
}
world.afterEvents.playerPlaceBlock.subscribe(({block})=>{
 if(block.dimension.id!=='minecraft:the_end'&&block.dimension.id!==DIM)return;
 const p=block.location,k=key(Math.floor(p.x/16),Math.floor(p.z/16));
 const active=drafts.get(k);
 try {
  if(active)active.remember(p);
  else if(world.getDynamicProperty(k+'_partial')!==undefined&&world.getDynamicProperty(k)!==true)
   chunkDraft(world,k+'_partial').remember(p);
 } finally { rememberCityEdit(world,block); }
});
world.afterEvents.pistonActivate.subscribe(event=>moveCityEdits(world,event,p=>{
 const k=key(Math.floor(p.x/16),Math.floor(p.z/16));
 const active=drafts.get(k);
 if(active)active.remember(p);
 else if(world.getDynamicProperty(k+'_partial')!==undefined&&!world.getDynamicProperty(k))
  chunkDraft(world,k+'_partial').remember(p);
}));
const integrity=createChunkIntegrity({system,dimension:()=>world.getDimension(DIM),recorded:hasGeneratedRecord});
export const isGenerated=integrity.ready;
export function generatedBiomeAt(x,z){
 const id=world.getDynamicProperty(key(Math.floor(x/16),Math.floor(z/16))+'_biome');
 const revision=world.getDynamicProperty(key(Math.floor(x/16),Math.floor(z/16))+'_revision')??0;
 return {id:id??'ash',name:id==='ash'&&revision<7?'Cavernas de Ceniza':biomeName(id),revision};
}
function fill(d,x0,y0,z0,x1,y1,z1,id){
 if(y1<y0)return;
 const volume=new BlockVolume({x:x0,y:y0,z:z0},{x:x1,y:y1,z:z1});
 // fillBlocks reports CHANGED cells: filling existing air can legitimately
 // return zero. Completion is verified with loaded state and physical shell.
 if(!d.isChunkLoaded({x:x0,y:80,z:z0}))throw Error('Chunk descargado antes de escribir');
 d.fillBlocks(volume,id);
 if(!d.isChunkLoaded({x:x0,y:80,z:z0}))throw Error('Chunk descargado durante escritura');
}
// Bound the largest native fill to a single 16³ section per job step.
// Keep the same material order, coordinates, protected cells and final seal.
function* fillLayers(d,x,z,first,last,id){
 for(let y=first;y<=last;y+=16){
  fill(d,x,y,z,x+15,Math.min(last,y+15),z+15,id);
  yield;
 }
}
function supportLoot(real,d,p,newGround){
 const {x,y,z}=p;
 if(real.getBlock({x,y:y+1,z})?.typeId!=='minecraft:chest'||!real.getBlock(p)?.isAir)return;
 // A pedestal can extend down only over fresh cavern ground. Else keep the
 // replacement footprint to the original tagged floor under this container.
 let low=y;
 if(newGround){
  const floor=surfaceAt(x,z).floor;
  if(Number.isSafeInteger(floor)&&floor>0&&y-floor<=80){
   for(let h=y-1;h>=floor;h--){
    const below=real.getBlock({x,y:h,z});
    if(below?.isAir)continue;
    if(['warland:umbral_tile','warland:umbral_stone','warland:umbral_pillar','minecraft:deepslate'].includes(below?.typeId))low=h+1;
    break;
   }
  }
 }
 for(const player of real.getPlayers()){
  const at=player.location;
  if(Math.abs(at.x-x-.5)<.81&&Math.abs(at.z-z-.5)<.81&&at.y<=y+1&&at.y+1.8>low)return;
 }
 if(low<y)fill(d,x,low,z,x,y-1,z,'warland:umbral_pillar');
 fill(d,x,y,z,x,y,z,'warland:umbral_tile');
}
function adoptionMarker(world,cx,cz,revision){
 const k='wl_umbral_c3_'+cx+'_'+cz;
 if(world.getDynamicProperty(k)===true||world.getDynamicProperty(k+'_revision')!==undefined)return false;
 // Only neighbors already completed BEFORE adoption can have relied on
 // the absence of a historical boundary. The generator is serial.
 for(let x=cx-3;x<=cx+3;x++)for(let z=cz-3;z<=cz+3;z++){
  if(x===cx&&z===cz)continue;
  const key='wl_umbral_c3_'+x+'_'+z;
  if(world.getDynamicProperty(key)===true&&world.getDynamicProperty(key+'_revision')>=revision){
   world.setDynamicProperty(k+'_late',true);
   return true;
  }
 }
 return false;
}
export function ensureChunk(cx,cz){
 const k=key(cx,cz);if(isGenerated(cx,cz)){cities.observe(cx,cz);return Promise.resolve(true);}if(pending.has(k))return pending.get(k);
 let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});pending.set(k,promise);
 enqueueTerrain((function*(){try{
  const real=world.getDimension(DIM),x0=cx*16,z0=cz*16;
  if(!real.isChunkLoaded({x:x0+8,y:80,z:z0+8}))throw Error('Chunk no cargado');
  // A complete physical shell with a missing flag is adopted, never repainted.
  const recorded=hasGeneratedRecord(cx,cz),shell=shellPresent(real,cx,cz),partial=k+'_partial';
  const draft=!recorded&&(!shell||world.getDynamicProperty(partial)!==undefined)?chunkDraft(world,partial):undefined;
  if(draft)drafts.set(k,draft);
  if(shell&&!draft?.retry){
   let intact=false;
   try{verifyChunkShell(real,cx,cz);intact=true;}catch{}
   if(intact){
    // A shell proves earlier work, not its biome or revision. Unknown ground
    // behaves as a historical boundary. Never promote it to today's terrain.
    if(world.getDynamicProperty(k+'_revision')===undefined){
     adoptionMarker(world,cx,cz,cfg.biomes.generationRevision);
     world.setDynamicProperty(k+'_revision',0);
    }
    world.setDynamicProperty(k,true);
    mobileTerrainRevisions.delete(k);relief.invalidate(cx,cz);
    integrity.accept(cx,cz);cities.complete(cx,cz);resolve(true);return;
   }
  }
  const bases=[];
  const repair=yield* preservingDimension(real,cx,cz,{recorded,draft,beforeWrite:()=>requireVacant(real,x0,z0),cityAt:cityFilter(real,world,BlockVolume,cx,cz,cities.identified,bases)});
  if(repair.adopt){integrity.accept(cx,cz);cities.complete(cx,cz);resolve(true);return;}
  const d=repair.dimension;
  const site=caverns.admit(cx,cz);
  if(hasGeneratedRecord(cx,cz))console.warn('[UMBRAL] Reparando chunk End marcado como completo '+cx+','+cz+'; celdas conservadas '+repair.preserved);

  // Clear only a newly generated cavity; keep vanilla Nether generation.
  // Seal the bottom before any slice of the new chunk can be opened.
  fill(d,x0,0,z0,x0+15,0,z0+15,'minecraft:bedrock');
  yield;
  yield* fillLayers(d,x0,z0,1,31,'warland:umbral_stone');
  yield* fillLayers(d,x0,z0,192,255,'warland:umbral_stone');
  for(let x=x0;x<x0+16;x+=2)for(let z=z0;z<z0+16;z+=2){
   const t=terrainAt(x+.5,z+.5),stone=hash(x,z,24)>.84?'warland:umbral_tile':'warland:umbral_stone',biome=biomeAt(x+.5,z+.5);
   fill(d,x,32,z,x+1,t.floor,z+1,stone);
   fill(d,x,t.ceiling,z,x+1,191,z+1,'warland:umbral_stone');
   if(t.solid)fill(d,x,t.floor+1,z,x+1,t.ceiling-1,z+1,'warland:umbral_pillar');
   // Remove the old airspace only after this same 2x2 column already
   // has a permanent floor. An interrupted visitor never sees a bare Y=0.
   else fill(d,x,t.floor+1,z,x+1,t.ceiling-1,z+1,'minecraft:air');
   if(!t.solid&&biome.id==='silent')fill(d,x,t.floor-3,z,x+1,t.floor,z+1,'minecraft:deepslate');
   yield;
  }
  yield* decorate(d,x0,z0,{surfaceAt,biomeAt,noise,hash});
  yield* decorateUmbralLandmarks(d,x0,z0,{surfaceAt:relief.landmarkSurfaceAt,biomeAt,hash,blendAt:relief.landmarkBlendAt,BlockPermutation,overlapsEntry:caverns.entryOverlap(site)});
  if(site)yield* caverns.draw(site,cx,cz,(x,low,z,high,id)=>fill(d,x,low,z,x,high,z,id));
  for(const p of bases){
   supportLoot(real,d,p,!recorded&&!shell&&!site);
   yield;
  }
  // Roof/floor bedrock protect the outer boundary without a visible End sky.
  fill(d,x0,0,z0,x0+15,0,z0+15,'minecraft:bedrock');fill(d,x0,255,z0,x0+15,255,z0+15,'minecraft:bedrock');
  verifyChunkShell(d,cx,cz);
  world.setDynamicProperty(k+'_biome',biomeAt(x0+8,z0+8).id);world.setDynamicProperty(k+'_revision',cfg.biomes.generationRevision);world.setDynamicProperty(k,true);if(draft)world.setDynamicProperty(partial,undefined);integrity.accept(cx,cz);cities.complete(cx,cz);resolve(true);
 }catch(e){reject(e);}finally{drafts.delete(k);pending.delete(k);}})());
 return promise;
}
// Only remove tickets created by this module. Never clear unrelated areas.
function removeTicket(d,name){try{d.runCommand('tickingarea remove '+name)}catch{}}
world.afterEvents.worldLoad.subscribe(()=>{
 const d=world.getDimension(DIM);
 removeLandingArea();
 for(const name of ['wl_umbral_arrival','wl_cavern_preview',...cfg.biomes.catalog.map(b=>'wl_'+b.id+'_preview')])
  removeTicket(d,name);
});
const landingArea='wl_umbral_landing_script';
let landingGeneration=0,rejectedLanding=0,landingInUse=false;
// A script area may appear after the last scheduled poll. Reclaim it on
// demand, but only if the previous request failed and has no current owner.
function reclaimLanding(){
 if(landingInUse||!rejectedLanding||rejectedLanding!==landingGeneration)return;
 const m=world.tickingAreaManager;
 if(m?.hasTickingArea(landingArea)){
  m.removeTickingArea(landingArea);
  if(!m.hasTickingArea(landingArea))rejectedLanding=0;
 }
}
// A rejected script request can still materialize after its caller has
// finished. Remove only the failed generation, never a newer visitor's lease.
function watchRejectedLanding(generation){
 rejectedLanding=generation;
 for(const delay of [2,20,100,240])system.runTimeout(()=>{
  if(generation!==landingGeneration)return;
  try{reclaimLanding()}catch{}
 },delay);
}
function removeLandingArea(){
 const m=world.tickingAreaManager;
 if(m?.hasTickingArea(landingArea))m.removeTickingArea(landingArea);
}
async function withTerrainTicket(d,name,x,z,radius,operation){
 // A successful command can precede the last chunk by several ticks.
 // Wait for two complete samples. Never retry an operation after writes.
 const cx=Math.floor(x/16),cz=Math.floor(z/16),span=radius-1;
 const sleep=ticks=>new Promise(r=>system.runTimeout(r,ticks));
 const loaded=()=>{
  for(let i=cx-span;i<=cx+span;i++)for(let j=cz-span;j<=cz+span;j++)
   if(!d.isChunkLoaded({x:i*16+8,y:80,z:j*16+8}))return false;
  return true;
 };
 removeTicket(d,name);
 for(let attempt=0;attempt<2;attempt++){
  let scriptArea=false;
  try{
   if(attempt)await sleep(8);
   let added=false;
   try{added=d.runCommand('tickingarea add circle '+x+' 80 '+z+' '+radius+' '+name+' true').successCount>0;}
   catch(error){if(name!=='wl_umbral_arrival')throw error;}
   if(!added){
    const m=world.tickingAreaManager;
    const opts={dimension:d,from:{x:(cx-2)*16,y:0,z:(cz-2)*16},to:{x:(cx+3)*16-1,y:0,z:(cz+3)*16-1}};
    if(name!=='wl_umbral_arrival'||!m||m.hasTickingArea(landingArea)||!m.hasCapacity(opts))
     throw Error('No se pudo reservar la zona. Inténtalo de nuevo.');
    const generation=++landingGeneration;
    rejectedLanding=0;
    landingInUse=scriptArea=true;
    try{await m.createTickingArea(landingArea,opts)}
    catch{watchRejectedLanding(generation);throw Error('No se pudo reservar la zona. Inténtalo de nuevo.')}
   }
   let stable=false;
   for(let poll=0;poll<28;poll++){
    await sleep(poll===0?8:4);
    const all=loaded();
    if(all&&stable)return await operation();
    stable=all;
   }
  }finally{
   if(scriptArea){
    landingInUse=false;
    try{removeLandingArea()}catch{watchRejectedLanding(landingGeneration)}
   }
   removeTicket(d,name);
  }
 }
 throw Error('No se terminó de cargar el terreno. Inténtalo de nuevo.');
}
let landingBusy=false;
async function leaseTerrain(d,name,x,z,radius,operation){
 if(name!=='wl_umbral_arrival')return withTerrainTicket(d,name,x,z,radius,operation);
 if(landingBusy)throw Error('La llegada ya se está preparando.');
 landingBusy=true;
 try{
  try{reclaimLanding()}catch{}
  return await withTerrainTicket(d,name,x,z,radius,operation);
 }finally{landingBusy=false}
}
// Do not spend a second ticket on a fully loaded landing site. Recheck
// the physical shell in both passes, even when integrity.ready is cached.
export function arrivalReady(d,c){
 const cx=Math.floor(c.x/16),cz=Math.floor(c.z/16);
 for(let x=cx-2;x<=cx+2;x++)for(let z=cz-2;z<=cz+2;z++)
  if(!hasGeneratedRecord(x,z)||!shellPresent(d,x,z))return false;
 return true;
}
export async function prepareArrival(finalize=p=>p){
 const d=world.getDimension(DIM),c=cfg.arrival,cx=Math.floor(c.x/16),cz=Math.floor(c.z/16);
 const finish=()=>finalize({x:c.x,y:terrainAt(c.x,c.z).floor+1,z:c.z});
 if(arrivalReady(d,c)){
  try{reclaimLanding()}catch{}
  return finish();
 }
 return leaseTerrain(d,'wl_umbral_arrival',c.x,c.z,3,async()=>{
  for(let r=0;r<=2;r++)for(let x=cx-r;x<=cx+r;x++)for(let z=cz-r;z<=cz+r;z++)if(Math.max(Math.abs(x-cx),Math.abs(z-cz))===r)await ensureChunk(x,z);
  return finish();
 });
}
const streaming=createTerrainStreaming({system,dimension:()=>world.getDimension(DIM),isGenerated,ensureChunk,pendingCount:()=>pending.size,onReady:cities.observe,radius:cfg.generationRadiusChunks,capacity:2});
export function requestAround(player){
 cities.watch(player);
 streaming.request(player);
}
// Explicit admin travel discovers untouched terrain; existing chunks are never
// repainted, so player builds and the original cavern remain intact.
export const prepareSilentBiome=origin=>prepareBiome(origin,'silent');
const biomeJobs=new Map();
export async function prepareBiome(origin,id){
 if(!cfg.biomes.catalog.some(b=>b.id===id))throw Error('Bioma no disponible.');
 const previous=biomeJobs.get(id)??Promise.resolve();
 const work=previous.catch(()=>{}).then(()=>visitBiome(origin,id));
 biomeJobs.set(id,work);
 try{return await work;}finally{if(biomeJobs.get(id)===work)biomeJobs.delete(id);}
}
async function visitBiome(origin,id){
 if(!cfg.biomes.catalog.some(b=>b.id===id))throw Error('Bioma no disponible.');
 let candidate;
 const cx=Math.floor(origin.x/16),cz=Math.floor(origin.z/16);
 outer:for(let ring=5;ring<=96;ring++)for(let dx=-ring;dx<=ring;dx++)for(const dz of (Math.abs(dx)===ring?Array.from({length:ring*2+1},(_,i)=>i-ring):[-ring,ring])){
  const x=(cx+dx)*16+8.5,z=(cz+dz)*16+8.5,t=surfaceAt(x,z);
  if(!hasGeneratedRecord(cx+dx,cz+dz)&&!t.solid&&[[0,0],[16,0],[-16,0],[0,16],[0,-16]].every(([dx,dz])=>biomeAt(x+dx,z+dz).id===id)){candidate={x,z,y:t.floor+1};break outer;}
 }
 if(!candidate)throw Error('No se encontró terreno nuevo cerca.');
 const d=world.getDimension(DIM),area='wl_'+id+'_preview';
 return leaseTerrain(d,area,candidate.x,candidate.z,2,async()=>{
  const tx=Math.floor(candidate.x/16),tz=Math.floor(candidate.z/16);
  for(let x=tx-1;x<=tx+1;x++)for(let z=tz-1;z<=tz+1;z++)await ensureChunk(x,z);
  for(let dx=-12;dx<=12;dx++)for(let dz=-12;dz<=12;dz++){const x=candidate.x+dx,z=candidate.z+dz,t=surfaceAt(x,z),p={x,y:t.floor+1,z};
   if(biomeAt(x,z).id===id&&!t.solid&&[0,1,2,3,4].every(y=>d.getBlock({...p,y:p.y+y})?.isAir)&&naturalGround(d.getBlock({...p,y:p.y-1})?.typeId))return p;
  }
  throw Error('No se encontró un punto de llegada libre.');
 });
}

// Occupancy is replayed against an in-memory chunk, never the edited world.
import {createOriginalTerrain,reconstructOriginalLayout} from './umbral-original-layout.js';
const originalTerrain=createOriginalTerrain({world,system,isGenerated,reconstruct:function*(cx,cz){
 return yield* reconstructOriginalLayout(cx,cz,{surfaceAt,decorateChunk:function*(d,x0,z0){
  yield* decorate(d,x0,z0,{surfaceAt,biomeAt,noise,hash});
  const site=caverns.saved(cx,cz);
  yield* decorateUmbralLandmarks(d,x0,z0,{surfaceAt:relief.landmarkSurfaceAt,biomeAt,hash,blendAt:relief.landmarkBlendAt,BlockPermutation,overlapsEntry:caverns.entryOverlap(site)});
  // Reproduce carved air and decorations in the virtual occupancy snapshot.
  if(site)yield* caverns.draw(site,cx,cz,(x,low,z,high,id)=>{
   for(let y=low;y<=high;y++)d.getBlock({x,y,z}).setPermutation({type:{id}});
  });
 }});
}});
export const originallyOccupied=originalTerrain.occupied;

// The admin travels to the mouth. The descent and both chambers remain playable.
// The admin preview owns one temporary area. Serialize overlapping requests
// so one visitor cannot remove another visitor's active ticket.
let previewQueue=Promise.resolve();
export function prepareCavern(origin,wanted){
 const visit=previewQueue.then(()=>prepareRegion(origin,wanted));
 previewQueue=visit.catch(()=>{});
 return visit;
}
async function prepareRegion(origin,wanted){
 const gx=Math.floor(origin.x/144),gz=Math.floor(origin.z/144);
 let site;
 outer:for(let ring=1;ring<=20;ring++){
  for(let i=-ring;i<=ring;i++)for(let j=-ring;j<=ring;j++){
   if(Math.max(Math.abs(i),Math.abs(j))!==ring)continue;
   site=caverns.plan(gx+i,gz+j,wanted);if(site)break outer;
  }
  await new Promise(resolve=>system.run(resolve));
 }
 if(!site)throw Error('No se encontró otra entrada cercana.');
 const dim=world.getDimension(DIM),area='wl_cavern_preview';
 const baseX=site.x/16,baseZ=site.z/16;
 const command='tickingarea add '+site.x+' 64 '+site.z+' '+(site.x+143)+' 64 '+(site.z+143)+' '+area+' true';
 const release=()=>{try{dim.runCommand('tickingarea remove '+area)}catch{}};
 try{
  // A fixed delay did not guarantee that the 81 columns had finished streaming.
  // Wait outside the shared terrain job so other players can keep exploring.
  const pause=()=>new Promise(resolve=>system.runTimeout(resolve,4));
  const loaded=(i,j)=>dim.isChunkLoaded({x:site.x+16*i+8,y:80,z:site.z+16*j+8});
  // On consecutive diagonal provinces a newly added area can inherit
  // the previous area's pending unload. Allow the removal to settle, then
  // check the complete footprint and renew a stalled ticket, at most twice.
  const firstMissing=()=>{
   for(let i=0;i<9;i++)for(let j=0;j<9;j++)if(!loaded(i,j))return [i,j];
  };
  for(let attempt=0;attempt<3;attempt++){
   release();await pause();await pause();
   let ok=false;
   try{ok=dim.runCommand(command).successCount>0}catch{}
   // Capacity errors can throw or report zero. Only retry this preflight,
   // never a region already being modified.
   for(let poll=0;ok&&poll<24;poll++){
    await pause();if(!firstMissing())break;
   }
   const missing=firstMissing();
   if(ok&&!missing)break;
   console.warn('[GRUTAS_CARGA] '+[site.x,site.z,attempt,ok,missing].join(' '));
   if(attempt===2)throw Error('La región aún se está cargando. Vuelve a intentar.');
  }
  let budget=20;
  for(let i=0;i<9;i++)for(let j=0;j<9;j++){
   for(;;){
    try{await ensureChunk(baseX+i,baseZ+j);break}
    catch(e){
     // Retry only a missed preflight, never a failed terrain write.
     if(e?.message!=='Chunk no cargado'||--budget<0)throw e;
     await pause();
    }
   }
  }
  const active=caverns.saved(baseX,baseZ);
  if(!active)throw Error('Esta región ya estaba explorada.');
  const {x,z}=localToWorld(active,5,7),y=active.top+1;
  if(!naturalGround(dim.getBlock({x,y:y-1,z})?.typeId)||![0,1,2].every(dy=>dim.getBlock({x,y:y+dy,z})?.isAir))throw Error('La entrada está ocupada.');
  const target=localToWorld(active,11,7);
  return {location:{x:x+.5,y,z:z+.5},facingLocation:{x:target.x+.5,y:y-1,z:target.z+.5}};
 }finally{release()}
}
