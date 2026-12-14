import type {Vec} from './Types.js';
export type Bounds={center:Vec;extent:Vec};
export function intersectsVoxel(box:Bounds,p:Vec):boolean{
 return (['x','y','z'] as const).every(k=>box.center[k]+Math.abs(box.extent[k])>p[k]+.001&&box.center[k]-Math.abs(box.extent[k])<p[k]+.999);
}
export function standsOnVoxel(box:Bounds,p:Vec):boolean{
 const feet=box.center.y-Math.abs(box.extent.y);
 return feet>=p.y+.95&&feet<=p.y+1.2&&(['x','z'] as const).every(k=>box.center[k]+Math.abs(box.extent[k])>p[k]&&box.center[k]-Math.abs(box.extent[k])<p[k]+1);
}

// Earliest fraction of this segment inside a target's actual collision box.
export function segmentEntry(from:Vec,to:Vec,{center,extent}:Bounds):number|undefined{
  let enter=0,exit=1;
  for(const axis of ['x','y','z'] as const){
    const delta=to[axis]-from[axis],offset=center[axis]-from[axis],half=extent[axis];
    if(Math.abs(delta)<1e-8){
      if(Math.abs(offset)>half)return;
      continue;
    }
    const near=(offset-half)/delta,far=(offset+half)/delta;
    enter=Math.max(enter,Math.min(near,far));
    exit=Math.min(exit,Math.max(near,far));
    if(enter>exit)return;
  }
  return enter;
}
