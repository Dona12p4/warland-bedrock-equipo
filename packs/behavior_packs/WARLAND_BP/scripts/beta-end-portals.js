import {world,system,BlockVolume} from '@minecraft/server';

// Vanilla End access is disabled in the beta. WARLAND rifts, Nether portals,
// inventories and the surrounding stronghold/terrain are not touched.
export const END_PORTAL_BLOCKS=Object.freeze(['minecraft:end_portal','minecraft:end_portal_frame','minecraft:end_gateway']);
const filter={includeTypes:[...END_PORTAL_BLOCKS]},queue=[],queued=new Set(),done=new Set();
const keyFor=(d,x,z)=>`${d.id}:${x}:${z}`;
export function clearEndPortalVolume(d,from,to){
 return d.fillBlocks(new BlockVolume(from,to),'minecraft:air',{blockFilter:filter});
}
export function enqueueEndPortalChunk(d,x,z){
 const key=keyFor(d,x,z);
 if(done.has(key)||queued.has(key)||queue.length>=128)return false;
 queue.push({d,x,z,key,y:d.heightRange.min});queued.add(key);return true;
}
export const endPortalCleanupDebug=()=>({queued:queue.length,completed:done.size});
// One native, filtered 16x16x8 slice per two ticks; no global block scan,
// ticking areas or forced chunk loads. Failed/unloaded chunks remain retryable.
system.runInterval(()=>{
 const s=queue[0];if(!s)return;
 try{
  const top=Math.min(s.y+7,s.d.heightRange.max-1);
  clearEndPortalVolume(s.d,{x:s.x*16,y:s.y,z:s.z*16},{x:s.x*16+15,y:top,z:s.z*16+15});
  s.y=top+1;if(s.y<s.d.heightRange.max)return;
  done.add(s.key);if(done.size>2048)done.delete(done.values().next().value);
 }catch{} // A future player pass will enqueue unloaded chunks again.
 queue.shift();queued.delete(s.key);
},2);
let cursor=0;
system.runInterval(()=>{
 const players=world.getAllPlayers();if(!players.length)return;
 const p=players[cursor++%players.length];
 try{
  const d=p.dimension,x=Math.floor(p.location.x),y=Math.floor(p.location.y),z=Math.floor(p.location.z);
  // Remove newly generated gateways/frames before a nearby player uses them.
  d.fillBlocks(new BlockVolume({x:x-4,y:Math.max(d.heightRange.min,y-3),z:z-4},
   {x:x+4,y:Math.min(d.heightRange.max-1,y+4),z:z+4}),'minecraft:air',
   {blockFilter:filter,ignoreChunkBoundErrors:true});
  const cx=Math.floor(x/16),cz=Math.floor(z/16);
  for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)enqueueEndPortalChunk(d,cx+dx,cz+dz);
 }catch{}
},4);
world.beforeEvents.playerInteractWithBlock.subscribe(e=>{
 if(!END_PORTAL_BLOCKS.includes(e.block.typeId))return;
 e.cancel=true;const d=e.block.dimension,at={...e.block.location};
 system.run(()=>{try{const b=d.getBlock(at);if(b&&END_PORTAL_BLOCKS.includes(b.typeId))b.setType('minecraft:air');}catch{}});
});
world.beforeEvents.itemUse.subscribe(e=>{if(END_PORTAL_BLOCKS.includes(e.itemStack?.typeId))e.cancel=true;});
world.afterEvents.playerPlaceBlock.subscribe(e=>{
 if(END_PORTAL_BLOCKS.includes(e.block.typeId))e.block.setType('minecraft:air');
});
