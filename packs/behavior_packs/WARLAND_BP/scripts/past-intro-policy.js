import {cameraAt,MEMORY_HEIGHT} from './past-policy.js';

// The final intact view tears into its ruined counterpart without repeating
// the tour. Both sets use identical X/Z, framing and FOV during the glitch.
export const PAST_INTRO={glitchAt:27.5,revealAt:28,duration:28.9,sound:'warland.past.intro',
 spawn:{x:353.5,y:63,z:-741.5},rotation:{x:0,y:90}};
const flashes=[[27.5,27.64,false],[27.64,27.71,true],[27.71,27.88,false],[27.88,27.95,true]];
export function introFrame(seconds){
 if(seconds<PAST_INTRO.glitchAt)return {...cameraAt(seconds),reveal:false};
 const last=cameraAt(PAST_INTRO.glitchAt-1e-7),memory=flashes.find(([a,b])=>seconds>=a&&seconds<b)?.[2]??false;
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
