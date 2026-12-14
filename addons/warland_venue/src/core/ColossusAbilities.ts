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
/** Coastal strikes retain their original raw power. Limit the bonus to 3.3 HP,
 * tapering off near immunity and near the unarmored damage ceiling. */
export function coastalImpactDamage(remaining:number,ceiling:number):number {
  const damage=Math.min(remaining,ceiling);
  return damage+Math.min(damage*4,3.3,(ceiling-damage)/2);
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
  choose(kind:ColossusKind,players:PlayerSite[],origin:Point,h:Bearing,now:number,surface?:(p:Point)=>number|undefined):Choice|undefined{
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
        const v=local(p.location,origin,h),d=Math.hypot(v.along,v.side);
        return Math.abs(v.dy)<=8&&d<=16&&(d>=7||(v.along<0&&now-(this.footprints.get(p.id)?.stationarySince??now)>=40));
      });
      if(targets.length)return {kind:'mortero',side:1,targets:targets.map(p=>p.location)};
    }
    let left=0,right=0;
    for(const p of players){
      const v=local(p.location,origin,h);
      if(Math.abs(v.along)>3||Math.abs(v.side)<1.25||Math.abs(v.side)>4)continue;
      const y=surface?surface(offset(origin,h,v.along,Math.sign(v.side)*1.75)):origin.y;
      if(y===undefined||Math.abs(p.location.y-y)>2.75)continue;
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

// A single front travels one block per tick after the stomp. The telegraph and
// contact samples share the same immutable path, including terrain height.
export const fractureTiming={stomp:26,duration:52,reach:16,radius:1.35,vertical:1.8} as const;
export function fracturePath(origin:Point,aim:Point,ground:(x:number,z:number)=>number|undefined){
  const dx=aim.x-origin.x,dz=aim.z-origin.z,range=Math.hypot(dx,dz),path:Point[]=[];
  if(range<.1||range>fractureTiming.reach)return path;
  const length=Math.min(fractureTiming.reach,Math.max(5,Math.ceil(range)+2));
  let previous=origin.y;
  for(let i=0;i<=length;i++){
    const x=origin.x+dx*i/range,z=origin.z+dz*i/range,y=ground(Math.floor(x),Math.floor(z));
    if(y===undefined||Math.abs(previous-y)>1)break;
    path.push({x,y,z});previous=y;
  }
  return path;
}

// Return only a geometrically plausible alternative. Terrain, line of sight
// and the full emerging body are tested by the adapter before committing.
export function alternateCounter(kind:AbilityName,origin:Point,h:Bearing,aim:Point):AbilityName|undefined{
  if(kind==='emboscada')return inCircle(aim,origin,5.5,2.75)?'latigazo':undefined;
  if(kind==='latigazo')return inCircle(aim,origin,5.5,2.75)?'emboscada':undefined;
  if(kind==='desplome')return inCircle(aim,origin,16,2.75)?'mortero':undefined;
  return inCollapse(aim,origin,h,1)||inCollapse(aim,origin,h,-1)?'desplome':undefined;
}

// If repeated ranged pressure is unavoidable, mix in a shorter prediction.
// Never extend range or change the destination once the wind-up has begun.
export function shorterLead(aim:Point,observed:Point):Point{
  const dx=observed.x-aim.x,dz=observed.z-aim.z;
  const fraction=Math.min(.25,1.25/Math.max(.01,Math.hypot(dx,dz)));
  return {x:aim.x+dx*fraction,y:aim.y,z:aim.z+dz*fraction};
}
