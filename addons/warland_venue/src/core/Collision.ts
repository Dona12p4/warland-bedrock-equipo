import type {Vec} from './Types.js';
export type Bounds={center:Vec;extent:Vec};
export function intersectsVoxel(box:Bounds,p:Vec):boolean{
 return (['x','y','z'] as const).every(k=>box.center[k]+Math.abs(box.extent[k])>p[k]+.001&&box.center[k]-Math.abs(box.extent[k])<p[k]+.999);
}
export function standsOnVoxel(box:Bounds,p:Vec):boolean{
 const feet=box.center.y-Math.abs(box.extent.y);
 return feet>=p.y+.95&&feet<=p.y+1.2&&(['x','z'] as const).every(k=>box.center[k]+Math.abs(box.extent[k])>p[k]&&box.center[k]-Math.abs(box.extent[k])<p[k]+1);
}
