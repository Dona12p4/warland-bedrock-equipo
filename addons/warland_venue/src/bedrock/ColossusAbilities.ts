import {facingRaisedShield} from './RaisedShield.js';
import {EntityDamageCause,GameMode,type Dimension,type Entity,type EntityHurtBeforeEvent,type Player} from '@minecraft/server';
import type {Journey,Point} from '../core/Colossi.js';
import type {Bearing} from '../core/ColossusSummon.js';
import {AbilityTriggers,abilityTiming,colossusImpactDamage,arc,inCircle,inCollapse,local,mortarFlightTicks,mortarLaunch,mortarWarningTicks,offset,type AbilityName,type Side} from '../core/ColossusAbilities.js';
export type {AbilityName} from '../core/ColossusAbilities.js';

type Allowed=(mob:Entity,player:Entity)=>boolean;
type Ground=(x:number,z:number)=>number|undefined;
type Mark={center:Point;ring:Point[]};
export interface AbilityCast {
  kind:AbilityName;started:number;duration:number;side:Side;origin:Point;heading:Bearing;
  target?:Point;marks:Mark[];last:number;hit:Set<string>;flank:Point[];
}

const canFight=(mob:Entity,p:Player,allowed:Allowed)=>{
  const mode=p.getGameMode();
  return (mode===GameMode.Survival||mode===GameMode.Adventure)&&allowed(mob,p);
};
const reportedParticles=new Set<string>();
function particle(d:Dimension,id:string,p:Point){
  try{d.spawnParticle('warland_venue:'+id,p);}
  catch(error){
    // A distant marker can cross a streaming boundary. Combat still follows its telegraph.
    if(d.isChunkLoaded(p)&&!reportedParticles.has(id)){
      reportedParticles.add(id);console.warn('[Venue/colosos] Partícula '+id+': '+String(error));
    }
  }
}
function grounded(p:Point,ground:Ground):Point|undefined{
  const y=ground(Math.floor(p.x),Math.floor(p.z));
  return y===undefined?undefined:{x:p.x,y,z:p.z};
}
function mark(center:Point,radius:number,ground:Ground):Mark{
  const ring:Point[]=[];
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4,at=grounded({x:center.x+radius*Math.cos(a),y:center.y,z:center.z+radius*Math.sin(a)},ground);
    if(at)ring.push({...at,y:at.y+.12});
  }
  return {center,ring};
}
function mortarMarks(targets:Point[],h:Bearing,ground:Ground){
  const marks:Mark[]=[];
  // Fixed at the start. Each player can walk out, including the one who drew the shot.
  const spread=[[.35,0],[-1.55,2.65],[3.15,1.7],[.95,-3.45]] as const;
  for(const [i,[along,side]] of spread.entries()){
    const target=targets[i%targets.length]!;
    const center=grounded(offset(target,h,along,side),ground);
    if(!center)return [];
    marks.push(mark(center,2,ground));
  }
  return marks;
}
// Bedrock applies armor and enchantments first. Limit only our synchronous contact hit
// to keep the attack survivable at full health in light gear.
const contactCaps=new Map<string,number>();
export function capColossusContact(e:EntityHurtBeforeEvent){
  if(e.damageSource.cause!==EntityDamageCause.contact)return;
  const cap=contactCaps.get(e.hurtEntity.id);
  if(cap!==undefined&&e.damage>0)e.damage=colossusImpactDamage(e.damage,cap);
}
export function dealColossusContact(target:Entity,power:number,cap:number){
  contactCaps.set(target.id,cap);
  try{return target.applyDamage(power,{cause:EntityDamageCause.contact});}
  finally{contactCaps.delete(target.id);}
}
function deal(p:Player,cast:AbilityCast,center:Point){
  const kind=cast.kind,shieldable=kind==='latigazo'||kind==='mortero';
  const mitigated=shieldable&&facingRaisedShield(p,cast.origin);
  const multiplier=mitigated ? .5 : 1;
  const {damage,power}=abilityTiming[kind];
  dealColossusContact(p,power*multiplier,damage*multiplier);
  if(!p.isValid||!(p.getComponent('minecraft:health')!.currentValue>0))return;
  if(kind==='mortero')return;
  const pos=p.location,dx=pos.x-center.x,dz=pos.z-center.z,len=Math.hypot(dx,dz);
  const horizontalPush=kind==='latigazo'?1.05:kind==='desplome'?.88:.18;
  const nx=kind==='desplome'?cast.side*cast.heading.dz:len>.01?dx/len:cast.heading.dx;
  const nz=kind==='desplome'?-cast.side*cast.heading.dx:len>.01?dz/len:cast.heading.dz;
  p.applyKnockback({x:nx*horizontalPush,z:nz*horizontalPush},kind==='emboscada'?.63:.27);
  if(kind==='latigazo')p.addEffect('blindness',30,{amplifier:0});
  if(kind==='desplome')p.addEffect('slowness',40,{amplifier:1});
}
function strike(cast:AbilityCast,mob:Entity,allowed:Allowed,center:Point,shot=0){
  const kind=cast.kind,radius=kind==='latigazo'?5.5:kind==='emboscada'?3:kind==='mortero'?2:5;
  for(const p of mob.dimension.getPlayers({location:center,maxDistance:Math.hypot(radius,3)+.15})){
    const key=shot+'|'+p.id;
    if(cast.hit.has(key)||!canFight(mob,p,allowed))continue;
    const inside=kind==='desplome'?inCollapse(p.location,center,cast.heading,cast.side):
      inCircle(p.location,center,radius,kind==='mortero'?2:2.75);
    if(inside){cast.hit.add(key);deal(p,cast,center);}
  }
}
function crossed(from:number,to:number,instant:number){return from<instant&&to>=instant;}
function beat(from:number,to:number,every:number){return Math.floor(from/every)<Math.floor(to/every);}

export class ColossusAbilities {
  private readonly triggers:AbilityTriggers;
  private observedAt=-Infinity;
  private sites:{id:string;location:Point}[]=[];
  constructor(now:number,stage:number){this.triggers=new AbilityTriggers(now,stage);}
  noteHit(playerId:string,ranged:boolean,now:number){this.triggers.noteHit(playerId,ranged,now);}
  observe(t:Journey,mob:Entity,stage:number,now:number,allowed:Allowed){
    if(now-this.observedAt<4)return;
    this.observedAt=now;
    this.sites=mob.dimension.getPlayers({location:t.position,maxDistance:18}).filter(p=>canFight(mob,p,allowed)).map(p=>({id:p.id,location:p.location}));
    this.triggers.observe(this.sites,t.position,t,stage,now);
  }
  choose(t:Journey,mob:Entity,now:number,allowed:Allowed,ground:Ground,force?:AbilityName,focus?:Point):AbilityCast|undefined{
    this.observe(t,mob,0,now,allowed);
    const h={dx:t.dx,dz:t.dz},origin={...t.position};
    const fallback=focus??offset(origin,h,10,0);
    const choice=force?{kind:force,side:(local(fallback,origin,h).side>=0?1:-1) as Side,targets:[fallback]}:
      this.triggers.choose(t.kind,this.sites,origin,h,now);
    if(!choice)return;
    const {kind,side}=choice;
    if((kind==='latigazo'||kind==='emboscada')!==(t.kind==='astral_centipede'))return;
    const cast:AbilityCast={kind,side,origin,heading:h,started:now,duration:abilityTiming[kind].duration,marks:[],last:-1,hit:new Set(),flank:[]};
    if(kind==='emboscada'){
      const point=choice.targets[0];
      if(!point||!inCircle(point,origin,18,18))return;
      const center=grounded(point,ground);if(!center)return;
      cast.marks=[mark(center,2.9,ground)];cast.target=center;
    }
    if(kind==='mortero'){
      if(!choice.targets.length)return;
      cast.marks=mortarMarks(choice.targets,h,ground);
      if(cast.marks.length!==4)return;
    }
    if(kind==='desplome'){
      for(const along of [-1.5,0,1.5]){
        const p=offset(origin,h,along,side*1.75);
        cast.flank.push(grounded(p,ground)??p);
      }
    }
    return cast;
  }
  start(cast:AbilityCast,now:number){cast.started=now;this.triggers.spend(cast.kind,now);}
  render(cast:AbilityCast,mob:Entity,now:number,allowed:Allowed){
    const tick=Math.min(cast.duration,now-cast.started),last=cast.last;
    if(tick<=last)return;
    cast.last=tick;
    const d=mob.dimension,at=cast.origin,h=cast.heading;
    if(cast.kind==='latigazo'){
      if(tick<24&&beat(last,tick,2)){
        const along=5.4-10.8*tick/24;
        particle(d,'latigazo_ambar',offset(at,h,along,.42*Math.sin(tick*.32),.9));
      }
      if(tick>=24&&last<36){
        const u=Math.min(1,(tick-24)/12),a=2*Math.PI*u*u*(3-2*u);
        particle(d,'latigazo_ambar',offset(at,h,-4.8*Math.cos(a),4.8*Math.sin(a),.25));
        strike(cast,mob,allowed,at);
      }
    }else if(cast.kind==='emboscada'){
      const target=cast.target!;
      if(tick<30&&beat(last,tick,6)){
        for(const p of cast.marks[0]!.ring)particle(d,'emboscada_aviso',p);
        particle(d,'emboscada_aviso',offset(at,h,5.4,0,.1));
      }
      if(crossed(last,tick,30)){
        strike(cast,mob,allowed,target);
        particle(d,'emboscada_granos',target);particle(d,'emboscada_polvo',target);
      }
    }else if(cast.kind==='desplome'){
      if(tick>=10&&tick<32&&beat(last,tick,6))for(const p of cast.flank)particle(d,'desplome_aviso',p);
      if(crossed(last,tick,34)){
        strike(cast,mob,allowed,at);
        for(const p of cast.flank){particle(d,'desplome_humo',p);particle(d,'desplome_lascas',p);}
      }
    }else{
      const source=offset(at,h,-.4,0,3.45);
      if(tick<28&&beat(last,tick,3))particle(d,'mortero_carga',source);
      for(const [i,m] of cast.marks.entries()){
        const launch=mortarLaunch(i),hit=launch+mortarFlightTicks;
        if(tick>=launch&&tick<hit){
          const end={...m.center,y:m.center.y+.2};
          particle(d,'mortero_esquirla',arc(source,end,(tick-launch)/mortarFlightTicks));
        }
        if(tick>=hit-mortarWarningTicks&&tick<hit&&(crossed(last,tick,hit-mortarWarningTicks)||beat(last,tick,6))){
          for(const p of m.ring)particle(d,'mortero_marca',p);
        }
        if(crossed(last,tick,hit)){
          strike(cast,mob,allowed,m.center,i);
          particle(d,'mortero_impacto',m.center);
        }
      }
    }
  }
}
