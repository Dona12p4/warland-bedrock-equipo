import {BOW} from '../config/HorizonBow.js';
export type Point={x:number;y:number;z:number};
export const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
export function advanceFlight(previous:Point,next:Point,travelled:number):{travelled:number;reduced:boolean}{
  const d=distance(previous,next),total=travelled+d;
  if(!Number.isFinite(total)||travelled<0)throw Error('Trayectoria inválida');
  return {travelled:total,reduced:total<BOW.lowGravityDistance};
}
export type ShotCandidate={id:string;owner:string;tick:number;dimension:string;origin:Point};
export type ReleaseCandidate={owner:string;tick:number;dimension:string;origin:Point};
/** Propietario nativo obligatorio y coincidencia única. Nunca adivina por proximidad sola. */
export function matchingArrow(release:ReleaseCandidate,candidates:Iterable<ShotCandidate>):string|undefined {
  let match:string|undefined;
  for(const c of candidates){
    if(c.owner===release.owner&&c.dimension===release.dimension&&Math.abs(c.tick-release.tick)<=BOW.matchTicks&&distance(c.origin,release.origin)<=4){
      if(match!==undefined)return;
      match=c.id;
    }
  }
  return match;
}
/** No rebajar ni acumular efectos ajenos. Duración finita, nunca quitar un efecto del motor. */
export function shouldApplyAnchor(existing:{amplifier:number;duration:number}|undefined,lease:number):boolean {
  return !existing||(existing.amplifier<BOW.slowAmplifier||(existing.amplifier===BOW.slowAmplifier&&existing.duration>=0&&existing.duration<lease));
}
export function readGravity(raw:unknown):number|undefined {
  if(raw===undefined)return;
  if(typeof raw!=='string')throw Error('Gravedad incompatible');
  const v=JSON.parse(raw);
  if(v?.schema!==1||!Number.isFinite(v.original)||v.original<0)throw Error('Gravedad incompatible');
  return v.original;
}
