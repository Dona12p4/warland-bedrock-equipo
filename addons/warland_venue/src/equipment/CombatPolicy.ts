/** El arma no decide especies, domesticación ni bandos. Respeta la protección general del mundo. */
export interface CombatFacts {valid:boolean;self:boolean;sameDimension:boolean;protected:boolean;}
export function canAffectTarget(f:CombatFacts):{allowed:boolean;reason:string} {
  for(const [reject,reason] of [[!f.valid,'invalid'],[f.self,'self'],[!f.sameDimension,'dimension'],[f.protected,'server_protection']] as const)
    if(reject)return {allowed:false,reason};
  return {allowed:true,reason:'allowed'};
}
export interface Point {x:number;y:number;z:number}
/** Cono horizontal con alcance esférico. No consulta el mundo. */
export function inCombatCone(origin:Point,direction:Point,target:Point,radius:number,angle:number):boolean {
  const x=target.x-origin.x,y=target.y-origin.y,z=target.z-origin.z;
  if(![x,y,z,direction.x,direction.z,radius,angle].every(Number.isFinite)||radius<=0)return false;
  if(x*x+y*y+z*z>radius*radius)return false;
  const length=Math.hypot(x,z),look=Math.hypot(direction.x,direction.z);
  if(length<.001)return true;
  return look>.001&&(x*direction.x+z*direction.z)/(length*look)>=Math.cos(angle*Math.PI/360)-1e-9;
}
