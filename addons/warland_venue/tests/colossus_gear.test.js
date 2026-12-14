import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {completeSuit,fistDecision,resistedImpulse,trailColor} from '../src/equipment/ColossusGear.js';
import {COLOSSUS_GEAR_CONFIG as C} from '../src/config/ColossusGear.js';
import {remainingCooldown} from '../src/equipment/Cooldowns.js';

const moduleURL=s=>'data:text/javascript,'+encodeURIComponent(s);
const engine=moduleURL(`
 export const world=globalThis.colossusGearHarness.world,system=globalThis.colossusGearHarness.system;
 export class Player{};export const GameMode={Spectator:'spectator'},EntityDamageCause={entityAttack:'attack',maceSmash:'mace',projectile:'projectile',fall:'fall',magic:'magic',entityExplosion:'entityExplosion',fire:'fire',fireTick:'fireTick',campfire:'campfire',soulCampfire:'soulCampfire',lava:'lava'};
 export const EntitySwingSource={Attack:'attack',Mine:'mine',None:'none'},EquipmentSlot={Head:'helmet',Chest:'chestplate',Legs:'leggings',Feet:'boots'};
 export const InputButton={Jump:'jump'},ButtonState={Pressed:'pressed'};export class MolangVariableMap{setColorRGB(){}}
`);
registerHooks({resolve(s,c,n){
 if(s==='@minecraft/server')return {url:engine,shortCircuit:true};
 if(c.parentURL?.includes('/bedrock/ColossusGear.js')&&s==='./Equipment.js')return {url:moduleURL('export const equipmentCanAffect=(p,e)=>p!==e&&!e.protected;'),shortCircuit:true};
 if(c.parentURL?.includes('/bedrock/ColossusGear.js')&&s==='./SmithPreview.js')return {url:moduleURL('export const smithSanctuaryAnchor=()=>undefined;'),shortCircuit:true};
 return n(s,c);
}});
const listeners=new Map(),players=[],waits=[],intervals=[];
function events(prefix){return new Proxy({},{get:(o,k)=>({subscribe:fn=>listeners.set(prefix+k,fn)})});}
const world={beforeEvents:events('b'),afterEvents:events('a'),getAllPlayers:()=>players};
const system={currentTick:1,run:fn=>waits.push([system.currentTick+1,fn]),runTimeout:(fn,d)=>waits.push([system.currentTick+d,fn]),runInterval:fn=>intervals.push(fn)};
globalThis.colossusGearHarness={world,system};
const {Player}=await import('@minecraft/server');
const {registerColossusGear,registerColossusGearComponents}=await import('../src/bedrock/ColossusGear.js');
const {tickVenueCamera,recoverVenueCamera}=await import('../src/bedrock/VenueCamera.js');
let use;
registerColossusGearComponents({registerCustomComponent:(id,e)=>{assert.equal(id,C.component);use=e.onUse;}});
registerColossusGear({isCombatProtected:p=>!!p.protected,state:{settings:{exclusions:[]}}});
function tick(count=1){
 for(let i=0;i<count;i++){
  system.currentTick++;
  for(let n=0;n<waits.length;){const [t,fn]=waits[n];if(t>system.currentTick){n++;continue;}waits.splice(n,1);fn();}
  for(const fn of intervals)fn();
  for(const p of players)tickVenueCamera(p);
 }
}
function slotIds(prefix){return ['helmet','chestplate','leggings','boots'].map(n=>'warland_meteor:'+prefix+'_'+n);}
function arena(){
 players.length=0;waits.length=0;
 const mobs=[],particles=[];
 const d={id:'minecraft:overworld',heightRange:{min:-64,max:320},getEntities:q=>mobs.filter(e=>Math.hypot(e.location.x-q.location.x,e.location.y-q.location.y,e.location.z-q.location.z)<=q.maxDistance),playSound(){},spawnParticle:(id,p)=>particles.push([id,p]),getBlockFromRay:()=>undefined,
   getBlock(p){return {y:p.y,typeId:p.y<64?'minecraft:grass_block':'minecraft:air',isAir:p.y>=64,isLiquid:false,isWaterlogged:false,above(){return d.getBlock({...p,y:p.y+1});}};}};
 const entity=(id,x,z)=>({id,location:{x,y:64,z},dimension:d,isValid:true,health:100,hits:[],impulses:[],effects:new Map(),
   getComponent(k){return k==='minecraft:health'?{currentValue:this.health}:undefined;},hasComponent:()=>false,
   applyDamage(n){this.hits.push(n);this.health-=n;return true;},applyKnockback(h,y){this.impulses.push([h,y]);},
   getAABB(){return {center:{...this.location,y:this.location.y+.7},extent:{x:.3,y:.7,z:.3}};},
   getHeadLocation(){return {...this.location,y:65.4};},getEffect(k){return this.effects.get(k);},addEffect(k,d,o){this.effects.set(k,{duration:d,...o});},removeEffect(k){this.effects.delete(k);}
 });
 const p=Object.assign(new Player(),entity('usuario'+system.currentTick,0,0),{props:new Map(),armor:{},selectedSlotIndex:0,isSneaking:true,isFlying:false,
   getGameMode:()=>'survival',getRotation:()=>({y:0}),getViewDirection:()=>({x:0,y:0,z:1}),getVelocity:()=>({x:0,y:0,z:0}),
   startItemCooldown(key,ticks){this.gesture={key,ticks};},getDynamicProperty(k){return this.props.get(k);},setDynamicProperty(k,val){this.props.set(k,val);},playAnimation(){},
   onScreenDisplay:{setActionBar(){}},getComponent(k){if(k==='minecraft:equippable')return {getEquipment:s=>this.armor[s]};
    if(k==='minecraft:inventory')return {container:{getItem:()=>this.item,setItem:(s,i)=>{this.item=i;}}};
    if(k==='minecraft:health')return {currentValue:this.health,effectiveMax:20};}
 });p.views=[];p.camera={setCamera:id=>p.views.push(id),clear:()=>p.views.push('clear')};
 p.runCommand=()=>{p.views.push('clear');return {successCount:1};};players.push(p);mobs.push(p);
 const weapon=cfg=>{const wear={damage:0,maxDurability:cfg.maxDurability,unbreakable:false};
  p.item={typeId:cfg.id,getComponent:()=>wear};return wear;};
 const equip=s=>{for(const [i,slot] of ['helmet','chestplate','leggings','boots'].entries())p.armor[slot]={typeId:slotIds(s)[i]};};
 const mob=(id,x,z)=>{const e=entity(id,x,z);mobs.push(e);return e;};
 return {p,d,mob,particles,weapon,equip};
}
test('Los cuatro slots deben coincidir, armaduras parciales y mixtas no conceden bonos',()=>{
 assert.equal(completeSuit(slotIds('chitin')),'chitin');
 assert.equal(completeSuit(slotIds('geode')),'geode');
 const partial=slotIds('geode');partial[0]=slotIds('chitin')[0];assert.equal(completeSuit(partial),undefined);
 assert.equal(completeSuit(slotIds('chitin').slice(1)),undefined);
 assert.deepEqual(fistDecision(2,false,false),{finisher:false,damage:6,next:2});
 assert.equal(fistDecision(0,true,true).finisher,true);
 assert.deepEqual(resistedImpulse({x:.3,y:0,z:.4},{x:.9,y:.4,z:.8},{x:-1,y:64,z:0},{x:0,y:64,z:0}),{x:-.39000000000000007,y:0,z:-0});
 assert.notDeepEqual(trailColor('minecraft:sand'),trailColor('minecraft:stone'));
});
test('Martillo: 10 de desgaste y 12 s una sola vez, daño en contacto, excluye mascotas y protegidos',()=>{
 const {p,mob,weapon}=arena(),wear=weapon(C.hammer),a=mob('cerca',2,0),b=mob('lejos',6,0),pet=mob('mascota',1,0),protectedTarget=mob('santuario',1,2);
 pet.hasComponent=k=>k==='minecraft:is_tamed';protectedTarget.protected=true;
 use({source:p,itemStack:p.item});use({source:p,itemStack:p.item});assert.equal(wear.damage,10);
 tick(22);assert.deepEqual(a.hits,[]);tick();assert.deepEqual(a.hits,[5]);assert.ok(a.effects.has('slowness'));
 assert.deepEqual([...pet.hits,...b.hits,...protectedTarget.hits],[]);assert.ok(remainingCooldown(p.getDynamicProperty(C.hammer.key),Date.now())>11000);
});
test('Báculo: ocho mandíbulas escalonadas, una aplicación por blanco y el cambio de ranura interrumpe el resto',()=>{
 const {p,mob,weapon,particles}=arena(),wear=weapon(C.staff),a=mob('dos estaciones',0,1.55),b=mob('ultima',0,8),c=mob('a un lado',2.2,3);
 use({source:p,itemStack:p.item});tick(26);assert.deepEqual(a.hits,[]);
 tick(3);assert.deepEqual(a.hits,[6]);assert.equal(a.effects.get('weakness').duration,60);
 tick(15);assert.deepEqual(b.hits,[6]);assert.deepEqual(c.hits,[]);assert.equal(wear.damage,8);
 assert.equal(particles.filter(([id])=>id.endsWith('chitin_jaw')).length,8);
 const next=arena(),w=next.weapon(C.staff),enemy=next.mob('otro',0,1);
 use({source:next.p,itemStack:next.p.item});next.p.selectedSlotIndex++;tick(40);
 assert.deepEqual(enemy.hits,[]);assert.equal(w.damage,8);
});
test('Puños: solo cuentan golpes confirmados; el tercero aplica el cono una vez y separa daño principal',()=>{
 const {p,mob,equip}=arena();equip('geode');p.isSneaking=false;
 const a=mob('frente',0,2),b=mob('al lado',.55,2.5),rear=mob('detras',0,-1.5);
 const land=ok=>{
  const e={hurtEntity:a,damage:1,cancel:false,damageSource:{damagingEntity:p,cause:'attack'}};
  listeners.get('bentityHurt')(e);if(ok)listeners.get('aentityHurt')(e);tick();return e.damage;
 };
 assert.deepEqual([land(false),land(true),land(true),land(true),land(true)],[6,6,6,7,6]);
 assert.deepEqual(a.hits,[]);assert.deepEqual(b.hits,[7]);assert.deepEqual(rear.hits,[]);
 assert.equal(a.impulses.length,1);
});
test('Inmersión en tierra: bloquea uso y daño de combate, salir antes activa erupción y coste al emerger',()=>{
 const {p,mob,equip,particles}=arena();equip('chitin');const a=mob('cerca',0,1);
 listeners.get('aplayerButtonInput')({player:p,button:'jump',newButtonState:'pressed'});tick(5);
 assert.ok(particles.some(([id])=>id.endsWith('chitin_trail')));
 const hurt={hurtEntity:p,cancel:false,damage:3,damageSource:{cause:'projectile',damagingEntity:a}};listeners.get('bentityHurt')(hurt);assert.ok(hurt.cancel);
 const useEvent={source:p,cancel:false};listeners.get('bitemUse')(useEvent);assert.ok(useEvent.cancel);
 listeners.get('aplayerSwingStart')({player:p,swingSource:'attack'});tick();
 assert.deepEqual(a.hits,[6]);assert.equal(a.effects.get('blindness').duration,30);
 assert.ok(remainingCooldown(p.getDynamicProperty(C.chitin.key),Date.now())<=16000);
 tick(55);assert.deepEqual(a.hits,[6]);
 const fall={hurtEntity:p,cancel:false,damage:10,damageSource:{cause:'fall'}};listeners.get('bentityHurt')(fall);assert.equal(fall.damage,6.5);
});

test('La inmersión rechaza un objeto en uso o una losa sobre tierra y termina sin erupción al entrar en protección',()=>{
 const {p,d,mob,equip}=arena();equip('chitin');const a=mob('cerca',0,1);
 const jump=()=>listeners.get('aplayerButtonInput')({player:p,button:'jump',newButtonState:'pressed'});
 listeners.get('aitemStartUse')({source:p});jump();assert.equal(p.getDynamicProperty(C.chitin.key),undefined);
 listeners.get('aitemStopUse')({source:p});
 const read=d.getBlock;d.getBlock=pos=>pos.y===64?{y:64,typeId:'minecraft:oak_slab',isAir:false,isWaterlogged:false,isLiquid:false}:read(pos);
 p.location.y=64.5;jump();assert.equal(p.getDynamicProperty(C.chitin.key),undefined);
 p.location.y=64;d.getBlock=read;jump();assert.ok(p.getDynamicProperty(C.chitin.key));
 p.protected=true;
 const hurt={hurtEntity:p,cancel:false,damage:4,damageSource:{cause:'projectile',damagingEntity:a}};
 listeners.get('bentityHurt')(hurt);assert.equal(hurt.cancel,false);tick();
 assert.deepEqual(a.hits,[]);const use={source:p,cancel:false};listeners.get('bitemUse')(use);assert.equal(use.cancel,false);
});

test('Quitina alcanza el cuerpo en los bordes y distingue un camello silvestre de una montura o mascota',()=>{
 const {p,mob,weapon,equip,d}=arena();
 const wild=mob('camello silvestre',1.32,2.65),saddled=mob('con silla',.4,1.2),leashed=mob('atado',.4,1.3),named=mob('bautizado',0,1.6),ridden=mob('ocupado',0,2),owned=mob('domado',.1,1.5);
 const occluded=mob('tras pared',-.65,2.25),outside=mob('fuera',4,1.55);
 for(const camel of [wild,saddled,leashed,named,ridden,owned]){
  camel.typeId='minecraft:camel';camel.hasComponent=k=>k==='minecraft:is_tamed'||camel===saddled&&k==='minecraft:is_saddled';
 }
 named.nameTag='Caravana';
 for(const [e,k,v] of [[leashed,'minecraft:leashable',{isLeashed:true}],[ridden,'minecraft:rideable',{getRiders:()=>[p]}],[owned,'minecraft:tameable',{isTamed:true}]]){
  const get=e.getComponent.bind(e);e.getComponent=id=>id===k?v:get(id);
 }
 d.getBlockFromRay=(from,dir)=>dir.x<0?{}:undefined;
 weapon(C.staff);use({source:p,itemStack:p.item});assert.equal(p.gesture.ticks,57);tick(41);
 assert.deepEqual(wild.hits,[6]);p.item=undefined;equip('chitin');
 listeners.get('aplayerButtonInput')({player:p,button:'jump',newButtonState:'pressed'});tick(52);
 assert.deepEqual(wild.hits,[6,6]);
 for(const e of [saddled,leashed,named,ridden,owned,occluded,outside])assert.deepEqual(e.hits,[],e.id);
});

test('Vista trasera de Quitina durante la inmersión y su salida; respeta una toma reconciliada de otro propietario',()=>{
 const key='warland_venue:chitin_dive_camera',start=p=>listeners.get('aplayerButtonInput')({player:p,button:'jump',newButtonState:'pressed'});
 const {p,equip}=arena();
 start(p);assert.deepEqual(p.views,[]);
 equip('chitin');start(p);assert.deepEqual(p.views,['minecraft:third_person']);
 tick(C.chitin.duration+3);assert.equal(p.getDynamicProperty(key),true);
 tick(4);assert.deepEqual(p.views,['minecraft:third_person','clear','clear']);assert.equal(p.getDynamicProperty(key),undefined);
 const next=arena();next.equip('chitin');start(next.p);next.p.setDynamicProperty('warland_venue:camera_until',Date.now()+4500);
 next.p.armor.helmet=undefined;tick(2);assert.deepEqual(next.p.views,['minecraft:third_person']);assert.equal(next.p.getDynamicProperty(key),undefined);
 const reload=arena();reload.p.setDynamicProperty(key,true);recoverVenueCamera(reload.p);tick(4);
 assert.deepEqual(reload.p.views,['clear','clear']);
});

test('Quitina completa amortigua las quemaduras y las hogueras; lava y piezas mezcladas siguen la regla nativa',()=>{
 const {p,equip}=arena();equip('chitin');
 const received=cause=>{const event={hurtEntity:p,damage:4,cancel:false,damageSource:{cause}};listeners.get('bentityHurt')(event);return event.damage;};
 for(const cause of ['fire','fireTick','campfire','soulCampfire'])assert.equal(received(cause),2.6);
 assert.equal(received('lava'),4);assert.equal(received('projectile'),4);
 p.armor.helmet={typeId:'warland_meteor:geode_helmet'};assert.equal(received('fireTick'),4);
});

test('El puño mantiene la mitigación nativa y solo añade su bonificación a la parte de un puño normal',()=>{
 const {p,equip,mob}=arena();equip('geode');p.isSneaking=false;
 const victim=mob('adversario',0,2);
 for(const [incoming,expected] of [[.2,1.2],[.072,.432],[4,9]]){
  const event={damage:incoming,hurtEntity:victim,damageSource:{cause:'attack',damagingEntity:p}};
  listeners.get('bentityHurt')(event);
  assert.ok(Math.abs(event.damage-expected)<1e-6);
 }
});

test('Las defensas de duelo distinguen atacante, tipo de golpe y conjunto completo',()=>{
 const {p,equip,mob}=arena();
 const rival=Object.assign(new Player(),{id:'rival',location:{x:1,y:64,z:0},getComponent:()=>undefined});
 const skeleton=mob('esqueleto',0,2);
 const damage=(cause,attacker,owner)=>{
  const event={hurtEntity:p,damage:4,damageSource:{cause,damagingEntity:attacker,
   damagingProjectile:owner?{getComponent:()=>({owner})}:undefined}};
  listeners.get('bentityHurt')(event);return event.damage;
 };
 equip('geode');assert.equal(damage('attack',rival),3.4);assert.equal(damage('mace',rival),3.4);
 assert.equal(damage('magic',rival),4);assert.equal(damage('attack',skeleton),4);
 equip('chitin');assert.equal(damage('projectile',rival),3.2);assert.equal(damage('projectile',undefined,rival),3.2);
 assert.equal(damage('projectile',undefined,p),4);assert.equal(damage('projectile',skeleton),4);
 p.armor.boots=undefined;assert.equal(damage('projectile',rival),4);
});

test('Luz concede un efecto I de 300 ticks tras 1500 ticks seguidos con las cuatro piezas',()=>{
 const {p,equip}=arena();equip('astral_light');tick(5);
 delete p.armor.boots;tick(10);equip('astral_light');
 tick(1500);assert.equal(p.effects.size,0);tick(5);
 const [[id,effect]]=[...p.effects];assert.ok(C.astral.effects.includes(id));
 assert.equal(effect.duration,300);assert.equal(effect.amplifier,0);
});
test('Bonos astrales: media vida, luz local intermedia y conjunto incompleto',()=>{
 const {p,equip,d,mob}=arena(),a=mob('blanco',0,2);
 function hit(from,to){const e={damage:10,hurtEntity:to,damageSource:{cause:'attack',damagingEntity:from}};listeners.get('bentityHurt')(e);return e.damage;}
 equip('astral_light');p.health=10;assert.equal(hit(a,p),8.5);p.health=11;assert.equal(hit(a,p),10);
 equip('astral_dark');d.getLightLevel=()=>5;assert.equal(hit(p,a),12);p.health=10;assert.equal(hit(p,a),14);
 d.getLightLevel=()=>0;assert.equal(hit(p,a),15);const ranged={damage:10,hurtEntity:a,damageSource:{cause:'projectile',damagingProjectile:{getComponent:()=>({owner:p})}}};
 listeners.get('bentityHurt')(ranged);assert.equal(ranged.damage,13);
 delete p.armor.helmet;assert.equal(hit(p,a),10);
});
