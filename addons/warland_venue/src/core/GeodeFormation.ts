import type {Point} from './Colossi.js';
import {inCollapse,offset,type Side} from './ColossusAbilities.js';
import type {Bearing} from './ColossusSummon.js';

type Floor=(x:number,z:number)=>number|undefined;
export type Spires={rare:boolean;points:Point[]};

/** Short-lived crystals are visual guides. They never write blocks or cause damage.
 * On a flank, form the far boundary of the footprint. On a fracture, outline its path. */
export function geodeFormation(at:Point,h:Bearing,side:Side,ground:Floor,rare:boolean,line?:Point[]):Spires|undefined{
  const points:Point[]=[];
  const place=(p:Point)=>{
    const y=ground(Math.floor(p.x),Math.floor(p.z));
    if(y!==undefined&&Number.isFinite(y)&&Math.abs(y-p.y)<=1.25)points.push({...p,y:y+.02});
  };
  if(line){
    const end=line.at(-1);
    if(!end)return;
    const dx=end.x-at.x,dz=end.z-at.z,length=Math.hypot(dx,dz);
    if(length<.1)return;
    const axis={dx:dx/length,dz:dz/length};
    for(let i=2;i<line.length;i+=3){
      const p=line[i]!;
      place(offset(p,axis,0,i%2?1.1:-1.1));
      if(rare)place(offset(p,axis,0,i%2?-1.1:1.1));
    }
  }else{
    for(const along of [-2.5,0,2.5]){
      place(offset(at,h,along,3.75*side));
      if(rare)place(offset(at,h,along,1.85*side));
    }
  }
  if(points.length>=2)return {points,rare};
}

export function exposedFlank(at:Point,h:Bearing,p:Point):Side|undefined{
  if(inCollapse(p,at,h,1))return 1;
  if(inCollapse(p,at,h,-1))return -1;
}
