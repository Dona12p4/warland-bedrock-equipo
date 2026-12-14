import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
const data=ASSETS,$=id=>document.getElementById(id),main=document.querySelector('main');
const r=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
r.setPixelRatio(Math.min(2,devicePixelRatio));r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;
let yaw=.42,pitch=.08,zoom=1,spin=false,images=[],stages=[],focus=-1;
async function build(a){
 const scene=new T.Scene(),camera=new T.OrthographicCamera(),group=new T.Group(),pieces=[[],[]];
 const tex=await new T.TextureLoader().loadAsync(a.tex);
 tex.magFilter=tex.minFilter=T.NearestFilter;tex.colorSpace=T.SRGBColorSpace;tex.generateMipmaps=false;
 for(const part of a.parts)for(const b of part.model.bones)for(const cube of b.cubes){
  const [x,y,z]=cube.origin,[w,h,d]=cube.size,g=new T.BoxGeometry(w,h,d),uv=g.attributes.uv;
  const [u,v]=cube.uv.north.uv,idx=(u>>4)+8*((v>>4)%2);
  ['east','west','up','down','north','south'].forEach((k,i)=>{
   const {uv:[s,t],uv_size:[a,b]}=cube.uv[k];
   for(let j=i*4;j<i*4+4;j++)uv.setXY(j,(s+uv.getX(j)*a)/128,1-(t+(1-uv.getY(j))*b)/128);
  });
  if(cube.rotation)g.rotateZ(cube.rotation[2]*Math.PI/180);
  g.translate(x+w/2,y+h/2-17,-z-d/2);
  // Natural standing pose using the same pivots as player locomotion.
  if(/Arm|Leg/.test(b.name)){
   const [x,y,z]=b.pivot,sign=b.name.startsWith('left')?1:-1;
   g.translate(-x,17-y,z);g.rotateZ(sign*(b.name.endsWith('Arm')?.112:.108));
   g.translate(x,y-17,-z);
  }
  pieces[+(idx>=8&&idx<=11)].push(g);
 }
 for(const [i,list] of pieces.entries()){
  const mat=new T.MeshStandardMaterial({map:tex,roughness:.86,metalness:.07});
  if(i){mat.emissive.set(0xffffff);mat.emissiveMap=tex;mat.emissiveIntensity=.64;}
  const mesh=new T.Mesh(mergeGeometries(list),mat);
  mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);
  list.forEach(g=>g.dispose());
 }
 scene.add(group);
 scene.add(new T.HemisphereLight(0xfff5ef,0x8b8eae,.87));
 const dir=(c,u,x,y,z)=>{const l=new T.DirectionalLight(c,u);l.position.set(x,y,z);scene.add(l);return l};
 const key=dir(0xffe1c7,2.33,-28,50,26);
 key.castShadow=true;Object.assign(key.shadow.camera,{left:-20,right:20,bottom:-23,top:23,near:5,far:105});
 key.shadow.mapSize.set(1024,1024);key.shadow.bias=-.00025;key.shadow.normalBias=.055;
 dir(0xd4e6ff,1.18,19,6,14);dir(0xafcbff,4.22,12,16,-13);
 dir(a.tint,1.25,-20,2,-20);
 const light=new T.PointLight(a.tint,3,5);light.position.set(0,2,5.6);group.add(light);
 return {scene,camera,group};
}
function draw(){
 const box=main.getBoundingClientRect();r.setSize(box.width,box.height,false);r.setScissorTest(false);r.setClearColor(0,0);r.clear();r.setScissorTest(true);
 for(const panel of stages){
  const {left,top,width:w,height:h}=panel.getBoundingClientRect();
  const {scene,camera,group}=images[+panel.dataset.stage],dim=Math.max(19.5,12*h/w)/zoom;
  Object.assign(camera,{left:-dim*w/h,right:dim*w/h,top:dim,bottom:-dim,near:.01,far:220});
  camera.position.set(0,Math.sin(pitch)*90,Math.cos(pitch)*90);camera.lookAt(0,0,0);camera.updateProjectionMatrix();
  group.rotation.y=yaw;
  r.setViewport(left-box.left,box.bottom-top-h,w,h);r.setScissor(left-box.left,box.bottom-top-h,w,h);
  r.render(scene,camera);
 }
 r.setScissorTest(false);
}
function show(which=-1){
 focus=which;zoom=1;spin=false;angle('home',.42,.075,false);
 main.replaceChildren();
 for(const [i,a] of data.entries()){
  if(which!==-1&&i!==which)continue;
  const section=document.createElement('section');section.style.setProperty('--t',a.tint);
  section.innerHTML='<small>0'+(i+1)+' &nbsp; ◆ &nbsp; '+a.unit+'</small><h1>'+a.id+'</h1><div class="stage" data-stage="'+i+'"></div>'+
   (which===-1?'<div class="mat"><img alt="Veta" src="'+a.block+'"><b>›</b><img alt="Mineral" src="'+a.raw+'"><b>›</b><img alt="Refinado" src="'+a.ingot+'"><span>'+a.unit+'<small>'+a.band+'</small></span></div><button class="open">Ver crafteo &nbsp; ↗</button>':'<button class="open">← Ver las tres</button>');
  section.querySelector('.open').onclick=()=>{show(which===-1?i:-1);window.scrollTo(0,0)};
  main.append(section);
  if(which>=0){
   const aside=document.createElement('aside');aside.style.setProperty('--t',a.tint);
   aside.innerHTML='<small>Semana 2 · Vetas</small><h2>Forjar el conjunto</h2>'+
   '<div class="row"><img src="'+a.block+'"><div>Veta de '+a.id[0].toUpperCase()+a.id.slice(1)+'<span>'+a.where+'. Usa un pico de netherita.</span></div></div>'+
   '<div class="row"><img src="'+a.raw+'"><div>'+a.ore+'<span>'+a.desc+'</span></div></div>'+
   '<div class="row"><img src="'+a.ingot+'"><div>6 × '+a.unit+'<span>Equipa la netherita. Con el material refinado en la mano, agáchate y usa la mesa de herrería.</span></div></div>'+
   '<div class="cost">'+a.parts.map(p=>'<div><img src="'+p.icon+'"><br>'+p.part+'<b>× '+p.cost+'</b></div>').join('')+'</div>'+
   '<div class="row"><div>La forja consume la pieza equipada.<span>Conserva su nombre, desgaste y encantamientos compatibles. Se pierde el adorno de herrería.</span></div></div>';
   main.append(aside);
  }
 }
 stages=[...document.querySelectorAll('.stage')];main.append(r.domElement);
 draw();
}
function angle(id,y,p=0,update=true){
 spin=false;yaw=y;pitch=p;
 document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',b.id===id));
 $('spin').textContent='Girar';if(update)draw();
}
$('home').onclick=()=>show();$('front').onclick=()=>angle('front',0);
$('side').onclick=()=>angle('side',-Math.PI/2);$('back').onclick=()=>angle('back',Math.PI);
let last=0;
function loop(t){if(!spin)return;yaw+=Math.min(.04,(t-last)*.00055);last=t;draw();requestAnimationFrame(loop);}
$('spin').onclick=()=>{if(spin)return angle('',yaw,pitch);angle('spin',yaw,pitch);spin=true;$('spin').textContent='Pausa';last=performance.now();requestAnimationFrame(loop)};
let prev;
const canvas=main;
canvas.onpointerdown=e=>{if(!e.target.closest('.stage'))return;angle('',yaw,pitch,false);canvas.setPointerCapture(e.pointerId);prev=e};
canvas.onpointermove=e=>{if(prev){yaw+=(e.clientX-prev.clientX)*.012;pitch=T.MathUtils.clamp(pitch+(e.clientY-prev.clientY)*.01,-1.46,1.46);prev=e;draw()}};
canvas.onlostpointercapture=()=>prev=null;
canvas.onwheel=e=>{if(!e.target.closest('.stage'))return;e.preventDefault();zoom=T.MathUtils.clamp(zoom*Math.exp(-e.deltaY*.001),.65,2.6);draw()};
window.addEventListener('resize',()=>images.length&&draw());
Promise.all(data.map(build)).then(all=>{images=all;show();window.ready=true});
