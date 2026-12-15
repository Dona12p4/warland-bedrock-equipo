// Shared entity motion only: never owns a player's camera, position or input.
export const COLOSO_RISE={radius:35,seconds:8,settleSeconds:1.2,totalTicks:184};
export function withinRiseRange(player,actor){
 if(player.dimension.id!==actor.dimension.id)return false;
 const p=player.location,a=actor.location;
 return Math.hypot(p.x-a.x,p.y-a.y,p.z-a.z)<=COLOSO_RISE.radius;
}
export function createColosoRise(){
 let id=null,start=null,state=0;
 const reset=()=>{id=null;start=null;state=0;};
 return {reset,debug:()=>({id,start,state}),update(actor,players,tick){
  if(!actor?.isValid){reset();return false;}
  if(id!==actor.id){
   id=actor.id;start=null;state=1;
   actor.setProperty('warland:rest_time',0);
   actor.setProperty('warland:rest_state',1);
  }
  if(state===1&&players.some(p=>withinRiseRange(p,actor))){
   start=tick;state=2;actor.setProperty('warland:rest_state',2);
  }
  if(state===2){
   const elapsed=Math.max(0,tick-start);
   actor.setProperty('warland:rest_time',Math.min(COLOSO_RISE.totalTicks,elapsed)/20);
   if(elapsed>=COLOSO_RISE.totalTicks){state=3;actor.setProperty('warland:rest_state',3);}
  }
  return state===3;
 }};
}
