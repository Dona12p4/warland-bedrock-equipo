import {PAST,ACTOR_START,cameraAt,inPast,normalPast} from './past-policy.js';

// The approach runs west: players meet his back before the approved movie cut.
export const BRIDGE={at:{x:275,y:62,z:-782},yaw:90,key:'warland:past_bridge_seen_v1',radius:23,holdTicks:30};
export const needsBridge=p=>inPast(p)&&!normalPast(p)&&p.getDynamicProperty(BRIDGE.key)!==true;
export function bridgePoint(point){
 const dx=point[0]-PAST.actorAt.x,dz=point[2]-PAST.actorAt.z;
 return [BRIDGE.at.x+dz,BRIDGE.at.y+point[1]-PAST.actorAt.y,BRIDGE.at.z-dx];
}
export function bridgeFrame(t){
 // Preserve the approved three-quarter movie angle relative to the actor.
 const c=cameraAt(ACTOR_START+t);
 return {...c,position:bridgePoint(c.position),target:bridgePoint(c.target)};
}
// The player must actually look at a visible part of the body. Proximity alone
// cannot start a camera behind a wall, from the cave, or while looking away.
export function bridgeVisible(p){
 try{
  const eye=p.getHeadLocation(),view=p.getViewDirection(),a=BRIDGE.at;
  if(Math.hypot(eye.x-a.x,eye.z-a.z)>BRIDGE.radius||Math.abs(eye.y-a.y)>12)return false;
  for(const height of [4.3,6.2]){
   const delta={x:a.x-eye.x,y:a.y+height-eye.y,z:a.z-eye.z},distance=Math.hypot(delta.x,delta.y,delta.z);
   if(distance<2)continue;
   const dir={x:delta.x/distance,y:delta.y/distance,z:delta.z/distance};
   if(dir.x*view.x+dir.y*view.y+dir.z*view.z<.72)continue;
   if(!p.dimension.getBlockFromRay(eye,dir,{maxDistance:distance-.6,includeLiquidBlocks:false,includePassableBlocks:false}))return true;
  }
 }catch{}
 return false;
}
export function createBridgeLook(){
 const since=new Map();
 return {ready(p,tick,eligible){
  if(!eligible||!needsBridge(p)||!bridgeVisible(p)){since.delete(p.id);return false;}
  if(!since.has(p.id))since.set(p.id,tick);
  return tick-since.get(p.id)>=BRIDGE.holdTicks;
 },forget:id=>since.delete(id)};
}
