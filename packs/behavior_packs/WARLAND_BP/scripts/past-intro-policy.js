import {cameraAt,MEMORY_HEIGHT} from './past-policy.js';

// The final intact view tears into its ruined counterpart without repeating
// the tour. Both sets use identical X/Z, framing and FOV during the glitch.
export const PAST_INTRO={glitchAt:27.5,revealAt:28,duration:28.9,sound:'warland.past.intro',
 spawn:{x:281.5,y:64,z:-785.5},rotation:{x:0,y:154}};
const flashes=[[27.5,27.64,false],[27.64,27.71,true],[27.71,27.88,false],[27.88,27.95,true]];
export function introFrame(seconds){
 if(seconds<PAST_INTRO.glitchAt)return {...cameraAt(seconds),reveal:false};
 const last=cameraAt(PAST_INTRO.glitchAt-1e-7),memory=flashes.find(([a,b])=>seconds>=a&&seconds<b)?.[2]??false;
 let position=last.position.map((n,i)=>n-(i===1&&!memory?MEMORY_HEIGHT:0));
 let target=last.target.map((n,i)=>n-(i===1&&!memory?MEMORY_HEIGHT:0));
 const reveal=seconds>=PAST_INTRO.revealAt;
 if(reveal){
  const p=PAST_INTRO.spawn,u=Math.min(1,(seconds-PAST_INTRO.revealAt)/(PAST_INTRO.duration-PAST_INTRO.revealAt)),k=u*u*(3-2*u);
  const focus=[p.x,p.y+1.3,p.z],end=focus.map((n,i)=>n+(position[i]-n)*.2);
  position=position.map((v,i)=>v+(end[i]-v)*k);target=target.map((v,i)=>v+(focus[i]-v)*k);
 }
 return {position,target,fov:last.fov,memory,reveal};
}
