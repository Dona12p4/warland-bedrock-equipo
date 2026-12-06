import {MolangVariableMap} from '@minecraft/server';

export const GUIDE_PULSE={ticks:40,seconds:1.95,travelSeconds:1.85,segments:12};

// Keep every bend of the verified dry voxel route. A direct vector toward the
// gate would point through the river, walls and the locked bridge encounter.
export function guideMotion(route,location){
 if(!route?.length||![location?.x,location?.y,location?.z].every(Number.isFinite))return null;
 let nearest=0,distance=Infinity;
 for(let i=0;i<route.length;i++){
  const [x,y,z]=route[i],d=(location.x-x-.5)**2+(location.z-z-.5)**2+4*(location.y-y)**2;
  // The return from the bridge retraces a few cells. Prefer the later visit,
  // otherwise the guide would loop back toward the actor after completion.
  if(d<=distance){distance=d;nearest=i;}
 }
 if(distance>225||nearest>=route.length-1)return null;
 const start=Math.min(nearest+1,route.length-2),steps=Math.min(GUIDE_PULSE.segments,route.length-1-start);
 const points=Array.from({length:GUIDE_PULSE.segments+1},(_,i)=>{
  const [x,y,z]=route[Math.min(start+i,route.length-1)];
  return {x:x+.5,y:y+1.15,z:z+.5};
 });
 return {origin:points[0],points,steps};
}

export function createGuidePulse(){
 const due=new Map();
 function emit(p,route,tick){
  if(tick<(due.get(p.id)??-Infinity))return false;
  const path=guideMotion(route,p.location);if(!path)return false;
  const vars=new MolangVariableMap();
  vars.setFloat('variable.wl_path_steps',path.steps);
  path.points.forEach((point,i)=>{
   for(const axis of ['x','y','z'])vars.setFloat(`variable.wl_path_${axis}${i}`,point[axis]-path.origin[axis]);
  });
  // Client interpolation follows the whole polyline without a server callback
  // each frame. Only this player sees the 1 core + 14 trail particles.
  p.spawnParticle('warland:past_path_light',path.origin,vars);
  p.spawnParticle('warland:past_path_trail',path.origin,vars);
  due.set(p.id,tick+GUIDE_PULSE.ticks);return true;
 }
 return {emit,forget:id=>due.delete(id)};
}
