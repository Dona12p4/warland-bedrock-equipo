import {BlockVolume} from '@minecraft/server';
const cell=p=>p.x+','+p.y+','+p.z;
const natural=id=>id.startsWith('warland:umbral_');
export function shellPresent(d,cx,cz){
 if(!d.isChunkLoaded({x:cx*16+8,y:80,z:cz*16+8}))return false;
 // Generated bedrock at either extreme cannot be natural End island terrain.
 // A few deliberately mined creative-mode blocks are not corruption.
 for(const [x,y,z]of [[0,0,0],[15,255,15],[7,0,7],[7,255,7]])if(d.getBlock({x:cx*16+x,y,z:cz*16+z})?.typeId==='minecraft:bedrock')return true;
 return false;
}
export function createChunkIntegrity({system,dimension,recorded}){
 const cache=new Map();
 function ready(cx,cz){
  if(!recorded(cx,cz))return false;
  const key=cx+','+cz,c=cache.get(key);if(c&&c.until>system.currentTick)return c.ready;
  let ok=false;try{ok=shellPresent(dimension(),cx,cz);}catch{}
  cache.set(key,{ready:ok,until:system.currentTick+(ok?200:10)});
  if(cache.size>1024)cache.delete(cache.keys().next().value);return ok;
 }
 function accept(cx,cz){cache.set(cx+','+cz,{ready:true,until:system.currentTick+200});}
 return {ready,accept};
}
// A partial *new* chunk may contain both our temporary solids and real builds.
// Keep the pre-existing coordinates and new player placements. One bit per
// cell, at most 16 KiB of plain hexadecimal, only while work is unfinished.
const offset=p=>((p.y&255)<<8)|((p.x&15)<<4)|(p.z&15);
const temporary=new Set(('basalt bedrock calcite cobbled_deepslate dark_prismarine deepslate deepslate_tiles netherrack polished_basalt prismarine sculk sculk_vein sculk_sensor sculk_shrieker campfire fire lava flowing_lava water flowing_water sea_lantern').split(' ').map(s=>'minecraft:'+s));
const terrainMaterial=id=>temporary.has(id)||natural(id)||id.startsWith('warland:nacar_');
export function chunkDraft(world,key){
 const value=world.getDynamicProperty(key);
 if(value!==undefined&&(typeof value!=='string'||value.length>16387||!/^v1:[0-9a-f]*$/.test(value)))
  throw Error('Registro parcial desconocido; no se modificó el terreno.');
 const bytes=value?.slice(3)??'', bits=new Map(),edits=[];
 for(let i=0;i<bytes.length;i++)if(bytes[i]!=='0')bits.set(i,parseInt(bytes[i],16));
 let end=bytes.length,ready=value!==undefined,guard;
 const mark=p=>{const n=offset(p),i=n>>2;bits.set(i,(bits.get(i)??0)|(1<<(n&3)));end=Math.max(end,i+1);};
 const persist=()=>{
  const digits=new Array(end).fill('0');
  for(const [i,n] of bits)digits[i]=n.toString(16);
  world.setDynamicProperty(key,'v1:'+digits.join(''));
  ready=true;
 };
 return {
  retry:ready,
  owns(p){const n=offset(p);return !!((bits.get(n>>2)??0)&(1<<(n&3)));},
  remember(p){mark(p);if(guard)guard(p);else edits.push({...p});if(ready)persist();},
  begin(protect,cells){
   guard=protect;
   for(const p of edits)protect(p);
   for(const key of cells){const [x,y,z]=key.split(',').map(Number);mark({x,y,z});}
   persist();
  }
 };
}
export function* preservingDimension(d,cx,cz,{recorded=false,cityAt,draft,beforeWrite}={}){
 const x0=cx*16,z0=cz*16,volume=new BlockVolume({x:x0,y:0,z:z0},{x:x0+15,y:255,z:z0+15});
 // Snapshot only foreign cells. Chests, their NBT/inventories, redstone and
 // player structures are left in place, not removed and recreated later.
 const foreign=d.getBlocks(volume,{excludeTypes:['minecraft:air','minecraft:end_stone']});
 const protectedCells=new Set(),columns=new Map();let naturalCount=0,visited=0;
 const protect=p=>{
  const id=cell(p);if(protectedCells.has(id))return;
  protectedCells.add(id);const k=p.x+','+p.z;
  if(!columns.has(k))columns.set(k,[]);
  const ys=columns.get(k);ys.push(p.y);
  if(ys.length>1&&ys[ys.length-2]>p.y)ys.sort((a,b)=>a-b);
 };
 for(const p of foreign.getBlockLocationIterator()){
  if(++visited%128===0)yield;
  const b=d.getBlock(p);if(!b)throw Error('Chunk descargado durante inspeccion');
  if(!recorded&&draft?.owns(p)){protect(p);continue;}
  // No recovery by block type alone on old chunks or recorded terrain.
  if(!recorded&&draft?.retry&&terrainMaterial(b.typeId)&&!b.isWaterlogged)continue;
  if(cityAt&&(yield* cityAt(p,b)))continue;
  if(natural(b.typeId))naturalCount++;
  if(recorded&&naturalCount>=1024)return {dimension:d,adopt:true,preserved:0};
  // Water from a neighbouring pool can reach the bottom of an unbuilt
  // chunk before its floor exists. Seal that one layer on first generation.
  // Never replace recorded cells, waterlogged blocks or a pool above y=0.
  if(!recorded&&p.y===0&&(b.typeId==='minecraft:water'||b.typeId==='minecraft:flowing_water'))continue;
  // Keep native obsidian pillars except for the bedrock seal under them.
  if(p.y===0&&b.typeId==='minecraft:obsidian'&&Math.abs(Math.hypot(p.x+.5,p.z+.5)-43)<9)continue;
  protect(p);
 }
 if(!d.isChunkLoaded({x:x0+8,y:80,z:z0+8}))throw Error('Chunk descargado antes de reparar');
 if(!recorded&&draft)draft.begin(protect,protectedCells);
 if(!draft&&!protectedCells.size&&!beforeWrite)return {dimension:d,adopt:false,preserved:0};
 const proxy={
  isChunkLoaded:p=>d.isChunkLoaded(p),
  getBlock(p){const b=d.getBlock(p);if(!b)return undefined;return {
   get typeId(){return b.typeId;},get isAir(){return b.isAir;},
   setPermutation(permutation){if(!protectedCells.has(cell(p))){beforeWrite?.();b.setPermutation(permutation);}}
  };},
  fillBlocks(v,type){
   beforeWrite?.();
   if(!protectedCells.size)return d.fillBlocks(v,type);
   const a=v.getMin(),b=v.getMax();let skip=0;
   for(let x=a.x;x<=b.x;x++)for(let z=a.z;z<=b.z;z++)for(const y of columns.get(x+','+z)??[])if(y>=a.y&&y<=b.y)skip++;
   if(!skip)return d.fillBlocks(v,type);
   let written=0;
   for(let x=a.x;x<=b.x;x++)for(let z=a.z;z<=b.z;z++){
    let from=a.y;const blocked=(columns.get(x+','+z)??[]).filter(y=>y>=a.y&&y<=b.y);
    for(const stop of [...blocked,b.y+1]){
     if(stop>from)written+=d.fillBlocks(new BlockVolume({x,y:from,z},{x,y:stop-1,z}),type).getCapacity();from=stop+1;
    }
   }
   return {getCapacity:()=>written,warlandSkipped:skip};
  }
 };
 return {dimension:proxy,adopt:false,preserved:protectedCells.size};
}
