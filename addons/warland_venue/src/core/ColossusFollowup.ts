import type {ColossusCombat} from './ColossusCombat.js';
import {flatDistanceSquared} from './ColossusReach.js';
import type {Point} from './Colossi.js';
import {turn,type Bearing} from './ColossusSummon.js';

/** A short, interruptible connection between two existing attacks. Never retains a player's position. */
export type Followup={
  id:string;
  ready:number;
  expires:number;
  connected:boolean;
};

export function followup(id:string,now:number,pause:number,travel:number,connected=false):Followup{
  return {id,ready:now+pause,expires:now+pause+travel,connected};
}

/** Call after rechecking dimension, visibility and eligibility. A ready result authorizes only
 * the next wind-up, which still needs its own aim, terrain, contact and damage checks. */
export function approachStep(at:Point,face:Bearing,target:Point,remaining:number,reach:number,speed:number,turnLimit:number){
  const x=target.x-at.x,z=target.z-at.z,gap=Math.hypot(x,z);
  if(remaining<0||gap>reach+Math.floor(remaining/2)*speed+.001)return;
  const angle=Math.atan2(face.dx*z-face.dz*x,face.dx*x+face.dz*z)*180/Math.PI;
  // Crossing behind the creature during the pause breaks the combination.
  if(Math.abs(angle)>105)return;
  const heading=turn(face,Math.max(-turnLimit,Math.min(turnLimit,angle)));
  if(gap<=reach+.001&&Math.abs(angle)<=turnLimit)return {heading,stride:0,ready:true};
  if(remaining<2||speed<=0)return;
  return {heading,stride:Math.abs(angle)>50||gap<=reach?0:Math.min(speed,gap-reach),ready:false};
}

/** At most one additional ray per decision. Invisible or invalid targets disclose no behaviour. */
export function readThreat<P extends {id:string;location:Point}>(combat:ColossusCombat,now:number,at:Point,
  attackers:readonly P[],eligible:(p:P)=>boolean,visible:(p:P)=>boolean){
  let target:P|undefined,best=Infinity;
  for(const p of attackers){
    if(!combat.recentHit(p.id,now)||!eligible(p))continue;
    const cost=combat.targetCost(p.id,flatDistanceSquared(at,p.location));
    if(cost<best){best=cost;target=p;}
  }
  if(!target||!visible(target))return;
  return {target,tactic:combat.read(target.id,target.location,now,at)};
}
