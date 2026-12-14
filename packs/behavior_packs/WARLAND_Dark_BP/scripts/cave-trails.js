// This locator reads province plans, never requests new chunks or marks them explored.
import {caveHabitats,localToWorld} from './umbral-caverns.js';
const names=new Map(caveHabitats.map(h=>[h.id,h.name]));
const particles={pool:'warland:chispa',garden:'warland:polen',opal:'warland:nacar_polvo'};
const mouth=site=>({...localToWorld(site,5,7),y:site.top+1});
const meters=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
// One temporary 5 x 5 vanilla ticket shared across administrators. The
// normal bounded streaming queue still decides which columns are written.
export function spectatorSupport(world,system){
 const area='wl_cave_observer',cold=new Map();
 let lease,retry=0;
 const clear=()=>{
  try{world.getDimension('the_end').runCommand('tickingarea remove '+area)}catch{}
  lease=undefined;
 };
 world.afterEvents.worldLoad.subscribe(clear);
 world.afterEvents.playerLeave.subscribe(({playerId})=>{
  cold.delete(playerId);if(lease?.id===playerId)clear();
 });
 system.runInterval(()=>{
  const now=system.currentTick;
  if(lease&&(now>=lease.until||now-lease.seen>30)){clear();retry=now+20}
  for(const [id,v] of cold)if(now-v.seen>50)cold.delete(id);
 },10);
 return (p,tick)=>{
  const d=p.dimension,at=p.location,x=Math.floor(at.x/16),z=Math.floor(at.z/16);
  if(lease?.id===p.id){
   if(Math.abs(x-lease.x)>1||Math.abs(z-lease.z)>1){clear();retry=tick+20}
   else lease.seen=tick;
  }
  if(lease||tick<retry||d.id!=='minecraft:the_end')return;
  if(d.isChunkLoaded(at)){cold.delete(p.id);return}
  let prev=cold.get(p.id);
  if(!prev||Math.abs(x-prev.x)>1||Math.abs(z-prev.z)>1){
   cold.set(p.id,{x,z,since:tick,seen:tick});return;
  }
  prev.seen=tick;
  if(tick-prev.since<40)return;
  cold.delete(p.id);retry=tick+120;
  const a=(x-2)*16,b=(z-2)*16;
  try{
   if(d.runCommand('tickingarea add '+a+' 64 '+b+' '+(a+79)+' 64 '+(b+79)+' '+area+' true').successCount)
    lease={x,z,id:p.id,seen:tick,until:tick+300};
  }catch{} // Other visits own the available tickets. Never remove theirs.
 };
}
export function caveTrails(caverns,isGenerated,support){
 const previews=new Map();
 let last=-1;
 function at(gx,gz,tick,preview){
  const k=gx+','+gz,known=caverns.saved(gx*9,gz*9);
  if(known?.version===3)return known;
  if(!preview||known)return;
  const item=previews.get(k);
  if(item&&item.until>tick)return item.site;
  if(last===tick)return;
  // At most one new search per second, shared by the whole server.
  last=tick;
  if(previews.size>=50)previews.delete(previews.keys().next().value);
  const site=caverns.plan(gx,gz);
  previews.set(k,{site,until:tick+1200});return site;
 }
 return function update(p,tick,inspect){
  const pos=p.location,ix=Math.round((pos.x-72)/144),iz=Math.round((pos.z-72)/144),range=inspect?5:2;
  const sites=[];
  for(let x=ix-range;x<=ix+range;x++)for(let z=iz-range;z<=iz+range;z++){
   if((x-z)%3)continue;
   const distance=meters(pos,{x:x*144+72,z:z*144+72});
   if(distance<=(inspect?730:235))sites.push({gx:x,gz:z,distance});
  }
  let best;
  for(const {gx,gz} of sites.sort((a,b)=>a.distance-b.distance)){
   const site=at(gx,gz,tick,inspect);
   if(!site)continue;
   const entry=mouth(site),distance=meters(pos,entry);
   if(!best||distance<best.distance)best={site,entry,distance};
  }
  if(!best)return;
  const {site,entry,distance}=best;
  // A personal trail at old and new entrances, visible only on the surface.
  if(distance<90&&pos.y>=entry.y-7&&isGenerated(Math.floor(entry.x/16),Math.floor(entry.z/16))){
   for(const [u,v,h] of [[5,7,2],[5,7,5],[5,7,8],[8,7,1]]){
    const {x,z}=localToWorld(site,u,v);
    try{p.spawnParticle(particles[site.kind],{x:x+.5,y:entry.y+h,z:z+.5})}catch{}
   }
  }
  if(!inspect)return;
  if(distance<160)support?.(p,tick);
  const here=pos.y<entry.y-8&&pos.x>=site.x&&pos.x<site.x+144&&pos.z>=site.z&&pos.z<site.z+144;
  const dest=here?{...localToWorld(site,72,73),y:site.y+4}:entry;
  const hint=names.get(site.kind)+' · '+(here?'Sala':'Entrada')+' · '+Math.round(meters(pos,dest))+' m · '+[dest.x,dest.y,dest.z].join(' ');
  p.onScreenDisplay.setActionBar('§b'+hint);
  return hint;
 };
}
