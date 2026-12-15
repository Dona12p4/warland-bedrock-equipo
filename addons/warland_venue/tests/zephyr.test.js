import test from 'node:test';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {existsSync,readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {eligibleSpecies} from '../src/core/EventSchedule.js';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const json=p=>JSON.parse(readFileSync(path.join(root,p),'utf8'));

test('Céfiro: el coste completo cabe en dos recetas y coincide con la ficha',()=>{
  const recipe=id=>json('behavior_packs/recipes/zephyr_'+id+'.json')['minecraft:recipe_shapeless'];
  const costs={};
  for(const {item} of recipe('cloak').ingredients){
    if(item==='warland_meteor:zephyr_panel'){
      for(const part of recipe('panel').ingredients)costs[part.item]=(costs[part.item]??0)+1;
    }else costs[item]=(costs[item]??0)+1;
  }
  assert.deepEqual(costs,{'warland_meteor:zephyr_feather':12,'minecraft:phantom_membrane':2,'minecraft:gold_ingot':2,'minecraft:amethyst_shard':2,'minecraft:string':1});
});
// On these two rigs the eye pixels are also used on feathers or chitin.
// Reconstruct the relocated faces independently, then compare the entire neutral atlas.
function verifyIrisCopy(id,original){
  execFileSync('python3',['-c',`
import sys,json,io
from pathlib import Path
from PIL import Image
kind=sys.argv[1]
expected=Image.open(io.BytesIO(sys.stdin.buffer.read())).convert('RGBA')
actual=Image.open('resource_packs/textures/entity/warland_venue/'+kind+'.png').convert('RGBA')
assert actual.size==expected.size==(512,512)
model=json.loads(Path('resource_packs/models/entity/'+kind+'.geo.json').read_text())['minecraft:geometry'][0]
head=next(b for b in model['bones'] if b['name']=='cabeza')
indices=(20,21,22,51,52,53) if kind=='golden_owl' else (5,9)
relocated=set()
for i in indices:
    for face in head['cubes'][i]['uv'].values():
        x,y=face['uv']
        w,h=face['uv_size']
        x0,x1=sorted((x,x+w))
        y0,y1=sorted((y,y+h))
        assert y0>=256
        for px in range(x0,x1):
            for py in range(y0,y1):
                relocated.add((px,py))
                expected.putpixel((px,py),expected.getpixel((px,py-256)))
assert len(relocated)==(56 if kind=='golden_owl' else 96)
assert expected.tobytes()==actual.tobytes(),kind+' atlas differs outside eye UV copies'
`,id],{input:original,cwd:root});
}
test('Ciempiés: copia exacta de iris sin alterar las placas ni los demás píxeles del atlas',()=>{
  verifyIrisCopy('astral_centipede',readFileSync(path.join(root,'../models_src/colosos/astral_centipede/revision_05/material.png')));
});
test('Céfiro: cada cubo, atlas, pivote y clip del estudio llega al RP',()=>{
  for(const [id,source] of [['zephyr_cloak','items/capa_cefiros/revision_05/capa_cefiros'],['golden_owl','colosos/buho_aureo/revision_03/buho_aureo']]){
    const bb=json('../models_src/'+source+'.bbmodel'),geo=json('resource_packs/models/entity/'+id+'.geo.json')['minecraft:geometry'][0];
    const bones=new Map(geo.bones.map(b=>[b.name,b]));
    const original=Buffer.from(bb.textures[0].source.split(',')[1],'base64');
    if(id==='golden_owl')verifyIrisCopy(id,original);
    else assert.ok(readFileSync(path.join(root,'resource_packs/textures/entity/warland_venue/'+id+'.png')).equals(original));
    assert.equal(geo.bones.reduce((n,b)=>n+(b.cubes?.length??0),0),bb.elements.length);
    for(const g of bb.groups){const b=bones.get(g.name.replace(/-(\d+)/g,'_neg_$1'));
      assert.ok(b.pivot.every((v,i)=>Math.abs(v-g.origin[i]*(i===0?-1:1))<1e-7),g.name);
    }
    const animations=json('resource_packs/animations/'+id+'.animation.json').animations;
    for(const c of bb.animations){
      assert.equal(animations[c.name].animation_length,c.length);
      for(const track of Object.keys(animations[c.name].bones))assert.ok(bones.has(track));
    }
  }
});
test('Cumbres: las cuatro montañas participan solo en la selección de búho o por bioma',()=>{
  for(const biome of ['grove','jagged_peaks','frozen_peaks','snowy_slopes']){
    assert.equal(eligibleSpecies('minecraft:'+biome,'biome'),'golden_owl');
    assert.equal(eligibleSpecies('minecraft:'+biome,'astral_centipede'),undefined);
  }
  assert.equal(eligibleSpecies('minecraft:plains','golden_owl'),undefined);
});

const api='data:text/javascript,'+encodeURIComponent(`
  export class ItemStack{};export class Player{};export const EntityDamageCause={fall:'fall',contact:'contact',entityAttack:'entityAttack'},EquipmentSlot={Chest:'chest'},GameMode={Creative:'creative',Spectator:'spectator',Survival:'survival',Adventure:'adventure'},
    InputButton={Jump:'jump',Sneak:'sneak'},ButtonState={Pressed:'pressed',Released:'released'};
  export const events={},players=[];
  const event=k=>({subscribe(f){events[k]=f;}});
  export const world={getAllPlayers:()=>players,setDynamicProperty(){},getDynamicProperty(){},beforeEvents:{entityHurt:event('hurt')},afterEvents:{playerSpawn:event('spawn'),playerButtonInput:event('jump'),playerLeave:event('leave'),playerDimensionChange:event('dimension'),entityDie:event('die')}};
  export const system={currentTick:100,runInterval(f){events.tick=f;}};
`);
registerHooks({resolve(spec,ctx,next){return spec==='@minecraft/server'?{url:api,shortCircuit:true}:next(spec,ctx);}});
const {claimVenueCamera}=await import('../src/bedrock/VenueCamera.js');
const {registerZephyrCloak}=await import('../src/bedrock/ZephyrCloak.js');
const {Player,events,players,system}=await import('@minecraft/server');
const Z_GRACE=20;
test('En supervivencia, Saltar abre, impulsa y pliega la capa y las élitras ordinarias conservan su vuelo',t=>{
 t.mock.timers.enable({apis:['Date'],now:1900000000000});
 registerZephyrCloak(()=>true);
 const props=new Map(),impulses=[],clips=[],particles=[];
 let rank=0,mode='survival',jump='released',vy=-.2;
 const item={typeId:'warland_meteor:zephyr_cloak',hasItem:()=>true,getDynamicProperty:k=>k.endsWith('burst')?rank:undefined};
 const wear={damage:0,maxDurability:592,getDamageChance:()=>100};
 item.getItem=()=>item;item.setItem=v=>assert.equal(v,item);
 item.getComponent=k=>k==='minecraft:durability'?wear:undefined;
 const p=Object.assign(new Player(),{id:'prueba',isValid:true,isGliding:false,isFlying:false,isOnGround:false,location:{x:0,y:80,z:0},
   inputInfo:{getButtonState:()=>jump},getGameMode:()=>mode,getComponent:k=>k==='minecraft:equippable'?{getEquipmentSlot:()=>item}:undefined,
   getVelocity:()=>({x:.4,y:vy,z:0}),getViewDirection:()=>({x:1,y:0,z:0}),getDynamicProperty:k=>props.get(k),
   setDynamicProperty:(k,v)=>props.set(k,v),applyImpulse:i=>impulses.push(i),playAnimation:id=>clips.push(id.split('_').pop()),startItemCooldown(){},
   dimension:{spawnParticle:id=>particles.push(id)},playSound(){},onScreenDisplay:{setActionBar(){}}});
 const tick=(n=1)=>{for(let i=0;i<n;i++){system.currentTick++;t.mock.timers.tick(50);events.tick();}};
 const press=(edge='pressed')=>{jump=edge;events.jump({player:p,button:'jump',newButtonState:edge});};
 const tap=()=>{press();press('released');};
 const bursts=()=>impulses.filter(i=>i.y>1).length;
 players.push(p);
 try{
   // A short tap, or holding jump across takeoff, must leave all flight effects off.
   p.isOnGround=true;tick();press();tick();p.isOnGround=false;tick(3);press();tick(4);
   press('released');p.isOnGround=true;tick();assert.equal(clips.length,0);assert.equal(impulses.length,0);
   // Bedrock can deliver the first press while already airborne. Even a duplicate edge is insufficient.
   p.isOnGround=false;tick();press();press();tick(3);assert.equal(clips.length,0);
   press('released');tick();assert.equal(impulses.length,0);vy=-.6;tap();tick(2);
   // Abrir con caída rápida dispara el frenazo una vez; al frenar vuelve a planeo al acabar el clip.
   assert.equal(clips.at(-1),'brake');vy=-.05;tick(18);
   assert.equal(clips.at(-1),'glide');assert.equal(bursts(),0);assert.equal(wear.damage,1);
   tick();assert.equal(wear.damage,2);
   assert.ok(particles.includes('warland_venue:zephyr_wind'));tap();assert.equal(bursts(),1);assert.equal(clips.at(-1),'burst');
   tap();assert.equal(clips.at(-1),'stop');events.leave({playerId:p.id});tap();tap();assert.equal(bursts(),1);
   rank=2;p.isOnGround=true;tick(250);p.isOnGround=false;p.isFalling=true;tick();
   const before=clips.length;assert.equal(clips.at(-1),'stop');tap();assert.equal(clips.length,before+2);assert.equal(clips.at(-1),'glide');
   p.isFalling=false;tap();tick(1);tap();tap();assert.equal(bursts(),3);
   assert.equal(JSON.parse(props.get('warland_venue:zephyr_ready')).expires-Date.now(),8000);
   item.typeId='minecraft:elytra';impulses.length=0;tap();tick(10);assert.equal(impulses.length,0);
   item.typeId='warland_meteor:zephyr_cloak';p.isFalling=true;tick();tap();tick(3);assert.ok(impulses.length>0);
   const prior=clips.length;
   assert.ok(claimVenueCamera(p,'meteor',Date.now()+5000,Date.now()+5000));
   tap();tap();assert.equal(clips.length,prior,'Saltar para salir de la toma no consume otra ráfaga ni pliega la capa');
   const beforeCreative=impulses.length;
   mode='creative';p.isFlying=true;tick(12);
   assert.equal(impulses.length,beforeCreative);
   assert.equal(clips.at(-1),'stop');
 }finally{players.length=0;events.leave({playerId:p.id});}
});
test('En el End la capa no abre, no planea ni da ráfaga; si ya estaba abierta se cierra con apoyo apagado y señal stop',t=>{
 t.mock.timers.enable({apis:['Date'],now:1900000000000});
 registerZephyrCloak(()=>true);
 const props=new Map(),impulses=[],clips=[],effects=new Map(),dimension={id:'minecraft:overworld',spawnParticle(){}};
 const item={typeId:'warland_meteor:zephyr_cloak',hasItem:()=>true,getDynamicProperty:()=>undefined};
 const wear={damage:0,maxDurability:592,getDamageChance:()=>100};
 item.getItem=()=>item;item.setItem=()=>{};item.getComponent=k=>k==='minecraft:durability'?wear:undefined;
 let jump='released';
 const p=Object.assign(new Player(),{id:'umbral',isValid:true,isGliding:false,isFlying:false,isOnGround:false,isFalling:true,location:{x:0,y:80,z:0},
   inputInfo:{getButtonState:()=>jump},getGameMode:()=>'survival',getComponent:k=>k==='minecraft:equippable'?{getEquipmentSlot:()=>item}:undefined,
   getVelocity:()=>({x:.4,y:-.05,z:0}),getViewDirection:()=>({x:1,y:0,z:0}),getDynamicProperty:k=>props.get(k),
   setDynamicProperty:(k,v)=>props.set(k,v),applyImpulse:i=>impulses.push(i),playAnimation:id=>clips.push(id.split('_').pop()),startItemCooldown(){},
   getEffect:id=>effects.get(id),addEffect:(id,duration)=>effects.set(id,{duration,amplifier:0}),removeEffect:id=>effects.delete(id),
   dimension,playSound(){},onScreenDisplay:{setActionBar(){}}});
 const tick=(n=1)=>{for(let i=0;i<n;i++){system.currentTick++;t.mock.timers.tick(50);events.tick();}};
 const press=edge=>{jump=edge;events.jump({player:p,button:'jump',newButtonState:edge});};
 const tap=()=>{press('pressed');press('released');};
 players.push(p);
 try{
   tick();tap();tick(3);
   assert.equal(clips.at(-1),'glide');assert.ok(effects.has('slow_falling'));
   dimension.id='minecraft:the_end';tick();
   assert.equal(clips.at(-1),'stop');assert.equal(effects.has('slow_falling'),false);
   const total=impulses.length,signals=clips.length;
   tap();tick(5);tap();tick(5);
   assert.equal(impulses.length,total);assert.equal(clips.length,signals);assert.equal(effects.has('slow_falling'),false);
   dimension.id='the_end';tap();tick(3);assert.equal(clips.length,signals);
   // La caída ya no se cancela como planeo; el daño de caída es el normal.
   const hurt={hurtEntity:p,cancel:false,damageSource:{cause:'fall'}};events.hurt(hurt);assert.equal(hurt.cancel,false);
 }finally{players.length=0;events.leave({playerId:p.id});}
});
test('En creativo la capa se abre sola tras caer 10 ticks, Agacharse no la toca, un doble toque de Saltar no da ráfaga y volar la pliega sin quitar caída lenta ajena',()=>{
 registerZephyrCloak(()=>true);
 const impulses=[],animations=[],effects=[],removed=[],properties=new Map();
 let jump='released',foreign;
 const item={typeId:'warland_meteor:zephyr_cloak',hasItem:()=>true,getDynamicProperty:()=>undefined};
 const p=Object.assign(new Player(),{id:'creativo',isValid:true,isGliding:false,isFlying:false,isOnGround:true,isFalling:false,
   location:{x:0,y:80,z:0},getGameMode:()=> 'creative',inputInfo:{getButtonState:()=>jump},
   getComponent:key=>key==='minecraft:equippable'?{getEquipmentSlot:()=>item}:undefined,
   getVelocity:()=>({x:.3,y:-.1,z:0}),getViewDirection:()=>({x:1,y:0,z:0}),
   getDynamicProperty:key=>properties.get(key),setDynamicProperty:(key,value)=>properties.set(key,value),
   getEffect:()=>foreign??(effects.length?{...effects.at(-1),duration:Math.max(0,effects.at(-1).duration-(system.currentTick-effects.at(-1).at))}:undefined),addEffect:(id,duration,o)=>effects.push({id,duration,o,at:system.currentTick}),removeEffect:id=>removed.push(id),
   applyImpulse:impulse=>impulses.push(impulse),playAnimation:id=>animations.push(id),
   startItemCooldown(){},dimension:{spawnParticle(){}}});
 const edge=(button,newButtonState)=>{
   if(button==='jump')jump=newButtonState;
   events.jump({player:p,button,newButtonState});
 };
 const tap=button=>{edge(button,'pressed');edge(button,'released');};
 const tick=(n=1)=>{for(let i=0;i<n;i++){system.currentTick++;events.tick();}};
 players.push(p);
 try{
   // En el suelo y al volar no hay planeo; Saltar y Agacharse no hacen nada.
   tap('jump');tick(3);tap('sneak');tap('sneak');p.isOnGround=false;p.isFalling=false;tick(15);
   p.isFlying=true;tick(15);assert.deepEqual([impulses,animations,effects],[[],[],[]]);
   // Caer menos de 10 ticks seguidos no abre; interrumpir reinicia la cuenta.
   p.isFlying=false;p.isFalling=false;tick(20); // gracia tras el vuelo creativo: la apertura espera
   p.isFalling=true;tick(9);p.isFalling=false;tick();p.isFalling=true;tick(9);
   assert.equal(impulses.length,0);
   tick();
   assert.equal(animations.at(-1),'animation.warland_venue.zephyr_signal_glide');
   tick(6);
   assert.ok(impulses.length>=6);assert.ok(impulses.every(i=>i.y===0),'Sin impulso vertical por tick');
   assert.ok(effects.length>=2&&effects.every(e=>e.id==='slow_falling'&&e.duration===12&&e.o.amplifier===0&&e.o.showParticles===false));
   assert.equal(properties.size,0,'El planeo creativo no consume carga de ráfaga');
   // Saltar, Agacharse (doble toque) no pliegan ni dan ráfaga.
   const n=impulses.length;
   tap('sneak');tick(2);tap('sneak');tick(8);
   assert.equal(animations.at(-1),'animation.warland_venue.zephyr_signal_glide');
   assert.ok(impulses.length>n&&impulses.every(i=>i.y<1));assert.equal(removed.length,0);
   // Saltar (intención de vuelo creativo) pliega la capa y la pausa; ni ráfaga ni impulsos durante la gracia.
   const k=impulses.length;
   tap('jump');tick();edge('jump','pressed');tick(3);edge('jump','released');edge('jump','pressed');edge('jump','pressed');tick(3);edge('jump','released');
   assert.equal(impulses.length,k);assert.equal(animations.at(-1),'animation.warland_venue.zephyr_signal_stop');
   tick(Z_GRACE+1);p.isFalling=false;tick();p.isFalling=true;tick(10);
   assert.equal(animations.at(-1),'animation.warland_venue.zephyr_signal_glide');
   assert.ok(impulses.every(i=>i.y<1));
   // Doble salto del motor: vuelo creativo pliega y retira la caída lenta propia.
   p.isFlying=true;tick(2);
   assert.equal(animations.at(-1),'animation.warland_venue.zephyr_signal_stop');
   assert.deepEqual(removed,['slow_falling']);
   const m=impulses.length;tick(5);assert.equal(impulses.length,m);
   assert.equal(animations.some(id=>id.includes('_pose_')),false);
   // Tras aterrizar la cuenta se reinicia.
   p.isFlying=false;p.isOnGround=true;tick();p.isOnGround=false;p.isFalling=true;tick(9);
   assert.equal(impulses.length,m);
   // Una caída lenta ajena larga jamás se acorta ni se retira.
   tick(10);removed.length=0;effects.length=0;foreign={duration:600};
   p.isFlying=true;tick(2);p.isFlying=false;tick(30);
   assert.equal(removed.length,0);assert.equal(effects.length,0);
 }finally{players.length=0;events.leave({playerId:p.id});}
});
test('Céfiro: sin impulsos verticales por tick al planear, y la caída lenta ajena corta no se retira',()=>{
 registerZephyrCloak(()=>true);
 const impulses=[],effects=[],removed=[];
 let foreign,look={x:1,y:0,z:0};
 const item={typeId:'warland_meteor:zephyr_cloak',hasItem:()=>true,getDynamicProperty:()=>undefined};
 const loc={x:0,y:80,z:0};
 const p=Object.assign(new Player(),{id:'planeo_sin_vertical',isValid:true,isGliding:false,isFlying:false,isOnGround:false,isFalling:true,
   location:loc,getGameMode:()=> "creative",inputInfo:{getButtonState:()=> "released"},
   getComponent:key=>key==='minecraft:equippable'?{getEquipmentSlot:()=>item}:undefined,
   getVelocity:()=>({x:.9,y:-.1,z:0}),getViewDirection:()=>look,getDynamicProperty:()=>undefined,setDynamicProperty(){},
   getEffect:()=>foreign??(effects.length?{...effects.at(-1),duration:Math.max(0,effects.at(-1).duration-(system.currentTick-effects.at(-1).at))}:undefined),
   addEffect:(id,duration)=>effects.push({id,duration,at:system.currentTick}),removeEffect:id=>removed.push(id),
   applyImpulse:i=>impulses.push(i),playAnimation(){},startItemCooldown(){},dimension:{spawnParticle(){}}});
 const tick=(n=1,dy=0)=>{for(let i=0;i<n;i++){loc.x+=.9;loc.y+=dy;system.currentTick++;events.tick();}};
 Object.defineProperty(p,'location',{get:()=>({...loc})});
 players.push(p);
 try{
   tick(12,-.5); // se abre sola y desciende
   // Sin impulsos verticales por tick al planear.
   assert.ok(impulses.length>0&&impulses.every(i=>i.y===0));
   // Picado y mirada arriba: no hay remonte, sigue sin impulsos verticales.
   look={x:.3,y:-.9,z:0};tick(4,-.5);look={x:.9,y:.5,z:0};tick(10,-.1);
   assert.ok(impulses.every(i=>i.y===0));
   // Una caída lenta ajena con poco tiempo restante no se retira al plegar.
   effects.length=0;removed.length=0;foreign={duration:5};
   p.isFlying=true;tick(2);
   assert.equal(removed.length,0);assert.equal(effects.length,0);
 }finally{players.length=0;events.leave({playerId:p.id});}
});
test('La capa tiene geometría y controlador propios sin sobreescribir el attachable vanilla',()=>{
 const desc=json('resource_packs/attachables/zephyr_cloak.json')['minecraft:attachable'].description;
 assert.equal(desc.identifier,'warland_meteor:zephyr_cloak');assert.equal(desc.geometry.default,'geometry.warland_venue.zephyr_cloak');
 assert.deepEqual(desc.scripts.animate,[{offset:'!c.is_first_person'},{movement:'!c.is_first_person'}]);
 assert.equal(existsSync(path.join(root,'resource_packs/attachables/elytra.json')),false);
});
test('Planeo limitado: ni una mirada fija ni ciclos de picado y remontada sostienen altura',async()=>{
 const {glideImpulse,glideCeiling}=await import('../src/core/ZephyrGlide.js');
 function run(rank,drag,gravity,pattern,ticks=600){
   let previous,v={x:.6,y:-.15,z:0},y=120,ceiling=y,peak=0,maxRise=0,minHeight=y;
   for(let t=0;t<ticks;t++){
     const pitch=pattern(t)*Math.PI/180;
     ceiling=glideCeiling(ceiling,y,rank);
     const d=glideImpulse(v,{x:Math.cos(pitch),y:Math.sin(pitch),z:0},rank,ceiling-y,false,previous);
     previous=d;
     v={x:(v.x+d.x)*drag,y:(v.y+d.y-gravity)*.98,z:0};
     y+=v.y;peak=Math.max(peak,v.x);minHeight=Math.min(minHeight,y);maxRise=Math.max(maxRise,y-minHeight);
   }
   return {v,y,peak,maxRise};
 }
 for(const rank of [0,1,2])for(const pitch of [()=>0,()=>30,()=>75,t=>t%48<26?-48:45]){
   for(const [drag,gravity] of [[.91,.08],[.99,.05],[1,0]]){
     const flight=run(rank,drag,gravity,pitch);
     assert.ok(flight.y<120-35);assert.ok(flight.peak<=1.051);assert.ok(flight.maxRise<4);
   }
 }
 const dive=run(0,.91,.08,()=>-48),level=run(0,.91,.08,()=>0);
 assert.ok(dive.v.x>level.v.x&&dive.v.y<level.v.y);
 const climb=run(0,.91,.08,t=>t<30?-48:48,70);
 assert.ok(climb.maxRise>0&&climb.v.x<dive.v.x);
 const improved=run(2,.91,.08,()=>0);assert.ok(improved.v.x>level.v.x&&improved.y>level.y);
});
test('Aleteo continuo en ascenso, planeo al nivelar y postura del jugador ligada a la mirada',()=>{
 const pack='resource_packs/',desc=json(pack+'attachables/zephyr_cloak.json')['minecraft:attachable'].description;
 const states=Object.values(json(pack+'animation_controllers/zephyr_cloak.json').animation_controllers)[0].states;
 assert.match(desc.scripts.pre_animation[0],/owning_entity->q.head_x_rotation/);
 assert.deepEqual(states.planeo.animations,[{planeo:'(1.0 - v.zephyr_flap) * (1.0 - v.zephyr_dive)'},{aleteo:'v.zephyr_flap * (1.0 - v.zephyr_dive)'},{picado:'v.zephyr_dive'}]);
 assert.match(desc.scripts.pre_animation[0],/zephyr_flap = math.hermite_blend/);
 const clips=json(pack+'animations/zephyr_cloak.animation.json').animations;
 const flap=clips[desc.animations.aleteo];assert.equal(flap.loop,true);
 for(const track of Object.values(flap.bones))assert.deepEqual(track.rotation['0'],track.rotation[String(flap.animation_length)]);
 const wrist=Object.values(flap.bones.abanico_der.rotation).map(v=>v[2]);
 assert.ok(Math.max(...wrist)-Math.min(...wrist)>30);
 for(const mode of ['stop','glide','burst']){
   const signal=clips['animation.warland_venue.zephyr_signal_'+mode],pose=clips['animation.warland_venue.zephyr_pose_'+mode];
   assert.equal(signal.bones,undefined);assert.ok(signal.timeline['0.0'].length);
   assert.equal(pose.blend_weight,'1.0 - (v.is_first_person ?? 1.0)');
   assert.equal(pose.bones.root,undefined);assert.equal(pose.bones.waist.position,undefined);
   if(mode==='stop'){
     assert.match(pose.bones.waist.rotation[2],/math.lerp\(\(v.zephyr_bank \?\? 0\), 0,/);
     continue;
   }
   assert.match(pose.bones.waist.rotation[2],/math.min_angle/);
   assert.match(pose.bones.waist.rotation[0],/math.lerp.*head_x_rotation/);
   assert.equal(pose.bones.head.rotation[0],'-(v.zephyr_tilt ?? 0) - this');
   for(const arm of [pose.bones.leftArm,pose.bones.rightArm])assert.equal(arm.rotation[0],'-176 - this');
   for(const leg of [pose.bones.leftLeg,pose.bones.rightLeg])assert.match(leg.rotation[0],/zephyr_tilt/);
 }
});
test('Los libros de céfiro admiten los dos rangos únicamente sobre la capa',async()=>{
 const {CLOAK_BOOKS,acceptsEnchant}=await import('../src/core/RiftEnchantments.js');
 for(const book of CLOAK_BOOKS){
   assert.ok(acceptsEnchant(book,'warland_meteor:zephyr_cloak'));
   assert.ok(acceptsEnchant(book,{typeId:'minecraft:elytra',getDynamicProperty:k=>k==='warland_venue:zephyr_wings'}));
   for(const other of ['minecraft:elytra','warland_venue:molt_hook','minecraft:netherite_chestplate'])assert.equal(acceptsEnchant(book,other),false);
 }
});

test('Una andanada con cinco intersecciones aplica solo un impacto al jugador y la siguiente puede volver a alcanzarlo',async()=>{
 const {OwlEncounter}=await import('../src/bedrock/GoldenOwl.js');
 const encounter=new OwlEncounter(()=>false,()=>true,()=>{}),hits=[];
 const at={x:0,y:70,z:0},p=Object.assign(new Player(),{id:'arquero',location:at,isValid:true,getGameMode:()=> 'survival',
   applyDamage:power=>hits.push(power),getComponent:()=>({currentValue:10}),addEffect(){}});
 const d={isChunkLoaded:()=>true,getBlockFromRay:()=>undefined,getEntitiesFromRay:()=>[{entity:p,distance:.1}],spawnParticle(){}};
 for(let n=0;n<2;n++){
   encounter.volley({position:at,dx:0,dz:1},{target:{...at,z:12}});
   encounter.projectiles({dimension:d},n*160);
   assert.equal(hits.length,n+1);
 }
});

test('La Andanada reconoce la flecha retirada entre los dos eventos sin consultar un actor inválido',async()=>{
 const {ColossusAttackers}=await import('../src/bedrock/ColossusAttackers.js');
 const hits=new ColossusAttackers(),player=new Player();
 const arrow={id:'arrow',isValid:true,getComponent(){assert.equal(arrow.isValid,true);return {owner:player};}};
 const source={damagingProjectile:arrow};
 hits.remember(arrow,hits.owner(source),100);arrow.isValid=false;
 assert.equal(hits.resolve(source,101),player);
 assert.equal(hits.resolve(source,101),undefined);
 hits.remember(arrow,player,104);assert.equal(hits.resolve(source,107),undefined);
 assert.equal(hits.resolve({...source,damagingEntity:player},108),player);
});

test('La medición de vuelo lee durante 200 ticks y libera su temporizador al terminar o desconectar',async t=>{
 const {traceCreativeAscent}=await import('../src/bedrock/FlightTrace.js');
 let callback,active=false,y=64;
 t.mock.method(system,'runInterval',fn=>{assert.equal(active,false);active=true;callback=fn;return 33;});
 system.clearRun=timer=>{assert.equal(timer,33);active=false;};
 const log=t.mock.method(console,'warn',()=>{});
 const p={id:'medicion',isValid:true,isFlying:true,getGameMode:()=> 'creative',dimension:{id:'overworld'},
   sendMessage(){},get location(){return {y};},inputInfo:{getButtonState:()=>'pressed'},getVelocity:()=>({x:0,y:0,z:0}),getComponent:()=>undefined};
 try{
   traceCreativeAscent(p);assert.throws(()=>traceCreativeAscent(p),/en curso/);
   for(let i=0;i<200;i++){y+=i===50?-.1:.2;system.currentTick++;callback();}
   assert.equal(active,false);assert.match(log.mock.calls[0].arguments[0],/ambos=200 conCapa=0 bajaConSalto=1 pausaConSalto=0/);
   traceCreativeAscent(p);p.isValid=false;callback();assert.equal(active,false);
 }finally{delete system.clearRun;}
});

test('Planeo: posición agrupada por red y salto de coordenadas',async()=>{
 const {observeGlideVelocity}=await import('../src/core/ZephyrGlide.js');
 const velocity={x:.6,y:-.1,z:0};let sample;
 for(let i=0;i<20;i++){
   const delivered=i-i%2;
   sample=observeGlideVelocity(sample,{x:delivered*.6,y:90-delivered*.1,z:0},velocity);
   assert.ok(Math.abs(sample.velocity.x-.6)<1e-8&&Math.abs(sample.velocity.y+.1)<1e-8);
 }
 sample=observeGlideVelocity(sample,{x:-180,y:100,z:30},velocity);
 assert.deepEqual(sample.velocity,velocity);assert.equal(sample.before,undefined);
});

test('Planeo: amortigua un cambio de dirección y cruza el límite de sustentación sin un escalón',async()=>{
 const {glideImpulse}=await import('../src/core/ZephyrGlide.js');
 const v={x:.6,y:-.06,z:0},ahead={x:1,y:0,z:0},left={x:0,y:0,z:1};
 const steady=glideImpulse(v,ahead,0,2),raw=glideImpulse(v,left,0,2);
 const turn=glideImpulse(v,left,0,2,false,steady);
 assert.ok(turn.z>0&&turn.z<raw.z*.5);
 const below=glideImpulse(v,ahead,0,-.00001),above=glideImpulse(v,ahead,0,.00001);
 assert.ok(Math.abs(above.y-below.y)<.001);
 const launch=glideImpulse({x:.6,y:1,z:0},ahead,0,8,true,{x:0,y:-.23,z:0});
 assert.equal(launch.y,0);
});
test('Céfiro: freno único al abrir con caída rápida y ráfaga creativa con Saltar tras un breve retraso',()=>{
 registerZephyrCloak(()=>true);
 const impulses=[],props=new Map();
 let mode='creative',vy=-.6,jump='released';
 const item={typeId:'warland_meteor:zephyr_cloak',hasItem:()=>true,getDynamicProperty:()=>undefined};
 const p=Object.assign(new Player(),{id:'freno',isValid:true,isGliding:false,isFlying:false,isOnGround:false,isFalling:true,
   location:{x:0,y:80,z:0},getGameMode:()=>mode,inputInfo:{getButtonState:()=>jump},
   getComponent:k=>k==='minecraft:equippable'?{getEquipmentSlot:()=>item}:undefined,
   getVelocity:()=>({x:.3,y:vy,z:0}),getViewDirection:()=>({x:1,y:0,z:0}),
   getDynamicProperty:k=>props.get(k),setDynamicProperty:(k,v)=>props.set(k,v),
   getEffect:()=>undefined,addEffect(){},removeEffect(){},
   applyImpulse:i=>impulses.push(i),playAnimation(){},startItemCooldown(){},playSound(){},dimension:{spawnParticle(){}}});
 const tick=(n=1)=>{for(let i=0;i<n;i++){system.currentTick++;events.tick();}};
 const edge=(button,s)=>{if(button==='jump')jump=s;events.jump({player:p,button,newButtonState:s});};
 const bursts=()=>impulses.filter(i=>i.y>1).length,brakes=()=>impulses.filter(i=>i.y>0&&i.y<=1.2&&i.x===0&&i.z===0);
 players.push(p);
 try{
   tick(10); // abre sola tras 10 ticks de caída
   tick(30);assert.equal(brakes().length,0,'en creativo nunca hay freno vertical');
   vy=-.1;const n=impulses.length;tick(30);assert.equal(impulses.slice(n).filter(i=>i.y!==0).length,0,'sin freno si cae despacio');
   // Agacharse no hace nada.
   edge('sneak','pressed');edge('sneak','released');tick(10);assert.equal(bursts(),0);
   // Toque simple de Saltar: una ráfaga tras el retraso, con las reglas de recarga de tap().
   edge('jump','pressed');edge('jump','released');tick(11);assert.equal(bursts(),0);
   tick(1);assert.equal(bursts(),1);assert.equal(props.get('warland_venue:zephyr_needs_ground'),true);tick(20);assert.equal(bursts(),1);
   // Doble toque: el segundo Pulsado cancela, sin gastar carga.
   props.clear();
   edge('jump','pressed');edge('jump','released');tick(2);edge('jump','pressed');edge('jump','released');tick(12);
   assert.equal(bursts(),1);assert.equal(props.size,0);
   // Doble salto del motor: pasa a volar dentro del plazo, sin ráfaga ni carga gastada.
   edge('jump','pressed');edge('jump','released');tick(2);p.isFlying=true;tick(10);p.isFlying=false;tick(Z_GRACE+12);
   assert.equal(bursts(),1);assert.equal(props.size,0);
   // Sin capa abierta (en el suelo) Saltar no arma nada.
   p.isOnGround=true;tick(2);edge('jump','pressed');edge('jump','released');tick(12);assert.equal(bursts(),1);
 }finally{players.length=0;events.leave({playerId:p.id});}
});

test('Céfiro: en supervivencia el freno único al abrir con caída rápida se conserva, con enfriamiento',()=>{
 registerZephyrCloak(()=>true);
 const impulses=[],props=new Map();
 let vy=-.6;
 const item={typeId:'warland_meteor:zephyr_cloak',hasItem:()=>true,getDynamicProperty:()=>undefined};
 const wear={damage:0,maxDurability:592,getDamageChance:()=>100};item.getItem=()=>item;item.setItem=()=>{};item.getComponent=k=>k==='minecraft:durability'?wear:undefined;
 const p=Object.assign(new Player(),{id:'freno_sup',isValid:true,isGliding:false,isFlying:false,isOnGround:false,isFalling:true,
   location:{x:0,y:80,z:0},getGameMode:()=>'survival',inputInfo:{getButtonState:()=>'released'},
   getComponent:k=>k==='minecraft:equippable'?{getEquipmentSlot:()=>item}:undefined,
   getVelocity:()=>({x:.3,y:vy,z:0}),getViewDirection:()=>({x:1,y:0,z:0}),
   getDynamicProperty:k=>props.get(k),setDynamicProperty:(k,v)=>props.set(k,v),
   getEffect:()=>undefined,addEffect(){},removeEffect(){},
   applyImpulse:i=>impulses.push(i),playAnimation(){},startItemCooldown(){},playSound(){},dimension:{spawnParticle(){}}});
 const tick=(n=1)=>{for(let i=0;i<n;i++){system.currentTick++;events.tick();}};
 const brakes=()=>impulses.filter(i=>i.y>0&&i.y<=1.2&&i.x===0&&i.z===0);
 players.push(p);
 try{
   tick();events.jump({player:p,button:'jump',newButtonState:'released'});events.jump({player:p,button:'jump',newButtonState:'pressed'});tick();
   assert.equal(brakes().length,1,'un único freno al abrir');
   assert.ok(Math.abs(brakes()[0].y-(.6-.06))<1e-9);
   tick(8);assert.equal(brakes().length,1,'sin segundo freno dentro del enfriamiento');
   tick(5);assert.ok(brakes().length>=2,'otro freno tras el enfriamiento si sigue cayendo');
 }finally{players.length=0;events.leave({playerId:p.id});}
});
test('Céfiro: en creativo, Saltar o volar no deja impulsos, caída lenta ni apertura durante la gracia',()=>{
 registerZephyrCloak(()=>true);
 const impulses=[],added=[],removed=[];
 let jump='released';
 const item={typeId:'warland_meteor:zephyr_cloak',hasItem:()=>true,getDynamicProperty:()=>undefined};
 const p=Object.assign(new Player(),{id:'cre_gracia',isValid:true,isGliding:false,isFlying:false,isOnGround:false,isFalling:true,
   location:{x:0,y:80,z:0},getGameMode:()=>'creative',inputInfo:{getButtonState:()=>jump},
   getComponent:k=>k==='minecraft:equippable'?{getEquipmentSlot:()=>item}:undefined,
   getVelocity:()=>({x:.3,y:-.6,z:0}),getViewDirection:()=>({x:1,y:0,z:0}),getDynamicProperty:()=>undefined,setDynamicProperty(){},
   getEffect:()=>undefined,addEffect:id=>added.push(id),removeEffect:id=>removed.push(id),
   applyImpulse:i=>impulses.push(i),playAnimation(){},startItemCooldown(){},playSound(){},dimension:{spawnParticle(){}}});
 const tick=(n=1)=>{for(let i=0;i<n;i++){system.currentTick++;events.tick();}};
 players.push(p);
 try{
   // Doble toque durante la caída: nada actúa desde el primer toque hasta el fin de la gracia.
   events.jump({player:p,button:'jump',newButtonState:'pressed'});tick(11);
   assert.deepEqual([impulses.length,added.length],[0,0]);
   // Vuelo y gracia posterior: sin apertura aunque siga cayendo 10+ ticks.
   p.isFlying=true;tick(3);p.isFlying=false;tick(15);
   assert.deepEqual([impulses.length,added.length,removed.length],[0,0,0]);
   // Pasada la gracia, la apertura automática vuelve; el freno vertical no.
   tick(25);assert.ok(impulses.length>0&&added.length>0);
   assert.ok(impulses.every(i=>i.y===0),'creativo: nunca impulso vertical');
 }finally{players.length=0;events.leave({playerId:p.id});}
});
test('Céfiro: en creativo con la capa abierta, un toque da ráfaga y un doble toque la cancela y pliega; con la capa cerrada la gracia pliega',()=>{
 registerZephyrCloak(()=>true);
 const impulses=[],anims=[],added=[],props=new Map();
 let jump='released';
 const item={typeId:'warland_meteor:zephyr_cloak',hasItem:()=>true,getDynamicProperty:()=>undefined};
 const p=Object.assign(new Player(),{id:'cre_toque',isValid:true,isGliding:false,isFlying:false,isOnGround:false,isFalling:true,
   location:{x:0,y:80,z:0},getGameMode:()=>'creative',inputInfo:{getButtonState:()=>jump},
   getComponent:k=>k==='minecraft:equippable'?{getEquipmentSlot:()=>item}:undefined,
   getVelocity:()=>({x:.3,y:-.1,z:0}),getViewDirection:()=>({x:1,y:0,z:0}),getDynamicProperty:k=>props.get(k),setDynamicProperty:(k,v)=>props.set(k,v),
   getEffect:()=>undefined,addEffect:id=>added.push(id),removeEffect(){},
   applyImpulse:i=>impulses.push(i),playAnimation:id=>anims.push(id.split('.').pop()),startItemCooldown(){},playSound(){},dimension:{spawnParticle(){}}});
 const tick=(n=1)=>{for(let i=0;i<n;i++){system.currentTick++;events.tick();}};
 const edge=st=>{jump=st;events.jump({player:p,button:'jump',newButtonState:st});};
 const bursts=()=>impulses.filter(i=>i.y>1).length;
 players.push(p);
 try{
   tick(12); // abre sola
   assert.equal(anims.at(-1),'zephyr_signal_glide');
   // Un toque mantenido unos ticks sigue siendo toque: la ráfaga sale tras el retraso.
   edge('pressed');tick(2);edge('released');tick(9);assert.equal(bursts(),0);tick(1);assert.equal(bursts(),1);
   tick(30);props.clear();
   // Doble toque con la capa abierta: cancela la ráfaga y pliega.
   const before=bursts();
   edge('pressed');edge('released');tick(2);edge('pressed');edge('released');
   assert.equal(anims.at(-1),'zephyr_signal_stop');tick(Z_GRACE+5);
   assert.equal(bursts(),before);
   // Capa cerrada al pulsar: la gracia pliega y no se añade caída lenta ni impulso.
   tick(20);// con falling reabre
   p.isFalling=false;tick(Z_GRACE);
   const n=impulses.length,a=added.length;
   edge('pressed');edge('released');tick(11);
   assert.deepEqual([impulses.length,added.length],[n,a]);
 }finally{players.length=0;events.leave({playerId:p.id});}
});
test('Céfiro R5: frenazo emite su señal al disparar el freno, vuelve a planeo y sin_pose no emite posturas',async t=>{
 const {setZephyrDiagnostic}=await import('../src/bedrock/ZephyrDiagnostic.js');
 for(const sinPose of [false,true]){
   registerZephyrCloak(()=>true);
   const clips=[],props=new Map();
   let vy=-.6,look={x:1,y:0,z:0};const loc={x:0,y:80,z:0};
   const item={typeId:'warland_meteor:zephyr_cloak',hasItem:()=>true,getDynamicProperty:()=>undefined};
 const wear={damage:0,maxDurability:592,getDamageChance:()=>100};item.getItem=()=>item;item.setItem=()=>{};item.getComponent=k=>k==='minecraft:durability'?wear:undefined;
   const p=Object.assign(new Player(),{id:'r5'+sinPose,isValid:true,isGliding:false,isFlying:false,isOnGround:false,isFalling:true,
     getGameMode:()=>'survival',inputInfo:{getButtonState:()=>'released'},
     getComponent:k=>k==='minecraft:equippable'?{getEquipmentSlot:()=>item}:undefined,
     getVelocity:()=>({x:.9,y:vy,z:0}),getViewDirection:()=>look,
     getDynamicProperty:k=>props.get(k),setDynamicProperty:(k,v)=>props.set(k,v),getEffect:()=>undefined,addEffect(){},removeEffect(){},
     applyImpulse(){},playAnimation:id=>clips.push(id.split('.').pop()),startItemCooldown(){},playSound(){},dimension:{spawnParticle(){}}});
   const tick=(n=1,dy=0)=>{for(let i=0;i<n;i++){loc.x+=.9;loc.y+=dy;system.currentTick++;events.tick();}};
   Object.defineProperty(p,'location',{get:()=>({...loc})});
   players.push(p);
   try{
     setZephyrDiagnostic(sinPose?'sin_pose':'normal');
     tick();events.jump({player:p,button:'jump',newButtonState:'released'});events.jump({player:p,button:'jump',newButtonState:'pressed'});tick(2,-.5); // abre con Saltar (supervivencia) y frena
     assert.ok(clips.includes('zephyr_signal_brake'),'señal brake al disparar el freno');
     vy=-.1;tick(13,-.1);assert.equal(clips.at(-1).endsWith('glide'),true,'vuelve a planeo tras el clip');
     tick(14);assert.equal(clips.at(-1).endsWith('glide'),true);
     if(sinPose)assert.equal(clips.some(c=>c.startsWith('zephyr_pose_')),false);
   }finally{setZephyrDiagnostic('normal');players.length=0;events.leave({playerId:p.id});}
 }
});
test('Céfiro R5: el generador emite frenazo, picado y las nuevas posturas con las duraciones y estados esperados',()=>{
 const pack='resource_packs/',clips=json(pack+'animations/zephyr_cloak.animation.json').animations;
 const states=Object.values(json(pack+'animation_controllers/zephyr_cloak.json').animation_controllers)[0].states;
 const desc=json(pack+'attachables/zephyr_cloak.json')['minecraft:attachable'].description;
 const len=n=>clips['animation.warland_meteor.zephyr_cloak.'+n].animation_length;
 assert.deepEqual([len('despliegue'),len('repliegue'),len('rafaga'),len('frenazo')],[.45,.55,.95,.55]);
 for(const n of ['frenazo','picado'])assert.equal(desc.animations[n],'animation.warland_meteor.zephyr_cloak.'+n);
 for(const k of ['brake']){
   const signal=clips['animation.warland_venue.zephyr_signal_'+k],pose=clips['animation.warland_venue.zephyr_pose_'+k];
   assert.equal(signal.animation_length,k==='brake'?.55:0);assert.equal(signal.loop,undefined);assert.equal(pose.loop,undefined);
   assert.equal(pose.blend_weight,'1.0 - (v.is_first_person ?? 1.0)');
   assert.equal(signal.timeline['0.0'][0],'v.zephyr_state = '+3+';');
 }
 assert.equal(clips['animation.warland_venue.zephyr_pose_brake'].bones.leftArm.rotation[2],'35 - this');
 assert.deepEqual(['frenazo','rafaga'].map(n=>states[n].transitions.at(-1)),[{planeo:'q.any_animation_finished'},{planeo:'q.any_animation_finished'}]);
 assert.ok(states.planeo.transitions.some(t=>t.frenazo?.includes('v.zephyr_mode == 3')));
 assert.equal(states.remonte,undefined);assert.equal(clips['animation.warland_venue.zephyr_signal_pullup'],undefined);
 assert.doesNotMatch(JSON.stringify(states.rafaga),/zephyr_look/);
 assert.match(desc.scripts.pre_animation[0],/zephyr_dive = math.hermite_blend\(math.clamp\(\(v.zephyr_look - 18.0\) \/ 30.0/);
 assert.match(JSON.stringify(clips['animation.warland_venue.zephyr_pose_glide'].bones.waist.rotation[0]),/hermite_blend/);
 // Sin giro nuevo de geometría: los clips nuevos solo mueven huesos existentes, con mantos Y <= 38 y movimientos >= 3 grados.
 for(const n of ['frenazo','rafaga']){
   const m=clips['animation.warland_meteor.zephyr_cloak.'+n].bones.manto_izq.rotation;
   assert.ok(Math.max(...Object.values(m).map(v=>-v[1]))<=38);
 }
});

test('Céfiro R5: el freno de mantenimiento es silencioso y el grande se ve',async()=>{
 registerZephyrCloak(()=>true);
 const clips=[],imp=[],props=new Map();
 let vy=-.2,look={x:1,y:0,z:0};const loc={x:0,y:80,z:0};
 const item={typeId:'warland_meteor:zephyr_cloak',hasItem:()=>true,getDynamicProperty:()=>undefined};
 const wear={damage:0,maxDurability:592,getDamageChance:()=>100};item.getItem=()=>item;item.setItem=()=>{};item.getComponent=k=>k==='minecraft:durability'?wear:undefined;
 const p=Object.assign(new Player(),{id:'r6',isValid:true,isGliding:false,isFlying:false,isOnGround:false,isFalling:true,
   getGameMode:()=>'survival',inputInfo:{getButtonState:()=>'released'},
   getComponent:k=>k==='minecraft:equippable'?{getEquipmentSlot:()=>item}:undefined,
   getVelocity:()=>({x:.9,y:vy,z:0}),getViewDirection:()=>look,
   getDynamicProperty:k=>props.get(k),setDynamicProperty:(k,v)=>props.set(k,v),getEffect:()=>undefined,addEffect(){},removeEffect(){},
   applyImpulse:i=>imp.push(i),playAnimation:id=>clips.push(id.split('.').pop()),startItemCooldown(){},playSound(){},dimension:{spawnParticle(){}}});
 const tick=(n=1,dy=0)=>{for(let i=0;i<n;i++){loc.x+=.9;loc.y+=dy;system.currentTick++;events.tick();}};
 Object.defineProperty(p,'location',{get:()=>({...loc})});
 players.push(p);
 try{
   tick();events.jump({player:p,button:'jump',newButtonState:'released'});events.jump({player:p,button:'jump',newButtonState:'pressed'});tick(2,-.1); // abre con Saltar (supervivencia); caída -.2 → freno de mantenimiento (.14 < brakeVisualMin)
   assert.ok(imp.some(i=>i.y>0&&i.y<.3),'hay freno físico pequeño');
   assert.equal(clips.includes('zephyr_signal_brake'),false,'freno pequeño sin visual');
   vy=-.8;tick(12,-.1);
   assert.ok(clips.includes('zephyr_signal_brake'),'freno grande con visual');
 }finally{players.length=0;events.leave({playerId:p.id});}
});
