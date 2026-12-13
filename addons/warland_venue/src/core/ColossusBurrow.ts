// In the approved rig the head pivots 86.45 pixels ahead of the entity origin.
import type {Point} from './Colossi.js';
import type {Bearing} from './ColossusSummon.js';
import {ambushTravel} from '../config/ColossusAmbushPath.js';

import {abilityTiming} from './ColossusAbilities.js';
export const eruptionTick=abilityTiming.emboscada.impact;
const headLead=86.45/16;
const smooth=(v:number)=>v*v*(3-2*v);
type Alignment=Point&Bearing;
export interface BurrowPath {
  from:Alignment; exit:Alignment; end:Alignment; advance:number;
}
export function burrowPath(from:Alignment,target:Point,advance:number):BurrowPath{
  const x=target.x-from.x,z=target.z-from.z,length=Math.hypot(x,z);
  const dx=length>.1?x/length:from.dx,dz=length>.1?z/length:from.dz;
  return {from,exit:{x:target.x-dx*headLead,y:target.y,z:target.z-dz*headLead,dx,dz},
    end:{...from,x:from.x+from.dx*advance,z:from.z+from.dz*advance},advance};
}
export function burrowAt(path:BurrowPath,tick:number):Alignment{
  const frame=Math.min(ambushTravel.length-1,Math.max(0,Math.round(tick)));
  const impact=ambushTravel[eruptionTick]!,last=ambushTravel[ambushTravel.length-1]!;
  const approach=frame<=eruptionTick,a=approach?path.from:path.exit,b=approach?path.exit:path.end;
  const progress=Math.min(1,Math.max(0,approach?ambushTravel[frame]!/impact:(ambushTravel[frame]!-impact)/(last-impact)));
  // A small overshoot in the burrow curve is clipped only for navigation. Individual plates retain their original bends.
  const yaw=Math.atan2(a.dz,a.dx);
  const angle=yaw+Math.atan2(a.dx*b.dz-a.dz*b.dx,a.dx*b.dx+a.dz*b.dz)*smooth(progress);
  return {x:a.x+(b.x-a.x)*progress,y:a.y+(b.y-a.y)*progress,z:a.z+(b.z-a.z)*progress,dx:Math.cos(angle),dz:Math.sin(angle)};
}
