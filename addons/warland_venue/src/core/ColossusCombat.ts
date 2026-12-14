import {colossusBodyGap,type BodyFrame} from './ColossusBody.js';
export {colossusBodyGap};
import type {ColossusAudit} from './ColossusAudit.js';
import {ColossusFrenzy} from './ColossusFrenzy.js';
import {ColossusTactics} from './ColossusTactics.js';
import {DuelPhase,halfStage} from './DuelPhase.js';
import type {Point} from './Colossi.js';
import {inCircle,inCollapse,type AbilityName} from './ColossusAbilities.js';
import type {Bearing} from './ColossusSummon.js';
import {contactAlong,flatDistanceSquared,geodeStomp,legacyColossusContact} from './ColossusReach.js';

import {threatCost} from './TrialPressure.js';

type Pattern='melee'|'ranged';
type Streak={kind:Pattern;anchor:Point;relative?:Point;started:number;last:number;hits:number;seriesStart:number;seriesLast:number;seriesHits:number};
type MotionSample={at:Point;tick:number};
const patternWindow=120;
export const maxRecentAttackers=8;
export const colossusRetaliationRange=32;
export const trialCombat={halfStage,openingTicks:20,openingMultiplier:1.25,groupStep:.25,participantTicks:160,closeGap:1.5,maxGroup:4,distantMultiplier:.2} as const;
export function beyondRetaliation(position:Point,origin:Point){
  return flatDistanceSquared(position,origin)+(position.y-origin.y)**2>colossusRetaliationRange**2;
}
const closeTolerance=1.75;
const rangedTolerance=3.5;
const pursuitSpeed=.30;
export const sampleMotionMargin=1.4;
const mix=(a:number,b:number,u:number)=>a+(b-a)*u;
function motionStep(a:MotionSample,b:MotionSample){
  const dt=b.tick-a.tick;
  const dx=b.at.x-a.at.x,dz=b.at.z-a.at.z,dy=b.at.y-a.at.y;
  if(dt<=0||dt>6||Math.abs(dy)>.5||Math.hypot(dx,dz)>.13+.42*dt)return;
  return {x:dx/dt,z:dz/dt};
}
const relativeTo=(p:Point,origin:Point):Point=>({x:p.x-origin.x,y:p.y-origin.y,z:p.z-origin.z});

function nearby(a:Point,b:Point,tolerance:number){
  return Math.abs(a.y-b.y)<=1.4&&flatDistanceSquared(a,b)<=tolerance*tolerance;
}

function samePosition(streak:Streak,p:Point,origin?:Point){
  const tolerance=streak.kind==='ranged'?rangedTolerance:closeTolerance;
  return nearby(streak.anchor,p,tolerance)||
    (!!origin&&!!streak.relative&&nearby(streak.relative,relativeTo(p,origin),tolerance));
}

export function combatPhase(damageStage:number){
  return damageStage>=7?2:damageStage>=3?1:0;
}

export type LandReaction=AbilityName|'stomp';

export function geodeStompFacing(point:Point,at:Point,heading:Bearing):Bearing|undefined{
  const x=point.x-at.x,z=point.z-at.z,n=Math.hypot(x,z);
  if(n>.1&&x*heading.dx+z*heading.dz<0&&n<=geodeStomp.front+geodeStomp.radius&&Math.abs(point.y-at.y)<=geodeStomp.vertical){
    return {dx:x/n,dz:z/n};
  }
}

export function centipedeTailSource(point:Point,at:Point,heading:Bearing){
  const head={x:at.x+heading.dx*5.5,y:at.y,z:at.z+heading.dz*5.5};
  const tail={x:at.x-heading.dx*5.5,y:at.y,z:at.z-heading.dz*5.5};
  const segment=contactAlong(point,tail,head);
  if(Math.abs(point.y-segment.y)<=2.75&&flatDistanceSquared(point,segment)<=3.25**2)return segment;
}

export function landCounterAttack(pattern:Pattern,point:Point,at:Point,heading:Bearing,stomp?:{base:Point;tip:Point},retaliation=false):LandReaction|undefined{
  if(pattern==='ranged'&&flatDistanceSquared(point,at)>=7**2){
    if(!stomp&&inCircle(point,at,retaliation?colossusRetaliationRange:18,5))return 'emboscada';
    if(stomp&&inCircle(point,at,retaliation?colossusRetaliationRange:16,8))return 'mortero';
    return;
  }
  if(!stomp)return inCircle(point,at,5.5,2.75)||centipedeTailSource(point,at,heading)?'latigazo':undefined;
  const side=Math.abs((point.x-at.x)*heading.dz-(point.z-at.z)*heading.dx);
  if(side>=1.35&&(inCollapse(point,at,heading,1)||inCollapse(point,at,heading,-1)))return 'desplome';
  if(legacyColossusContact(point,stomp.base,stomp.tip,false)||geodeStompFacing(point,at,heading))return 'stomp';
  if(retaliation&&inCircle(point,at,6,3.5)&&point.y-at.y>geodeStomp.vertical)return 'mortero';
  if(inCircle(point,at,13,2.75)&&(side>1.35||flatDistanceSquared(point,at)>geodeStomp.radius**2))return 'mortero';
}

/** Runtime observations belong to one encounter. Health and rewards keep their existing journal. */
export class ColossusCombat {
  private streaks=new Map<string,Streak>();
  private motion=new Map<string,MotionSample[]>();
  private guarded?:{player:string;until:number};
  recoveryUntil=0;
  private exposedUntil=0;
  get enraged(){return this.trial&&this.presentation.enraged;}
  readonly presentation=new DuelPhase();
  private lastFocus?:string;
  private frame?:BodyFrame;
  private audit?:ColossusAudit;
  private distances=new Map<string,number>();
  private participants=new Map<string,number>();

  // Keep the eight-second scale independent of the six-second tactical memory.
  participantIds(now:number){
    if(!this.trial)return this.recentAttackerIds(now);
    for(const [id,last] of this.participants)if(now-last>trialCombat.participantTicks)this.participants.delete(id);
    return [...this.participants.keys()];
  }
  forgetParticipant(id:string){
    this.participants.delete(id);this.streaks.delete(id);this.tactics.forget(id);
    this.distances.delete(id);this.motion.delete(id);
  }

  trackGroup(frame:BodyFrame,eligible:readonly {id:string;location:Point}[],now:number,audit?:ColossusAudit){
    this.frame=frame;this.audit=audit;
    this.distances.clear();
    if(!this.trial)return;
    for(const p of eligible){
      const last=this.participants.get(p.id);
      if(last===undefined||now-last>trialCombat.participantTicks||now<last)continue;
      this.distances.set(p.id,colossusBodyGap(frame,p.location));
    }
    this.setParticipants(this.distances.size);
    audit?.party(this.distances.size,this.group);
  }
  surfaceGap(body:BodyFrame,p:Point){return colossusBodyGap(this.frame??body,p);}
  atBody(id:string){return (this.distances.get(id)??Infinity)<=trialCombat.closeGap;}
  targetCost(id:string,rangeSquared:number){
    const gap=this.distances.get(id);
    // A contact outranks variety and rotation. Rotate only in a tie in this band.
    if(gap!==undefined&&gap<=trialCombat.closeGap)return -32+gap+(id===this.lastFocus?0.001:0);
    const range=gap===undefined?rangeSquared:gap*gap;
    return this.enraged?threatCost(range,id===this.lastFocus):range;
  }
  focus(id:string){
    if(!this.trial)return;
    this.audit?.decision(this.atBody(id),this.lastFocus!==undefined&&id!==this.lastFocus);
    this.lastFocus=id;
  }
  private group=1;
  private lastPulse=-Infinity;
  private lastPose?:number;
  changedPose(pose:number){
    const previous=this.lastPose;
    this.lastPose=pose;
    return previous!==undefined&&previous!==pose&&pose>0;
  }
  readonly frenzy=new ColossusFrenzy((tick,result)=>{
    this.endGuard();
    if(result==='abort'){
      this.pendingVictims.clear();
      this.exposedUntil=0;this.recoveryUntil=tick+20;
      return;
    }
    if(result==='hit'){
      if(this.frenzy.target)this.pendingVictims.add(this.frenzy.target);
      this.openRecovery(tick,12);
      return;
    }
    this.pendingVictims.clear();this.openingVictims.clear();
    this.exposedUntil=this.recoveryUntil=tick+60;
    this.lastPulse=-Infinity;
  },maxRecentAttackers);
  constructor(readonly trial=false){}

  // Only confirmed, still eligible attackers contribute. No changes to maximum HP or loot thresholds.
  setParticipants(eligible:number){
    if(this.trial)this.group=Math.max(1,Math.min(trialCombat.maxGroup,eligible));
  }

  phase(stage:number){
    if(!this.trial)return combatPhase(stage);
    // Before the first observation (e.g. a reload), HP is the only available state.
    if(this.enraged||this.presentation.observedTick===undefined&&stage>=halfStage)return 2;
    return this.group>1?1:combatPhase(Math.min(stage,halfStage-1));
  }

  // A connected combo forfeits this opening for its own victims only.
  private pendingVictims=new Set<string>();
  private openingVictims=new Set<string>();
  connected(id:string){
    if(this.enraged||this.frenzy.state==='attack')this.pendingVictims.add(id);
  }
  discardCancelledAction(){
    // The two casts form one action for ordinary recovery. A pause has no
    // occupied animation but does not erase those already struck.
    if(!this.frenzy.active)this.pendingVictims.clear();
  }

  openRecovery(now:number,duration:number){
    if(this.trial){
      const prior=this.openingVictims;
      this.openingVictims=this.pendingVictims;
      this.pendingVictims=prior;
      prior.clear();
    }
    this.recoveryUntil=now+duration;
    if(this.trial)this.exposedUntil=now+Math.min(duration,trialCombat.openingTicks);
  }

  // Encounters already sampled the phase with their attack locks before moving.
  // Headless callers can also sample it here. Never bypass an occupied frame.
  cue(stage:number,tick:number){
    if(!this.trial||stage>=10)return;
    if(this.presentation.observedTick!==tick)this.presentation.step(stage,tick,tick<this.recoveryUntil,false);
    if(this.presentation.beginning)return 'phase';
    if(this.presentation.roaring)return;
    if(tick<this.exposedUntil&&tick-this.lastPulse>=8){
      this.lastPulse=tick;
      return 'opening';
    }
  }

  private tactics=new ColossusTactics();
  private origin?:Point;
  read(id:string,p:Point,tick:number,origin:Point){
    const streak=this.streaks.get(id);
    if(!this.presentation.ready||!this.trial||!streak||tick<streak.seriesLast||
      tick-streak.seriesLast>patternWindow||beyondRetaliation(p,origin))return;
    return this.tactics.read(id,tick,Math.sqrt(flatDistanceSquared(p,origin)),streak.kind==='ranged',streak.seriesHits);
  }

  pressure(id:string){
    const sample=this.motion.get(id)?.at(-1);
    if(sample&&this.origin&&sample.tick===this.presentation.observedTick)
      return this.read(id,sample.at,sample.tick,this.origin);
  }

  observe(tick:number,players:Iterable<{id:string;location:Point}>,origin?:Point){
    this.origin=origin;
    const seen=new Set<string>();
    for(const {id,location} of players){
      seen.add(id);
      const samples=this.motion.get(id)??[];
      const last=samples.at(-1),sample={at:{...location},tick};
      if(last?.tick===tick)continue;
      const step=last&&motionStep(last,sample);
      if(!step)samples.length=0;
      if(this.trial&&origin&&this.recentHit(id,tick))this.tactics.sample(id,tick,location,origin,step);
      else this.tactics.forget(id);
      samples.push(sample);
      if(samples.length>3)samples.shift();
      this.motion.set(id,samples);
    }
    for(const id of this.motion.keys())if(!seen.has(id)){this.motion.delete(id);this.tactics.forget(id);}
  }

  private track(id:string,p:Point,tick:number){
    const samples=this.motion.get(id),last=samples?.at(-1);
    return last&&last.tick<=tick&&tick-last.tick<=4&&nearby(last.at,p,.8)?samples:undefined;
  }

  private direction(id:string,p:Point,tick:number){
    const samples=this.track(id,p,tick);
    if(!samples||samples.length<3)return;
    const [a,b,c]=samples as [MotionSample,MotionSample,MotionSample];
    const recent=motionStep(b,c),older=motionStep(a,b);
    if(!recent||!older)return;
    const speed=Math.hypot(recent.x,recent.z),previous=Math.hypot(older.x,older.z);
    if(speed<.075||previous<.075||Math.abs(speed-previous)>.095||
      recent.x*older.x+recent.z*older.z<.7*speed*previous)return;
    return {a,c,recent,speed};
  }

  lead(id:string,p:Point,tick:number,untilHit:number,maxLead:number,orbit?:Point):Point{
    const motion=this.direction(id,p,tick);
    if(!motion)return p;
    const {a,c,recent,speed}=motion,distance=Math.min(maxLead,untilHit*Math.min(speed,pursuitSpeed));
    if(orbit){
      const x=p.x-orbit.x,z=p.z-orbit.z,r=Math.hypot(x,z),ax=a.at.x-orbit.x,az=a.at.z-orbit.z;
      const angle=Math.atan2(ax*z-az*x,ax*x+az*z);
      if(r>=1.5&&r<=7&&Math.abs(Math.hypot(ax,az)-r)<.35&&Math.abs(angle)>.06){
        const turn=Math.sign(angle)*Math.min(1.65,distance/r,Math.abs(angle)*untilHit/(c.tick-a.tick));
        return {...p,x:orbit.x+x*Math.cos(turn)-z*Math.sin(turn),z:orbit.z+x*Math.sin(turn)+z*Math.cos(turn)};
      }
    }
    return {...p,x:p.x+recent.x/speed*distance,z:p.z+recent.z/speed*distance};
  }

  /** Sample simultaneous motion only while the attack was active. Never sweep a teleport. */
  contact<T>(id:string,p:Point,tick:number,from:number,test:(at:Point,tick:number)=>T|undefined):T|undefined{
    const samples=this.track(id,p,tick),last=samples?.at(-1);
    const before=last?.tick===tick?samples?.at(-2):last;
    if(before&&tick-before.tick<=4&&motionStep(before,{at:p,tick})){
      const start=Math.max(before.tick,from);
      for(let frame=start;frame<tick;frame++){
        const u=(frame-before.tick)/(tick-before.tick);
        const hit=test({x:mix(before.at.x,p.x,u),y:mix(before.at.y,p.y,u),z:mix(before.at.z,p.z,u)},frame);
        if(hit!==undefined)return hit;
      }
    }
    return test(p,tick);
  }

  hit(id:string,position:Point,ranged:boolean,tick:number,origin?:Point){
    if(this.trial){
      this.participants.delete(id);
      if(this.participants.size>=maxRecentAttackers)this.forgetParticipant(this.participants.keys().next().value!);
      this.participants.set(id,tick);
    }
    for(const [player,streak] of this.streaks){
      if(tick-streak.seriesLast>patternWindow){this.streaks.delete(player);this.tactics.forget(player);}
    }
    if(!this.streaks.has(id)&&this.streaks.size>=maxRecentAttackers){
      let oldest=id,last=Infinity;
      for(const [player,streak] of this.streaks)if(streak.seriesLast<last){oldest=player;last=streak.seriesLast;}
      this.streaks.delete(oldest);this.tactics.forget(oldest);
    }
    const kind=ranged?'ranged':'melee',streak=this.streaks.get(id);
    const sameSeries=streak?.kind===kind&&tick-streak.seriesStart<=patternWindow;
    const seriesLast=sameSeries&&tick-streak.seriesLast<4?streak.seriesLast:tick;
    const seriesHits=sameSeries?streak.seriesHits+(seriesLast===streak.seriesLast?0:1):1;
    if(!streak||streak.kind!==kind||tick-streak.started>patternWindow||!samePosition(streak,position,origin)){
      this.streaks.set(id,{kind,anchor:{...position},relative:!ranged&&origin?relativeTo(position,origin):undefined,
        started:tick,last:tick,hits:1,seriesStart:sameSeries?streak.seriesStart:tick,seriesLast,seriesHits});
    }else{
      if(tick-streak.last>=4){streak.hits++;streak.last=tick;}
      streak.seriesStart=sameSeries?streak.seriesStart:tick;streak.seriesLast=seriesLast;streak.seriesHits=seriesHits;
    }
  }

  recentAttackerIds(tick:number){
    return [...this.streaks].filter(([,streak])=>tick-streak.seriesLast<=patternWindow).map(([id])=>id);
  }

  recentHit(id:string,tick:number,kind?:Pattern){
    const streak=this.streaks.get(id);
    return !!streak&&(!kind||streak.kind===kind)&&tick-streak.seriesLast<=patternWindow;
  }

  pattern(id:string,position:Point,tick:number,phase:number,origin?:Point):Pattern|undefined{
    const streak=this.streaks.get(id),minimum=phase===2?2:3;
    if(!streak)return;
    if(tick-streak.started<=patternWindow&&streak.hits>=minimum&&samePosition(streak,position,origin))return streak.kind;
    if(tick-streak.seriesStart<=patternWindow&&streak.seriesHits>=minimum&&this.direction(id,position,tick))return streak.kind;
  }

  counter(id:string,impactAt:number){
    const streak=this.streaks.get(id);
    // Consuming the pattern must not remove an active participant from group scaling.
    if(this.trial&&streak){streak.hits=0;streak.seriesHits=0;}
    else this.streaks.delete(id);
    this.guarded={player:id,until:impactAt};
  }

  endGuard(){this.guarded=undefined;}

  openingUntil(id:string,tick:number){
    if(!this.trial||this.presentation.roaringAt(tick)||tick>=this.exposedUntil||this.openingVictims.has(id)||
      this.guarded?.player===id&&tick<this.guarded.until)return;
    return this.exposedUntil;
  }

  incomingDamage(id:string,damage:number,tick:number,distantProjectile=false){
    const guarded=this.guarded?.player===id&&tick<this.guarded.until;
    if(!this.trial)return guarded?damage*.65:damage;
    const armor=this.enraged ? .55 : 1;
    const factor=distantProjectile?trialCombat.distantMultiplier*armor:guarded ? .65*armor : this.openingUntil(id,tick)!==undefined?trialCombat.openingMultiplier:armor;
    return damage*factor/(1+trialCombat.groupStep*(this.group-1));
  }
}
