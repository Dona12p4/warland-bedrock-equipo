// Local bounded escape check. Never scans unloaded chunks or edits the map.
// A search reaching its budget is inconclusive, not evidence of a trap.
const PASS=/(?:^minecraft:(?:air|cave_air|water|flowing_water|light_block|short_grass|tallgrass|fern|large_fern|deadbush|vine|glow_lichen|torch|redstone_torch|soul_torch|redstone_wire|rail|golden_rail|detector_rail|activator_rail|trip_wire|tripwire_hook|standing_sign|wall_sign|yellow_flower|red_flower|snow_layer|seagrass|tall_seagrass|kelp|ladder)$|_flower$|_sapling$|_button$|_pressure_plate$|_sign$)/;
function open(b){return !!b&&(b.isAir||b.isLiquid||PASS.test(b.typeId)||(/(?:door|fence_gate)$/.test(b.typeId)&&b.permutation?.getState('open_bit')===true))}
const FLOOR_BAD=/water|lava|fence|wall$|door$|gate$|cactus|campfire|magma|powder_snow/;
export function escapeProbe(d,p,budget=256){
 const ox=Math.floor(p.x),oz=Math.floor(p.z),oy=Math.floor(p.y+.1),cache=new Map();let reads=0;
 const block=(x,y,z)=>{const k=x+':'+y+':'+z;if(!cache.has(k)){try{cache.set(k,d.getBlock({x,y,z}));reads++}catch{cache.set(k,undefined)}}return cache.get(k)};
 const stand=(x,y,z)=>{const a=block(x,y,z),b=block(x,y+1,z),floor=block(x,y-1,z);if(!a||!b||!floor)throw Error('unloaded');return open(a)&&open(b)&&!open(floor)&&!FLOOR_BAD.test(floor.typeId)};
 try{
  // Swimming/climbing, stairs, slabs and airborne motion are not a proven trap.
  if(!stand(ox,oy,oz))return {trapped:false,known:false,reads};
  const q=[[ox,oy,oz]],seen=new Set([ox+':'+oy+':'+oz]);
  for(let i=0;i<q.length;i++){
   if(i>=budget)return {trapped:false,known:false,reads};
   const [x,y,z]=q[i];if(Math.abs(x-ox)>=6||Math.abs(z-oz)>=6)return {trapped:false,known:true,reads};
   for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]])for(const dy of [0,1,-1,-2]){
    const nx=x+dx,nz=z+dz,ny=y+dy,key=nx+':'+ny+':'+nz;
    if(seen.has(key)||!stand(nx,ny,nz))continue;
    if(dy===1&&!open(block(x,y+2,z)))continue;
    seen.add(key);q.push([nx,ny,nz]);break;
   }
  }
  return {trapped:true,known:true,reads,nodes:q.length};
 }catch{return {trapped:false,known:false,reads}}
}
export function safeLanding(d,p){
 try{const b=d.getBlock({x:Math.floor(p.x),y:Math.floor(p.y),z:Math.floor(p.z)}),h=d.getBlock({x:Math.floor(p.x),y:Math.floor(p.y)+1,z:Math.floor(p.z)});const floor=d.getBlock({x:Math.floor(p.x),y:Math.floor(p.y)-1,z:Math.floor(p.z)});return !!b&&!!h&&!!floor&&open(b)&&open(h)&&!b.isLiquid&&!h.isLiquid&&!b.isWaterlogged&&!h.isWaterlogged&&!floor.isLiquid&&floor.isSolid!==false&&!open(floor)&&!FLOOR_BAD.test(floor.typeId)}catch{return false}
}

// Personal origins keep the exact, sometimes fractional, position saved on entry.
// Inspect the standing player's occupied blocks, including a possible third row.
export function originFootprint(p){
 const x=Math.floor(p.x-.3),z=Math.floor(p.z-.3),y=Math.floor(p.y);
 const right=Math.ceil(p.x+.3)-1,back=Math.ceil(p.z+.3)-1,top=Math.ceil(p.y+1.8)-1;
 if(![x,y,z,right,back,top].every(Number.isSafeInteger)||right<x||back<z||top<y||
    right-x>1||back-z>1||top-y>2)return;
 return {x,y,z,right,back,top};
}
export function safeOrigin(d,p,box){
 if(!box||!safeLanding(d,p))return false;
 const {x,y,z,right,back,top}=box;
 try{
  for(let i=x;i<=right;i++)for(let k=z;k<=back;k++){
   const center=i===Math.floor(p.x)&&k===Math.floor(p.z);
   if(!center){
    const floor=d.getBlock({x:i,y:y-1,z:k});
    if(!floor||/magma|campfire|cactus|powder_snow|lava|pointed_dripstone/.test(floor.typeId))return false;
   }
   for(let j=center?y+2:y;j<=top;j++){
    const b=d.getBlock({x:i,y:j,z:k});
    if(!open(b)||b.isLiquid||b.isWaterlogged)return false;
   }
  }
  return true;
 }catch{return false}
}
