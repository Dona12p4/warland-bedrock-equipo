import {routeNotice} from './route-notice.js';
import {world,system} from '@minecraft/server';
const wait=t=>new Promise(r=>system.runTimeout(r,t));
const danger=id=>/lava|magma|fire|cactus|campfire|powder_snow|sweet_berry|wither_rose|portal/.test(id??'');
const AREA_KEY='warland:rift_temporary_areas_v1';
const riftLive=new Map(),riftPending=new Map();
const removalDelays=[2,20,100,240];
function savedAreas(){
 const entries=JSON.parse(world.getDynamicProperty(AREA_KEY)??'[]');
 if(!Array.isArray(entries))throw Error('Registro de áreas de grieta ilegible');
 return entries;
}
function recordAreas(areas){world.setDynamicProperty(AREA_KEY,JSON.stringify(areas));}
function areaKind(name,dimension){
 if(!['minecraft:overworld','minecraft:nether','minecraft:the_end'].includes(dimension)||typeof name!=='string')return;
 return /^wl_rift_(search|return)_\d+$/.exec(name)?.[1];
}
function forgetRiftArea(d,name){
 recordAreas(savedAreas().filter(a=>a?.name!==name||a?.dimension!==d.id));
}
// Command-created areas are not reported by the script ticking area manager.
// A missing name returns zero on Bedrock. Confirm it on a later tick.
function releaseRift(task){
 const {d,name}=task;
 if(riftPending.get(name)!==task||riftLive.has(name))return;
 try{
  if(!task.removed){
   const n=d.runCommand('tickingarea remove '+name).successCount;
   task.removed=n>0||(n===0&&task.empty);
   task.empty=n===0;
  }
  if(task.removed){
   forgetRiftArea(d,name);
   riftPending.delete(name);
   return;
  }
 }catch{task.empty=false;}
 const delay=removalDelays[task.attempt++];
 if(delay!==undefined){
  system.runTimeout(()=>releaseRift(task),delay);
 }else{
  task.retryAt=system.currentTick+1200;
  console.warn('[WARLAND] Retirada de área pendiente: '+name);
 }
}
function retireRift(d,name){
 if(riftLive.has(name)||riftPending.has(name))return;
 const task={d,name,attempt:0,empty:false,removed:false,retryAt:Infinity};
 riftPending.set(name,task);
 releaseRift(task);
}
export function openRiftArea(d,command,name){
 const kind=areaKind(name,d.id);
 if(!kind)throw Error('Área de grieta no válida');
 for(const task of riftPending.values()){
  if(system.currentTick>=task.retryAt){
   task.attempt=0;task.empty=false;task.retryAt=Infinity;releaseRift(task);
  }
 }
 const saved=savedAreas();
 // One shared search, one landing, and one serialized trip back.
 if(riftLive.has(name)||riftPending.has(name)||saved.some(a=>a?.name===name)||
    saved.filter(a=>areaKind(a?.name,a?.dimension)===kind).length>=(kind==='search'?2:1)){
  throw Error('Área temporal de grieta ocupada');
 }
 recordAreas([...saved,{dimension:d.id,name}]);
 try{
  if(!(d.runCommand(command).successCount>0))throw Error('No se pudo cargar el área temporal '+name);
 }catch(e){recordAreas(saved);throw e;}
 riftLive.set(name,d.id);
}
export function closeRiftArea(d,name){
 if(!riftLive.has(name)||riftLive.get(name)!==d.id)return;
 riftLive.delete(name);
 retireRift(d,name);
}
world.afterEvents?.worldLoad?.subscribe(()=>{
 let entries;
 try{entries=savedAreas();}catch{console.warn('[WARLAND] Registro de áreas de grieta ilegible');return;}
 for(const a of entries)if(areaKind(a?.name,a?.dimension)){
  try{
   const d=world.getDimension(a.dimension);
   if(d.id===a.dimension)retireRift(d,a.name);
  }catch{console.warn('[WARLAND] No se pudo recuperar el área '+a.name);}
 }
});
export function safeSpawnFeet(d,p){
 const ground=d.getBlock({x:p.x,y:p.y-1,z:p.z}),feet=d.getBlock(p),head=d.getBlock({...p,y:p.y+1});
 if(!ground||ground.isAir||ground.isLiquid||danger(ground.typeId)||!feet?.isAir||!head?.isAir)return false;
 // Stable 2.10 has no Block.isSolid. A collision ray distinguishes actual
 // support from flowers/vines and other passable blocks without a guessed list.
 const hit=d.getBlockFromRay({...p,y:p.y+.01},{x:0,y:-1,z:0},{maxDistance:1.2,includeLiquidBlocks:false,includePassableBlocks:false});
 return !!hit&&hit.block.location.y===Math.floor(p.y)-1;
}
function nearbySpawn(d,point){
 for(let r=0;r<=4;r++)for(let dx=-r;dx<=r;dx++)for(let dz=-r;dz<=r;dz++){
  if(Math.max(Math.abs(dx),Math.abs(dz))!==r)continue;
  for(const dy of [0,1,-1,2,-2,3,-3]){
   const p={x:Math.floor(point.x)+dx+.5,y:Math.floor(point.y)+dy,z:Math.floor(point.z)+dz+.5};
   try{if(safeSpawnFeet(d,p))return p;}catch{}
  }
 }
 return null;
}
let serial=0,queue=Promise.resolve();
export function returnToSpawn(player){
 const job=queue.then(()=>performReturn(player));queue=job.catch(()=>{});return job;
}
async function performReturn(player){
 const valid=()=>player.isValid&&player.dimension.id==='minecraft:the_end'&&(player.getComponent('minecraft:health')?.currentValue??1)>0;
 if(!valid())return false;
 let own;try{own=player.getSpawnPoint();}catch{}
 const candidates=[];let loadFailed=false;
 if(own&&!['the_end','minecraft:the_end'].includes(own.dimension.id))candidates.push({dimension:own.dimension,point:own,global:false});
 candidates.push({dimension:world.getDimension('overworld'),point:world.getDefaultSpawnLocation(),global:true});
 for(const target of candidates){
  if(!valid())return false;const d=target.dimension,area='wl_rift_return_'+(++serial);let added=false;
  try{
   openRiftArea(d,`tickingarea add circle ${Math.floor(target.point.x)} 64 ${Math.floor(target.point.z)} 1 ${area} true`,area);added=true;await wait(30);
   let loaded=false;
   for(let i=0;i<20&&valid();i++){try{loaded=!!d.getBlock({x:Math.floor(target.point.x),y:64,z:Math.floor(target.point.z)});}catch{}if(loaded)break;await wait(5);}
   if(!loaded){loadFailed=true;continue;}
   let destination=nearbySpawn(d,target.point);
   if(!destination&&target.global){
    for(let r=0;r<=12&&!destination;r+=2)for(let dx=-r;dx<=r&&!destination;dx+=2)for(let dz=-r;dz<=r&&!destination;dz+=2){
     if(Math.max(Math.abs(dx),Math.abs(dz))!==r)continue;
     const x=Math.floor(target.point.x)+dx,z=Math.floor(target.point.z)+dz,top=d.getTopmostBlock({x,z});
     if(top){const p={x:x+.5,y:top.location.y+1,z:z+.5};if(safeSpawnFeet(d,p))destination=p;}
    }
   }
   if(destination&&valid()&&player.tryTeleport(destination,{dimension:d,checkForBlocks:true}))return true;
  }catch(e){loadFailed=true;console.warn('[UMBRAL] Regreso seguro: '+String(e));}
  finally{if(added)closeRiftArea(d,area);}
 }
 if(valid())routeNotice(player,loadFailed?'No se pudo cargar la zona de regreso. Vuelve a intentarlo.':'Tu spawn está bloqueado. Despeja un lugar seguro.');return false;
}
