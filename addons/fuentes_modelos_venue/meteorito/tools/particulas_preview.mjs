// Aproximación determinista de las definiciones reales de partículas para revisión.
// Lee tiempos, sprites, cantidades, colores y velocidades del recurso exportado.
// No sustituye a Snowstorm/Bedrock: no reproduce toda su evaluación Molang o iluminación.
import {Sprite as VenueSprite,SpriteMaterial as VenueSpriteMaterial,AdditiveBlending as VenueAdditive,NormalBlending as VenueNormal,NearestFilter as VenueNearest} from 'three';
async function crearVistaEfectos(stage,job){
 const doc=JSON.parse(await readFile(job.model,'utf8'));
 const animation=doc.animations.find(a=>a.name===job.clip);
 const rootId=doc.groups.find(g=>g.name==='raiz').uuid;
 const rootKeys=animation.animators[rootId].keyframes.filter(k=>k.channel==='position').sort((a,b)=>a.time-b.time);
 function pos(t){
  let a=rootKeys[0],b=rootKeys.at(-1);
  for(let i=1;i<rootKeys.length;i++)if(rootKeys[i].time>=t){a=rootKeys[i-1];b=rootKeys[i];break;}
  const f=Math.max(0,Math.min(1,(t-a.time)/(b.time-a.time||1)));
  return ['x','y','z'].map(k=>(Number(a.data_points[0][k])*(1-f)+Number(b.data_points[0][k])*f)/16);
 }
 let seed=31902;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const all=[],textures=[];
 for(const key of animation.animators.effects.keyframes){
  for(const point of key.data_points){
   const path=dirname(job.model)+'/'+point.file;
   const fx=JSON.parse(await readFile(path,'utf8')).particle_effect,c=fx.components;
   const png=dirname(job.model)+'/exports/'+fx.description.basic_render_parameters.texture+'.png';
   const tex=await decodeTexture('data:image/png;base64,'+(await readFile(png)).toString('base64'));
   tex.colorSpace=SRGBColorSpace;tex.magFilter=VenueNearest;tex.minFilter=VenueNearest;textures.push(tex);
   const instant=c['minecraft:emitter_rate_instant'];
   const rate=c['minecraft:emitter_rate_steady']?.spawn_rate;
   const duration=c['minecraft:emitter_lifetime_once'].active_time;
   const count=instant?.num_particles??Math.floor(duration*rate);
   const sphere=c['minecraft:emitter_shape_sphere'],disc=c['minecraft:emitter_shape_disc'];
   const locator=doc.elements.find(e=>e.name===point.locator);
   const offset=(locator.position??[0,0,0]).map(v=>v/16);
   const life=c['minecraft:particle_lifetime_expression'].max_lifetime;
   const speed=c['minecraft:particle_initial_speed'];
   const motion=c['minecraft:particle_motion_dynamic'];
   const grad=c['minecraft:particle_appearance_tinting'].color.gradient;
   const sizes=c['minecraft:particle_appearance_billboard'].size;
   function size(s,t){if(typeof s==='number')return s;const m=s.match(/math\.lerp\(([.\d]+),([.\d]+),/);if(!m)throw Error('Tamaño Molang no soportado en vista local');return Number(m[1])+(Number(m[2])-Number(m[1]))*t;}
   for(let i=0;i<count;i++){
    const birth=key.time+(instant?0:i/rate),p=instant?[0,0,0]:pos(birth);
    let dir,loc;
    if(disc){const theta=i/count*Math.PI*2;dir=[Math.cos(theta),0,Math.sin(theta)];loc=dir.map(v=>v*disc.radius);}
    else{const az=random()*Math.PI*2,yy=random()*2-1,rr=Math.sqrt(1-yy*yy),r=sphere.radius*(sphere.surface_only?1:Math.cbrt(random()));const radial=[Math.cos(az)*rr,yy,Math.sin(az)*rr];loc=radial.map(v=>v*r);dir=sphere.direction==='outwards'?radial:sphere.direction;const len=Math.hypot(...dir)||1;dir=dir.map(v=>v/len);}
    const shapeOffset=(disc??sphere).offset??[0,0,0];
    const origin=p.map((v,k)=>v+offset[k]+loc[k]+shapeOffset[k]);
    const additive=fx.description.basic_render_parameters.material==='particles_add';
    const material=new VenueSpriteMaterial({map:tex,transparent:true,depthWrite:false,blending:additive?VenueAdditive:VenueNormal});
    const sprite=new VenueSprite(material);sprite.visible=false;stage.scene.add(sprite);
    all.push({sprite,birth,life,origin,dir,speed,motion,grad,sizes,size,spin:c['minecraft:particle_initial_spin']?(random()-.5)*6:0});
   }
  }
 }
 return{
  update(time){for(const p of all){const age=time-p.birth;p.sprite.visible=age>=0&&age<p.life;if(!p.sprite.visible)continue;
   const u=age/p.life,drag=p.motion.linear_drag_coefficient,travel=drag?(1-Math.exp(-drag*age))/drag:age;
   p.sprite.position.set(...p.origin.map((v,k)=>v+p.dir[k]*p.speed*travel+.5*p.motion.linear_acceleration[k]*age*age));
   const start=u<.6?p.grad['0.0']:p.grad['0.6'],end=u<.6?p.grad['0.6']:p.grad['1.0'],mix=u<.6?u/.6:(u-.6)/.4;
   const color=start.map((v,k)=>v+(end[k]-v)*mix);p.sprite.material.color.setRGB(...color.slice(0,3));p.sprite.material.opacity=color[3];
   p.sprite.scale.set(p.size(p.sizes[0],u)*2,p.size(p.sizes[1],u)*2,1);
   p.sprite.material.rotation=p.spin*age;
  }},
  dispose(){for(const p of all){stage.scene.remove(p.sprite);p.sprite.material.dispose();}textures.forEach(t=>t.dispose());}
 };
}
