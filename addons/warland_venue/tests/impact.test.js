import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {impactDamage,impactStrength,impulse,evacuationPads,IMPACT} from '../src/events/meteor/ImpactPlan.js';

// Dobles de inventario/cámara; aquí se ejecutan Impact y Occupants reales.
// No acredita muerte nativa, restauración de ítems ni colisión del cliente Bedrock.
const data=code=>'data:text/javascript,'+encodeURIComponent(code);
const engine=data(`
export const GameMode={Survival:'survival',Creative:'creative',Spectator:'spectator'};
export const EntityDamageCause={fallingBlock:'fallingBlock',entityExplosion:'entityExplosion',fall:'fall',fire:'fire',entityAttack:'entityAttack'};
export class Entity {
 constructor(id,typeId='minecraft:item',location={x:100,y:100,z:100}){
  Object.assign(this,{id,typeId,location:{...location},isValid:true,props:new Map(),teleports:[],size:1,canTeleport:true,health:undefined,riding:false});
 }
 getComponent(id){if(id==='minecraft:health'&&this.health!==undefined)return {currentValue:this.health};if(id==='minecraft:riding'&&this.riding)return {};if(id==='minecraft:rideable'&&this.riders)return {getRiders:()=>{if(this.ridersThrow)throw Error('pasajeros no disponibles');return this.riders;}};}
 getAABB(){return {center:this.location,extent:{x:this.size,y:1,z:this.size}};}
 tryTeleport(target,options){this.teleports.push({target,options});if(!this.canTeleport)return false;this.location={...target};return true;}
 getDynamicProperty(k){return this.props.get(k);} setDynamicProperty(k,v){this.props.set(k,v);}
 remove(){throw Error('No debe eliminar entidades durante evacuación');}
}
export class Player extends Entity {
 constructor(id,location){super(id,'minecraft:player',location);this.health=20;this.mode=GameMode.Survival;this.dimension={id:'minecraft:overworld'};this.messages=[];this.damage=[];this.pushes=[];this.isOnGround=false;this.inventoryRuns=0;this.cameraClears=0;}
 getGameMode(){return this.mode;} sendMessage(text){this.messages.push(text);}
 applyDamage(amount,options){this.damage.push({amount,options});this.onDamage?.(amount,options);if(this.damageThrows)throw Error('daño rechazado');return true;}
 applyKnockback(horizontal,vertical){if(this.pushThrows)throw Error('empuje rechazado');this.pushes.push({horizontal,vertical});}
}
export const system={currentTick:0,queue:[],run(fn){this.queue.push(fn);},flush(){while(this.queue.length)this.queue.shift()();}};
export const world={players:[],afterEvents:{playerSpawn:{subscribe(){}},playerLeave:{subscribe(){}}},sources:new Map(),getAllPlayers(){return this.players;},getEntity(id){return this.sources.get(id);}};
`);
const inventory=data(`export function withImpactInventory(p,callback){p.inventoryRuns++;if(p.inventoryBlocked)return {applied:false,reason:'cursor ocupado'};return {applied:callback()};}`);
const presentation=data('export function clearOwnedCamera(p){p.cameraClears++;}');
registerHooks({resolve(specifier,context,next){
 if(specifier==='@minecraft/server')return {url:engine,shortCircuit:true};
 if(context.parentURL?.endsWith('/src/bedrock/Impact.js')){
  const replacement={'./InventoryImpact.js':inventory,'./Presentation.js':presentation}[specifier];
  if(replacement)return {url:replacement,shortCircuit:true};
 }
 return next(specifier,context);
}});
const {Player,Entity,world,system,GameMode,EntityDamageCause}=await import('@minecraft/server');
const {applyImpact,ownImpactDamage,pushPlayer,protectImpactFall,tickImpactFalls}=await import('../src/bedrock/Impact.js');
const {clearConstruction,excavationSupportSafe}=await import('../src/bedrock/Occupants.js');
const center={x:100,y:100,z:100},FALL='warland_venue:impact_fall_started';
const event=()=>({id:'test-impact',center,dimension:'minecraft:overworld',visualId:'meteor-source',impactV3:true});
const damageEvent=(p,cause=EntityDamageCause.entityExplosion,source)=>({hurtEntity:p,damageSource:{cause,damagingEntity:source},cancel:false});
function setup(players){world.players=players;world.sources.clear();world.sources.set('meteor-source',{id:'meteor-source',isValid:true});system.queue.length=0;}
function portFor(entities,floor='minecraft:stone'){
 const port={reads:0,writes:0,queries:[],budget:{remaining:32,take(n=1){assert.ok(this.remaining>=n);this.remaining-=n;}},dimension(){return dimension;},
  read(){assert.ok(this.budget.remaining>0,'consulta fuera del presupuesto');this.budget.remaining--;this.reads++;return {type:floor,states:{}};},
  write(){this.writes++;throw Error('No debe escribir bloques durante evacuación');}};
 const dimension={heightRange:{min:-64,max:320},getEntities(options){
  port.queries.push(options);const {location:p,volume:v}=options;
  return entities.filter(e=>e.isValid&&!options.excludeTypes.includes(e.typeId)&&
   e.location.x>=p.x&&e.location.x<=p.x+v.x&&e.location.y>=p.y&&e.location.y<=p.y+v.y&&e.location.z>=p.z&&e.location.z<=p.z+v.z).slice(0,options.closest);
 },spawnEntity(){throw Error('No debe recrear entidades durante evacuación');}};
 return port;
}

test('Impacto: daño decrece con distancia, es letal cerca y cero fuera del radio',()=>{
 assert.equal(impactDamage(0),40);assert.equal(impactDamage(12),10);assert.equal(impactDamage(24),0);
 assert.ok(impactDamage(6)>20);assert.equal(impactDamage(100),0);assert.equal(impactDamage(NaN),0);
 for(let distance=1;distance<=24;distance++)assert.ok(impactDamage(distance)<impactDamage(distance-1));
 const v=impulse(center,center,impactStrength(0));assert.ok(Number.isFinite(v.horizontal.x)&&v.horizontal.x>0);assert.equal(v.horizontal.z,0);assert.ok(v.vertical>0);
 const west=impulse({...center,x:90},center,1);assert.ok(west.horizontal.x<0);assert.equal(west.horizontal.z,0);
 for(const p of evacuationPads(center))assert.ok(Math.abs(p.x-center.x)>10||Math.abs(p.z-center.z)>10);
});
test('Impacto: custodia rechazada, creativo, espectador y otro ámbito no reciben daño',()=>{
 const blocked=new Player('blocked'),creative=new Player('creative'),spectator=new Player('spectator'),far=new Player('far',{...center,x:125}),nether=new Player('nether'),deep=new Player('deep',{...center,y:89});
 blocked.inventoryBlocked=true;creative.mode=GameMode.Creative;spectator.mode=GameMode.Spectator;nether.dimension={id:'minecraft:nether'};
 setup([blocked,creative,spectator,far,nether,deep]);applyImpact(event(),false,false);
 for(const p of world.players)assert.equal(p.damage.length,0,p.id);
 assert.equal(blocked.inventoryRuns,1);assert.ok(blocked.messages.some(s=>s.includes('cursor ocupado')));
 assert.equal(creative.inventoryRuns,0);assert.equal(spectator.inventoryRuns,0);
});
test('Empuje sin TP: el jugador se mueve por física; objetos y mobs conservan identidad',()=>{
 const p=new Player('evac-player'),item=new Entity('evac-item'),mob=new Entity('evac-mob','minecraft:pig');
 const stack={type:'minecraft:shulker_box',amount:1,contents:[{name:'reserva',amount:12}]};item.stack=stack;mob.health=10;
 setup([p]);const e=event();applyImpact(e,true,false);assert.equal(p.pushes.length,1);
 const entities=[p,item,mob],port=portFor(entities);assert.equal(clearConstruction(e,port),false);
 assert.equal(p.teleports.length,0);assert.deepEqual(p.location,center);assert.equal(item.stack,stack);
 for(const ent of [item,mob]){assert.equal(ent.teleports.length,1);assert.deepEqual(ent.teleports[0].options,{checkForBlocks:true,keepVelocity:false});}
 assert.equal(port.writes,0);assert.equal(port.reads,9);
 p.location={...center,x:114}; // El doble simula la llegada tras el impulso; no atribuye física al motor.
 assert.equal(clearConstruction(e,port),true);assert.equal(p.pushes.length,1);
});
test('Empuje: ocupante inmóvil sigue recibiendo pulsos cada10 ticks, sin límite vitalicio ni TP',()=>{
 const p=new Player('immobile'),e={...event(),visualTick:0},port=portFor([p]);setup([p]);
 for(const tick of [70,70,71,79,80,90,100,110]){system.currentTick=tick;port.budget.remaining=32;assert.equal(clearConstruction(e,port,false),false);}
 assert.equal(p.pushes.length,5);assert.equal(p.teleports.length,0);assert.equal(port.writes,0);assert.equal(port.reads,0);
 assert.equal(p.damage.length,0,'Los pulsos no repiten daño');assert.ok(p.cameraClears>0);
 p.location={...center,x:114};system.currentTick=120;assert.equal(clearConstruction(e,port,false),true);assert.equal(p.pushes.length,5);
 const noPush=new Player('disabled-legacy');system.currentTick=1000;
 assert.equal(clearConstruction({...event(),impactV3:false,visualTick:0},portFor([noPush]),false),false);assert.equal(noPush.pushes.length,0);
 system.currentTick=0;
});
test('Evacuación: conserva vehículos con cualquier pasajero, incluidas monturas anidadas, sin TP indirecto',()=>{
 const player=new Player('rider'),pig=new Entity('pig-rider','minecraft:pig'),mount=new Entity('nested-mount','minecraft:horse');
 const boat=new Entity('boat','minecraft:boat'),cart=new Entity('cart','minecraft:minecart'),outer=new Entity('outer','minecraft:boat');
 player.riding=true;pig.riding=true;mount.riding=true;mount.riders=[player];
 boat.riders=[player];cart.riders=[pig];outer.riders=[mount];
 const cargo={items:[{type:'minecraft:diamond',amount:12}]};cart.inventory=cargo;
 const item=new Entity('loose-item'),mob=new Entity('loose-mob','minecraft:cow'),empty=new Entity('empty-boat','minecraft:boat');empty.riders=[];
 const unavailable=new Entity('unavailable','minecraft:boat');unavailable.riders=[];unavailable.ridersThrow=true;
 const port=portFor([boat,cart,outer,mount,item,mob,empty,unavailable]);setup([player]);
 assert.equal(clearConstruction(event(),port),false);
 for(const entity of [boat,cart,outer,mount,player,pig,unavailable]){assert.equal(entity.teleports.length,0,entity.id);assert.deepEqual(entity.location,center);assert.equal(entity.isValid,true);}
 for(const entity of [item,mob,empty])assert.equal(entity.teleports.length,1,entity.id);
 assert.equal(cart.inventory,cargo);assert.equal(cart.inventory.items[0].amount,12);
 assert.deepEqual(boat.riders,[player]);assert.deepEqual(cart.riders,[pig]);assert.deepEqual(outer.riders,[mount]);assert.deepEqual(mount.riders,[player]);
 assert.equal(port.writes,0);assert.equal(port.reads,9);
});
test('Empuje: varias consultas del mismo evento comparten tope8 por tick',()=>{
 const players=Array.from({length:10},(_,i)=>new Player(`pulse-${i}`)),e={...event(),visualTick:0};setup(players);
 const port=portFor(players);system.currentTick=70;
 for(let call=0;call<3;call++){port.budget.remaining=32;assert.equal(clearConstruction(e,port,false),false);}
 assert.equal(players.reduce((n,p)=>n+p.pushes.length,0),IMPACT.evacuatePerTick);
 system.currentTick=71;port.budget.remaining=32;assert.equal(clearConstruction(e,port,false),false);
 assert.equal(players.reduce((n,p)=>n+p.pushes.length,0),10);
 assert.ok(players.every(p=>p.pushes.length===1&&p.teleports.length===0&&p.damage.length===0));system.currentTick=0;
});
test('Despeje: apoyo inseguro solo impulsa al jugador exacto y conserva el bloque hasta que salga',()=>{
 const p={x:100,y:99,z:100},on=new Player('support',{x:100.5,y:101,z:100.5}),near=new Player('near',{x:103.5,y:101,z:100.5});
 on.size=.3;near.size=.3;setup([on,near]);system.currentTick=5;
 const e={...event(),phase:'falling',fluidHandoff:true,terrainPolicy:'body_on_surface',cells:[]},port=portFor([on,near],'minecraft:lava');
 assert.equal(excavationSupportSafe(e,port,p,{type:'minecraft:air',states:{}},true),false);
 assert.equal(on.pushes.length,1);assert.equal(near.pushes.length,0);assert.ok(on.cameraClears>0);
 assert.equal(on.damage.length,0);assert.equal(on.inventoryRuns,0);assert.equal(on.teleports.length,0);assert.equal(port.writes,0);
 for(const tick of [5,14,15]){system.currentTick=tick;port.budget.remaining=32;assert.equal(excavationSupportSafe(e,port,p,{type:'minecraft:air',states:{}},true),false);}
 assert.equal(on.pushes.length,2);assert.equal(port.writes,0);
 on.location={...on.location,x:110};port.budget.remaining=32;
 assert.equal(excavationSupportSafe(e,port,p,{type:'minecraft:air',states:{}},true),true);assert.equal(on.pushes.length,2);
 system.currentTick=0;
});
test('Despeje: apoyo seguro, falta de presupuesto, saturación y limpieza no anticipan empuje',()=>{
 const p={x:100,y:99,z:100},on=new Player('uncertain',{x:100.5,y:101,z:100.5});on.size=.3;setup([on]);
 const e={...event(),phase:'falling',fluidHandoff:true,terrainPolicy:'body_on_surface',cells:[]},air={type:'minecraft:air',states:{}};
 const safe=portFor([on]);assert.equal(excavationSupportSafe(e,safe,p,air,true),true);
 const short=portFor([on],'minecraft:lava');short.budget.remaining=8;assert.equal(excavationSupportSafe(e,short,p,air,true),undefined);
 const saturated=portFor(Array.from({length:IMPACT.queryLimit},()=>on),'minecraft:lava');assert.equal(excavationSupportSafe(e,saturated,p,air,true),false);
 const old=portFor([on],'minecraft:lava');assert.equal(excavationSupportSafe(e,old,p,air),false);
 assert.equal(on.pushes.length,0);assert.equal(on.damage.length,0);assert.equal(on.inventoryRuns,0);
});
test('Evacuación: límite por tick y consulta saturada nunca se interpretan como zona vacía',()=>{
 const all=Array.from({length:10},(_,i)=>new Entity('item'+i));const port=portFor(all),e=event();
 assert.equal(clearConstruction(e,port),false);assert.equal(all.filter(p=>p.teleports.length).length,IMPACT.evacuatePerTick);assert.equal(port.writes,0);
 port.budget.remaining=32;assert.equal(clearConstruction(e,port),true);assert.equal(all.filter(p=>p.teleports.length).length,10);
 const dead=Array.from({length:IMPACT.queryLimit},(_,i)=>{const p=new Entity('dead'+i,'minecraft:pig');p.health=0;return p;});
 const hidden=new Entity('beyond-query'),saturated=portFor([...dead,hidden]);
 assert.equal(clearConstruction(event(),saturated),false);assert.equal(hidden.teleports.length,0);assert.equal(saturated.reads,0);assert.equal(saturated.writes,0);
 assert.equal(saturated.queries[0].closest,IMPACT.queryLimit);
 assert.ok(saturated.queries[0].excludeTypes.includes('warland_meteor:falling_meteor_v2'));
});
test('Evacuación: destino bloqueado, sin soporte o entidad grande conserva cuerpos y espera',()=>{
 const blocked=new Entity('blocked');blocked.canTeleport=false;const p1=portFor([blocked]);assert.equal(clearConstruction(event(),p1),false);assert.deepEqual(blocked.location,center);assert.equal(p1.writes,0);
 const item=new Entity('no-ground'),p2=portFor([item],'minecraft:air');assert.equal(clearConstruction(event(),p2),false);assert.equal(item.teleports.length,0);assert.ok(p2.reads<=32);assert.equal(p2.writes,0);
 const large=new Entity('large');large.size=2;const p3=portFor([large]);assert.equal(clearConstruction(event(),p3),false);assert.equal(large.teleports.length,0);assert.equal(p3.writes,0);
});
test('Guardia de empuje: solo cancela caída y se retira tras daño o aterrizaje; no borra un empuje nuevo',()=>{
 const p=new Player('fall-guard');setup([p]);const now=Date.now;let clock=1000;Date.now=()=>clock;
 try{
  pushPlayer(p,event(),.5);assert.equal(p.getDynamicProperty(FALL),1000);
  const fire=damageEvent(p,EntityDamageCause.fire),attack=damageEvent(p,EntityDamageCause.entityAttack);protectImpactFall(fire);protectImpactFall(attack);assert.equal(fire.cancel,false);assert.equal(attack.cancel,false);
  const fall=damageEvent(p,EntityDamageCause.fall);protectImpactFall(fall);assert.equal(fall.cancel,true);system.flush();assert.equal(p.getDynamicProperty(FALL),undefined);
  pushPlayer(p,event(),.5);const previous=damageEvent(p,EntityDamageCause.fall);protectImpactFall(previous);clock=1100;pushPlayer(p,event(),.5);system.flush();assert.equal(p.getDynamicProperty(FALL),1100);
  clock=1900;p.isOnGround=false;tickImpactFalls();assert.equal(p.getDynamicProperty(FALL),1100);
  p.isOnGround=true;tickImpactFalls();assert.equal(p.getDynamicProperty(FALL),undefined);
  const later=damageEvent(p,EntityDamageCause.fall);protectImpactFall(later);assert.equal(later.cancel,false);
  p.setDynamicProperty(FALL,800);p.pushThrows=true;assert.throws(()=>pushPlayer(p,event(),.5));assert.equal(p.getDynamicProperty(FALL),800);
 }finally{Date.now=now;world.players=[];system.queue.length=0;}
});

test('Ocupantes acuáticos: misma entidad y mismo líquido, con presupuesto compartido',()=>{
 const item=new Entity('wet-item','minecraft:item'),airMob=new Entity('dry-mob','minecraft:cow');airMob.health=10;
 const e={...event(),adaptiveTerrain:true,terrainEnvironment:'water',fluidSurfaceY:101};
 const port=portFor([item,airMob]);port.read=function(_d,p){assert.ok(this.budget.remaining>0);this.budget.remaining--;this.reads++;return {type:p.x===100&&p.z===100?'minecraft:air':p.y===100?'minecraft:water':'minecraft:air',states:{}};};
 // Ambos parten del aire: no se meten al agua para despejar el evento.
 assert.equal(clearConstruction(e,port),false);assert.equal(item.teleports.length,0);assert.equal(airMob.teleports.length,0);assert.ok(port.reads<=32);
 const wet=portFor([item]);wet.read=function(_d,p){assert.ok(this.budget.remaining>0);this.budget.remaining--;this.reads++;return {type:p.y===100?'minecraft:water':'minecraft:air',states:{}};};
 assert.equal(clearConstruction(e,wet),true);assert.equal(item.teleports.length,1);assert.equal(item.id,'wet-item');assert.ok(wet.reads<=32);assert.equal(wet.writes,0);
});
test('Ocupantes acuáticos: destino de lava nunca se acepta para un objeto procedente del agua',()=>{
 const item=new Entity('water-origin'),e={...event(),adaptiveTerrain:true,terrainEnvironment:'lava',fluidSurfaceY:110},port=portFor([item]);
 port.read=function(_d,p){assert.ok(this.budget.remaining>0);this.budget.remaining--;this.reads++;return {type:p.x===100?'minecraft:water':'minecraft:lava',states:{}};};
 assert.equal(clearConstruction(e,port),false);assert.equal(item.teleports.length,0);assert.ok(port.reads<=32);
});
