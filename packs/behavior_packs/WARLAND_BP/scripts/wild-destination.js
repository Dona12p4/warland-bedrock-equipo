// Use block centres. Leave the entire sanctuary and its approaches out of the draw.
export const radius=1000;
const origin={x:1240,z:-1368},min=160;
export function withinRange(x,z){
 const r2=(x-origin.x)**2+(z-origin.z)**2;
 return r2>=min*min&&r2<=radius*radius;
}
export function draw(random=Math.random){
 const r=Math.sqrt(min**2+random()*(radius**2-min**2)),a=random()*2*Math.PI;
 return {x:origin.x+Math.round(Math.cos(a)*r),z:origin.z+Math.round(Math.sin(a)*r)};
}
const natural=new Set(['grass_block','dirt','coarse_dirt','rooted_dirt','podzol','mycelium','stone',
 'granite','andesite','diorite','calcite','snow','moss_block','sand','red_sand','gravel','sandstone',
 'red_sandstone','terracotta','clay','mud','packed_mud','tuff','deepslate'].map(t=>'minecraft:'+t));
const ground=b=>b&&!b.isLiquid&&!b.isWaterlogged&&(natural.has(b.typeId)||/^minecraft:\w+_terracotta$/.test(b.typeId));
const open=b=>b&&!b.isLiquid&&!b.isWaterlogged&&(b.isAir||b.typeId==='minecraft:short_grass'||b.typeId==='minecraft:tall_grass');
export function safeLanding(d,x,z,protectedAt){
 if(!withinRange(x,z)||protectedAt(x,z))return;
 try{
  const top=d.getTopmostBlock({x,z});
  if(!top)return;
  let y=top.y;
  for(let n=0;n<2&&open(d.getBlock({x,y,z}));n++)y--;
  if(y< -60||y>316)return;
  // Require a whole flat 3x3 patch, two free blocks and no fluid, leaves or hazards.
  for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){
   const at=dy=>d.getBlock({x:x+dx,y:y+dy,z:z+dz});
   if(!ground(at(0))||!open(at(1))||!open(at(2)))return;
  }
  return {x:x+.5,y:y+1,z:z+.5};
 }catch{} // A neighbouring column can still be streaming.
}
