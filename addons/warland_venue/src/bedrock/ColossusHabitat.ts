import type {Entity,Player} from '@minecraft/server';
import type {Journey} from '../core/Colossi.js';
import type {ColossusCombat} from '../core/ColossusCombat.js';
import {colossusContactClear,isColossusTarget} from './ColossusReach.js';

// No new manoeuvre during a forced action, reward, transition or reprisal.
// Starts are bounded by each species' own retry/success clocks.
export function habitatWindow(t:Journey,combat:ColossusCombat|undefined,now:number){
  return !!(t.frenzy&&t.duel&&combat?.trial&&t.phase==='walk'&&!t.closing&&!t.coastLanding&&
    t.paid>=(t.owed??0)&&now>=combat.recoveryUntil&&!combat.presentation.roaring&&
    !combat.frenzy.active&&combat.frenzy.state!=='pending'&&!combat.frenzy.primed(now)&&t.due-Date.now()>3000);
}

export function habitatTarget(mob:Entity,combat:ColossusCombat,now:number,attackers:readonly Player[],
  allowed:(mob:Entity,p:Player)=>boolean,min:number,max:number){
  const from=mob.location;
  for(const p of attackers){
    if(!isColossusTarget(p)||!combat.recentHit(p.id,now)||!allowed(mob,p))continue;
    const {x,y,z}=p.location,r=Math.hypot(x-from.x,z-from.z);
    if(r>=min&&r<=max&&Math.abs(y-from.y)<6&&
      colossusContactClear(mob.dimension,{...from,y:from.y+1.35},p))
      return {dx:(x-from.x)/r,dz:(z-from.z)/r};
  }
}
