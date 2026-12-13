import type {Vec} from '../../core/Types.js';
export const IMPACT={radius:24,maxDamage:40,maxHorizontal:1.8,maxVertical:.55,evacuatePerTick:8,queryLimit:32,padDistance:13} as const;
export function impactStrength(distance:number):number{return Number.isFinite(distance)?Math.max(0,1-Math.max(0,distance)/IMPACT.radius):0;}
export function impactDamage(distance:number):number{return Math.round(IMPACT.maxDamage*impactStrength(distance)**2*100)/100;}
export function impulse(position:Vec,center:Vec,strength:number):{horizontal:{x:number;z:number};vertical:number}{
 const dx=position.x-center.x,dz=position.z-center.z,len=Math.hypot(dx,dz);
 const power=Math.max(0,Math.min(1,strength));
 return {horizontal:{x:(len?dx/len:1)*IMPACT.maxHorizontal*power,z:(len?dz/len:0)*IMPACT.maxHorizontal*power},vertical:IMPACT.maxVertical*power};
}
export function evacuationPads(center:Vec):Vec[]{
 return [[13,0],[-13,0],[0,13],[0,-13]].map(([x,z])=>({x:center.x+x!+.5,y:center.y,z:center.z+z!+.5}));
}
