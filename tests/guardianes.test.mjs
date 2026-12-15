import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const bp=new URL('../packs/behavior_packs/WARLAND_Dark_BP/',import.meta.url);
const rp=new URL('../packs/resource_packs/WARLAND_Dark_RP/',import.meta.url);
const read=(base,file)=>JSON.parse(fs.readFileSync(new URL(file,base),'utf8'));
const math=await import('data:text/javascript;base64,'+fs.readFileSync(new URL('scripts/guardian-math.js',bp)).toString('base64'));
const {raices,contactoRaiz,contactoPolen,contactoMarea,aguaConectada,alcanza,poseMarea}=math;
test('40 raíces avisan antes del impacto, los dos ejes de retirada no golpean',()=>{
 const r=raices();
 assert.equal(r.length,40);
 for(const {x,z,inicio,aviso} of r){
  assert.ok(inicio-aviso>1.8);assert.equal(contactoRaiz(x,z,7.3,9.2),false);
  assert.equal(contactoRaiz(x,z,inicio,inicio+.02),true);
 }
 for(const a of [2,7])for(let d=1.45;d<5;d+=.1){
  const theta=a*Math.PI/5+.16;
  assert.equal(contactoRaiz(d*Math.sin(theta),1.44+d*Math.cos(theta),9,11),false);
 }
 assert.ok(contactoPolen(0,4.5,13,16.4));assert.ok(!contactoPolen(0,-1,13,16.5));
});
test('la descarga no salta entre pozas ni atraviesa el islote',()=>{
 const water=new Set(['0,-1,0','0,-1,1','0,-1,3','1,-1,2']);
 const o={x:.5,y:0,z:.5};
 let floor='air';
 const dim={getBlock:p=>({typeId:'minecraft:'+(water.has([p.x,p.y,p.z].join(','))?'water':floor)})};
 assert.deepEqual([...aguaConectada(dim,o)],['0,-1,0','0,-1,1']);
 floor='stone';assert.equal(aguaConectada(dim,o).size,0);
});
test('frente de ola continuo en las dos direcciones, con techo y obstáculo',()=>{
 const o={x:.5,y:8,z:.5},p={};
 for(const [c,s]of [[1,0],[0,1]])for(let i=-46;i<48;i++){
  const x=i/10,z=1;
  assert.ok(Array.from({length:12},(_,j)=>13.3+.13*j).some(t=>contactoMarea(x,z,t,t+.13)));
  assert.ok(!contactoMarea(x,3,13.2,14.9));
  const d={getBlock:()=>({isAir:true})};
  assert.ok(alcanza(d,p,o,o,c,s,x,z));
  assert.ok(!alcanza(d,p,{...o,y:10},o,c,s,x,z));
  assert.ok(!alcanza({getBlock:()=>({isSolid:true})},p,o,o,c,s,x,z));
 }
 assert.ok(poseMarea(13.22).x<-3&&poseMarea(14.69).x>3);
});
test('los gestos usan huesos, partículas, sonidos y texturas registrados en el par BP/RP',()=>{
 const s=read(rp,'sounds/sound_definitions.json').sound_definitions;
 const particles=new Set(fs.readdirSync(new URL('particles/',rp)).filter(n=>n.startsWith('guardian_')).map(n=>read(rp,'particles/'+n).particle_effect.description.identifier));
 const signed=new Set();
 for(const id of ['astado','quebramareas','oleaje_guardian']){
  const entity=read(bp,'entities/'+id+'.json')['minecraft:entity'];
  const d=read(rp,'entity/'+id+'.entity.json')['minecraft:client_entity'].description;
  const g=read(rp,'models/entity/'+id+'.geo.json')['minecraft:geometry'][0];
  const anim=read(rp,'animations/guardian_'+id+'.animation.json').animations;
  const bones=new Set(g.bones.map(b=>b.name));
  assert.equal(entity.description.identifier,d.identifier);assert.equal(g.description.identifier,d.geometry.default);
  assert.ok(fs.existsSync(new URL(d.textures.default+'.png',rp)));
  assert.ok(entity.description.properties['warland:gesto'].client_sync);
  if(id!=='astado')for(const bone of bones){assert.ok(!signed.has(bone));signed.add(bone)}
  for(const entry of d.scripts.animate){
   const name=Object.keys(entry)[0],seq=anim[d.animations[name]];
   assert.ok(seq,name);assert.ok(seq.animation_length>0);
   for(const b of Object.keys(seq.bones))assert.ok(bones.has(b),b);
   for(const [k,effects]of Object.entries(seq.particle_effects||{})){
    assert.ok(+k>=0&&+k<seq.animation_length);
    for(const e of effects)assert.ok(particles.has(d.particle_effects[e.effect]));
   }
   for(const ev of Object.values(seq.sound_effects||{})){
    const file=s[d.sound_effects[ev.effect]].sounds[0].name;
    assert.ok(fs.statSync(new URL(file+'.ogg',rp)).size>1200);
   }
  }
 }
 assert.ok(signed.has('ancla')&&signed.has('franja'));
});


import vm from 'node:vm';
const source=k=>fs.readFileSync(new URL('scripts/'+k+'.js',bp),'utf8').replace(/^import .*$/gm,'').replace(/\bexport /g,'');
const {localToWorld,createCaverns}=vm.runInNewContext(source('umbral-caverns')+';({localToWorld,createCaverns})');
const {shrine,viable}=vm.runInNewContext(source('guardianes')+';({shrine,viable})',{...math,localToWorld});
test('las dos salas nuevas admiten el rito en las cuatro orientaciones y las construcciones bloquean el gasto',()=>{
 let count=0;
 for(let i=0;i<32;i++){
  const hash=(x,z,s)=>((Math.sin(x*27.47+z*37.135+s*91.85+i*12.9898)*43758.5453)%1+1)%1;
  const cv=createCaverns({store:{getDynamicProperty:()=>undefined,setDynamicProperty(){}},recorded:()=>false,hash,arrival:{x:0,z:0},surfaceAt:()=>({floor:70,solid:false})});
  for(const [gx,kind]of [[9,'garden'],[6,'pool']])for(let r=0;r<4;r++){
   const site={...cv.plan(gx,0),r,kind},wet=kind==='pool';
   const s={...shrine(site,wet),water:wet},map=new Map();
   for(let dx=3;dx<=5;dx++)for(let dz=3;dz<=5;dz++)
    for(const _ of cv.draw(site,gx*9+dx,dz,(x,lo,z,hi,k)=>{
     if(Math.abs(x-s.o.x)>7||Math.abs(z-s.o.z)>7)return;
     for(let y=lo;y<=Math.min(hi,site.y+4);y++)map.set([x,y,z].join(','),k);
    })){}
   s.d={getBlock:({x,y,z})=>{
    const typeId=map.get([x,y,z].join(','))||'minecraft:air';
    return {typeId,isSolid:!/(air|water|glowcap|fern|fungus|resina|fulgurita)$/.test(typeId),isAir:typeId==='minecraft:air'};
   }};
   assert.ok(viable(s),JSON.stringify({i,r,kind,o:s.o}));
   const {x,y,z}=s.o;map.set([Math.floor(x),y,Math.floor(z)].join(','),'minecraft:stone');
   assert.equal(viable(s),false);
   count++;
  }
 }
 assert.equal(count,256);
});


test('guardianes · reinicio por fase, espera animada y pasos de persecución',()=>{
 for(const key of ['astado','quebramareas','oleaje_guardian']){
  const d=read(rp,'entity/'+key+'.entity.json')['minecraft:client_entity'].description;
  const clips=read(rp,'animations/guardian_'+key+'.animation.json').animations;
  assert.match(d.scripts.pre_animation[0],/warland:gesto.*q\.delta_time : 0/);
  for(const [name,id] of Object.entries(d.animations)){
   const clip=clips[id];
   assert.equal(clip.loop,true);
   if(name!=='sueno'&&name!=='alerta'){
    assert.ok(clip.anim_time_update.includes('v.wl_guard_t'));
    assert.ok(clip.anim_time_update.endsWith((+(clip.animation_length-.001).toFixed(4))+')'));
   }else if(key!=='oleaje_guardian'){
    const curves=Object.values(clip.bones).flatMap(b=>Object.values(b)).filter(t=>!Array.isArray(t));
    assert.ok(curves.length>=5);
    for(const curve of curves){
     assert.ok(curve[0].every((v,i)=>Math.abs(v-Object.values(curve).at(-1)[i])<1e-6));
     assert.ok(new Set(Object.values(curve).map(v=>JSON.stringify(v))).size>1);
    }
   }
  }
  if(key==='astado'){
   const b=clips[d.animations.acecho].bones;
   for(const side of ['i','d'])for(const leg of ['anterior','posterior'])assert.ok(Object.keys(b['muslo_'+leg+'_'+side].rotation).length>10);
   assert.deepEqual(b.ancla.position,[0,0,-14.56]);
  }
 }
});
test('Quebramareas · oferta en la mano, sin coste doble o desde otra sala',()=>{
 const p={id:'p',dimension:{id:'minecraft:the_end'},location:{x:0,y:3,z:0}};
 const pending=[];
 const {rooms,waterUse}=vm.runInNewContext(source('guardianes')+';({rooms,waterUse})',{system:{run:f=>pending.push(f)}});
 const s={water:true,k:0,id:'m',mob:{isValid:true,location:{x:4,y:3,z:4}},altars:[{x:0,y:3,z:0}]};
 rooms.set('pool',s);
 const air=()=>({source:p,itemStack:{typeId:'warland:fulgor_crudo'}});
 const use=air();waterUse(use);assert.ok(use.cancel);assert.equal(pending.length,1);
 waterUse({...air(),target:{id:'other'}});
 waterUse({...air(),itemStack:{typeId:'minecraft:stone'}});
 p.location.x=28;waterUse(air());assert.equal(pending.length,1);
 p.location.x=4;s.k=1;waterUse(air());assert.equal(pending.length,1);
});
