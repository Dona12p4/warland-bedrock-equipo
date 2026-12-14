import type {Dimension} from '@minecraft/server';
import type {ColossusKind,Point} from '../core/Colossi.js';
import {bodyColumns,landCandidates,turn,type Bearing} from '../core/ColossusSummon.js';
import {fitSupport,supportOffset,type HeightCell,type SupportProfile} from '../core/ColossusHeights.js';
import {eligibleSpecies} from '../core/EventSchedule.js';
import {isVanillaLeaf} from '../core/Vegetation.js';
import {inspectTerrainBlock,isProtectedTerrainBlock} from '../events/meteor/TerrainPlan.js';

export const soil=new Set(['grass_block','dirt','coarse_dirt','sand','red_sand','sandstone','stone','gravel','andesite','granite','diorite','terracotta','podzol','rooted_dirt','mud'].map(s=>'minecraft:'+s));
const soft=new Set(['vine','tall_grass','double_plant','large_fern','short_dry_grass','tall_dry_grass','bush','firefly_bush'].map(n=>'minecraft:'+n));
const plant=(id:string)=>soft.has(id)||inspectTerrainBlock(id)==='plant';
type Refusal='protección'|'agua o lava'|'suelo no apto'|'obstáculo'|'desnivel'|'jugador cerca'|'sin salida'|'bioma'|'sin carga';
type Ground={y:number;ceiling:number}|{reason:Refusal};
export type Site=Point&Bearing&SupportProfile;
export type ReadGround=(x:number,z:number)=>Ground;
type Excluded=(x:number,z:number,margin:number)=>boolean;
export const bodySize=(kind:ColossusKind)=>kind==='gorilla'?{length:1.8,width:1.7,height:3.8}:
  kind==='astral_centipede'?{length:7,width:2,height:2}:{length:4,width:1.8,height:5};
type Budget={columns:number;reads:number};
const budgetLimit={columns:180,reads:4096,centers:28};
const exhausted=Symbol('yield column search');

/** Descend through a canopy only to find support. Its lowest solid leaf is
 * retained as a ceiling. Lianas are passable, logs and bamboo are not. */
export function manualGround(d:Dimension,x:number,z:number,height:number,cost?:Budget,remote=false):Ground{
  let b=d.getTopmostBlock({x:Math.floor(x),z:Math.floor(z)});
  let ceiling=d.heightRange.max;
  const top=b?.y??ceiling;
  for(let n=0;b&&n<64;n++){
    if(cost)cost.reads++;
    if(b.isLiquid||b.isWaterlogged)return {reason:'agua o lava'};
    if(b.isAir||plant(b.typeId)||isVanillaLeaf(b.typeId)){
      if(isVanillaLeaf(b.typeId))ceiling=b.y;
      if(b.y<=d.heightRange.min)break;
      b=b.below();continue;
    }
    if(isProtectedTerrainBlock(b.typeId)||b.getComponent('minecraft:inventory'))return {reason:'protección'};
    if(b.typeId==='minecraft:powder_snow'||!soil.has(b.typeId)&&inspectTerrainBlock(b.typeId,'body_on_surface')!=='ground')
      return {reason:'suelo no apto'};
    if(remote){
      if(b.y<=d.heightRange.min)return {reason:'suelo no apto'};
      const below=b.below();if(cost)cost.reads++;
      if(!below||below.isLiquid||below.isWaterlogged)return {reason:'agua o lava'};
      if(isProtectedTerrainBlock(below.typeId)||below.getComponent('minecraft:inventory'))return {reason:'protección'};
      if(!soil.has(below.typeId)&&inspectTerrainBlock(below.typeId,'body_on_surface')!=='ground')return {reason:'suelo no apto'};
    }
    const y=b.y+1;
    if(y+height>ceiling)return {reason:'obstáculo'};
    // Some heightmaps omit plants and water above the last solid block.
    // No second traversal of the air gap already inspected during descent.
    for(let dy=top-b.y+1;dy<=Math.ceil(height);dy++){
      const above=b.above(dy);if(cost)cost.reads++;
      if(!above)return {reason:'obstáculo'};
      if(above.isLiquid||above.isWaterlogged)return {reason:'agua o lava'};
      if(!above.isAir&&!plant(above.typeId))return {reason:isProtectedTerrainBlock(above.typeId)||above.getComponent('minecraft:inventory')?'protección':'obstáculo'};
    }
    return {y,ceiling};
  }
  return {reason:'suelo no apto'};
}

export function terrainReader(kind:ColossusKind,d:Dimension,cost?:Budget,remote=false):ReadGround{
  const {height}=bodySize(kind),columns=new Map<string,Ground>(),chunks=new Map<string,boolean>();
  return (x,z)=>{
    x=Math.floor(x);z=Math.floor(z);
    const key=x+','+z,known=columns.get(key);
    if(known)return known;
    if(cost){
      if(cost.columns>=budgetLimit.columns||cost.reads+66>budgetLimit.reads)throw exhausted;
      cost.columns++;
    }
    const tile=(x>>4)+','+(z>>4);
    let loaded=chunks.get(tile);
    if(loaded===undefined){loaded=d.isChunkLoaded({x,y:64,z});chunks.set(tile,loaded);}
    const g:Ground=loaded?manualGround(d,x,z,height,cost,remote):{reason:'sin carga'};
    columns.set(key,g);return g;
  };
}

export function probeBody(kind:ColossusKind,read:ReadGround,excluded:Excluded){
  const {length,width,height}=bodySize(kind);
  return (x:number,z:number,h:Bearing,padding=0,lift=0):SupportProfile|{reason:Refusal}=>{
    if(excluded(x,z,length+1+padding))return {reason:'protección'};
    const center=read(x,z);
    if('reason' in center)return center;
    const cells:(HeightCell&{ceiling:number})[]=[];
    const halfCell=(Math.abs(h.dx)+Math.abs(h.dz))/2;
    for(const cell of bodyColumns(x,z,h,length,width,padding)){
      const g=read(cell.x,cell.z);
      if('reason' in g)return g;
      cells.push({...cell,y:g.y,ceiling:g.ceiling,radius2:(cell.x+.5-x)**2+(cell.z+.5-z)**2,along:(cell.x+.5-x)*h.dx+(cell.z+.5-z)*h.dz});
    }
    if(kind==='gorilla'){
      let y=center.y;
      for(const along of [-.72,.9])for(const side of [-.8,.8]){
        const ground=read(x+h.dx*along-h.dz*side,z+h.dz*along+h.dx*side);
        if('reason' in ground)return ground;
        y=Math.max(y,ground.y);
      }
      if(y-center.y>1||cells.some(cell=>cell.y>y+1))return {reason:'desnivel'};
      if(cells.some(cell=>cell.ceiling<y+height+lift))return {reason:'obstáculo'};
      return {y,front:0,rear:0};
    }
    const profile=fitSupport(cells,kind==='astral_centipede',halfCell);
    if(!profile)return {reason:'desnivel'};
    for(const c of cells){
      const top=profile.y+Math.max(supportOffset(profile,c.along-halfCell),supportOffset(profile,c.along+halfCell),supportOffset(profile,c.along))+height;
      if(top>c.ceiling)return {reason:'obstáculo'};
    }
    return profile;
  };
}

type Probe=ReturnType<typeof probeBody>;
type Center=Pick<Point,'x'|'z'>;
type Stats={remote:boolean;centers:number;columns:number;reads:number;maxReads:number;ticks:number;loads:number;exit:number;refusals:Partial<Record<Refusal,number>>};
type Hooks={load:(p:Point)=>Promise<void>;wait:()=>Promise<void>;excluded:Excluded;current:()=>boolean;tick:()=>number;
  diagnostics?:(s:Stats)=>void};

function permittedOrigin(d:Dimension,p:Center,kind:ColossusKind,remote:boolean,read:ReadGround,excluded:Excluded):Refusal|undefined{
  if(excluded(p.x,p.z,remote?10:bodySize(kind).length+1))return 'protección';
  const g=read(p.x,p.z);
  if('reason'in g)return g.reason;
  if(remote&&eligibleSpecies(d.getBiome({x:p.x,z:p.z,y:g.y}).id,kind)!==kind)return 'bioma';
}

// The first three blocks must be usable with the same columns, headroom
// and grade constraints as walking. A 900-block route can turn later.
const exitBlocks=3;
function clearRoute(p:Site,probe:Probe,kind:ColossusKind,remote:boolean,excluded:Excluded){
  const gorilla=kind==='gorilla',stride=gorilla?.25:1;
  let y=p.y;
  for(let step=stride;step<=exitBlocks;step+=stride){
    const at=gorilla?step:step-stride/2;
    const x=p.x+at*p.dx,z=p.z+at*p.dz;
    if(remote&&excluded(x,z,7))return false;
    const next=probe(x,z,p,gorilla?0:stride/2);
    if('reason'in next)return false;
    const level=next.y+supportOffset(next,gorilla?0:stride/2);
    if(Math.abs(y-level)>(gorilla?1.05:2))return false;
    y=level;
  }
  return true;
}

export async function findLandSite(d:Dimension,kind:ColossusKind,at:Point,h:Bearing,remote:boolean,ctx:Hooks):Promise<Site>{
  const start=ctx.tick(),stats:Stats={remote,centers:0,columns:0,reads:0,maxReads:0,ticks:0,loads:0,exit:0,refusals:{}};
  const reasons=stats.refusals;
  const note=(reason:Refusal)=>{reasons[reason]=(reasons[reason]??0)+1;};
  const check=()=>{if(!ctx.current())throw Error('[Venue] Búsqueda cancelada.');};
  const cost={columns:0,reads:0};
  let within=0;
  const flush=()=>{
    stats.maxReads=Math.max(stats.maxReads,cost.reads);
    stats.columns+=cost.columns;stats.reads+=cost.reads;
    cost.columns=cost.reads=within=0;
  };
  const yieldTick=async()=>{flush();await ctx.wait();check();};
  const timedOut=()=>ctx.tick()-start>=(remote?18:52);
  const radius=bodySize(kind).length+1;
  let read=terrainReader(kind,d,cost,remote);
  const inspect=(p:Center,headings:readonly Bearing[],sample:ReadGround):Site|Refusal=>{
    const rejected=permittedOrigin(d,p,kind,remote,sample,ctx.excluded);
    if(rejected)return rejected;
    const probe=probeBody(kind,sample,ctx.excluded);
    let last:Refusal='obstáculo';
    for(const heading of headings){
      const ground=probe(p.x,p.z,heading);
      if('reason'in ground){last=ground.reason;continue;}
      const site={...p,...ground,dx:heading.dx,dz:heading.dz};
      if(d.getPlayers({location:site,maxDistance:radius}).length)return 'jugador cerca';
      if(clearRoute(site,probe,kind,remote,ctx.excluded))return site;
      last='sin salida';
    }
    return last;
  };
  const headings=[0,90,-90,180,45,-45,135,-135].map(a=>turn(h,a));
  const deferred:Center[]=[];
  const load=async(p:Point)=>{
    const before=ctx.tick();
    await ctx.load(p);stats.loads++;check();
    if(ctx.tick()!==before)flush();
  };
  try{
    for(const candidates of [landCandidates(at,h,remote),deferred]){
      for(const p of candidates){
        check();if(timedOut())break;
        if(within>=budgetLimit.centers)await yieldTick();
        const available=d.isChunkLoaded({...p,y:at.y});
        if(!available){
          if(!remote&&candidates!==deferred&&deferred.length<24)deferred.push(p);
          if(candidates!==deferred)continue;
          await load({...p,y:at.y});
          read=terrainReader(kind,d,cost,remote);
        }
        within++;stats.centers++;
        let found:Site|Refusal;
        for(;;){
          try{found=inspect(p,headings,read);break;}
          catch(error){
            if(error!==exhausted)throw error;
            if(timedOut()){found='sin carga';break;}
            // Cached cells are for discovery only. The accepted route is
            // always sampled again with fresh columns after the last await.
            await yieldTick();
          }
        }
        if(typeof found==='string'){note(found);continue;}
        await load(found);
        if(cost.columns||cost.reads)await yieldTick();
        // One final synchronous check protects against edits, new players
        // and cancellations during loading. Never retain a stale candidate.
        const fresh=terrainReader(kind,d,cost,remote);
        let current:Site|Refusal;
        try{current=inspect(p,[found],fresh);}
        catch(error){
          if(error!==exhausted)throw error;
          current='sin carga';
        }
        if(typeof current!=='string'){stats.exit=exitBlocks;return current;}
        note(current);read=fresh;
      }
    }
    const summary=(Object.keys(reasons) as Refusal[]).sort((a,b)=>reasons[b]!-reasons[a]!).slice(0,2).join(' y ')||'sin carga';
    throw Error('[Venue] '+(remote?'Sin salida segura en el sector.':'Sin sitio seguro a 40 bloques.')+' Motivos más frecuentes: '+summary+'.');
  }finally{
    flush();stats.ticks=ctx.tick()-start;ctx.diagnostics?.(stats);
  }
}
