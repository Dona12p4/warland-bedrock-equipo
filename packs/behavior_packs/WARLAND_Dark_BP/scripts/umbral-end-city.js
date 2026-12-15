// Bedrock's structure tag describes a volume, not the provenance of each
// block. Require a connected piece of the native architecture as well.
// No container, block entity, water or custom Umbral block in this palette.
const palette=['purpur_block','purpur_pillar','purpur_stairs','purpur_slab',
 'end_bricks','end_rod','magenta_stained_glass','ladder'].map(n=>'minecraft:'+n);
const core=new Set(palette.slice(0,5));
const end=d=>d?.id==='minecraft:the_end'||d?.id==='the_end';
const inside=(d,p)=>d.getGeneratedStructures(p).includes('minecraft:end_city');
const key=p=>p.x+','+p.y+','+p.z;
const section=p=>'wl_city_edit_'+[p.x,p.y,p.z].map(v=>Math.floor(v/16)).join('_');
const offset=p=>((p.x&15)<<8)|((p.y&15)<<4)|(p.z&15);

// Remember the exceptional case of building with city materials inside
// an actual city, including edits made while a repair job is yielding.
export function rememberCityEdit(world,block){
 if(!end(block.dimension)||!palette.includes(block.typeId))return;
 markEdit(world,block.location);
}
function markEdit(world,p){
 // The bounding box may not be reported until neighbouring chunks finish.
 // Record the edit immediately, even when there is no structure tag yet.
 const k=section(p),v=JSON.parse(world.getDynamicProperty(k)??'[]'),i=offset(p);
 if(!v.includes(i)){v.push(i);world.setDynamicProperty(k,JSON.stringify(v));}
}
// Reuse the parsed section across the current inspection only. A yield
// can include a placement, so never ignore a change to the source string.
function editLookup(world){
 const sections=new Map();
 return p=>{
  const k=section(p),raw=world.getDynamicProperty(k);
  if(raw===undefined)return false;
  let saved=sections.get(k);
  if(!saved||saved.raw!==raw){
   saved={raw,values:new Set(JSON.parse(raw))};sections.set(k,saved);
  }
  return saved.values.has(offset(p));
 };
}
export function moveCityEdits(world,event,remember){
 if(!end(event.dimension))return;
 const side=event.block.permutation.getState('facing_direction');
 const vector=[[0,1,0],[0,-1,0],[0,0,1],[0,0,-1],[1,0,0],[-1,0,0]][side];
 if(!vector)return;
 const [x,y,z]=vector.map(n=>n*(event.isExpanding?1:-1)),edited=editLookup(world);
 // Snapshot first, otherwise a marked block could flag the whole piston chain.
 const moved=event.piston.getAttachedBlocksLocations().filter(edited);
 for(const p of moved){
  const dest={x:p.x+x,y:p.y+y,z:p.z+z};
  if(dest.y<0||dest.y>255)continue;
  markEdit(world,dest);
  remember?.(dest);
 }
}
function occupied(d,parts){
 if(!d.getPlayers || !parts.size)return false;
 for(const player of d.getPlayers()){
  if(String(player.getGameMode?.()).toLowerCase()==='spectator')continue;
  const {x,y,z}=player.location;
  // Include the footprint across block boundaries and the player's head.
  for(let i=Math.floor(x-.31);i<=Math.floor(x+.31);i++)
   for(let j=Math.floor(z-.31);j<=Math.floor(z+.31);j++)
    for(let h=Math.floor(y-.99);h<=Math.floor(y+1.8);h++)
     if(parts.has(i+','+h+','+j))return true;
 }
 return false;
}

export function* cityCells(d,world,BlockVolume,cx,cz){
 const found=new Map(),parts=new Map(),edited=editLookup(world);
 if(!end(d)||typeof d.getGeneratedStructures!=='function')return parts;
 const x=cx*16,z=cz*16;
 const box=new BlockVolume({x,y:1,z},{x:x+15,y:254,z:z+15});
 const chests=[];
 const scan=d.getBlocks(box,{includeTypes:[...palette,'minecraft:chest']});
 let visits=0,totalMasonry=0;
 for(const p of scan.getBlockLocationIterator()){
  if(++visits%64===0)yield;
  const b=d.getBlock(p);
  if(!b)throw Error('Ciudad del End descargada');
  if(b.typeId==='minecraft:chest'){
   if(!b.isWaterlogged&&inside(d,p))chests.push({...p});
   continue;
  }
  if(!palette.includes(b.typeId)||b.isWaterlogged||edited(p)||!inside(d,p))continue;
  if(core.has(b.typeId))totalMasonry++;
  found.set(key(p),{p:{...p},id:b.typeId});
 }
 // Count diagonal joins on stepped bridges. An isolated player-placed
 // ladder, window or single decorative block is never enough evidence.
 for(const [k,first] of found){
  found.delete(k);
  const group=[first];let masonry=0;
  for(const row of group){
   if(++visits%48===0)yield;
   if(core.has(row.id))masonry++;
   const {x,y,z}=row.p;
   for(let a=x-1;a<=x+1;a++)for(let b=y-1;b<=y+1;b++)for(let c=z-1;c<=z+1;c++){
    const n=a+','+b+','+c,v=found.get(n);
    if(v){found.delete(n);group.push(v);}
   }
  }
  // Roof tips can be a single stair jutting over a chunk boundary.
  // The adjoining chunk may already have been cleared. Only include
  // these exact edge trims in a chunk with substantial tagged masonry.
  const trim=masonry>0&&totalMasonry>=16&&group.every(({p,id})=>
   (id==='minecraft:purpur_stairs'||id==='minecraft:end_rod')&&
   (p.x===x||p.x===x+15||p.z===z||p.z===z+15));
  if(masonry>=4||trim)for(const row of group)parts.set(key(row.p),row);
 }
 // Only reuse an existing piece of confirmed masonry directly under a
 // chest. Never touch a container, infer ownership, or fill an old empty gap.
 for(const chest of chests){
  const row=parts.get(key({...chest,y:chest.y-1}));
  if(row&&core.has(row.id))row.plinth=true;
 }
 return parts;
}

// New terrain already visits all foreign cells. Avoid a second volume scan
// entirely unless we actually see a potential piece of a city.
export function cityFilter(d,world,BlockVolume,cx,cz,identified,bases){
 const edited=editLookup(world);
 let parts;
 return function* (p,block){
  if(!palette.includes(block.typeId))return false;
  if(!parts){
   parts=yield* cityCells(d,world,BlockVolume,cx,cz);
   if(parts.size)identified?.(cx,cz);
   if(occupied(d,parts))throw Error('Estructura ocupada. Se reintentará la generación.');
  }
  const row=parts.get(key(p));
  if(row?.id!==block.typeId||edited(p))return false;
  if(row.plinth)bases?.push({...p});
  return true;
 };
}

// On an existing chunk restore just the architecture, never run terrain
// generation a second time. Recheck after yields and retry on unload.
export function* repairCity(d,world,BlockVolume,cx,cz,surfaceAt,blocked=()=>false){
 const parts=yield* cityCells(d,world,BlockVolume,cx,cz);
 let count=0,visited=0;
 const columns=new Map(),edited=editLookup(world);
 for(const {p,id,plinth} of parts.values()){
  if(visited&&visited%48===0)yield;
  if(visited++%48===0&&(blocked(cx,cz)||occupied(d,parts)))return -1;
  const block=d.getBlock(p);
  if(!block)throw Error('Ciudad del End descargada');
  if(block.typeId!==id||block.isWaterlogged||edited(p))continue;
  if(plinth && d.getBlock({...p,y:p.y+1})?.typeId==='minecraft:chest'){
   block.setType('warland:umbral_tile');count++;continue;
  }
  const k=p.x+','+p.z;
  // A neighbouring column can still be native. Air can be converted
  // normally by ensureChunk. Never seed an artificial stone obstruction.
  if(!surfaceAt){block.setType('minecraft:air');count++;continue;}
  if(!columns.has(k))columns.set(k,surfaceAt(p.x,p.z));
  const t=columns.get(k);
  block.setType(p.y<=t.floor||p.y>=t.ceiling?'warland:umbral_stone':
   t.solid?'warland:umbral_pillar':'minecraft:air');
  count++;
 }
 return count;
}

// Bedrock can finish a bridge after WARLAND seals either side. A successful
// scan buys a deadline, never a permanent exemption. The near pass is
// independent of the terrain builder's two slots and visits the centre first.
const rings=[];
for(let r=0;r<=3;r++)for(let x=-r;x<=r;x++)for(let z=-r;z<=r;z++)
 if(Math.max(Math.abs(x),Math.abs(z))===r)rings.push([x,z]);

export function createCitySurvey({world,system,BlockVolume,dimension,surfaceAt,
                                  blocked=()=>false,converted=()=>true}){
 const seen=new Map(),queue=new Map();
 let running=false;
 const tick=()=>system.currentTick??0;
 function mark(k,delay,settled,city=seen.get(k)?.city??false,quiet=0){
  const now=tick();
  seen.delete(k);
  seen.set(k,{due:now+delay,last:now,settled,city,quiet});
  if(seen.size>4096)seen.delete(seen.keys().next().value);
 }
 function identified(cx,cz){
  mark(cx+','+cz,0,false,true);
 }
 function complete(cx,cz){
  // Both first generation and adoption of older shells need a second look.
  mark(cx+','+cz,10,false);
 }
 function* work(){
  try{
   let started=tick(),admitted=0;
   for(const [k,[cx,cz]] of queue){
    if(started!==tick()){started=tick();admitted=0;}
    if(admitted>=4&&system.run)break;
    try{
     const d=dimension(),p={x:cx*16+8,y:80,z:cz*16+8};
     if(!end(d)||blocked(cx,cz))continue;
     if(!d.isChunkLoaded(p)){seen.delete(k);continue;}
     admitted++;
     const ready=converted(d,cx,cz);
     const dirty=()=>blocked(cx,cz)||!d.isChunkLoaded(p);
     const count=yield* repairCity(d,world,BlockVolume,cx,cz,ready?surfaceAt:null,dirty);
     if(dirty())continue;
     if(count<0){mark(k,40,false);continue;}
     // Revisit shortly after first contact, conversion or removal. Stagger
     // routine scans. They run only while someone observes the area.
     // Only a confirmed city merits frequent checks. Ordinary chunks
     // retain the longer deadline even when one nearby chunk is a tower.
     // After twelve consecutive clean passes, back off even in a known
     // tower. A revisit or fresh masonry immediately restores fast checks.
     const prior=seen.get(k),quiet=count>0?0:(prior?.quiet??0)+1;
     const city=count>0||!!prior?.city&&quiet<12;
     const spread=Math.abs(cx*7+cz*13);
     const delay=city?10+spread%10:!prior?.settled?30:400+spread%80;
     mark(k,delay,true,city,quiet);
     if(count)console.warn('[UMBRAL] Ciudad del End reparada '+k+' ('+count+')');
    }catch(e){
     mark(k,20,false);
     if(dimension().isChunkLoaded({x:cx*16+8,y:80,z:cz*16+8}))console.warn('[UMBRAL] Ciudad pendiente '+k+': '+e);
    }finally{queue.delete(k);}
    yield;
   }
  }finally{
   if(queue.size&&system.run)system.run(()=>system.runJob(work()));
   else running=false;
  }
 }
 function observe(cx,cz,near=false){
  const k=cx+','+cz,prior=seen.get(k),now=tick();
  if(prior){
   const away=near&&now-prior.last>=40;
   if(near)prior.last=now;
   if(!away&&prior.due>now)return;
   if(away){prior.due=now;prior.settled=false;}
  }
  if(queue.size>=64||queue.has(k)||blocked(cx,cz))return;
  queue.set(k,[cx,cz]);
  if(!running){running=true;system.runJob(work());}
 }
 function watch(player){
  if(!end(player.dimension))return;
  const cx=Math.floor(player.location.x/16),cz=Math.floor(player.location.z/16);
  for(const [x,z] of rings)observe(cx+x,cz+z,true);
 }
 return {observe,complete,watch,identified};
}
