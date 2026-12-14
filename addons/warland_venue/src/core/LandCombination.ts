import type {Behaviour} from './ColossusTactics.js';
import type {LandColossus,Point} from './Colossi.js';
import type {Bearing} from './ColossusSummon.js';
import {inCircle,inCollapse,local,type Side} from './ColossusAbilities.js';
import {flatDistanceSquared} from './ColossusReach.js';

export const landCombo={chargeWindup:24,chargeStep:.72,chargeMax:7.2,turnStep:12,turnLimit:90,
  pause:14,interval:240,retry:32,turnTicks:16} as const;

export function wantsSequence(kind:LandColossus,first:boolean,read?:Behaviour){
  if(first)return true;
  if(kind==='geode_colossus')return read==='press'||read==='orbit'||read==='hold';
  return read==='retreat'||read==='archer'||read==='orbit'||read==='perch'||read==='hold';
}

export function signedTurn(h:Bearing,to:Bearing){
  return Math.atan2(h.dx*to.dz-h.dz*to.dx,h.dx*to.dx+h.dz*to.dz)*180/Math.PI;
}

export function chargePlan(origin:Point,h:Bearing,point:Point){
  const distance=Math.sqrt(flatDistanceSquared(point,origin));
  if(distance>landCombo.chargeMax+3.8||Math.abs(origin.y-point.y)>2.5)return;
  const heading=distance<.1?{dx:h.dx,dz:h.dz}:{dx:(point.x-origin.x)/distance,dz:(point.z-origin.z)/distance};
  // Give rear targets the same minimum warning as those already in front.
  const windup=Math.max(landCombo.chargeWindup,2*Math.ceil(Math.abs(signedTurn(h,heading))/landCombo.turnStep)+4);
  return {heading,windup,distance:Math.min(landCombo.chargeMax,distance+1.8)};
}

// Only the leading edge of the head makes contact. Include the previous
// position of the skull in this step, never the space behind the haunches.
export function chargeContact(p:Point,at:Point,h:Bearing,step:number){
  const v=local(p,at,h);
  return Math.abs(v.dy)<=2.5&&Math.abs(v.side)<=1.25&&v.along>=1.25-step&&v.along<=4;
}

// Rotate to bring the selected shoulder next to the target. The predicted
// side and facing are locked before the visible turn. No tracking mid-slam.
export function shoulderTurn(at:Point,h:Bearing,target:Point){
  if(!inCircle(target,at,4,2.75)||flatDistanceSquared(target,at)<.2**2)return;
  const v=local(target,at,h),side:Side=v.side>=0?1:-1;
  const angle=Math.atan2(v.along,Math.abs(v.side))*180/Math.PI*side;
  return {side,angle:Math.max(-landCombo.turnLimit,Math.min(landCombo.turnLimit,angle))};
}

export function viableFinish(kind:LandColossus,target:Point,at:Point,h:Bearing,side:Side){
  return kind==='astral_centipede'?inCircle(target,at,5.5,2.75):inCollapse(target,at,h,side);
}

export function ambushStride(origin:Point,h:Bearing,target:Point,remaining:number){
  // Stop near the announced breach, without overshooting a nearby player by
  // the old twelve-block advance. The existing footprint checks still apply.
  return Math.max(0,Math.min(12,remaining,local(target,origin,h).along));
}
