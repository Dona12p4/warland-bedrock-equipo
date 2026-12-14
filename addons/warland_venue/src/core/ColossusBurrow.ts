// In the approved rig the head pivots 86.45 pixels ahead of the entity origin.
import type {Point} from './Colossi.js';
import type {Bearing} from './ColossusSummon.js';
import {ambushTravel} from '../config/ColossusAmbushPath.js';

import {abilityTiming} from './ColossusAbilities.js';
export const eruptionTick=abilityTiming.emboscada.impact;
const headLead=86.45/16;
const smooth=(v:number)=>v*v*(3-2*v);
type Alignment=Point&Bearing;
type Support={y:number;pixels:number[];front:number;rear:number};
export interface BurrowPath {
  supports?:Support[];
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
  return {x:a.x+(b.x-a.x)*progress,y:path.supports?.[frame]?.y??a.y+(b.y-a.y)*progress,z:a.z+(b.z-a.z)*progress,dx:Math.cos(angle),dz:Math.sin(angle)};
}

// The route and support data are transient. Sample existing foot contacts
// once while planning and interpolate the offsets; never scan on each tick.
export function followBurrowTerrain(path:BurrowPath,stride:2|4,read:(p:Alignment,frame:number)=>Support|undefined){
  const poses:Support[]=[];
  let before=0;
  for(let tick=0;tick<ambushTravel.length;tick++){
    if(tick%stride&&tick!==eruptionTick)continue;
    const at=burrowAt(path,tick),support=read(at,tick);
    if(!support||!Number.isFinite(support.y))return false;
    if(tick===0&&Math.abs(support.y-at.y)>1.25)return false;
    if(tick===eruptionTick&&Math.abs(support.y-path.exit.y)>2)return false;
    if(tick>0){
      const prev=poses[before]!;
      if(Math.abs(prev.y-support.y)>2)return false;
      for(let n=before+1;n<tick;n++){
        const u=(n-before)/(tick-before);
        const mix=(a:number,b:number)=>Math.round(a+u*(b-a));
        poses[n]={y:prev.y+u*(support.y-prev.y),
          front:mix(prev.front,support.front),rear:mix(prev.rear,support.rear),
          pixels:prev.pixels.map((v,i)=>mix(v,support.pixels[i]!))};
      }
    }
    poses[tick]=support;before=tick;
  }
  path.supports=poses;
  return true;
}
