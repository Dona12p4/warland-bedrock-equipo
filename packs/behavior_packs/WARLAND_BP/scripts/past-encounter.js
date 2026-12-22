import {PAST,ACTOR_START,cameraAt,inPast,normalPast} from './past-policy.js';

// The approach runs west: players meet his back before the approved movie cut.
export const BRIDGE={at:{x:275,y:62,z:-782},yaw:90,key:'warland:past_bridge_seen_v1',radius:26,holdTicks:30};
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
   // Cover grid crossings on all three axes. The final 0.6 allowance is unchanged.
   const limit=distance-.6;
   const maxDistance=Math.floor(Math.abs(dir.x*limit))+Math.floor(Math.abs(dir.y*limit))+Math.floor(Math.abs(dir.z*limit))+3;
   const hit=p.dimension.getBlockFromRay(eye,dir,{maxDistance,includeLiquidBlocks:false,includePassableBlocks:false});
   if(!hit)return true;
   const {block,faceLocation:f,face}=hit;
   // At cube edges two offsets can wrap, or the reported face can be the exit.
   if((f.x===0&&(f.y===0||f.z===0)||f.y===0&&f.z===0)&&block.isSolid){
    const near=(b,p,v)=>v===0?0:(b+(v<0?1:0)-p)/v;
    const entry=Math.max(near(block.x,eye.x,dir.x),near(block.y,eye.y,dir.y),near(block.z,eye.z,dir.z));
    if(entry>limit+.0001)return true;
    if(entry>0)continue;
   }
   // A full positive face can report a zero offset instead of one.
   const x=face==='East'&&f.x===0?1:f.x,y=face==='Up'&&f.y===0?1:f.y,z=face==='South'&&f.z===0?1:f.z;
   if(Math.hypot(block.x+x-eye.x,block.y+y-eye.y,block.z+z-eye.z)>limit+.0001)return true;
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
