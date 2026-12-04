// Bounded read-only shoreline check. A bridge stops the scan before water;
// an unloaded column is unknown and never becomes a saved landing point.
const water=b=>!!b&&(b.isLiquid||/:(?:flowing_water|water|bubble_column|lava|flowing_lava)$/.test(b.typeId));
const soft=b=>!!b&&(b.isAir||/:(?:short_grass|tallgrass|fern|large_fern|vine|glow_lichen|light_block|torch|redstone_wire|snow_layer)$/.test(b.typeId)||/_flower$/.test(b.typeId));
export function shoreProbe(d,at,velocity={x:0,y:0,z:0}){
 const cache=new Map();let reads=0;
 function block(x,y,z){const k=x+':'+y+':'+z;if(!cache.has(k)){reads++;try{cache.set(k,d.getBlock({x,y,z}))}catch{cache.set(k,undefined)}}return cache.get(k)}
 function column(x,z){
  x=Math.floor(x);z=Math.floor(z);
  const top=Math.floor(at.y+.05);
  for(let y=top;y>=top-8;y--){
   const b=block(x,y,z);if(!b)return 'unknown';if(water(b)||(y===top&&b.isWaterlogged===true))return 'water';
   if(!soft(b))return y<top?'dry':'wall';
  }
  return 'drop';
 }
 const speed=Math.hypot(velocity.x,velocity.z),look=Math.min(1.4,.55+speed*2),dx=speed>.01?velocity.x/speed*look:0,dz=speed>.01?velocity.z/speed*look:0;
 // Current feet and one predicted step, expanded by the player's half-width.
 const points=[[0,0],[-.32,-.32],[.32,-.32],[-.32,.32],[.32,.32],...[[-.32,0],[.32,0],[0,-.32],[0,.32]].map(([x,z])=>[x+dx,z+dz])];
 const states=points.map(([x,z])=>column(at.x+x,at.z+z));
 return {water:states.includes('water'),dry:states.every(s=>s==='dry'),known:!states.includes('unknown'),reads};
}
