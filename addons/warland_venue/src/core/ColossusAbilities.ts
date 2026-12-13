import type {ColossusKind,Point} from './Colossi.js';
import type {Bearing} from './ColossusSummon.js';

export type AbilityName='latigazo'|'emboscada'|'desplome'|'mortero';
export type Side=-1|1;
export const abilityTiming={
  latigazo:{duration:52,impact:24,damage:14,power:21},
  emboscada:{duration:108,impact:30,damage:16,power:21.25},
  desplome:{duration:59,impact:34,damage:18,power:21.5},
  mortero:{duration:70,impact:58,damage:11,power:20.7}
} as const;
/** Boost damage left by Bedrock, preserving immunity and at least half the gap to the
 * unarmored ceiling. A frontal shield already scales both the hit and the ceiling. */
export function colossusImpactDamage(remaining:number,ceiling:number):number {
  const damage=Math.min(remaining,ceiling);
  return damage+Math.min(damage*1.75,(ceiling-damage)/2);
}
export const globalAttackTicks=140;
export const mortarFlightTicks=30, mortarWarningTicks=16;
export const mortarLaunch=(i:number)=>28+Math.round(i*.66);

export function offset(origin:Point,h:Bearing,along:number,side:number,y=0):Point{
  return {x:origin.x+along*h.dx+side*h.dz,y:origin.y+y,z:origin.z+along*h.dz-side*h.dx};
}
export function local(p:Point,origin:Point,h:Bearing){
  const x=p.x-origin.x,z=p.z-origin.z;
  return {along:x*h.dx+z*h.dz,side:x*h.dz-z*h.dx,dy:p.y-origin.y};
}
export function inCollapse(p:Point,origin:Point,h:Bearing,side:Side){
  const v=local(p,origin,h);
  return side*v.side>0&&side*v.side<=4&&Math.abs(v.along)<=3&&Math.abs(v.dy)<=2.75;
}
export function inCircle(p:Point,origin:Point,r:number,vertical:number){
  return Math.abs(p.y-origin.y)<=vertical&&Math.hypot(p.x-origin.x,p.z-origin.z)<=r;
}
export function arc(source:Point,target:Point,u:number):Point{
  return {x:source.x+(target.x-source.x)*u,z:source.z+(target.z-source.z)*u,
    y:source.y+(target.y-source.y)*u+14*u*(1-u)};
}
export type PlayerSite={id:string;location:Point};
export type Choice={kind:AbilityName;side:Side;targets:Point[]};
type Footprint={flankSince?:number;stationarySince:number;position:Point};
function nearest(a:Point,b:Point){return Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);}

/** Tracks individuals across observations, so exchanging two players cannot charge a whip. */
export class AbilityTriggers {
  private readonly footprints=new Map<string,Footprint>();
  private readonly attackers=new Map<string,number>();
  private rangedHits:number[]=[];
  private highestThreshold:number;
  private spentThreshold:number;
  private mortarAt:number;
  private lastObserved=-Infinity;
  constructor(now:number,stage:number,private random=Math.random){
    this.spentThreshold=this.highestThreshold=Math.floor(stage/2);
    this.mortarAt=this.nextMortar(now);
  }
  private nextMortar(now:number){return now+360+Math.floor(this.random()*81);}
  noteHit(id:string,ranged:boolean,now:number){
    this.attackers.set(id,now);
    if(ranged)this.rangedHits=[...this.rangedHits.filter(t=>now-t<=100),now].slice(-3);
  }
  observe(players:PlayerSite[],origin:Point,h:Bearing,stage:number,now:number){
    this.highestThreshold=Math.max(this.highestThreshold,Math.floor(stage/2));
    if(now-this.lastObserved>10)this.footprints.clear();
    this.lastObserved=now;
    const seen=new Set<string>();
    for(const p of players){
      seen.add(p.id);
      const prev=this.footprints.get(p.id);
      const state=prev&&nearest(prev.position,p.location)<=.65?prev:
        {stationarySince:now,position:{...p.location},flankSince:prev?.flankSince};
      const v=local(p.location,origin,h);
      const onFlank=Math.abs(v.dy)<=2.75&&Math.hypot(v.along,v.side)<=5.5&&
        (v.along<=-1.5||(Math.abs(v.side)>=1.25&&v.along<3.5));
      if(onFlank)state.flankSince??=now;
      else delete state.flankSince;
      this.footprints.set(p.id,state);
    }
    for(const id of this.footprints.keys())if(!seen.has(id))this.footprints.delete(id);
    for(const [id,tick] of this.attackers)if(now-tick>600)this.attackers.delete(id);
  }
  choose(kind:ColossusKind,players:PlayerSite[],origin:Point,h:Bearing,now:number):Choice|undefined{
    if(kind==='astral_centipede'){
      const attackers=players.filter(p=>this.attackers.has(p.id)&&nearest(p.location,origin)<=18).sort((a,b)=>nearest(a.location,origin)-nearest(b.location,origin));
      const inMelee=players.some(p=>{
        const v=local(p.location,origin,h);
        return Math.abs(v.dy)<=2.75&&Math.hypot(Math.max(0,Math.abs(v.along)-5),v.side)<=2.5;
      });
      if(attackers.length&&(this.spentThreshold<this.highestThreshold||(!inMelee&&this.rangedHits.filter(t=>now-t<=100).length>=3))){
        return {kind:'emboscada',side:1,targets:attackers.map(p=>p.location)};
      }
      const held=players.filter(p=>{const since=this.footprints.get(p.id)?.flankSince;return since!==undefined&&now-since>60;});
      if(held.length>=2)return {kind:'latigazo',side:1,targets:[]};
      return;
    }
    if(now>=this.mortarAt){
      const targets=players.filter(p=>{
        const d=nearest(p.location,origin),v=local(p.location,origin,h);
        return d<=16&&(d>=7||(v.along<0&&now-(this.footprints.get(p.id)?.stationarySince??now)>=40));
      });
      if(targets.length)return {kind:'mortero',side:1,targets:targets.map(p=>p.location)};
    }
    let left=0,right=0;
    for(const p of players){
      const v=local(p.location,origin,h);
      if(Math.abs(v.dy)>2.75||Math.abs(v.along)>3||Math.abs(v.side)<1.25||Math.abs(v.side)>4)continue;
      if(v.side>0)right++;else left++;
    }
    if(right||left)return {kind:'desplome',side:right>=left?1:-1,targets:[]};
  }
  spend(kind:AbilityName,now:number){
    if(kind==='emboscada'){
      this.spentThreshold=Math.min(this.highestThreshold,this.spentThreshold+1);
      this.rangedHits=[];
    }else if(kind==='mortero')this.mortarAt=this.nextMortar(now);
    else if(kind==='latigazo')for(const v of this.footprints.values())delete v.flankSince;
  }
}
