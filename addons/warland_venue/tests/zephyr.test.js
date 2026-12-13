import test from 'node:test';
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
test('Céfiro: cada cubo, atlas, pivote y clip del estudio llega al RP',()=>{
  for(const [id,source] of [['zephyr_cloak','items/capa_cefiros/revision_04/capa_cefiros'],['golden_owl','colosos/buho_aureo/revision_03/buho_aureo']]){
    const bb=json('../models_src/'+source+'.bbmodel'),geo=json('resource_packs/models/entity/'+id+'.geo.json')['minecraft:geometry'][0];
    const bones=new Map(geo.bones.map(b=>[b.name,b]));
    assert.deepEqual(readFileSync(path.join(root,'resource_packs/textures/entity/warland_venue/'+id+'.png')),Buffer.from(bb.textures[0].source.split(',')[1],'base64'));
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
const {registerZephyrCloak}=await import('../src/bedrock/ZephyrCloak.js');
const {Player,events,players,system}=await import('@minecraft/server');
test('Un botón abre, impulsa y pliega; el vuelo creativo y las élitras ordinarias quedan a cargo de Bedrock',t=>{
 t.mock.timers.enable({apis:['Date'],now:1900000000000});
 registerZephyrCloak(()=>true);
 const props=new Map(),impulses=[],clips=[],particles=[];
 let rank=0,mode='survival',jump='released';
 const item={typeId:'warland_meteor:zephyr_cloak',hasItem:()=>true,getDynamicProperty:k=>k.endsWith('burst')?rank:undefined};
 const wear={damage:0,maxDurability:592,getDamageChance:()=>100};
 item.getItem=()=>item;item.setItem=v=>assert.equal(v,item);
 item.getComponent=k=>k==='minecraft:durability'?wear:undefined;
 const p=Object.assign(new Player(),{id:'prueba',isGliding:false,isFlying:false,isOnGround:false,location:{x:0,y:80,z:0},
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
   item.typeId='warland_meteor:zephyr_cloak';mode='creative';tap();tap();tick();p.isFlying=true;tick(12);assert.equal(impulses.length,0);
   p.isFlying=false;p.isFalling=true;tick();tap();tick(3);assert.ok(impulses.length>0);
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
