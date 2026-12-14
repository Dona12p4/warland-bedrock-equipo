// Offline authoring only. No game/world access. Uses the same axes as the film.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {flowingCurve,riseDuration,risePhase,timeAtPhase} from './coloso-rise-curves.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const deps=process.argv[2];
if(!deps)throw Error('Pass the existing model-tools package.json path');
const T=createRequire(path.resolve(deps))('three');
const {Vector3:V,Quaternion:Q,Euler:E,Matrix4:M,Box3:B}=T;
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const native=read('packs/resource_packs/WARLAND_UmbralLoading_RP/animations/pasado_coloso.animation.json').animations;
const preview=read('catalogo/coloso-reposo/model.json'),geo=preview.geometry;
const defs=new Map(geo.bones.map(b=>[b.name,b]));
const point=a=>new V(-a[0],a[1],a[2]);
const rad=Math.PI/180,deg=180/Math.PI;
const rot=a=>new Q().setFromEuler(new E(-a[0]*rad,-a[1]*rad,a[2]*rad,'ZYX'));
const angles=q=>{const e=new E().setFromQuaternion(q,'ZYX');return[-e.x*deg,-e.y*deg,e.z*deg];};
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*x*(x*(x*6-15)+10);};
const curve=flowingCurve;
const vectors=Object.fromEntries(geo.bones.map(b=>[b.name,point(b.pivot)]));
const handBones=geo.bones.filter(b=>/^right_(hand|finger|thumb)/.test(b.name)).map(b=>b.name);
const contacts=[];
function world(pose){
 const matrices=new Map();
 for(const b of geo.bones){
  const ch=pose[b.name]??{},p=vectors[b.name].clone().sub(vectors[b.parent]??new V()).add(point(ch.position??[0,0,0]));
  const q=rot(ch.rotation??b.rotation??[0,0,0]),s=new V(...(ch.scale??[1,1,1]));
  const m=new M().compose(p,q,s);if(b.parent)m.premultiply(matrices.get(b.parent));matrices.set(b.name,m);
 }return matrices;
}
const localCorners=new Map();
for(const b of geo.bones){const vs=[];for(const c of b.cubes??[]){
 const cp=point(c.pivot??b.pivot),cq=rot(c.rotation??[0,0,0]);
 for(const x of [0,1])for(const y of [0,1])for(const z of [0,1]){
  const v=point(c.origin.map((a,i)=>a+c.size[i]*[x,y,z][i]));
  v.sub(cp).applyQuaternion(cq).add(cp).sub(vectors[b.name]);vs.push(v);
 }}localCorners.set(b.name,vs);}
function bounds(matrices,names){const box=new B();for(const name of names)for(const v of localCorners.get(name)??[])box.expandByPoint(v.clone().applyMatrix4(matrices.get(name)));return box;}
function anchorPose(){const p={};for(const[name,ch]of Object.entries(native['animation.warland.pasado.idle'].bones))if(/finger|thumb/.test(name))p[name]=structuredClone(ch);p.r4_orb={scale:[0,0,0]};return p;}
const initialHand=anchorPose(),handWorld=world(initialHand),handBottom=bounds(handWorld,handBones).min.y;
const wristHeight=vectors.right_hand.y-handBottom+.08;
const fistAnchor=new V(30,wristHeight,-32);
function leg(p,side,hipHeight,hipZ,ankleZ,ankleLift=0,footPitch=0){
 const fq=new Q().setFromAxisAngle(new V(1,0,0),footPitch*rad);
 const groundY=-Math.min(...localCorners.get(side+'_foot').map(v=>v.clone().applyQuaternion(fq).y));
 const H=new V(vectors[side+'_thigh'].x,hipHeight,hipZ),A=new V(vectors[side+'_foot'].x,groundY+ankleLift,ankleZ);
 const dy=A.y-H.y,dz=A.z-H.z,d=Math.hypot(dy,dz),l1=28,l2=22;
 if(d>50.001)throw Error(`Leg reach ${side} ${d}`);
 const a=(l1*l1-l2*l2+d*d)/(2*d),h=Math.sqrt(Math.max(0,l1*l1-a*a));
 const K=new V(vectors[side+'_calf'].x,H.y+a*dy/d-h*dz/d,H.z+a*dz/d+h*dy/d);
 const upper=Math.atan2(-(K.z-H.z),-(K.y-H.y)),lower=Math.atan2(-(A.z-K.z),-(A.y-K.y));
 p[side+'_thigh']={rotation:[-upper*deg,0,0]};
 p[side+'_calf']={rotation:[-(lower-upper)*deg,0,0]};
 p[side+'_foot']={rotation:[lower*deg-footPitch,0,0]};
 return {hip:H,knee:K,ankle:A};
}
let maxArmReach=0;
function arm(p,side,target,handRotation=new Q()){
 let w=world(p),H=new V().setFromMatrixPosition(w.get(side+'_upper_arm'));
 const u0=vectors[side+'_forearm'].clone().sub(vectors[side+'_upper_arm']);
 const v0=vectors[side+'_hand'].clone().sub(vectors[side+'_forearm']);
 const l1=u0.length(),l2=v0.length(),delta=target.clone().sub(H),d=delta.length();maxArmReach=Math.max(maxArmReach,d/(l1+l2));
 if(d>l1+l2+.02)throw Error(`Arm reach ${side} ${d}`);
 const axis=delta.clone().normalize(),pole=new V(side==='right'?1:-1,-.15,.35);
 pole.addScaledVector(axis,-pole.dot(axis)).normalize();
 const along=(l1*l1-l2*l2+d*d)/(2*d),height=Math.sqrt(Math.max(0,l1*l1-along*along));
 const elbow=H.clone().addScaledVector(axis,along).addScaledVector(pole,height);
 const qu=new Q().setFromUnitVectors(u0.clone().normalize(),elbow.clone().sub(H).normalize());
 const qf=new Q().setFromUnitVectors(v0.clone().normalize(),target.clone().sub(elbow).normalize());
 const parent=new Q().setFromRotationMatrix(w.get('torso'));
 p[side+'_upper_arm']={rotation:angles(parent.invert().multiply(qu))};
 p[side+'_forearm']={rotation:angles(qu.clone().invert().multiply(qf))};
 p[side+'_hand']={rotation:handRotation?angles(qf.clone().invert().multiply(handRotation)):[0,0,0]};
}
function pose(t,initialHip=34){
 const p=anchorPose();
 const hipY=curve(t,[[0,initialHip],[3,initialHip],[4.5,initialHip+1.4],[6.5,39],[8,47],[11,54],[13,56],[16,60],[20,60]]);
 const hipZ=curve(t,[[0,4],[3,4],[4.5,-2],[6.5,-5.5],[8,-7],[11,-5],[13,-3],[16,1.65],[20,1.65]]);
 const lean=curve(t,[[0,60],[3,60],[4.5,62],[6.5,63],[8,44],[11,18],[14,5],[17,0],[20,0]]);
 p.root={position:[0,hipY-60,hipZ-1.65]};
 const earlyBreath=.35*(1-Math.cos(t*Math.PI/4))*(1-smooth((t-3)/2));
 p.torso={rotation:[lean+earlyBreath,0,0]};
 p.left_ribs={rotation:[0,0,-earlyBreath*.6]};p.right_ribs={rotation:[0,0,earlyBreath*.6]};
 const rz=curve(t,[[0,24],[6.5,24],[11,1.65],[20,1.65]]),lz=curve(t,[[0,-23],[11.5,-23],[15.5,1.65],[20,1.65]]);
 const step=(a,b,height)=>t<a||t>b?0:height*Math.sin(Math.PI*smooth((t-a)/(b-a)));
 // Rear foot rests on its toes, aligned with the folded shin. Once unloaded,
 // it unfolds in the air instead of forcing a flat sole against the ground.
 const footPitch=curve(t,[[0,-100],[6.5,-100],[8,-80],[9.5,-60],[11,-30],[14,-8],[16,0],[20,0]]);
 const right=leg(p,'right',hipY,hipZ,rz,step(6.5,11,6),footPitch);
 const left=leg(p,'left',hipY,hipZ,lz,step(11.5,15.5,4));
 // Lift the gaze before the spine unfolds. Chin remains tucked during support.
 p.head={rotation:[curve(t,[[0,18],[2.8,18],[4.7,8],[8,5],[14,2],[20,2]]),0,0]};
 p.neck_cowl={rotation:[0,0,0]};
 p.back_cape={rotation:[curve(t,[[0,0],[6,0],[9,-2],[15,-1],[20,0]]),0,0]};
 // Lift front cloth clear of the raised thigh; separate sleeve follows its arm.
 p.skirt_front={rotation:[curve(t,[[0,-58],[6,-58],[11,-32],[16,0],[20,0]]),0,0]};
 p.left_skirt={rotation:[curve(t,[[0,-42],[7,-42],[12,-20],[16,0],[20,0]]),0,-7*(1-smooth((t-10)/6))]};
 p.right_skirt={rotation:[-10*(1-smooth((t-6)/8)),0,5*(1-smooth((t-10)/6))]};
 const w=world(p),freeWrist=side=>new V().setFromMatrixPosition(w.get(side+'_hand'));
 const release=smooth((t-6.5)/6),releaseShoulder=new V(0,43,-5.5).add(new V(25,30,-3).applyQuaternion(rot([63,0,0])));
 const shoulder=new V().setFromMatrixPosition(w.get('right_upper_arm'));
 const supported=fistAnchor.clone();if(t>6.5)supported.add(shoulder.clone().sub(releaseShoulder));
 const rightTarget=supported.lerp(freeWrist('right'),release);
 arm(p,'right',rightTarget);
 const leftRelease=smooth((t-4.5)/6.5),leftShoulder=new V().setFromMatrixPosition(w.get('left_upper_arm'));
 const leftTarget=leftShoulder.clone().add(new V(-5,-36,-7)).lerp(freeWrist('left'),leftRelease);
 arm(p,'left',leftTarget,null);
 // The supporting hand keeps its film-approved fist until it leaves the floor.
 // Fingers then relax in staggered order and recover a firm, angry rest.
 for(const side of ['left','right']){
  for(const[name,ch]of Object.entries(p))if(name.startsWith(side+'_')&&/finger|thumb/.test(name)){
   const digit=Number(name.match(/finger(\d)/)?.[1]??0),delay=digit*.11;
   const open=side==='right'?curve(t-delay,[[0,0],[6.5,0],[9.4,.52],[11,.52],[16,0],[20,0]]):curve(t-delay,[[0,.18],[3,.18],[6.5,.5],[10,.45],[16,0],[20,0]]);
   ch.rotation=ch.rotation.map(v=>v*(1-open));
  }
 }
 for(const side of ['left','right']){const a=p[side+'_upper_arm'].rotation;p[side+'_shoulder']={rotation:a.map((x,i)=>x*(i===1?.08:.22))};}
 // Quiet breathing resumes only once the weight has settled onto both feet.
 const breath=smooth((t-16)/3)*.08*(1-Math.cos((t-16)*Math.PI/4));
 p.torso.position=[0,breath,0];
 for(const channels of Object.values(p))for(const key of Object.keys(channels))channels[key]=channels[key].map(v=>Math.round(v*1e6)/1e6);
 return {p,right,left};
}
// Find an initial hip height placing the actual knee armour on the floor.
let low=31,high=43;
for(let i=0;i<26;i++){const h=(low+high)/2,{p}=pose(0,h),w=world(p),knee=bounds(w,['right_thigh','right_calf']);if(knee.min.y<.08)low=h;else high=h;}
const initialHip=(low+high)/2,tracks={};
let minFloor=Infinity,maxFistDrift=0,maxFootDrift=0;const framing=new B();
const sampleRate=60;
for(let i=0;i<=riseDuration*sampleRate;i++){
 const seconds=i/sampleRate,t=risePhase(seconds),{p,right,left}=pose(t,initialHip),w=world(p),h=new V().setFromMatrixPosition(w.get('right_hand'));
 for(const[name,ch]of Object.entries(p))for(const[channel,values]of Object.entries(ch))(tracks[name]??={})[channel]??={};
 for(const[name,ch]of Object.entries(p))for(const[channel,values]of Object.entries(ch))tracks[name][channel][seconds.toFixed(6)]=values;
 if(t<=6.5)maxFistDrift=Math.max(maxFistDrift,h.distanceTo(fistAnchor));
 if(t<=6.5)maxFootDrift=Math.max(maxFootDrift,new V().setFromMatrixPosition(w.get('right_foot')).distanceTo(right.ankle));
 const bodyBox=bounds(w,geo.bones.filter(b=>b.name!=='r4_orb').map(b=>b.name));framing.union(bodyBox);const floor=bodyBox.min.y;minFloor=Math.min(minFloor,floor);
 if(i%sampleRate===0)contacts.push({time:seconds,phase:t,minY:floor,fistBottom:bounds(w,handBones).min.y,hip:initialHip+(p.root.position[1]-(initialHip-60)),rightKnee:right.knee.toArray(),rightFoot:right.ankle.toArray(),leftFoot:left.ankle.toArray(),fistDrift:t<=6.5?h.distanceTo(fistAnchor):null});
}
// Constant channels (especially clenched fingers) need one vector, not 401 keys.
for(const b of Object.values(tracks))for(const [name,tr]of Object.entries(b)){const values=Object.values(tr);if(values.every(v=>v.every((n,i)=>n===values[0][i])))b[name]=values[0];}
const animation={loop:'hold_on_last_frame',animation_length:riseDuration,bones:tracks};
preview.framing={kneel:{min:framing.min.toArray(),max:framing.max.toArray()}};
preview.clips.kneel={name:'Arrodillado · levantarse con peso',nextClip:'proposal',blendSeconds:1.2,data:animation};
delete preview.blackClothBones;
preview.clothMaterial='colossus-body-charcoal';
preview.clothBaseColor=0x2a2c2e;
const timing={duration:riseDuration,sampleRate,supportEnd:timeAtPhase(6.5),rightStepPeak:timeAtPhase(8.75),leftSupportEnd:timeAtPhase(11.5),leftStepPeak:timeAtPhase(13.5),settled:timeAtPhase(16)};
preview.riseTiming=timing;
fs.writeFileSync(path.join(root,'catalogo/coloso-reposo/model.json'),JSON.stringify(preview));
fs.mkdirSync(path.join(root,'assets/colossus-rest'),{recursive:true});
fs.writeFileSync(path.join(root,'assets/colossus-rest/kneel-rise.animation.json'),JSON.stringify({format_version:'1.8.0',animations:{'animation.warland.pasado.kneel_proposal':animation}},null,2)+'\n');
const report={proposalOnly:true,installed:false,...timing,initialHip,wristHeight,maxFistDrift,maxFootDrift,minFloor,maxArmReach,contacts};
fs.mkdirSync(path.join(root,'.local'),{recursive:true});fs.writeFileSync(path.join(root,'.local/kneel-contacts.json'),JSON.stringify(report,null,2));
console.log(JSON.stringify({...report,contacts:undefined}));
