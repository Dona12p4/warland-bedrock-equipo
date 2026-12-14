import {canopy,LOG,ORE,MOSS} from '../packs/behavior_packs/WARLAND_BP/scripts/root-grotto.js';
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
const {models,textures,icons}=ASSETS;
const canvas=new T.WebGLRenderer({antialias:true,alpha:false,preserveDrawingBuffer:true});
canvas.setPixelRatio(Math.min(devicePixelRatio,1.75));canvas.shadowMap.enabled=true;canvas.shadowMap.type=T.PCFSoftShadowMap;
canvas.outputColorSpace=T.SRGBColorSpace;document.body.append(canvas.domElement);
const scene=new T.Scene(),camera=new T.PerspectiveCamera(38,1,.035,80),ctrl=new OrbitControls(camera,canvas.domElement);
ctrl.enablePan=false;ctrl.minDistance=.75;ctrl.maxDistance=13;ctrl.maxPolarAngle=2.66;
const $=id=>document.getElementById(id),v=(...a)=>new T.Vector3(...a);
const group=(parent=scene)=>{const g=new T.Group();parent.add(g);return g};
const cave=group(),grown=group(cave),before=group(cave),armor=group(),mineral=group(),loot=group(),studio=group();
let mode=0,awake=true,ready=false;
const light=(color,p,x,y,z,type=T.DirectionalLight)=>{const l=new type(color,p);l.position.set(x,y,z);scene.add(l);return l;};
const sky=new T.HemisphereLight(0xc0d5ff,0xb0957e,1);scene.add(sky);
const key=light(0xffe3b3,2.3,3,6,4),rim=light(0x89bcfe,2.5,-4,3,-5);
key.castShadow=true;Object.assign(key.shadow.camera,{left:-5,right:5,bottom:-5,top:5,near:.1,far:24});key.shadow.mapSize.set(2048,2048);key.shadow.bias=-.00015;key.shadow.normalBias=.012;
const gem=light(0xff941c,3,0,0,0,T.PointLight);gem.distance=5.4;
const fill=light(0xffb443,1,-3,2,1,T.PointLight);fill.distance=3.1;
const mats={},load=new T.TextureLoader();
const set=async(k,src)=>{
 const m=await load.loadAsync(src);m.colorSpace=T.SRGBColorSpace;m.magFilter=m.minFilter=T.NearestFilter;m.generateMipmaps=false;
 mats[k]=new T.MeshStandardMaterial({map:m,roughness:.88,metalness:.03});
};
const add=(g,geo,m)=>{const a=new T.Mesh(geo,m);g.add(a);a.castShadow=a.receiveShadow=true;return a};
const ember=new T.MeshBasicMaterial({color:0xffeda7});
const steel=new T.MeshStandardMaterial({color:0x151526,roughness:.9});
const dark=new T.MeshStandardMaterial({color:0x0f1018,roughness:.8});
const box=(g,pos,size,m)=>{const a=add(g,new T.BoxGeometry(...size),m);a.position.set(...pos);return a};
const block='ambar_colgante';
const modelCache={};
function makeModel(k){
 const model=models[k],w=model.description.texture_width,h=model.description.texture_height;
 const result=group(new T.Group());
 for(const b of model.bones){
  const bone=group(result),[px,py,pz]=b.pivot;bone.position.set(px/16,py/16,-pz/16);bone.name=b.name;
  const buckets={};
  for(const c of b.cubes){
   const [x,y,z]=c.origin,[a,l,d]=c.size,geo=new T.BoxGeometry(a/16,l/16,d/16);
   geo.translate((x+a/2-px)/16,(y+l/2-py)/16,(-z-d/2+pz)/16);
   const attr=geo.attributes.uv;
   for(const [i,name] of ['east','west','up','down','north','south'].entries()){
    const {uv:[s,t],uv_size:[su,tv]}=c.uv[name];
    for(let j=0;j<4;j++){const ix=i*4+j;attr.setXY(ix,(s+su*attr.getX(ix))/w,1-(t+tv*(1-attr.getY(ix)))/h)}
   }
   const mat=c.uv.north.material_instance||'armor';
   (buckets[mat]??=[]).push(geo);
  }
  for(const [mat,parts] of Object.entries(buckets))add(bone,mergeGeometries(parts),mats[mat]);
 }
 return result;
}
function put(parent,id,x,y,z){const g=(modelCache[id]??=makeModel(id)).clone();parent.add(g);g.position.set(x,y,z);return g}
function sculpture(){
 for(const k of Object.keys(models))if(['capucha_raiz','coraza_raiz','grebas_raiz','botas_raiz'].includes(k)){
  const g=put(armor,k,0,0,0);
  for(const b of g.children){
   const s=b.name.startsWith('left')?1:-1;
   if(b.name.includes('Arm')){b.rotation.z=s*.125;b.rotation.x=s*.12;}
   if(b.name.includes('Leg')){b.rotation.z=s*.088;b.rotation.x=-s*.10}
   if(b.name==='head')b.rotation.y=.16;
  }
 }
 const hood=group(armor);hood.position.y=1.5;hood.rotation.y=.16;
 box(hood,[0,.242,0],[.5,.50,.5],dark);
 for(const s of [-1,1]){
  box(hood,[s*.104,.234,.253],[.064,.036,.014],ember);
  box(armor,[s*.454,.714,.02],[.221,.166,.222],steel);
 }
}
let seed=21;
const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>8)/16777216;
function geological(){
 // A continuous cavern with ledges, a recessed tunnel and a low ceiling.
 const rocks=[];
 function stone(x,y,z){
  const g=new T.BoxGeometry(1,1,1);
  g.translate(x,y+.5,z);
  const color=new T.Color(0xc9d5ec).multiplyScalar(.36+.55*rnd());
  const attr=new T.Float32BufferAttribute(new Float32Array(72),3);
  for(let i=0;i<24;i++)attr.setXYZ(i,...color.toArray());
  g.setAttribute('color',attr);rocks.push(g);
 }
 for(let x=-14;x<=14;x++)for(let z=-11;z<=10;z++){
  const edge=Math.abs(x),ridge=Math.max(0,edge-5);
  const floor=Math.floor(ridge*.55+rnd()*.8+(z< -4?.7:0));
  for(let j=-2;j<floor;j++)stone(x,j,z);
  if(z<=6){
   const roof=Math.max(4,7-Math.floor(ridge*.54+rnd()*.93));
   for(let j=roof;j<=7;j++)stone(x,j,z);
   if(z< -5&&edge<6&&rnd()<.5)stone(x,6,z);
  }
 }
 for(let x=-12;x<=12;x++){
  const depth=-10+Math.floor(1.95*Math.cos(x*.78)+Math.abs(x)*.56);
  for(let y=0;y<8;y++){
   if(x>=1&&x<5&&y>0&&y<5)continue;
   const k=depth+Math.floor(rnd()*1.5)+(y<2||y>5?1:0);
   for(let i=-13;i<=k;i++)stone(x,y,i);
  }
 }
 // Close the cutaway above and below, including on a tall phone.
 const backing=new T.MeshBasicMaterial({color:0x101723});
 for(const y of [-12.01,18.01])box(cave,[0,y,-5],[30,20,18],backing);
 const rock=mats.shale.clone();rock.vertexColors=true;
 add(cave,mergeGeometries(rocks),rock);
 // Vanilla dark oak is represented with a studio bark and end-grain swatch.
 const end=document.createElement('canvas');end.width=end.height=16;
 const ctx=end.getContext('2d');
 const palette=['#2c1c1a','#493020','#60412c','#795135','#61442b','#724925','#5f4129','#61402b'];
 for(let i=0;i<8;i++){ctx.fillStyle=palette[i];ctx.fillRect(i,i,16-2*i,16-2*i);}
 for(let j=0;j<60;j++){
  ctx.fillStyle=j%2?'#1809003a':'#de976526';
  ctx.fillRect(Math.floor(16*rnd()),Math.floor(16*rnd()),1,1);
 }
 const map=new T.CanvasTexture(end);map.colorSpace=T.SRGBColorSpace;map.magFilter=T.NearestFilter;
 const cut=new T.MeshStandardMaterial({map}),side=mats.bark.clone();
 side.color.setHex(0xeecda4);
 const log=[side,side,cut,cut,side,side];
 const grad=document.createElement('canvas');grad.width=grad.height=128;
 const gc=grad.getContext('2d'),a=gc.createRadialGradient(64,64,0,64,64,64);
 for(const [r,t] of [[0,1],[.1,.74],[.24,.28],[.48,.09],[1,0]])a.addColorStop(r,'rgba(255,167,36,'+t+')');
 gc.fillStyle=a;gc.fillRect(0,0,128,128);
 const aura=new T.SpriteMaterial({map:new T.CanvasTexture(grad),blending:T.AdditiveBlending,depthWrite:false});
 const root=canopy({x:0,y:6,z:0},24,p=>p.y>=0);
 for(const {p:{x,y,z},id,axis} of root){
  if(id===LOG){
   const trunk=box(grown,[x,y+.5,z],[1,1,1],log);
   if(axis==='x')trunk.rotation.z=Math.PI/2;
   if(axis==='z')trunk.rotation.x=Math.PI/2;
  }else if(id===MOSS)box(grown,[x,y+.03125,z],[1,.0625,1],mats.moss);
  else put(grown,id.split(':')[1],x,y,z);
  if(id===ORE){
   const glow=new T.PointLight(0xff961e,7,6);
   glow.position.set(x,y+.33,z+.24);grown.add(glow);
   const halo=new T.Sprite(aura);halo.scale.setScalar(2.3);halo.position.set(x,y+.38,z+.41);grown.add(halo);
  }
 }
 const blue=new T.PointLight(0x69bfff,90,17);
 blue.position.set(2,3,-7);cave.add(blue);
}
function gallery(){
 for(const m of ['gold','fire','bud']){mats[m].emissiveMap=mats[m].map;mats[m].emissive.setHex(0xffcd73);mats[m].emissiveIntensity=m==='fire'?1.25:.5;}
 const plinth=box(studio,[0,-.075,0],[1.45,.15,1.45],steel);
 box(studio,[0,-.16,0],[1.6,.05,1.6],mats.wood);
 box(studio,[0,-.242,0],[1.68,.13,1.68],steel);
 box(studio,[0,-.33,0],[23,.05,23],dark);
 put(mineral,block,0,0,0);
 const c=document.createElement('canvas');c.width=c.height=16;const ctx=c.getContext('2d');ctx.drawImage(mats.item.map.image,0,0);
 const data=ctx.getImageData(0,0,16,16).data;
 for(let y=0;y<16;y++)for(let x=0;x<16;x++){
  const p=4*(y*16+x);if(!data[p+3])continue;
  const rgb=data[p]*65536+data[p+1]*256+data[p+2],m=new T.MeshStandardMaterial({color:rgb,emissive:rgb,emissiveIntensity:.20});
  box(loot,[(x-7.5)*.086,1.45-y*.086,0],[.086,.086,.09+data[p+1]*.00055],m);
 }
}
function render(){if(ready)canvas.render(scene,camera)}
function show(i){
 mode=i;
 const wide=innerWidth/innerHeight,compact=wide<1;
 const c=i===0,a=i===2;
 cave.visible=c;studio.visible=!c;armor.visible=a||c&&awake;mineral.visible=i===1;loot.visible=i===3;
 before.visible=!awake;grown.visible=awake;
 const distance=c?Math.max(13.8,21.7/wide):a?Math.max(4.65,3.4/wide):Math.max(2.95,3.05/wide);
 const focus=c?v(-.39,3.4,.32):v(0,a?1.08:i===3?.82:.54,0);
 ctrl.target.copy(focus);ctrl.minDistance=c?2:.85;ctrl.maxDistance=distance*1.6;
 armor.position.set(...(c?[-1.75,.02,3.03]:[0,.02,0]));armor.rotation.y=c?.59:0;
 camera.position.copy(focus).add((c?v(.27,-.11,1):a?v(.5,.139,1):v(.62,.35,1)).normalize().multiplyScalar(distance));
 scene.background=new T.Color(c?0x0f1a26:0x182031);scene.fog=new T.FogExp2(c?0x24334a:0x192236,c?Math.min(.022,.32/distance):.105);
 gem.position.set(...(c?[0,4.2,5.5]:[.25,.55,1.52]));gem.intensity=c?(awake?28:0):i===1?1.4:0;
 fill.position.set(...(c?[-2,2.6,4.4]:[-1,2,1.5]));fill.intensity=c?(awake?3.5:0):a?2:0;
 sky.intensity=c?1.52:1.9;key.intensity=c?1.05:2.55;rim.intensity=c?1.9:3;
 $('sw').style.display=c?'block':'none';$('sw').textContent=awake?'Ver día 7':'Despertar · día 8';
 $('gem').src=a?icons.capucha_raiz:icons.ambar;
 $('note').innerHTML=[awake?'<b>Día 8</b>　El ámbar brota entre raíces de roble oscuro.':'<b>Día 7</b>　La cueva antes del despertar.','<b>Ámbar colgante</b>　Pico de netherita.','<b>Armadura de Raíz</b>　Cuatro piezas · Seis ámbares.','<b>Ámbar ancestral</b>　Relieve de estudio del icono de inventario.'][i];
 for(const b of document.querySelectorAll('[data-mode]'))b.classList.toggle('active',+b.dataset.mode===i);
 ctrl.update();render();
}
function size(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();canvas.setSize(innerWidth,innerHeight);if(ready)show(mode);}
size();window.addEventListener('resize',size);ctrl.addEventListener('change',render);
Promise.all(Object.entries({...textures,item:icons.ambar}).map(([k,url])=>set(k,url))).then(()=>{
 sculpture();geological();gallery();ready=true;show(0);
 $('reset').onclick=()=>show(mode);$('sw').onclick=()=>{const aim=ctrl.target.clone(),eye=camera.position.clone();awake=!awake;show(0);ctrl.target.copy(aim);camera.position.copy(eye);ctrl.update();render()};
 for(const b of document.querySelectorAll('[data-mode]'))b.onclick=()=>show(+b.dataset.mode);
 window.addEventListener('keydown',e=>{if(e.key==='h')document.body.classList.toggle('clean')});
 window.previewReady=true;
});
