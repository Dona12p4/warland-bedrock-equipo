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
  for(const [id,source] of [['zephyr_cloak','items/capa_cefiros/revision_04/capa_cefiros'],['golden_owl','colosos/buho_aureo/revision_03/buho_aureo']]){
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
  export const world={getAllPlayers:()=>players,beforeEvents:{entityHurt:event('hurt')},afterEvents:{playerButtonInput:event('jump'),playerLeave:event('leave'),playerDimensionChange:event('dimension'),entityDie:event('die')}};
  export const system={currentTick:100,runInterval(f){events.tick=f;}};
`);
registerHooks({resolve(spec,ctx,next){return spec==='@minecraft/server'?{url:api,shortCircuit:true}:next(spec,ctx);}});
const {claimVenueCamera}=await import('../src/bedrock/VenueCamera.js');
const {registerZephyrCloak}=await import('../src/bedrock/ZephyrCloak.js');
const {Player,events,players,system}=await import('@minecraft/server');
test('En supervivencia, Saltar abre, impulsa y pliega la capa y las élitras ordinarias conservan su vuelo',t=>{
 t.mock.timers.enable({apis:['Date'],now:1900000000000});
 registerZephyrCloak(()=>true);
 const props=new Map(),impulses=[],clips=[],particles=[];
 let rank=0,mode='survival',jump='released';
 const item={typeId:'warland_meteor:zephyr_cloak',hasItem:()=>true,getDynamicProperty:k=>k.endsWith('burst')?rank:undefined};
 const wear={damage:0,maxDurability:592,getDamageChance:()=>100};
 item.getItem=()=>item;item.setItem=v=>assert.equal(v,item);
 item.getComponent=k=>k==='minecraft:durability'?wear:undefined;
 const p=Object.assign(new Player(),{id:'prueba',isValid:true,isGliding:false,isFlying:false,isOnGround:false,location:{x:0,y:80,z:0},
   inputInfo:{getButtonState:()=>jump},getGameMode:()=>mode,getComponent:k=>k==='minecraft:equippable'?{getEquipmentSlot:()=>item}:undefined,
   getVelocity:()=>({x:.4,y:-.2,z:0}),getViewDirection:()=>({x:1,y:0,z:0}),getDynamicProperty:k=>props.get(k),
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
   press('released');tick();assert.equal(impulses.length,0);tap();tick(20);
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
test('En creativo, saltar o volar nunca activa la capa, incluso si Bedrock tarda en marcar el vuelo',()=>{
 registerZephyrCloak(()=>true);
 const impulses=[],animations=[],cooldowns=[],particles=[],properties=new Map();
 let jump='released';
 const item={typeId:'warland_meteor:zephyr_cloak',hasItem:()=>true,getDynamicProperty:()=>undefined};
 const p=Object.assign(new Player(),{id:'creativo',isValid:true,isGliding:false,isFlying:false,isOnGround:true,isFalling:false,
   location:{x:0,y:80,z:0},getGameMode:()=> 'creative',inputInfo:{getButtonState:()=>jump},
   getComponent:key=>key==='minecraft:equippable'?{getEquipmentSlot:()=>item}:undefined,
   getVelocity:()=>({x:.3,y:-.25,z:0}),getViewDirection:()=>({x:1,y:0,z:0}),
   getDynamicProperty:key=>properties.get(key),setDynamicProperty:(key,value)=>properties.set(key,value),
   applyImpulse:impulse=>impulses.push(impulse),playAnimation:id=>animations.push(id),
   startItemCooldown:(...args)=>cooldowns.push(args),dimension:{spawnParticle:id=>particles.push(id)}});
 const edge=(button,newButtonState)=>{
   if(button==='jump')jump=newButtonState;
   events.jump({player:p,button,newButtonState});
 };
 const tap=button=>{edge(button,'pressed');edge(button,'released');};
 const tick=(n=1)=>{for(let i=0;i<n;i++){system.currentTick++;events.tick();}};
 players.push(p);
 try{
   edge('jump','pressed');tick();p.isOnGround=false;tick(6);edge('jump','released');
   p.isFalling=true;tick();tap('jump');tick(5);tap('jump');tick(8);
   p.isFlying=true;edge('jump','pressed');tick(20);edge('jump','released');
   tap('sneak');tick(3);tap('sneak');tick(6);
   assert.deepEqual([impulses,animations,cooldowns,particles],[[],[],[],[]]);
   assert.equal(properties.size,0);

   p.isFlying=false;tick();tap('sneak');tick(12);tap('sneak');tick();
   assert.equal(impulses.length,0,'Dos pulsaciones separadas no activan la capa');
   tap('jump');tick();
   edge('sneak','pressed');tick(2);edge('sneak','pressed');tick();
   assert.equal(impulses.length,0,'Mantener el botón no cuenta como una segunda pulsación');
   edge('sneak','released');tap('sneak');tick(5);
   assert.equal(impulses.length,5);
   assert.ok(impulses.every(impulse=>impulse.y<1));
   assert.deepEqual(animations,['animation.warland_venue.zephyr_signal_glide']);
   assert.equal(properties.size,0,'El planeo creativo no consume carga de ráfaga');
   const fall={hurtEntity:p,damageSource:{cause:'fall'},cancel:false};
   events.hurt(fall);
   assert.equal(fall.cancel,false);

   edge('jump','pressed');tick(4);edge('jump','released');
   assert.equal(impulses.length,5);
   assert.equal(animations.at(-1),'animation.warland_venue.zephyr_signal_stop');
   tap('sneak');tick(2);tap('sneak');tick(2);
   assert.equal(impulses.length,7);
   p.isFlying=true;tick(8);
   assert.equal(impulses.length,7);
   assert.equal(animations.at(-1),'animation.warland_venue.zephyr_signal_stop');
   assert.equal(animations.some(id=>id.includes('_pose_')),false);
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
 assert.deepEqual(states.planeo.animations,[{planeo:'1.0 - v.zephyr_flap'},{aleteo:'v.zephyr_flap'}]);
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
   sendMessage(){},get location(){return {y};},inputInfo:{getButtonState:()=>'pressed'},getComponent:()=>undefined};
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
