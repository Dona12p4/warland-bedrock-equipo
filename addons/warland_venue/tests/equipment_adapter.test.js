import test,{mock} from 'node:test';
let wallTime=Date.now();
mock.method(Date,'now',()=>wallTime);
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
const url=code=>'data:text/javascript,'+encodeURIComponent(code);
const engine=url(`
const signal=()=>({listeners:[],subscribe(fn){this.listeners.push(fn);},emit(e){for(const f of this.listeners)f(e);}});
export const system={currentTick:100,queue:[],timers:[],delayed:[],run(fn){this.queue.push(fn);},runTimeout(fn,ticks){this.delayed.push({fn,due:this.currentTick+ticks});},runInterval(fn){this.timers.push(fn);}};
export const world={gameRules:{pvp:true},beforeEvents:{itemUse:signal(),entityHurt:signal()},afterEvents:{playerSpawn:signal(),itemStopUse:signal(),entityHurt:signal(),playerLeave:signal(),entityDie:signal(),playerSwingStart:signal()},players:[],getAllPlayers(){return this.players;}};
export const GameMode={Creative:'Creative',Survival:'Survival',Spectator:'Spectator'};
export const EntityDamageCause={entityAttack:'entityAttack',override:'override'};
export const EntitySwingSource={Attack:'Attack',None:'None',Mine:'Mine',UseItem:'UseItem',Interact:'Interact',Build:'Build',DropItem:'DropItem',ThrowItem:'ThrowItem',Event:'Event'};
export class MolangVariableMap{values={};setVector3(k,v){this.values[k]=v;}}
export const dimension={id:'overworld',entities:[],blocked:false,particles:[],fxThrows:false,getEntities(){return this.entities;},getBlockFromRay(_from,direction){return this.blocked||(this.blockedRight&&direction.x>0)?{}:undefined;},spawnParticle(id,at,vars){if(this.fxThrows)throw Error('fx failed');this.particles.push({id,at,vars:vars.values});}};
export class Entity {
 isValid=true;typeId='minecraft:zombie';dimension=dimension;location={x:0,y:0,z:2};effects=[];hits=[];tags=[];tamed=false;
 constructor(id){this.id=id;}
 getComponent(id){if(id==='minecraft:tameable')return{isTamed:this.tamed};}
 getEffect(id){return this.effects.find(e=>e.id===id);}
 hasComponent(){return false;}hasTag(tag){return this.tags.includes(tag);}
 getHeadLocation(){return{...this.location,y:1.5};}
 applyKnockback(force,lift){this.push={force,lift};}
 addEffect(id,ticks,options){if(this.effectThrows)throw Error('unloaded');if(this.immune)return undefined;this.effects.push({id,ticks,options});return {typeId:id};}
 applyDamage(damage,damageSource){const event={hurtEntity:this,damage,damageSource,cancel:false};world.beforeEvents.entityHurt.emit(event);if(event.cancel||this.rejectDamage)return false;
 if(this.health){if(this.damageThrows)throw Error('native damage failed');this.health.setCurrentValue(this.health.currentValue-damage);}
 this.hits.push(damage);this.damageSources??=[];this.damageSources.push(damageSource);world.afterEvents.entityHurt.emit(event);return true;}
}
export function item(typeId){const props=new Map();return{typeId,damage:{damage:0,maxDurability:2030,unbreakable:false},getComponent(id){if(id==='minecraft:durability')return this.damage;if(id==='minecraft:cooldown')return {cooldownTicks:14,startCooldown:p=>{if(p.nativeCooldownThrows)throw Error('native cooldown');(p.nativeCooldowns??=[]).push({tick:system.currentTick,ticks:14});}};},getDynamicProperty:k=>props.get(k),setDynamicProperty:(k,v)=>props.set(k,v)};}
export class Player extends Entity {
 typeId='minecraft:player';selectedSlotIndex=0;isSneaking=true;location={x:0,y:0,z:0};props=new Map();messages=[];health={currentValue:20,setCurrentValue(v){this.currentValue=v;}};bar=[];
 constructor(id){super(id);this.onScreenDisplay={setActionBar:t=>this.bar.push(t)};this.container={getItem:()=>this.item,setItem:(_,item)=>{if(this.writeFails)throw Error('write');this.item=item;}};}
 getComponent(id){if(id==='minecraft:inventory')return{container:this.container};if(id==='minecraft:health')return this.health;return super.getComponent(id);}
 getDynamicProperty(k){return this.props.get(k);}setDynamicProperty(k,v){this.props.set(k,v);}
 getGameMode(){return this.mode??'Survival';}
 getViewDirection(){return this.view??{x:0,y:0,z:1};}sendMessage(t){this.messages.push(t);}
 playSound(id){if(this.reactionThrows)throw Error('sound');(this.sounds??=[]).push(id);}
 playAnimation(id,options){if(this.reactionThrows)throw Error('animation');(this.animations??=[]).push({id,options});}
 runCommand(command){if(this.reactionThrows)throw Error('command');(this.commands??=[]).push(command);}
}
`);
registerHooks({resolve(specifier,context,next){
 if(specifier==='@minecraft/server')return{url:engine,shortCircuit:true};
 if(context.parentURL?.endsWith('/src/bedrock/Equipment.js')&&specifier==='./Presentation.js')return{url:url('export const isCameraActive=p=>!!p.camera;'),shortCircuit:true};
 return next(specifier,context);
}});
const {Player,Entity,world,system,dimension,item}=await import('@minecraft/server');
const {registerEquipment,equipmentCanAffect}=await import('../src/bedrock/Equipment.js');
registerEquipment((_p,target)=>!!target.protected);
const spear='warland_meteor:astral_spear',scythe='warland_meteor:void_scythe';
function setup(type=spear){wallTime+=1000;world.players=[];dimension.entities=[];dimension.blocked=false;dimension.blockedRight=false;dimension.particles=[];dimension.fxThrows=false;system.queue=[];system.delayed=[];system.currentTick+=10;const p=new Player('p'+system.currentTick);p.item=item(type);return p;}
function use(p){const e={source:p,itemStack:p.item,cancel:false};world.beforeEvents.itemUse.emit(e);for(const f of system.queue.splice(0))f();return e;}
function advance(ticks){for(let i=0;i<ticks;i++){system.currentTick++;wallTime+=50;const due=system.delayed.filter(x=>x.due<=system.currentTick);system.delayed=system.delayed.filter(x=>x.due>system.currentTick);for(const {fn} of due)fn();for(const f of system.queue.splice(0))f();if(system.currentTick%5===0)for(const f of system.timers)f();}}
function charged(p){const event=use(p);advance(16);return event;}
function swing(p,source='Attack',heldItemStack=p.item){world.afterEvents.playerSwingStart.emit({player:p,swingSource:source,heldItemStack});}
test('Ataque general: aire/None/bloque inician nativo y reserva, daño próximo se rechaza y spam no extiende',()=>{
 for(const source of ['None','Mine']){
  const p=setup(scythe),target=new Entity('air-'+source);swing(p,source);
  assert.equal(p.nativeCooldowns.length,1);assert.deepEqual(p.nativeCooldowns[0],{tick:system.currentTick,ticks:14});
  for(let i=1;i<14;i++){
   advance(1);swing(p,source);assert.equal(target.applyDamage(8,{cause:'entityAttack',damagingEntity:p}),false);
  }
  assert.equal(p.nativeCooldowns.length,1);assert.deepEqual(target.hits,[]);
  advance(1);swing(p,source);assert.equal(target.applyDamage(8,{cause:'entityAttack',damagingEntity:p}),true);
  assert.equal(p.nativeCooldowns.length,2,'swing y daño comparten un inicio');
 }
});
test('Ataque general: conserva primer impacto en ambos órdenes y los secundarios',()=>{
 for(const swingFirst of [true,false]){
  const p=setup(scythe),main=new Entity('swing-main'),other=new Entity('swing-other');dimension.entities=[other];
  if(swingFirst)swing(p);
  assert.equal(main.applyDamage(8,{cause:'entityAttack',damagingEntity:p}),true);
  if(!swingFirst)swing(p);
  assert.deepEqual(main.hits,[8]);assert.deepEqual(other.hits,[5.5]);assert.equal(p.nativeCooldowns.length,1);
  swing(p);assert.equal(main.applyDamage(8,{cause:'entityAttack',damagingEntity:p}),false);assert.equal(p.nativeCooldowns.length,1);
 }
});
test('Barrido: conserva el orden por distancia y no descarta otro blanco si falla el primero',()=>{
 const p=setup(scythe),main=new Entity('primary');
 const closest=new Entity('closest'),next=new Entity('next'),far=new Entity('far');
 const reads=new Map();
 for(const [e,z] of [[closest,1],[next,1.5],[far,2]]){
  const at={x:0,y:0,z};
  Object.defineProperty(e,'location',{get(){reads.set(e.id,(reads.get(e.id)??0)+1);return at;}});
  e.getHeadLocation=()=>({...at,y:1.5});
 }
 closest.applyDamage=()=>{throw Error('Target unloaded');};
 dimension.entities=[far,next,closest];
 assert.equal(main.applyDamage(8,{cause:'entityAttack',damagingEntity:p}),true);
 assert.deepEqual(next.hits,[5.5]);assert.deepEqual(far.hits,[]);
 assert.deepEqual([...reads.entries()],[['far',1],['next',2],['closest',1]]); // El impacto acertado también posiciona su partícula.
});
test('Ataque general: uso/interacción/soltar/construir/efecto no son ataques; lanza y mano vacía intactas',()=>{
 for(const source of ['UseItem','Interact','DropItem','Build','ThrowItem','Event']){
  const p=setup(scythe);swing(p,source);assert.equal(p.nativeCooldowns,undefined);
  use(p);advance(16);assert.equal(p.health.currentValue,16,'Marchitamiento sigue activándose');
 }
 for(const type of [spear,'minecraft:netherite_sword']){const p=setup(type);swing(p);assert.equal(p.nativeCooldowns,undefined);}
 const p=setup(scythe);swing(p,'Attack',null);assert.equal(p.nativeCooldowns,undefined);
});
test('Ataque al aire: cambiar de slot/copia o salir no evita la reserva; fallo nativo no permite daño',()=>{
 const p=setup(scythe);p.nativeCooldownThrows=true;swing(p);advance(1);
 p.item=item(scythe);p.selectedSlotIndex++;const target=new Entity('air-swap');
 assert.equal(target.applyDamage(8,{cause:'entityAttack',damagingEntity:p}),false);
 world.afterEvents.playerLeave.emit({playerId:p.id});const q=new Player(p.id);q.item=item(scythe);swing(q);
 assert.equal(target.applyDamage(8,{cause:'entityAttack',damagingEntity:q}),false);
 advance(13);swing(q);assert.equal(target.applyDamage(8,{cause:'entityAttack',damagingEntity:q}),true);
});
test('UX: cada segundo de recarga aparece en actionbar incluso durante resultados, drenaje y carga',()=>{
 for(const [type,seconds,label] of [[spear,12,'Pulso Gravitatorio'],[scythe,14,'Corte de Marchitamiento']]){
  const p=setup(type);world.players=[p];use(p);
  assert.ok(p.bar.at(-1).includes(`[${label}: ${seconds}s]`),'reloj desde la activación');
  advance(seconds*20+5);
  const values=p.bar.flatMap(text=>[...text.matchAll(new RegExp(`\\[${label}: (\\d+)s\\]`,'g'))].map(m=>Number(m[1])));
  assert.deepEqual([...new Set(values)],Array.from({length:seconds},(_,i)=>seconds-i));
  assert.match(p.bar.at(-1),/listo:/);assert.deepEqual(p.messages,[]);
  assert.ok(p.bar.length<seconds+15,'sin reenvío por tick');
  const notices=p.bar.length,readySounds=p.sounds.filter(x=>x==='random.orb').length;
  advance(40);assert.equal(p.bar.length,notices+2,'renovar texto evita que se desvanezca');assert.equal(p.sounds.filter(x=>x==='random.orb').length,readySounds);
 }
});
test('UX: reintentar durante la recarga no manda tiempo al chat, no cobra ni reinicia el contador',()=>{
 for(const type of [spear,scythe]){
  const p=setup(type);world.players=[p];use(p);advance(20);
  const saved=[...p.props.entries()];
  for(let n=0;n<5;n++){world.afterEvents.itemStopUse.emit({source:p});use(p);advance(10);}
  assert.deepEqual([...p.props.entries()],saved);assert.deepEqual(p.messages,[]);
  assert.equal(type===spear?p.item.damage.damage:20-p.health.currentValue,type===spear?12:4);
  assert.match(p.bar.at(-1),/\d+s\]/);
 }
});
test('UX: reloj persistente al cambiar de arma y reconectar; cede a cámara, no a etiquetas de equipo',()=>{
 const p=setup();world.players=[p];use(p);advance(20);
 p.item=item(scythe);advance(5);assert.match(p.bar.at(-1),/Corte listo/);
 p.item=item(spear);advance(5);assert.match(p.bar.at(-1),/Pulso Gravitatorio: 11s/);
 world.afterEvents.playerLeave.emit({playerId:p.id});
 const q=new Player(p.id);q.props=new Map(p.props);q.item=p.item;world.players=[q];advance(20);
 assert.match(q.bar.at(-1),/Pulso Gravitatorio: 10s/);
 q.camera=true;const before=q.bar.length;advance(20);world.afterEvents.itemStopUse.emit({source:q});use(q);
 assert.equal(q.bar.length,before);
 q.camera=false;q.tags=['warland_blue'];advance(20);assert.match(q.bar.at(-1),/Pulso Gravitatorio: 8s/);
 assert.deepEqual(q.tags,['warland_blue'],'no altera pertenencia a Sports');
});
test('Adaptador: uso normal de lanza no se cancela; agachado cobra una vez y respeta pared/protección general/cupo',()=>{
 const p=setup();p.isSneaking=false;assert.equal(use(p).cancel,false);assert.equal(p.item.damage.damage,0);
 p.isSneaking=true;const mobs=Array.from({length:12},(_,i)=>new Entity('mob'+i));mobs[0].protected=true;dimension.entities=mobs;
 assert.equal(use(p).cancel,true);assert.equal(p.item.damage.damage,12);
 assert.equal(mobs.filter(e=>e.push).length,8);assert.equal(mobs[0].push,undefined);
 use(p);assert.equal(p.item.damage.damage,12);
 const q=setup();dimension.entities=[new Entity('wall')];dimension.blocked=true;use(q);assert.equal(dimension.entities[0].push,undefined);
});
test('Adaptador: cancelación ajena, cámara y coste insuficiente no cobran',()=>{
 const p=setup();world.beforeEvents.itemUse.emit({source:p,itemStack:p.item,cancel:true});assert.equal(system.queue.length,0);
 p.camera=true;use(p);assert.equal(p.item.damage.damage,0);
 const q=setup();q.item.damage.damage=2018;use(q);assert.equal(q.props.size,0);assert.equal(q.item.damage.damage,2018);
});
test('Adaptador: cambiar copia/reconectar no salta recarga; fallo de cargo no produce pulso',()=>{
 const p=setup();use(p);p.item=item(spear);system.currentTick+=20;use(p);assert.equal(p.item.damage.damage,0);
 world.afterEvents.playerLeave.emit({playerId:p.id});system.currentTick+=20;use(p);assert.equal(p.item.damage.damage,0);
 const q=setup();q.writeFails=true;const target=new Entity('protected_by_failure');dimension.entities=[target];use(q);assert.equal(target.push,undefined);assert.equal(q.props.size,1);
});
test('Adaptador: no cancela ataque nativo a animales, mascotas o jugadores',()=>{
 const p=setup(),pet=new Entity('pet');pet.tamed=true;
 for(const target of [pet,new Player('other'),Object.assign(new Entity('cow'),{typeId:'minecraft:cow'})]){
  assert.equal(equipmentCanAffect(p,target),true);
  for(const cause of ['entityAttack','charging']){
   advance(14);const e={damage:8,damageSource:{damagingEntity:p,cause},hurtEntity:target,cancel:false};world.beforeEvents.entityHurt.emit(e);assert.equal(e.cancel,false);
  }
 }
 assert.equal(world.beforeEvents.entityHurt.listeners.length,1,'Solo guard de cadencia, sin filtros por especie');
 const e={damageSource:{damagingEntity:p,cause:'entityAttack'},hurtEntity:pet,cancel:true};world.beforeEvents.entityHurt.emit(e);assert.equal(e.cancel,true);
});
test('Activas: respetan PvP del mundo, invulnerabilidad y protección general sin lista de mobs',()=>{
 const p=setup(),target=new Player('target');assert.equal(equipmentCanAffect(p,target),true);
 world.gameRules.pvp=false;assert.equal(equipmentCanAffect(p,target),false);world.gameRules.pvp=true;
 for(const mode of ['Creative','Spectator']){target.mode=mode;assert.equal(equipmentCanAffect(p,target),false);}
 target.mode='Survival';target.protected=true;assert.equal(equipmentCanAffect(p,target),false);
});
test('Adaptador: sacrificio4HP, Wither solo principal, dos secundarios y sin recursión',()=>{
 const p=setup(scythe);assert.equal(charged(p).cancel,false);assert.equal(p.health.currentValue,16);
 const main=new Entity('main'),others=[new Entity('a'),new Entity('b'),new Entity('c')];dimension.entities=[main,...others];
 world.afterEvents.entityHurt.emit({hurtEntity:main,damage:8,damageSource:{damagingEntity:p,cause:'entityAttack'}});
 assert.deepEqual(main.effects,[{id:'wither',ticks:60,options:{amplifier:1,showParticles:true}}]);
 assert.equal(main.hits.length,0);assert.equal(others.reduce((n,e)=>n+e.hits.length,0),2);
 assert.ok(others.every(e=>e.effects.length===0));assert.ok(others.every(e=>e.hits.every(d=>d===5.5)));
});
test('Adaptador: Wither fallido no suprime barrido y salud4 impide activar',()=>{
 const p=setup(scythe);p.health.currentValue=4;use(p);assert.equal(p.props.size,0);assert.equal(p.health.currentValue,4);
 const q=setup(scythe);charged(q);const main=new Entity('main');main.effectThrows=true;const other=new Entity('a');dimension.entities=[other];
 world.afterEvents.entityHurt.emit({hurtEntity:main,damage:8,damageSource:{damagingEntity:q,cause:'entityAttack'}});assert.deepEqual(other.hits,[5.5]);
});

const fx=id=>dimension.particles.filter(p=>p.id==='warland_venue:'+id);
test('Cadencia real del adaptador: golpe válido, dos secundarios, spam sin daño/barrido y próximo golpe en14ticks',()=>{
 const p=setup(scythe),main=new Entity('cadence-main'),a=new Entity('cadence-a'),b=new Entity('cadence-b');
 dimension.entities=[a,b];
 const hit=target=>target.applyDamage(8,{cause:'entityAttack',damagingEntity:p});
 assert.equal(hit(main),true);assert.deepEqual(main.hits,[8]);assert.deepEqual(a.hits,[5.5]);assert.deepEqual(b.hits,[5.5]);
 assert.equal(p.nativeCooldowns.length,1);
 assert.equal(hit(a),false,'un secundario previo no permite otro principal en el mismo tick');
 for(let tick=0;tick<14;tick++){
  assert.equal(hit(main),false);assert.equal(hit(a),false);advance(1);
 }
 assert.deepEqual(main.hits,[8]);assert.deepEqual(a.hits,[5.5]);assert.equal(p.nativeCooldowns.length,1);
 assert.equal(hit(main),true);assert.deepEqual(main.hits,[8,8]);assert.deepEqual(a.hits,[5.5,5.5]);assert.deepEqual(b.hits,[5.5,5.5]);
 assert.equal(p.nativeCooldowns.length,2);
});
test('Cadencia: otra copia, objetivo, ranura o reconexión inmediata no saltan espera; otros jugadores/armas libres',()=>{
 const p=setup(scythe),target=new Entity('cadence-swap');
 const hit=actor=>target.applyDamage(8,{cause:'entityAttack',damagingEntity:actor});
 assert.equal(hit(p),true);p.item=item(scythe);p.selectedSlotIndex=1;assert.equal(hit(p),false);
 world.afterEvents.playerLeave.emit({playerId:p.id});const q=new Player(p.id);q.item=item(scythe);assert.equal(hit(q),false);
 const other=new Player('cadence-other-'+system.currentTick);other.item=item(scythe);assert.equal(hit(other),true);
 p.item=item(spear);assert.equal(hit(p),true);p.item=item('minecraft:netherite_sword');assert.equal(hit(p),true);
 advance(14);assert.equal(hit(q),true);
});
test('Cadencia: daño cancelado ajeno no reserva; fallo de cooldown nativo no desactiva guard; Wither conserva golpe imbuido',()=>{
 const p=setup(scythe),main=new Entity('cadence-imbued');charged(p);
 const event={hurtEntity:main,damage:8,damageSource:{cause:'entityAttack',damagingEntity:p},cancel:true};
 world.beforeEvents.entityHurt.emit(event);assert.equal(event.cancel,true);
 p.nativeCooldownThrows=true;
 assert.equal(main.applyDamage(8,event.damageSource),true);assert.equal(main.effects[0].id,'wither');
 assert.equal(main.applyDamage(8,event.damageSource),false);
 assert.equal(p.health.currentValue,16);assert.ok(p.props.has('warland_venue:cd_void_cut'));
 advance(14);assert.equal(main.applyDamage(8,event.damageSource),true,'la recarga14s no bloquea ataques normales');
 assert.equal(main.effects.length,1,'no repite Wither');
});
test('HUD: etiqueta azul/roja nunca oculta el contador; cambia de arma Sports sin nuevas escrituras',()=>{
 for(const tag of ['warland_blue','warland_red']){
  const p=setup();p.tags=[tag];world.players=[p];use(p);advance(25);
  assert.ok(p.bar.some(s=>s.includes('Pulso Gravitatorio: 12s')));assert.ok(p.bar.some(s=>s.includes('Pulso Gravitatorio: 11s')));
  p.item=item('warland:soccer_ball');const n=p.bar.length;advance(30);assert.equal(p.bar.length,n);
  assert.deepEqual(p.tags,[tag]);
 }
});
test('Presentación: pulso apunta hacia delante y solo confirma objetivos realmente afectados',()=>{
 const p=setup(),good=new Entity('good'),immune=new Entity('immune'),protectedMob=new Entity('protected');
 immune.immune=true;protectedMob.protected=true;dimension.entities=[good,immune,protectedMob];use(p);
 assert.equal(fx('astral_pulse').length,1);assert.deepEqual(fx('astral_pulse')[0].vars['variable.venue_forward'],{x:0,y:0,z:1});
 assert.equal(fx('astral_lift').length,1);assert.equal(p.item.damage.damage,12);
 const q=setup();q.item.damage.damage=2025;use(q);assert.equal(dimension.particles.length,0,'sin cargo no hay lanzamiento');
});
test('Presentación: carga, señal sostenida y Wither distinguidos sin cambiar daño ni repetir consumo',()=>{
 const p=setup(scythe);charged(p);assert.equal(fx('void_cut').length,1);
 world.players=[p];for(let i=0;i<2;i++)for(const f of system.timers)f();assert.equal(fx('void_ready').length,1);
 const main=new Entity('main');world.afterEvents.entityHurt.emit({hurtEntity:main,damage:8,damageSource:{damagingEntity:p,cause:'entityAttack'}});
 assert.equal(fx('void_wither_hit').length,1);const previous=fx('void_ready').length;
 for(let i=0;i<2;i++)for(const f of system.timers)f();assert.equal(fx('void_ready').length,previous,'consumido deja de emitir');
 assert.equal(p.health.currentValue,16);assert.equal(main.hits.length,0,'sin daño principal extra');world.players=[];
});
test('Presentación: efecto fallido/inmune no muestra confirmación; partículas rotas no alteran combate',()=>{
 const p=setup(scythe);charged(p);const immune=new Entity('immune');immune.immune=true;
 world.afterEvents.entityHurt.emit({hurtEntity:immune,damage:8,damageSource:{damagingEntity:p,cause:'entityAttack'}});assert.equal(fx('void_wither_hit').length,0);
 const q=setup();dimension.fxThrows=true;const good=new Entity('good');dimension.entities=[good];use(q);
 assert.equal(q.item.damage.damage,12);assert.ok(good.push);assert.equal(good.effects[0].id,'slow_falling');assert.ok(q.props.has('warland_venue:cd_astral_pulse'));
});
test('Presentación: cambiar de copia o salir corta las motas del arma imbuida',()=>{
 const p=setup(scythe);charged(p);world.players=[p];p.item=item(scythe);
 for(let i=0;i<2;i++)for(const f of system.timers)f();assert.equal(fx('void_ready').length,0);
 world.afterEvents.playerLeave.emit({playerId:p.id});world.players=[];
});

test('Drenaje: cuatro medios corazones, sin Wither anticipado ni pago adicional al golpear',()=>{
 const p=setup(scythe),main=new Entity('main');world.players=[p];use(p);
 assert.equal(p.health.currentValue,20);assert.equal(fx('void_cut').length,0);
 for(let step=1;step<=4;step++){
  advance(3);assert.equal(p.health.currentValue,21-step);
  if(step<4){world.afterEvents.entityHurt.emit({hurtEntity:main,damage:8,damageSource:{damagingEntity:p,cause:'entityAttack'}});assert.equal(main.effects.length,0);}
  advance(1);assert.equal(p.health.currentValue,20-step);
 }
 assert.equal(fx('void_drain').length,4);assert.equal(fx('void_cut').length,1);
 assert.ok(p.bar.some(x=>x.startsWith('§c[Drenando vida: 0.5/2 corazones]\n§5[Corte de Marchitamiento: 14s]')));
 world.afterEvents.entityHurt.emit({hurtEntity:main,damage:8,damageSource:{damagingEntity:p,cause:'entityAttack'}});
 assert.equal(main.effects.length,1);assert.equal(main.effects[0].id,'wither');assert.equal(p.health.currentValue,16);
 advance(20);assert.equal(p.health.currentValue,16);
});

test('Drenaje: daño ajeno no permite coste letal ni carga incompleta',()=>{
 const p=setup(scythe);p.health.currentValue=5;use(p);advance(4);assert.equal(p.health.currentValue,4);
 p.health.currentValue=1;advance(20);assert.equal(p.health.currentValue,1);
 assert.ok(p.props.has('warland_venue:cd_void_cut'));assert.equal(fx('void_cut').length,0);
 assert.ok(p.messages.some(x=>x.includes('Drenaje detenido por falta de vida')));
 const main=new Entity('main');world.afterEvents.entityHurt.emit({hurtEntity:main,damage:8,damageSource:{damagingEntity:p,cause:'entityAttack'}});assert.equal(main.effects.length,0);
});

test('Drenaje: cambio de ranura/copia, cámara, muerte o salida abortan sin reembolso ni callbacks tardíos',()=>{
 for(const interrupt of [p=>p.selectedSlotIndex++,p=>p.item=item(scythe),p=>p.camera=true,p=>world.afterEvents.entityDie.emit({deadEntity:p}),p=>world.afterEvents.playerLeave.emit({playerId:p.id})]){
  const p=setup(scythe);use(p);advance(4);assert.equal(p.health.currentValue,19);
  interrupt(p);advance(60);assert.equal(p.health.currentValue,19);assert.equal(fx('void_cut').length,0);
  assert.ok(p.props.has('warland_venue:cd_void_cut'));
 }
});

test('Carga: cinco segundos completos tras drenaje, aviso de caducidad y recarga desde el inicio',()=>{
 const p=setup(scythe);world.players=[p];const start=wallTime;charged(p);
 const cd=JSON.parse(p.props.get('warland_venue:cd_void_cut'));
 assert.equal(cd.started,start);assert.equal(cd.expires,start+14000);
 advance(85);assert.ok(p.bar.some(x=>x.startsWith('§d[Corte imbuido: 1s · golpea un objetivo]\n§5[Corte de Marchitamiento:')));
 advance(20);assert.ok(p.bar.some(x=>x.startsWith('§7[Corte: carga agotada]\n§5[Corte de Marchitamiento:')));
 const before=fx('void_ready').length;advance(30);assert.equal(fx('void_ready').length,before);
 const main=new Entity('late');world.afterEvents.entityHurt.emit({hurtEntity:main,damage:8,damageSource:{damagingEntity:p,cause:'entityAttack'}});assert.equal(main.effects.length,0);assert.equal(p.health.currentValue,16);
});

test('Controles: mantener uso más de la recarga no repite el coste; soltar permite nueva activa',()=>{
 for(const type of [spear,scythe]){
  const p=setup(type);use(p);
  for(let i=0;i<320;i++){advance(1);use(p);}
  assert.equal(type===spear?p.item.damage.damage:20-p.health.currentValue,type===spear?12:4);
  world.afterEvents.itemStopUse.emit({source:p});use(p);advance(16);
  assert.equal(type===spear?p.item.damage.damage:20-p.health.currentValue,type===spear?24:8);
 }
});

test('Costes: último punto de durabilidad conservado y negativa antes de reservar/cobrar',()=>{
 const p=setup();p.item.damage.damage=2017;use(p);assert.equal(p.item.damage.damage,2029);
 for(const mutate of [p=>p.item.damage.damage=2018,p=>p.item.damage.unbreakable=true]){
  const q=setup();mutate(q);const before=q.item.damage.damage;use(q);
  assert.equal(q.item.damage.damage,before);assert.equal(q.props.size,0);assert.equal(dimension.particles.length,0);
 }
 for(const health of [0,1,4]){const q=setup(scythe);q.health.currentValue=health;use(q);advance(20);assert.equal(q.health.currentValue,health);assert.equal(q.props.size,0);}
});

test('Recarga: nueva instancia Player con las mismas DP mantiene el bloqueo; carga no sobrevive a salida',()=>{
 for(const type of [spear,scythe]){
  const p=setup(type);use(p);advance(16);const spent=type===spear?p.item.damage.damage:20-p.health.currentValue;
  world.afterEvents.playerLeave.emit({playerId:p.id});
  const q=new Player(p.id);q.props=new Map(p.props);q.item=p.item;q.health.currentValue=p.health.currentValue;
  const event=use(q);advance(16);assert.equal(type===spear?q.item.damage.damage:20-q.health.currentValue,spent);
  if(type===scythe){const main=new Entity('after_rejoin');world.afterEvents.entityHurt.emit({hurtEntity:main,damage:8,damageSource:{damagingEntity:q,cause:'entityAttack'}});assert.equal(main.effects.length,0);}
  assert.equal(event.cancel,type===spear);
 }
});

test('Objetivos: paredes, detrás, distancia y protección no reciben pulso ni señales de impacto',()=>{
 const p=setup(),good=new Entity('good'),behind=new Entity('behind'),far=new Entity('far'),wall=new Entity('wall'),protectedMob=new Entity('protected');
 behind.location.z=-1;far.location.z=5;wall.location.x=1;protectedMob.protected=true;
 dimension.blockedRight=true;dimension.entities=[good,behind,far,wall,protectedMob];use(p);
 assert.ok(good.push);for(const e of [behind,far,wall,protectedMob]){assert.equal(e.push,undefined);assert.equal(e.effects.length,0);}
 assert.equal(fx('astral_lift').length,1);assert.equal(p.bar.at(-1),'§b[Pulso: 1 objetivo · coste 12 durabilidad]\n§b[Pulso Gravitatorio: 12s]');
});

test('HUD: muestra armas con etiquetas Sports, cede a cámara y fallos visuales no anulan pagos/efectos',()=>{
 for(const type of [spear,scythe]){
  const p=setup(type);p.tags=['warland_red'];world.players=[p];use(p);advance(20);assert.ok(p.bar.length>0);
  p.camera=true;const before=p.bar.length;advance(20);assert.equal(p.bar.length,before);
 }
 const q=setup(scythe);q.onScreenDisplay.setActionBar=()=>{throw Error('hud');};dimension.fxThrows=true;charged(q);
 const main=new Entity('main'),second=new Entity('second');dimension.entities=[second];
 world.afterEvents.entityHurt.emit({hurtEntity:main,damage:8,damageSource:{damagingEntity:q,cause:'entityAttack'}});
 assert.equal(q.health.currentValue,16);assert.equal(main.effects[0].id,'wither');assert.deepEqual(second.hits,[5.5]);
});

test('Drenaje: fallo de escritura no concede carga; regeneración ajena no se sobrescribe',()=>{
 const p=setup(scythe);p.health.setCurrentValue=function(v){this.currentValue=v;throw Error('health write interrupted');};
 use(p);advance(20);assert.equal(p.health.currentValue,19);assert.equal(fx('void_cut').length,0);assert.ok(p.props.size>0);
 const q=setup(scythe);use(q);advance(4);assert.equal(q.health.currentValue,19);
 q.health.currentValue=20;advance(12);assert.equal(q.health.currentValue,17);assert.equal(fx('void_cut').length,1);
});

test('Drenaje: retraso del servidor no abre otro pago y callback previo no actúa tras reconectar',()=>{
 const p=setup(scythe);use(p);const first=p.props.get('warland_venue:cd_void_cut');
 wallTime+=15000;world.afterEvents.itemStopUse.emit({source:p});use(p);
 assert.equal(p.props.get('warland_venue:cd_void_cut'),first,'drenaje pendiente impide reservar otra vez');
 world.afterEvents.playerLeave.emit({playerId:p.id});
 const q=new Player(p.id);q.item=p.item;q.props=new Map(p.props);use(q);advance(16);
 assert.equal(p.health.currentValue,20,'callback del Player previo no cobra');
 assert.equal(q.health.currentValue,16);assert.equal(fx('void_cut').length,1);
});


test('Pulso ascendente: impulso vertical 1, horizontal conservado y sin daño directo',()=>{
 const p=setup(),target=new Entity('launched');dimension.entities=[target];use(p);
 assert.deepEqual(target.push,{force:{x:0,z:1.2},lift:1});
 assert.deepEqual(target.hits,[]);assert.deepEqual(target.effects,[{id:'slow_falling',ticks:30,options:{amplifier:0,showParticles:true}}]);
 assert.equal(p.item.damage.damage,12);
});
test('Sacrificio nativo: cuatro eventos propios sin atacante, ni Wither/barrido recursivo',()=>{
 const p=setup(scythe),nearby=new Entity('nearby');dimension.entities=[nearby];charged(p);
 assert.deepEqual(p.hits,[1,1,1,1]);assert.deepEqual(p.damageSources,Array.from({length:4},()=>({cause:'override'})));
 assert.deepEqual(nearby.hits,[]);assert.deepEqual(p.effects,[]);assert.equal(p.health.currentValue,16);
});
test('Sacrificio nativo: daño rechazado o excepción no fuerza salud ni concede carga',()=>{
 for(const flag of ['rejectDamage','damageThrows']){
  const p=setup(scythe);p[flag]=true;use(p);advance(20);
  assert.equal(p.health.currentValue,20);assert.equal(fx('void_cut').length,0);assert.ok(p.props.has('warland_venue:cd_void_cut'));
  assert.ok(p.messages.some(x=>x.includes('no pudo completarse')));
 }
});

test('Absorción: solo vida roja, sin daño nativo ni retirar efecto, reacción en cada pago',()=>{
 const p=setup(scythe);const effect={id:'absorption',amplifier:1,duration:1000};p.effects=[effect];charged(p);
 assert.equal(p.health.currentValue,16);assert.deepEqual(p.hits,[]);assert.deepEqual(p.effects,[effect]);
 assert.equal(p.animations.length,4);assert.equal(p.commands.length,4);assert.equal(p.sounds.filter(x=>x==='game.player.hurt').length,4);
 assert.ok(p.animations.every(a=>a.id==='animation.warland_venue.sacrifice_reaction'));
 assert.equal(fx('void_cut').length,1);
});
test('Absorción: se consulta por paso; obtenerla o perderla no duplica el cobro',()=>{
 const p=setup(scythe);use(p);advance(4);p.effects=[{id:'absorption'}];advance(8);p.effects=[];advance(4);
 assert.equal(p.health.currentValue,16);assert.deepEqual(p.hits,[1,1]);assert.equal(p.animations.length,2);assert.equal(fx('void_cut').length,1);
});
test('Reacción alternativa: fallo cosmético no impide carga; Creativo conserva coste previo',()=>{
 const p=setup(scythe);p.effects=[{id:'absorption'}];p.reactionThrows=true;charged(p);
 assert.equal(p.health.currentValue,16);assert.equal(fx('void_cut').length,1);
 const q=setup(scythe);q.mode='Creative';charged(q);assert.equal(q.health.currentValue,16);assert.deepEqual(q.hits,[]);assert.equal(q.animations.length,4);
});

test('HUD periódico lee una vez el arma y el reloj por jugador',()=>{
 for(const type of [spear,scythe]){
  const p=setup(type);world.players=[p];
  const slot=mock.method(p.container,'getItem');
  const clock=mock.method(p,'getDynamicProperty');
  advance(5);
  assert.equal(slot.mock.callCount(),1);
  assert.equal(clock.mock.callCount(),1);
  assert.equal(p.bar.length,1);
 }
});
