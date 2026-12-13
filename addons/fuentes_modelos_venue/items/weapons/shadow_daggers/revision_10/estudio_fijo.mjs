// Concatenado al motor MCP. Cámara fija calibrada sólo en reposo; no reproduce FOV Bedrock.
import {Vector3 as VStudy,Euler as EStudy,Quaternion as QStudy,Box3 as BStudy} from 'three/webgpu';
const job=JSON.parse(await readFile(process.argv[2],'utf8'));
const arrays=await Promise.all(job.samples.map(async f=>JSON.parse(await readFile(f,'utf8'))));
const loaded=await loadModel(job.model,{textureFilter:'nearest'}),root=loaded.root;
const bones={};root.traverse(o=>{if(o.isBone)bones[o.name]=o;});
bones.daggers_tp_left.visible=false;bones.daggers_tp_right.visible=false;
const container=new Group();container.add(root);
const deg=Math.PI/180,base=[-95,45,115],P=new VStudy(0,1.5,0),h=new VStudy(1,-7,0).divideScalar(16);
const quaternion=a=>new QStudy().setFromEuler(new EStudy(...a.map(x=>x*deg),'ZYX'));
const q0=quaternion(base),sin=x=>Math.sin(x*deg);
function studySample(array,p){const x=Math.max(0,Math.min(1,p))*64,i=Math.min(63,Math.floor(x)),f=x-i;return Object.fromEntries(Object.keys(array[0].poses_bb).map(n=>[n,Object.fromEntries(['rotation','position'].map(k=>[k,array[i].poses_bb[n][k].map((v,j)=>v+(array[i+1].poses_bb[n][k][j]-v)*f)]))]));}
function native(p){if(p<=0||p>=1)return {q:q0.clone(),d:new VStudy()};const f=sin(180*p),s=sin(f*(1-p)**2*280),sx=sin(f*p*112),q=quaternion(base.map((b,i)=>b+[60,-40,20][i]*s));const d=new VStudy(-Math.max(-7,Math.min(999,-15.5*sx))*sx,sin(f*(1-p)**2*200)*7.5-f*p*15,sin(f*p*120)*1.75).divideScalar(16);return{q,d};}
// 60 intervalos normalizados por ciclo: dt_sim=duración/60, dt_sim/duración=1/60.
// No equivale a 60 fps físicos ni a la frecuencia observada del cliente.
let clockPhase=0,clockPrevious=0;
function pose(p,variant){const {q,d}=native(p);const c=Math.max(0,Math.min(1,p+variant.lag));const raw=p<=0||p>=1?0:(variant.quantize?Math.floor(c*7)/7:c);
 const start=clockPrevious<=0||clockPrevious-raw>.5;
 clockPhase=raw<=0?0:(start?raw:Math.min(1,clockPhase+1/60));clockPrevious=raw;
 const g=variant.smooth?clockPhase:raw,cp=variant.compSmooth?clockPhase:raw;
 const comp=studySample(arrays[0],cp),gesture=studySample(arrays[variant.source],g);
 for(const name of ['daggers_fp_pose','dagger_fp_right','dagger_fp_left']){const s=(name==='daggers_fp_pose'?comp:gesture)[name],b=bones[name];b.position.fromArray(s.position).divideScalar(16);b.quaternion.copy(quaternion(s.rotation));b.scale.setScalar(name==='daggers_fp_pose'?1:.95);}
 container.quaternion.copy(q);container.position.copy(P).sub(P.clone().applyQuaternion(q)).add(d).add(h.clone().applyQuaternion(q).sub(h.clone().applyQuaternion(q0)));container.updateMatrixWorld(true);return {raw,gesture:g,compensation:cp};
}
const gpu=await createFrameRenderer({width:job.width,height:job.height,supersample:1,toneMapping:'neutral',exposure:1,background:'#202733'});
const options=resolveOptions({input:job.model,output:job.output+'/frame.png',width:job.width,height:job.height,camera:{view:'front',orthographic:true},lighting:{preset:'studio',shadows:false,ground:'none'}});
pose(0,job.cases[0]);const bounds=measureBounds(container,undefined,[0]);
const stage=await createStage({model:container,bounds,width:job.width,height:job.height,azimuth:0,elevation:0,camera:options.camera,lighting:options.lighting,renderer:gpu.renderer});
const a=bones.dagger_fp_right.localToWorld(new VStudy(0,2.12/16,0)),b=bones.dagger_fp_left.localToWorld(new VStudy(0,2.12/16,0));
const w=Math.abs(a.x-b.x)*2,H=w*job.height/job.width,cx=(a.x+b.x)/2,cy=(a.y+b.y)/2+.32*H;
Object.assign(stage.camera,{left:-w/2,right:w/2,top:H/2,bottom:-H/2,near:.01,far:100});stage.camera.position.set(cx,cy,-8);stage.camera.lookAt(cx,cy,0);stage.camera.updateProjectionMatrix();stage.camera.updateMatrixWorld();
const report={scope:'Estudio fijo ortográfico aproximado, no FOV ni captura Bedrock. Mano/cámara calibrada una vez al reposo; desfases y cuantización son escenarios hipotéticos.',camera:{width:w,height:H,center:[cx,cy,0]},cases:[]};
try{for(const variant of job.cases){const metrics=[];clockPhase=0;clockPrevious=0;for(let i=0;i<=60;i++){const p=i/60;const phases=pose(p,variant);const measurements={p,...phases,leaves:{}};
 for(const side of ['right','left']){const bone=bones['dagger_fp_'+side],box=new BStudy().setFromObject(bone),center=bone.localToWorld(new VStudy(0,2.12/16,0)),ndc=center.clone().project(stage.camera),normal=new VStudy(0,0,-1).applyQuaternion(bone.getWorldQuaternion(new QStudy()));const corners=[];for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z])corners.push(new VStudy(x,y,z).project(stage.camera));measurements.leaves[side]={guard_uv:[(ndc.x+1)/2,(1-ndc.y)/2],face_cos:Math.abs(normal.z),outside:corners.every(c=>c.y<-1)||corners.every(c=>c.y>1)||corners.every(c=>c.x<-1)||corners.every(c=>c.x>1)};}
 metrics.push(measurements);await writeFile(`${job.output}/${variant.name}_${String(i).padStart(3,'0')}.png`,encodePng(await gpu.render(stage.scene,stage.camera),job.width,job.height));}
 report.cases.push({...variant,frames:metrics});process.stdout.write(variant.name+'\n');}
 await writeFile(job.report,JSON.stringify(report,null,2)+'\n');
}finally{stage.dispose();loaded.dispose();await gpu.dispose();}
