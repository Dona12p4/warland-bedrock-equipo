import {world,system,BlockVolume,BlockPermutation} from '@minecraft/server';
import {PAST,waitingInPast} from './past-policy.js';
import {ticket} from './market.js';

// Separate, unlit cells in a single empty chunk. No forced camera, frozen
// movement or mode change to survive a reconnect. Only the private shell is generated.
const cells=new Map(),solid='minecraft:black_concrete';
const corner=(x,y,z)=>({x:10240+x,y:120+y,z:8192+z});
const area='wl_notice_cells';
let cleaned=false;
function cell(i){
 const low=corner(1+(i%2)*7,Math.floor(i/4)*7,1+(Math.floor(i/2)%2)*7);
 return {low,high:{x:low.x+6,y:low.y+6,z:low.z+6},center:{x:low.x+3.5,y:low.y+1,z:low.z+3.5}};
}
export async function waitingRoom(p,valid,remember){
 const d=world.getDimension(PAST.dimension);
 if(!cleaned){cleaned=true;try{d.runCommand('tickingarea remove '+area)}catch{}}
 const active=new Set(cells.values());
 let i=cells.get(p.id)??0;
 if(!cells.has(p.id)){
  while(active.has(i))i++;
  if(i>=128)throw Error('Sala de espera llena');
  cells.set(p.id,i);
 }
 const {low,high,center}=cell(i);
 // A ticket is shared by concurrent arrivals. Each occupant prepares its own cell.
 await ticket(area,d,corner(0,0,0),corner(15,0,15),async()=>true);
 if(!valid())return false;
 const shell=BlockPermutation.resolve(solid);
 for(const axis of ['x','y','z'])for(const face of [low,high]){
  const plane=new BlockVolume({...low,[axis]:face[axis]},{...high,[axis]:face[axis]});
  // Bedrock excludes air from filtered fills in wholly empty subchunks.
  d.fillBlocks(plane,shell);
 }
 for(const y of [low.y,high.y])if(d.getBlock({...center,y})?.typeId!==solid)throw Error('La sala aún no está cargada');
 remember(p);
 p.teleport(center,{dimension:d,rotation:{x:0,y:180}});p.clearVelocity();
 await new Promise(r=>system.runTimeout(r,8));
 return valid()&&waitingInPast(p);
}
export const releaseRoom=id=>cells.delete(id);
world.afterEvents.playerLeave.subscribe(({playerId})=>releaseRoom(playerId));
for(const key of ['playerBreakBlock','playerPlaceBlock','playerInteractWithBlock','playerInteractWithEntity','itemUse','entityHurt']){
 world.beforeEvents[key]?.subscribe(e=>{if(waitingInPast(e.player??e.source??e.hurtEntity))e.cancel=true});
}
