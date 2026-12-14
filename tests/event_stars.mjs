import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {eventStar,farFromEvent,starCoordinates} from '../packs/behavior_packs/WARLAND_Venue_BP/scripts/core/EventStar.js';
const base='../packs/resource_packs/WARLAND_Venue_RP/';
const read=file=>JSON.parse(readFileSync(new URL(base+file,import.meta.url)));
const now=2000,at={x:-6700001,y:73,z:1100299};
const cases={
 meteor:{id:'m',phase:'sealed',center:at,expiresAt:now+1},
 rift:{id:'r',phase:'open',s:at,ends:now+1},
 smith:{token:'s',phase:'open',anchor:at,visit:{endsAt:now+1}},
 colossus:{token:'c',phase:'walk',position:at,due:now+1}
};
test('cuatro destinos activos, sin controles de viaje, ensayos ni coordenadas viejas',()=>{
 for(const [i,[kind,e]] of Object.entries(cases).entries()){
  assert.equal(eventStar(kind,e,now).style,i+1);
  assert.equal(eventStar(kind,e,now).at,at);
  assert.equal(eventStar(kind,e,now+1),undefined);
  assert.equal(eventStar(kind,{...e,phase:'cleaning'},now),undefined);
  assert.equal(eventStar(kind,{...e,dimension:'minecraft:the_end'},now),undefined);
 }
 for(const phase of ['ready','falling','building'])assert.equal(eventStar('meteor',{...cases.meteor,phase},now).at,at);
 for(const phase of ['survey','rollback','conflict'])
    assert.equal(eventStar('meteor',{...cases.meteor,phase},now),undefined);
 assert.ok(eventStar('meteor',{...cases.meteor,phase:'open',dimension:'overworld'},now));
 assert.equal(eventStar('colossus',{...cases.colossus,closing:true},now),undefined);
 assert.equal(eventStar('rift',{...cases.rift,phase:'reward'},now),undefined);
 assert.equal(eventStar('travel',cases.rift,now),undefined);
 assert.equal(eventStar('preview',cases.meteor,now),undefined);
});
test('histéresis de 8 bloques y coordenadas positivas y negativas',()=>{
 for(const [r,initial,following] of [[0,false,false],[15.9,false,false],[16,false,true],[23,false,true],[24,true,true],[128,true,true],[29100000,true,true]]){
   const viewer={...at,x:at.x-r};
   assert.equal(farFromEvent(viewer,at,false),initial);
   assert.equal(farFromEvent(viewer,at,true),following);
 }
 for(const x of [-29999999,-4201,-4096,-1,0,1,4095,4096,23999222]){
   const obj=starCoordinates({x,y:70,z:-x});
   assert.equal(obj.x+obj.hx*4096,x);
   assert.ok(obj.z+obj.hz*4096===-x);
 }
});
const def=read('entity/event_star.entity.json')['minecraft:client_entity'].description;
const bones=read('animations/event_star.animation.json').animations[def.animations.star].bones;
const layers=read('render_controllers/event_star.render.json').render_controllers;
const setup=def.scripts.pre_animation.join('\n').replaceAll(/(v\.[a-z]+(?:>0)?)\?\{/g,'if ($1){');
const rad=Math.PI/180;
const math={clamp:(x,a,b)=>Math.max(a,Math.min(b,x)),cos:x=>Math.cos(x*rad),sin:x=>Math.sin(x*rad),atan2:(a,b)=>Math.atan2(a,b)/rad,
 sqrt:Math.sqrt, round:Math.round,abs:Math.abs,mod:(a,b)=>a%b,floor:Math.floor};
function render(to,offset,yawDelta=0,style=1){
 const [x,y,z]=offset;
 const props={...starCoordinates(to),view:style};
 const distance=Math.hypot(to.x,to.y,to.z);
 const q={
   position:i=>offset[i],distance_from_camera:Math.hypot(x,y,z),
   rotation_to_camera:i=>(i===0?Math.atan2(y,Math.hypot(x,z)):Math.atan2(x,-z))/rad,
   camera_rotation:i=>i?Math.atan2(-to.x,to.z)/rad+yawDelta:-Math.asin(to.y/distance)/rad,
   property:id=>props[id.split('star_')[1]]
 };
 const v={},context=vm.createContext({q,math,v});
 const calc=s=>vm.runInContext(s,context);
 calc(setup);
 if(!v.show) return;
 const point=bones.pivot.position.map(calc);
 const dir=[x+point[0]/16,y+point[1]/16,z-point[2]/16];
 const digits=def.render_controllers.map(row=>Object.entries(row)[0]).filter(([name,s])=>name.includes('.d')&&calc(s))
  .map(([key])=>calc(layers[key].uv_anim.offset[0])*16).reverse().join('');
 return {dir,digits};
}
test('proyección frente a cada rumbo, sin invertir, número centrado y oculto al girar',()=>{
 for(const target of [{x:0,y:0,z:128},{x:-20000,y:0,z:0},{x:5000,y:65,z:-3000},{x:-10,y:-46,z:-200},at,{x:29000000,y:0,z:-29999999}]){
   const offset=[-5,7,3];
   const {dir:[x,y,z],digits}=render(target,offset);
   assert.ok(Math.abs(Math.hypot(x,y,z)-1)<1e-6);
   assert.ok(x*target.x+z*target.z>0);
   assert.ok(Math.abs(x*target.z-z*target.x)<1e-5);
   assert.equal(digits,String(Math.round(Math.hypot(target.x,target.y,target.z))));
   assert.equal(render(target,offset,43).digits,'');
   const edge=render(target,offset,135);
   assert.equal(edge.digits,'');
   const bearing=Math.atan2(-edge.dir[0],edge.dir[2])/rad;
   const diff=(Math.atan2(-target.x,target.z)/rad+135-bearing+540)%360-180;
   assert.ok(Math.abs(Math.abs(diff)-25)<.001);
   assert.equal(render(target,offset,0,0),undefined);
 }
});
test('estrella sin líneas, haz, texto de mapa ni carga remota',()=>{
 const geo=read('models/entity/event_star.geo.json')['minecraft:geometry'][0];
 assert.deepEqual(geo.bones.filter(b=>b.cubes).map(b=>b.name),['star','d0','d1','d2','d3','d4','d5','d6','d7']);
 const policy=readFileSync(new URL('../packs/behavior_packs/WARLAND_Venue_BP/scripts/bedrock/EventStars.js',import.meta.url),'utf8');
 assert.doesNotMatch(policy,/teleport|runCommand|setActionBar|spawnEntity|tickingarea|setDynamicProperty/i);
 const proxy=read('../../behavior_packs/WARLAND_Venue_BP/entities/event_star.json')['minecraft:entity'];
 assert.equal(proxy.description.is_summonable,true);
 assert.equal(proxy.description.is_spawnable,false);
 assert.equal(proxy.components['minecraft:damage_sensor'].triggers[0].deals_damage,'no');
 assert.ok(proxy.components['minecraft:transient']);
 assert.equal(proxy.description.properties['warland_venue:star_view'].default,0);
 assert.ok(!proxy.components['minecraft:tick_world']);
});

test('posición física, cono de visión y alcance',async()=>{
 const {starInView}=await import('../packs/behavior_packs/WARLAND_Venue_BP/scripts/core/EventStar.js');
 const eye={x:0,y:2,z:0},look={x:0,y:0,z:1};
 assert.equal(starInView(eye,look,{x:0,y:2,z:22}).distance,22);
 for(const [x,y,z] of [[0,2,-12],[0,2,97],[23,2,1],[0,23,3]])assert.equal(starInView(eye,look,{x,y,z}),undefined);
});
