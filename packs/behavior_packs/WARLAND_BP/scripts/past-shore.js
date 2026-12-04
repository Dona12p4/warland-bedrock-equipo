// Contact only: never inspect a predicted step or water below a falling player.
// Feet must enter a liquid block before recovery; bridges and banks stay usable.
const water=b=>!!b&&(b.isLiquid||/:(?:flowing_water|water|bubble_column|lava|flowing_lava)$/.test(b.typeId));
const soft=b=>!!b&&(b.isAir||/:(?:short_grass|tallgrass|fern|large_fern|vine|glow_lichen|light_block|torch|redstone_wire|snow_layer)$/.test(b.typeId)||/_flower$/.test(b.typeId));
export function shoreProbe(d,at){
 const cache=new Map();let reads=0;
 function block(x,y,z){const k=x+':'+y+':'+z;if(!cache.has(k)){reads++;try{cache.set(k,d.getBlock({x,y,z}))}catch{cache.set(k,undefined)}}return cache.get(k)}
 function column(x,z){
  x=Math.floor(x);z=Math.floor(z);
  const top=Math.floor(at.y+.001),feet=block(x,top,z),body=block(x,Math.floor(at.y+.9),z);
  if(!feet||!body)return 'unknown';
  if(water(feet)||water(body))return 'water';
  const floor=block(x,top-1,z);if(!floor)return 'unknown';
  return soft(feet)&&!soft(floor)&&!water(floor)?'dry':'air';
 }
 const points=[[0,0],[-.29,-.29],[.29,-.29],[-.29,.29],[.29,.29]];
 const states=points.map(([x,z])=>column(at.x+x,at.z+z));
 return {water:states.includes('water'),dry:states.every(s=>s==='dry'),known:!states.includes('unknown'),reads};
}
