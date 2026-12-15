// Match each viewer's eye and gaze to the first frame of the shared take.
// Polar travel keeps the lens outside the body even from the opposite bank.
export const HANDOFF_TICKS=40;
const mix=(a,b,t)=>a+(b-a)*t;
const turn=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
export function bridgePath(eye,view,center,first){
 const [x,y,z]=first.position,[tx,ty,tz]=first.target;
 const dx=eye.x-center.x,dz=eye.z-center.z,ex=x-center.x,ez=z-center.z;
 const r0=Math.hypot(dx,dz),r1=Math.hypot(ex,ez);
 const from=Math.atan2(dz,dx),to=Math.atan2(ez,ex);
 const orbit=turn(from,to);
 const gaze0=Math.atan2(view.z,view.x),gaze1=Math.atan2(tz-z,tx-x);
 const look=turn(gaze0-from,gaze1-to);
 const pitch0=Math.atan2(view.y,Math.hypot(view.x,view.z));
 const pitch1=Math.atan2(ty-y,Math.hypot(tx-x,tz-z));
 const reach=Math.hypot(tx-x,ty-y,tz-z);
 return u=>{
  if(u>=1)return first;
  const t=u*u*(3-2*u),sweep=from+orbit*t;
  const r=mix(r0,r1,t),gaze=gaze0+(orbit+look)*t,pitch=mix(pitch0,pitch1,t);
  const position=[center.x+r*Math.cos(sweep),mix(eye.y,y,t)+.8*Math.sin(Math.PI*t),center.z+r*Math.sin(sweep)];
  const aim=[Math.cos(gaze)*Math.cos(pitch),Math.sin(pitch),Math.sin(gaze)*Math.cos(pitch)];
  return {position,target:position.map((n,i)=>n+aim[i]*reach)};
 };
}
