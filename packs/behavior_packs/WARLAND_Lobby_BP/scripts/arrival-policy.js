// One shared timeline for the native camera, particles and the review viewer.
export const ARRIVAL = Object.freeze({ticks:222,descent:60,impact:160,underRoof:172,reveal:188,returnView:216,settle:4,cloudY:194,maxConcurrent:8,maxWait:1200});
// The two sky strikes share one short window per lobby, regardless of group size.
export const ARRIVAL_THUNDER=Object.freeze({tick:26,id:'ambient.weather.thunder',volume:.55,pitch:1});
export const CINEMATIC_TAG='warland_lobby_cinematic';
export const ARRIVAL_TITLE=Object.freeze({text:'WARLAND 3',packet:'WL_ARRIVAL|BETA',tick:ARRIVAL.impact,fadeInDuration:16,stayDuration:20,fadeOutDuration:18});
export const RESPAWN_TAG='warland_lobby_respawn_pending';
export const HEART_TAG='warland_heart_spectator';
export const RECOVERY='warland:lobby_cinematic_v1';
export const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
export function lobbyRespawn(at,dimension,defaultSpawn,personalSpawn,cfg){
 if(dimension!=='minecraft:overworld'||distance(defaultSpawn,cfg.spawn)>4||distance(at,cfg.spawn)>4)return false;
 // A surviving nearby bed/anchor/custom spawn is still a personal spawn.
 // A stale broken bed far away must not veto the engine's lobby fallback.
 if(personalSpawn&&personalSpawn.dimension.id===dimension&&distance(personalSpawn,at)<3&&distance(personalSpawn,cfg.spawn)>1)return false;
 return true;
}
export function arrivalFrame(t,spawn){
 // Overworld clouds occupy Y192..196, independent of the lobby's altitude.
 const startHeight=ARRIVAL.cloudY-spawn.y;
 if(t<ARRIVAL.descent){
  const u=smooth(t/ARRIVAL.descent),angle=(-50+u*14)*Math.PI/180,radius=28-27.75*u;
  return {lightY:startHeight,location:{x:spawn.x+Math.sin(angle)*radius,y:ARRIVAL.cloudY+22-15*u,z:spawn.z-Math.cos(angle)*radius},facingLocation:{x:spawn.x,y:ARRIVAL.cloudY,z:spawn.z},phase:'vortex'};
 }
 const drop=smooth((t-ARRIVAL.descent)/(ARRIVAL.impact-ARRIVAL.descent));
 const lightY=1.1+(startHeight-1.1)*(1-drop);
 const lowering=smooth((t-ARRIVAL.impact)/(ARRIVAL.underRoof-ARRIVAL.impact));
 const opening=smooth((t-ARRIVAL.underRoof)/(ARRIVAL.reveal-ARRIVAL.underRoof));
 const orbit=smooth((t-ARRIVAL.reveal)/(ARRIVAL.returnView-ARRIVAL.reveal));
 // Follow above the descending light through the roof opening. The late
 // reveal widens below the roof; the distant shot below happens above it.
 // Keep the original approach through the vortex center, then briefly pull
 // away halfway down. Rejoin the center before the roof so the opening stays safe.
 const wide=smooth((t-68)/20)*(1-smooth((t-120)/20));
 const angle=(-36+orbit*16)*Math.PI/180,radius=.25+3.35*opening-orbit*.8+32*wide;
 return {
  lightY,wide,
  location:{x:spawn.x+Math.sin(angle)*radius,y:spawn.y+lightY+7-5.5*lowering+Math.sin(orbit*Math.PI)*.7,z:spawn.z-Math.cos(angle)*radius},
  facingLocation:{x:spawn.x,y:spawn.y+Math.max(1.1,lightY),z:spawn.z},
  phase:t<ARRIVAL.impact?'descent':t<ARRIVAL.reveal?'formation':t<ARRIVAL.returnView?'reveal':'return'
 };
}
