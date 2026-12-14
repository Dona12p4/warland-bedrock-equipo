import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {bedrockPoint,bedrockRotation} from './bedrock-space.mjs';
import {motionState} from './preview-motion.mjs';
// This is a preview of cube geometry and numeric keyframes, NOT a Molang/game engine.
window.createWarlandViewer=function(host,source,images){
 const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));host.prepend(renderer.domElement);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(38,1,.05,1500),control=new OrbitControls(camera,renderer.domElement);control.enableDamping=true;control.target.set(0,1,0);
 scene.background=new THREE.Color(0x12161c);scene.add(new THREE.HemisphereLight(0xcbd6e2,0x22232c,2));const key=new THREE.DirectionalLight(0xffedda,3);key.position.set(-8,12,-10);key.castShadow=true;key.shadow.mapSize.set(1024,1024);Object.assign(key.shadow.camera,{left:-8,right:8,top:12,bottom:-8,near:.1,far:45});key.shadow.normalBias=.025;scene.add(key);
 const floor=new THREE.Mesh(new THREE.CircleGeometry(30,80),new THREE.MeshStandardMaterial({color:0x20252c,roughness:1}));floor.rotation.x=-Math.PI/2;floor.position.y=-.02;floor.receiveShadow=true;scene.add(floor);
 const wrapper=new THREE.Group();scene.add(wrapper);const skeleton=new THREE.Group();wrapper.add(skeleton);skeleton.scale.setScalar(1/16);
 let tex=null;if(source.texture&&images[source.texture]){tex=new THREE.TextureLoader().load(images[source.texture]);tex.magFilter=THREE.NearestFilter;tex.minFilter=THREE.NearestFilter;tex.colorSpace=THREE.SRGBColorSpace;}
 const glow=new THREE.TextureLoader().load(images.emissive??'coloso-emissive.png');glow.magFilter=THREE.NearestFilter;glow.minFilter=THREE.NearestFilter;glow.colorSpace=THREE.SRGBColorSpace;
 const material=new THREE.MeshStandardMaterial({map:tex,emissiveMap:glow,emissive:0xffffff,emissiveIntensity:1.5,color:tex?0xffffff:0x56624e,roughness:1,side:THREE.DoubleSide});
 // Same charcoal palette as paint(kind='body') in the original Colossus.
 // Keep the pixel grain while bringing the pale cape strips into that palette.
 const clothMaterial=new THREE.MeshStandardMaterial({map:tex,roughness:1,side:THREE.DoubleSide});
 clothMaterial.onBeforeCompile=shader=>{
  shader.uniforms.warlandClothBase={value:new THREE.Color(source.clothBaseColor??0x2a2c2e)};
  shader.fragmentShader='uniform vec3 warlandClothBase;\n'+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\nfloat clothLuma=dot(diffuseColor.rgb,vec3(0.2126,0.7152,0.0722));\ndiffuseColor.rgb=warlandClothBase*(0.72+1.15*sqrt(max(clothLuma,0.0)));');
 };
 const geo=source.geometry,tw=geo.description.texture_width??64,th=geo.description.texture_height??64,bones=new Map(),deg=THREE.MathUtils.degToRad;
 const asVec=(v,def=0)=>Array.isArray(v)?v.map(x=>typeof x==='number'?x:def):[def,def,def];
 // Same coordinate conversion as the approved ruins4-open-final.js film renderer.
 // Bedrock points mirror X; rotations negate X/Y while retaining Z.
 const point=v=>bedrockPoint(asVec(v));
 function setRotation(object,r){object.rotation.set(...bedrockRotation(r).map(deg),'ZYX');}
 for(const b of geo.bones??[]){const group=new THREE.Group();bones.set(b.name,{data:b,group,pivot:point(b.pivot),rotation:asVec(b.rotation)});}
 for(const {data:b,group,pivot,rotation} of bones.values()){
  const parent=bones.get(b.parent);(parent?.group??skeleton).add(group);group.position.set(...pivot.map((n,i)=>n-(parent?.pivot[i]??0)));setRotation(group,rotation);
  const pieces=[];
  for(const cube of b.cubes??[]){const o=asVec(cube.origin),s=asVec(cube.size),inflate=cube.inflate??0;const bg=new THREE.BoxGeometry(...s.map(x=>Math.max(.001,x+inflate*2))),uv=bg.attributes.uv;
   let faces=cube.uv;if(Array.isArray(faces)){const[u,v]=faces,[x,y,z]=s;faces={west:{uv:[u,v+z],uv_size:[z,y]},north:{uv:[u+z,v+z],uv_size:[x,y]},east:{uv:[u+z+x,v+z],uv_size:[z,y]},south:{uv:[u+2*z+x,v+z],uv_size:[x,y]},up:{uv:[u+z,v],uv_size:[x,z]},down:{uv:[u+z+x,v],uv_size:[x,z]}};}
   for(const [fi,face] of ['west','east','up','down','south','north'].entries()){const data=faces?.[face];if(!data)continue;const[u,v]=data.uv??[0,0],[w,h]=data.uv_size??[s[0],s[1]],flip=cube.mirror??b.mirror;let points=[[u,v],[u+w,v],[u,v+h],[u+w,v+h]];if(flip)points=[points[1],points[0],points[3],points[2]];points.forEach(([a,c],i)=>uv.setXY(fi*4+i,a/tw,1-c/th));}
   const mesh=new THREE.Mesh(bg,material);const center=point(o.map((n,i)=>n+s[i]/2));if(cube.rotation){const cPivot=point(cube.pivot??b.pivot),cg=new THREE.Group();cg.position.set(...cPivot.map((v,i)=>v-pivot[i]));mesh.position.set(...center.map((v,i)=>v-cPivot[i]));setRotation(cg,asVec(cube.rotation));cg.add(mesh);group.add(cg);}else{mesh.position.set(...center.map((v,i)=>v-pivot[i]));group.add(mesh);}
   const local=new THREE.Matrix4();if(mesh.parent!==group){mesh.parent.updateMatrix();mesh.updateMatrix();local.multiplyMatrices(mesh.parent.matrix,mesh.matrix);}else{mesh.updateMatrix();local.copy(mesh.matrix);}pieces.push(bg.clone().applyMatrix4(local));const node=mesh.parent===group?mesh:mesh.parent;group.remove(node);bg.dispose();
  }
  if(pieces.length){const joined=new THREE.Mesh(mergeGeometries(pieces),['neck_cowl','back_cape'].includes(b.name)?clothMaterial:material);joined.castShadow=true;joined.receiveShadow=true;group.add(joined);pieces.forEach(g=>g.dispose());}
 }
 const box=new THREE.Box3().setFromObject(skeleton),center=box.getCenter(new THREE.Vector3()),size=box.getSize(new THREE.Vector3());wrapper.position.set(-center.x,-box.min.y,-center.z);const height=size.y;
 function resize(){const w=host.clientWidth,h=host.clientHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
 let clipId='kneel',viewName='three';
 function frame(name=viewName){resize();viewName=name;
  const f=source.framing?.[clipId],bbox=f?new THREE.Box3(new THREE.Vector3(...f.min).multiplyScalar(1/16).add(wrapper.position),new THREE.Vector3(...f.max).multiplyScalar(1/16).add(wrapper.position)):new THREE.Box3(new THREE.Vector3(-size.x/2,0,-size.z/2),new THREE.Vector3(size.x/2,height,size.z/2));
  const extent=bbox.getSize(new THREE.Vector3()),target=bbox.getCenter(new THREE.Vector3());target.y-=.9;
  const half=Math.min(THREE.MathUtils.degToRad(camera.fov/2),Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov/2))*camera.aspect));
  const distance=extent.length()/2/Math.sin(half)*1.08,directions={front:[0,.05,-1],back:[0,.05,1],left:[1,.05,0],right:[-1,.05,0],rear:[.7,.28,1],three:[.7,.28,-1]};
  control.target.copy(target);camera.position.copy(target).add(new THREE.Vector3(...directions[name]).normalize().multiplyScalar(distance));control.maxDistance=distance*4;control.minDistance=.2;control.update();
 }
 const ro=new ResizeObserver(resize);ro.observe(host);frame();let clip=null,tracks=new Map(),running=true,speed=1,elapsed=0,prev=performance.now(),alive=true;
 function val(value,fallback){if(Array.isArray(value))return value.map(x=>typeof x==='number'?x:fallback);if(typeof value==='number')return[value,value,value];if(value&&typeof value==='object')return val(value.post??value.pre??value.vector,fallback);return[fallback,fallback,fallback];}
 function sample(track,time,fallback=0){if(Array.isArray(track)||typeof track!=='object'||track===null)return val(track,fallback);const keys=tracks.get(track)??[];if(!keys.length)return val(track,fallback);let a=keys[0],b=keys.at(-1);for(let i=0;i<keys.length;i++){if(keys[i][0]<=time)a=keys[i];if(keys[i][0]>=time){b=keys[i];break;}}const va=val(a[1],fallback),vb=val(b[1],fallback),f=a[0]===b[0]?0:Math.max(0,Math.min(1,(time-a[0])/(b[0]-a[0])));return va.map((n,i)=>n+(vb[i]-n)*f);}
 function pose(state){for(const[name,{data:b,group,pivot,rotation}]of bones){
  const parent=bones.get(b.parent),channels=clip?.bones?.[name],next=source.clips[state.next]?.data.bones?.[name];
  const channel=(name,fallback=0)=>{const a=sample(channels?.[name],state.time,fallback);if(!state.next)return a;const n=sample(next?.[name],state.nextTime,fallback);return a.map((v,i)=>v+(n[i]-v)*state.blend);};
  const pos=point(channel('position')),r=channel('rotation'),s=channel('scale',1);
  group.position.set(...pivot.map((n,i)=>n-(parent?.pivot[i]??0)+pos[i]));setRotation(group,rotation.map((n,i)=>n+r[i]));group.scale.set(...s);
 }}
 function tick(now){if(!alive)return;const dt=Math.max(0,(now-prev)/1000);prev=now;if(running)elapsed+=dt*speed;const state=motionState(source.clips,clipId,elapsed);if(state.ended)running=false;pose(state);control.update();renderer.render(scene,camera);window.onIdleFrame?.(state.time,state.length,{...state,running});requestAnimationFrame(tick);}requestAnimationFrame(tick);
 return{frame,setTime(t){elapsed=Math.max(0,t);running=false;},step(amount){elapsed=Math.max(0,elapsed+amount);running=false;},restart(){elapsed=0;running=true;},setSpeed(v){speed=v;},getState(){return {elapsed,running,...motionState(source.clips,clipId,elapsed),bones:bones.size,cubes:geo.bones.reduce((n,b)=>n+(b.cubes?.length??0),0)};},setView(name){if(name==='chest'){const bone=bones.get('torso').group;bone.updateWorldMatrix(true,false);const at=bone.getWorldPosition(new THREE.Vector3());at.y+=1.55;at.z-=.35;control.target.copy(at);camera.position.copy(at).add(new THREE.Vector3(0,.15,-5));control.update();return;}if(name==='hands'||name==='feet'){const bone=bones.get(name==='hands'?'right_hand':'right_foot').group;bone.updateWorldMatrix(true,false);const at=bone.getWorldPosition(new THREE.Vector3());at.y-=.35;control.target.copy(at);camera.position.copy(at).add(new THREE.Vector3(2.3,1.1,-3.4));control.update();return;}frame(name);},toggle(){running=!running;return running;},setClip(id){clipId=id;clip=source.clips[id]?.data??null;tracks=new Map();for(const entry of Object.values(source.clips))for(const b of Object.values(entry.data.bones??{}))for(const track of Object.values(b))if(track&&!Array.isArray(track)&&typeof track==='object')tracks.set(track,Object.keys(track).filter(k=>Number.isFinite(Number(k))).map(k=>[Number(k),track[k]]).sort((a,b)=>a[0]-b[0]));elapsed=0;running=true;frame();return !!clip&&/query\.|variable\.|math\.|q\./i.test(JSON.stringify(clip.bones));},dispose(){alive=false;ro.disconnect();control.dispose();scene.traverse(o=>{if(o.isMesh)o.geometry.dispose();});material.dispose();clothMaterial.dispose();tex?.dispose();glow.dispose();floor.material.dispose();renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove();}};
};


