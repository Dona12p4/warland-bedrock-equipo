import {offset} from './ColossusAbilities.js';
import type {Point} from './Colossi.js';
import type {Bearing} from './ColossusSummon.js';
import {GORILLA as G,gorillaCharge,type GorillaAttack} from './Gorilla.js';

export type GorillaProbe=(x:number,z:number,h:Bearing,lift?:number)=>Point|undefined;
export const gorillaCue={
  carga:{particle:'gorilla_carga',sound:'warland_venue.gorilla_carga'},
  salto:{particle:'gorilla_salto',sound:'warland_venue.gorilla_salto'},
  manotazo:{particle:'gorilla_manotazo',sound:'warland_venue.gorilla_manotazo'},
} as const;

type TrailSample={distance:number;point:Point};
type WarningPoint={at:Point;from?:Point};

/** The displayed trail and the live body use the same steps and support limits. */
export function chargePath(origin:Point,heading:Bearing,delta:number,probe:GorillaProbe,samples?:TrailSample[]){
  let destination=origin;
  for(let advanced=0;advanced<delta;){
    const step=Math.min(.25,delta-advanced),p=probe(destination.x+heading.dx*step,destination.z+heading.dz*step,heading);
    if(!p||Math.abs(p.y-destination.y)>1.05)return {destination,blocked:true};
    destination=p;advanced+=step;
    samples?.push({distance:advanced,point:p});
  }
  return {destination,blocked:false};
}

export function chargeWarning(origin:Point,heading:Bearing,travel:number,probe:GorillaProbe):WarningPoint[]{
  const samples:TrailSample[]=[{point:origin,distance:0}];
  const {destination}=chargePath(origin,heading,travel,probe,samples),end=samples.at(-1)!.distance;
  const radius=G.attacks.carga.radius,first=Math.min(gorillaCharge(G.attacks.carga.impact),end);
  const points:WarningPoint[]=[];
  if(end>.01){
    for(const along of [first,(first+end)/2,end]){
      const base=samples.find(s=>s.distance>=along-.001)?.point??destination;
      for(const side of [-radius,radius])points.push({at:offset(base,heading,0,side,.16),from:base});
    }
  }
  // The front half of the last contact still reaches past the feet on clear ground.
  for(const angle of [-Math.PI/4,0,Math.PI/4]){
    points.push({at:offset(destination,heading,Math.cos(angle)*radius,Math.sin(angle)*radius,.16),from:destination});
  }
  return points;
}

export function sweepWarning(center:Point,heading:Bearing):WarningPoint[]{
  const radius=G.attacks.manotazo.radius,edge=Math.acos(-.2/radius);
  return Array.from({length:7},(_,i)=>{
    const angle=(i/3-1)*edge;
    return {at:offset(center,heading,radius*Math.cos(angle),radius*Math.sin(angle),.16)};
  });
}

export function leapWarning(center:Point,radius:number,stage:number):WarningPoint[]{
  const r=radius+.7*(1-Math.min(2,stage)/2);
  return Array.from({length:8},(_,i)=>{
    const angle=i*Math.PI/4;
    return {at:{x:center.x+r*Math.cos(angle),y:center.y+.16,z:center.z+r*Math.sin(angle)}};
  });
}

export function warningStage(kind:GorillaAttack,age:number,impact:number){
  if(age>=impact)return;
  const stages=kind==='salto'?3:2;
  return Math.min(stages-1,Math.floor((age+1)*stages/impact));
}
