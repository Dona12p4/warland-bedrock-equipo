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
const setup=def.scripts.pre_animation.join('\n').replace('v.on>0&&(v.init??0)<1?{','if(v.on>0&&(v.init??0)<1){').replaceAll(/(v\.[a-z]+(?:>0)?)\?\{/g,'if ($1){');
const rad=Math.PI/180;
const math={clamp:(x,a,b)=>Math.max(a,Math.min(b,x)),cos:x=>Math.cos(x*rad),sin:x=>Math.sin(x*rad),atan2:(a,b)=>Math.atan2(a,b)/rad,
 sqrt:Math.sqrt, round:Math.round,abs:Math.abs,mod:(a,b)=>a%b,floor:Math.floor};
function render(to,offset,yawDelta=0,style=1){
 const [x,y,z]=offset;
 const props={...starCoordinates(to),on:style>0?1:0,seed:1,species:style};
 const distance=Math.hypot(to.x,to.y,to.z);
 const q={
   delta_time:1/30,position:i=>offset[i],distance_from_camera:Math.hypot(x,y,z),
   rotation_to_camera:i=>(i===0?Math.atan2(y,Math.hypot(x,z)):Math.atan2(x,-z))/rad,
   camera_rotation:i=>i?Math.atan2(-to.x,to.z)/rad+yawDelta:-Math.asin(to.y/distance)/rad,
   property:id=>props[id.split('star_')[1]]
 };
 const v={vis:yawDelta===0&&style?1:0,init:1},context=vm.createContext({q,math,v});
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
   assert.ok(Math.abs(y-target.y/Math.hypot(target.x,target.y,target.z))<1e-6);
   assert.equal(render(target,offset,43),undefined);
   assert.equal(render(target,offset,135),undefined);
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
 assert.equal(proxy.description.properties['warland_venue:star_on'].default,0);
 assert.equal(proxy.description.properties['warland_venue:star_species'].range[1],7);
 assert.ok(!proxy.components['minecraft:tick_world']);
});

test('posición física, cono de visión y alcance',async()=>{
 const {starInView}=await import('../packs/behavior_packs/WARLAND_Venue_BP/scripts/core/EventStar.js');
 const eye={x:0,y:2,z:0},look={x:0,y:0,z:1};
 assert.equal(starInView(eye,look,{x:0,y:2,z:22}).distance,22);
 for(const [x,y,z] of [[0,2,-12],[0,2,97],[23,2,1],[0,23,3]])assert.equal(starInView(eye,look,{x,y,z}),undefined);
});

test('8 emblemas, alcance, relevo y fundido sin seguir al jugador',async()=>{
 const g=await import('../packs/behavior_packs/WARLAND_Venue_BP/scripts/core/EventGuide.js');
 assert.deepEqual(g.EMBLEM_SLUGS,['gorilla','golden_owl','coastal_crab','geode_colossus','astral_centipede','meteor','smith','rift']);
 const o={x:0,y:0,z:0}, target=x=>({...o,x});
 assert(!g.guideShown(o,target(34),false)); assert(g.guideShown(o,target(35),false));
 assert(g.guideShown(o,target(31),true)); assert(!g.guideShown(o,target(30),true));
 for(const item of g.EMBLEM_SLUGS) assert(readFileSync(new URL(base+def.textures[item]+'.png',import.meta.url)).length>10);
 const script=readFileSync(new URL('../packs/behavior_packs/WARLAND_Venue_BP/scripts/bedrock/EventGuide.js',import.meta.url),'utf8');
 assert.match(script,/const at = \{ \.\.\.target\.at \}/);
 assert.match(script,/starOccluded/);assert.match(readFileSync(new URL('../packs/behavior_packs/WARLAND_Venue_BP/scripts/bedrock/EventStars.js',import.meta.url),'utf8'),/traceColossusPath/);assert.match(script,/isChunkLoaded/);
 assert.doesNotMatch(script,/head\.y \+ 5|tickingarea|setActionBar/);
});


// Use Bedrock's fractional-distance behaviour for both near and far displays.
function guideSample(distance, blocker, kind='gorilla') {
 const code=module=>readFileSync(new URL('../packs/behavior_packs/WARLAND_Venue_BP/scripts/'+module+'.js',import.meta.url),'utf8').replace(/^import .+$/gm,'').replace(/\bexport /g,'');
 const core=vm.runInNewContext(code('core/EventStar')+'\n'+code('core/EventGuide')+
   '\n({starInView,starCoordinates,eventStar,guideShown,guideRetired,guideAnchorStale,guideSeed,emblemIndex,guideEmblem,GUIDE_HANDOFF_TICKS,GUIDE_FADE_TICKS,GUIDE_RECHECK_TICKS})');
 const traceColossusPath=vm.runInNewContext(code('bedrock/ColossusReach')+'\ntraceColossusPath');
 let tick,leave,token='k',fail='',looking=1,loaded=true,hp=20,particles=true,spectating=false;
 const eye={x:200.5,y:204.62,z:200.66},at={...eye,z:eye.z+distance};
 const shown=[],calls=[],markers=[];
 const env={...core,traceColossusPath,venuePreferences:()=>({beacon:true,particles}),GameMode:{Spectator:'spectator'},hasOwnedCamera:()=>false};
 const stars=vm.createContext({...env});
 vm.runInContext(code('bedrock/EventStars'),stars);
 const {createStarTracker,starOccluded}=stars;
 const dim={id:'minecraft:overworld',isChunkLoaded:()=>loaded,
  getBlockFromRay(eye,dir,options){
   calls.push({options,dir});
   if(blocker==null||blocker>Math.floor(options.maxDistance))return;
   const pos=eye.z+blocker;
   return {block:{x:200,y:204,z:Math.floor(pos)},faceLocation:{x:.5,y:.62,z:pos-Math.floor(pos)}};
  },
  spawnEntity(type,pos){
   const mark={pos,type,id:'star',isValid:true,setProperty(){if(fail==='seed')throw Error(fail)},setRotation(){if(fail==='rotation')throw Error(fail)},triggerEvent(){},remove(){this.isValid=false}};
   markers.push(mark);return mark;
  }};
 const player={id:'one',isValid:true,dimension:dim,getComponent:()=>({currentValue:hp}),getGameMode:()=>spectating?'spectator':'survival',
  getHeadLocation:()=>eye,getViewDirection:()=>({x:0,y:0,z:looking}),hasTag:()=>false,getDynamicProperty(){},
  spawnParticle(id,pos){shown.push({id,pos})},setPropertyOverrideForEntity(e,k,value){e[k]=value},removePropertyOverrideForEntity(){}};
 const system={currentTick:500,runInterval(fn){tick=fn}};
 const world={getAllPlayers:()=>[player],getDynamicProperty(){},afterEvents:{playerLeave:{subscribe(fn){leave=()=>fn({playerId:player.id})}}}};
 const register=vm.runInNewContext(code('bedrock/EventGuide')+'\nregisterEventGuide',{...env,system,world,createStarTracker,starOccluded,livePosition:()=>at});
 register(()=>({phase:'walk',token,due:Date.now()+60000,kind}));
 function run(){
  system.currentTick+=4;shown.length=0;tick();
  const valid=markers.filter(m=>m.isValid&&m['warland_venue:star_on']===1);
  return [...valid,...shown];
 }
 return {run,at,calls,leave,token:t=>token=t,fail:stage=>fail=stage,active:()=>markers.filter(m=>m.isValid),block:v=>blocker=v,turn:v=>looking=v,load:v=>loaded=v,health:v=>hp=v,particles:v=>particles=v,spectate:v=>spectating=v};
}
for(const far of [false,true])test('La señal '+(far?'lejana':'cercana')+' respeta la última fracción ante obstáculos y vuelve al despejarse',()=>{
 for(const delta of far?[36,46]:[4,21]){
  for(const wall of [.34,.7775,.6525]){
   const f=guideSample(delta+1.45,delta+wall);
   assert.equal(f.run().length,0);
   f.block(null);
   const [x]=f.run();assert(x);
   assert.equal(x.pos.z,f.at.z);assert.equal(x.pos.x,f.at.x);assert.equal(x.pos.y,f.at.y);
   if(far)assert.equal(x['warland_venue:star_species'],0);
   else assert.equal(x.id,'warland_venue:fixed_event_4');
   f.block(delta+wall);assert.equal(f.run().length,0);
   f.block(delta+.97);assert.equal(f.run().length,1);
   assert.equal(f.calls.length,4);
   assert(f.calls.every(c=>c.options.includeLiquidBlocks===false&&c.options.includePassableBlocks===false));
  }
 }
});
test('Cada emblema conserva la posición, el giro y los filtros del jugador',()=>{
 for(const [i,kind] of ['gorilla','golden_owl','coastal_crab','geode_colossus','astral_centipede'].entries()){
  const f=guideSample(48.45,null,kind);
  assert.equal(f.run()[0]['warland_venue:star_species'],i);
  f.turn(-1);assert.equal(f.run().length,0);f.turn(1);
  f.spectate(true);assert.equal(f.run().length,0);f.spectate(false);
  f.health(0);assert.equal(f.run().length,0);f.health(20);
  f.particles(false);assert.equal(f.run().length,0);f.particles(true);
  f.load(false);assert.equal(f.run().length,0);f.load(true);
  assert.equal(f.run()[0]['warland_venue:star_species'],i);
 }
});

test('El relevo de un ancla invalidada conserva la retirada anterior hasta su plazo',()=>{
 const f=guideSample(36);
 const [first]=f.run();f.at.z+=15;
 const [,lost]=f.run();lost.remove();
 const [overlap,replacement]=f.run();
 assert.equal(overlap,first);assert.notEqual(replacement,lost);
 const after=f.run();assert.deepEqual(after,[replacement]);assert.equal(first.isValid,false);
 f.leave();assert.equal(f.active().length,0);
});
test('Salir durante el segundo relevo retira también los marcadores en transición',()=>{
 const f=guideSample(38);
 f.run();f.at.z+=15;f.run()[1].remove();f.run();
 f.leave();assert.equal(f.active().length,0);
});
test('El alta fallida de un marcador no deja entidades huérfanas',()=>{
 for(const stage of ['seed','rotation']){
  const f=guideSample(38);
  f.run();f.at.z+=16;f.fail(stage);f.run();
  assert.equal(f.active().length,0,stage);
  f.fail('');assert.equal(f.run().length,1);
  f.leave();assert.equal(f.active().length,0);
 }
});

test('Al acercarse a través de una pared, el emblema lejano se retira sin fundido ni otro trazado',()=>{
 const f=guideSample(37);assert.equal(f.run().length,1);
 f.at.z-=9;f.block(21);f.calls.length=0;
 assert.equal(f.run().length,0);
 assert.equal(f.calls.length,1);
 assert.equal(f.active().length,0);
});
test('Una pared interrumpe también el fundido que ya había empezado',()=>{
 const f=guideSample(37);f.run();f.at.z-=9;
 assert.equal(f.run().length,1);assert.equal(f.active().length,1);
 f.block(21);f.run();assert.equal(f.active().length,0);
});
test('Un objetivo próximo nuevo no deja debajo el emblema del evento anterior',()=>{
 const f=guideSample(37);f.run();f.at.z-=9;f.token('nuevo');
 assert.equal(f.run().length,1);assert.equal(f.active().length,0);
});
test('La aproximación normal conserva la transición completa sin duplicar rayos',()=>{
 const f=guideSample(37);f.run();f.at.z-=9;
 for(let n=0;n<=10;n++){
  f.calls.length=0;assert.equal(f.run().length,1);
  assert.equal(f.calls.length,1);assert.equal(f.active().length,n<10?1:0);
 }
});
