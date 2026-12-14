import {cameraAt,MEMORY_HEIGHT} from './past-policy.js';

// The final intact view tears into its ruined counterpart without repeating
// the tour. Both sets use identical X/Z, framing and FOV during the glitch.
// Film set is stacked +256 Y over the ruins. Intact walkable set is +1024 X.
const panAt=20+19/30,panSeconds=6+26/30,panEnd=panAt+panSeconds;
export const PAST_INTRO={panAt,panEnd,glitchAt:27.5+panSeconds,revealAt:28+panSeconds,duration:28.9+panSeconds,sound:'warland.past.intro',
 spawn:{x:353.5,y:63,z:-741.5},rotation:{x:0,y:90}};
const flashes=[[0,.14,false],[.14,.21,true],[.21,.38,false],[.38,.45,true]];
export function introShot(t){return t<13+23/30?0:t<panAt?1:t<panEnd?2:t<PAST_INTRO.glitchAt?3:4;}
function pondPan(t){
 const u=Math.min(1,Math.max(0,(t-panAt)/panSeconds));
 const k=u-Math.sin(u*Math.PI*2)*.52/(2*Math.PI);
 // Decreasing Bedrock yaw turns left. Begin above the enclosed lily pond,
 // cross the roofs, then settle on the crown without moving the tripod.
 const yaw=(137.5-135*k)*Math.PI/180;
 const pitch=(33-45*k*k*(3-2*k))*Math.PI/180;
 const position=[259.5,69.6+MEMORY_HEIGHT,-837.5];
 return {position,target:[position[0]-40*Math.sin(yaw),position[1]-40*Math.tan(pitch),position[2]+40*Math.cos(yaw)],fov:58,memory:true,reveal:false,pan:true};
}
// Return to the original skyline above the cave. Clear the treetops while
// keeping the same axis through the last frame and the ruined flashes.
function townOverlook(seconds){
 const u=Math.max(0,Math.min(1,(seconds-panEnd)/(PAST_INTRO.glitchAt-panEnd)));
 return {position:[356-2.5*u,99-2*u+MEMORY_HEIGHT,-739-2.5*u],
  target:[245.5,66+MEMORY_HEIGHT,-782.5],fov:64,memory:true,reveal:false};
}
export function introFrame(seconds){
 if(seconds>=panAt&&seconds<panEnd)return pondPan(seconds);
 if(seconds<PAST_INTRO.glitchAt){
  if(seconds>=panEnd)return townOverlook(seconds);
  const c=cameraAt(seconds);
  // Thread the opening between adjacent fence posts at x=243.5. Ease
  // sideways half a block, returning to the authored line before the plaza.
  if(seconds>1&&seconds<10){
   const u=Math.min(1,(seconds-1)/3.8,(10-seconds)/3.8);
   c.position[2]+=.5*u*u*(3-2*u);
  }
  return {...c,reveal:false};
 }
 const last=townOverlook(PAST_INTRO.glitchAt),dt=seconds-PAST_INTRO.glitchAt,memory=flashes.find(([a,b])=>dt>=a&&dt<b)?.[2]??false;
 let position=last.position.map((n,i)=>n-(i===1&&!memory?MEMORY_HEIGHT:0));
 let target=last.target.map((n,i)=>n-(i===1&&!memory?MEMORY_HEIGHT:0));
 const reveal=seconds>=PAST_INTRO.revealAt;
 if(reveal){
  // Cut into the cave after the final same-angle glitch; never fly a camera
  // through the map or through the cave roof to reach the new spawn.
  const p=PAST_INTRO.spawn;
  position=[p.x,p.y+1.62,p.z];target=[p.x-2,p.y+1.62,p.z];
 }
 return {position,target,fov:last.fov,memory,reveal};
}

// Thirty samples in camera order, at two ticks per sample. Include the
// elevated skyline, its ruined twin and the cave even on a slow client.
export function introPreload(){
 const {panAt,panEnd,glitchAt,revealAt}=PAST_INTRO;
 const times=Array.from({length:28},(_,i)=>glitchAt*i/28);
 times[17]=panAt;times[23]=panEnd;
 return [...times,glitchAt+.03,revealAt+.1].map(introFrame);
}
export function lensPose(frame){
 const [x,y,z]=frame.position,[tx,ty,tz]=frame.target,dx=tx-x,dz=tz-z;
 return {feet:{x,y:y-1.62,z},rotation:{x:-Math.atan2(ty-y,Math.hypot(dx,dz))*180/Math.PI,y:-Math.atan2(dx,dz)*180/Math.PI}};
}
