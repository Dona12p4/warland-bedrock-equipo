import type {Point} from './Colossi.js';

export type Behaviour='press'|'orbit'|'retreat'|'archer'|'perch'|'hold';
type Evidence={last:number;still:number;away:number;arc:number;high:number};
const clamp=(n:number)=>Math.max(-36,Math.min(36,n));

/** Integrate the player's own velocity, never the boss's displacement. Memory is
 * encounter-local. Consumers must separately establish sight before acting. */
export class ColossusTactics {
  private evidence=new Map<string,Evidence>();
  forget(id:string){this.evidence.delete(id);}
  sample(id:string,now:number,p:Point,origin:Point,v?:{x:number;z:number}){
    const prev=this.evidence.get(id);
    if(prev?.last===now)return;
    if(!v||!prev||now-prev.last>6||now<prev.last){
      this.evidence.set(id,{last:now,still:0,away:0,arc:0,high:0});
      return;
    }
    const x=p.x-origin.x,z=p.z-origin.z,r=Math.max(.5,Math.hypot(x,z)),dt=now-prev.last;
    const radial=(v.x*x+v.z*z)/r,side=(x*v.z-z*v.x)/r;
    prev.last=now;
    prev.still=Math.hypot(v.x,v.z)<.035?clamp(prev.still+dt):0;
    prev.high=p.y-origin.y>2.5?clamp(prev.high+dt):0;
    prev.away=radial>.09?clamp(prev.away+dt):Math.max(0,prev.away-dt*2);
    const turn=r>=1.5&&r<=12&&Math.abs(side)>.08&&Math.abs(side)>Math.abs(radial);
    prev.arc=turn?clamp((side*prev.arc<0?0:prev.arc)+Math.sign(side)*dt):0;
  }
  read(id:string,now:number,r:number,ranged:boolean,hits:number):Behaviour|undefined{
    const e=this.evidence.get(id);
    if(e&&now>=e.last&&now-e.last<=4){
      if(e.high>=10)return 'perch';
      if(e.away>=6)return 'retreat';
      if(Math.abs(e.arc)>=8)return 'orbit';
      if(e.still>=12&&!ranged&&hits<2)return 'hold';
    }
    if(ranged)return 'archer';
    if(r<=6.5&&hits>=2)return 'press';
  }
}

/** A stationary attacker who absorbs repeated blows faces extra pressure.
 * Never exceed the move's unarmored or shield-adjusted ceiling. */
export function duelDamage(adjusted:number,cap:number,behaviour?:Behaviour){
  if(adjusted<=0||!behaviour)return adjusted;
  const pressure=behaviour==='hold'||behaviour==='press'||behaviour==='perch';
  const tier=cap>=16?1.16:cap>=12?1.10:1.05;
  return Math.min(cap,adjusted*(pressure?tier:1));
}
