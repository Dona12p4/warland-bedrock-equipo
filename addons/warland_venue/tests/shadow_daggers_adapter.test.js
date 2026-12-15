import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
const url=code=>'data:text/javascript,'+encodeURIComponent(code);
const engine=url(`
const signal=()=>({listeners:[],subscribe(f){this.listeners.push(f);},emit(e){for(const f of this.listeners)f(e);}});
export const EntityDamageCause={entityAttack:'entityAttack'},EntitySwingSource={Attack:'Attack',None:'None',Mine:'Mine',UseItem:'UseItem'};
export const system={currentTick:100,queue:[],run(f){this.queue.push(f);},runInterval(f){this.update=f;}};
export const dimension={id:'overworld',particles:[],blocks:new Map(),getBlock(p){const key=[p.x,p.y,p.z].join(',');if(this.blocks.has(key))return this.blocks.get(key);return {typeId:'minecraft:air',isAir:true,isLiquid:false};},spawnParticle(id,p){this.particles.push({id,p});}};
export const world={players:[],beforeEvents:Object.fromEntries(['itemUse','entityHurt'].map(k=>[k,signal()])),afterEvents:Object.fromEntries(['itemStopUse','playerSwingStart','entityHurt','playerLeave','playerDimensionChange','playerSpawn','entityDie'].map(k=>[k,signal()])),getAllPlayers(){return this.players;}};
export class ItemStack {typeId='warland_meteor:shadow_daggers';getComponent(id){if(id==='minecraft:cooldown')return {cooldownTicks:7,startCooldown:p=>p.native.push(system.currentTick)};}}
export class Player {
 constructor(id){this.id=id;this.isValid=true;this.props=new Map();this.effects=[];this.dimension=dimension;this.location={x:.5,y:64,z:.5};this.selectedSlotIndex=0;this.item=new ItemStack();this.health=20;this.native=[];this.bar=[];this.impulses=[];this.velocity={x:0,y:0,z:0};this.pendingImpulse={x:0,y:0,z:0};this.isOnGround=true;this.onScreenDisplay={setActionBar:t=>this.bar.push(t)};}
 getComponent(id){if(id==='minecraft:inventory')return {container:{getItem:()=>this.item}};if(id==='minecraft:health')return {currentValue:this.health};if(id==='minecraft:riding')return this.riding;}
 getDynamicProperty(k){return this.props.get(k);}setDynamicProperty(k,v){if(this.failPersist)throw Error('persist');this.props.set(k,v);}
 getEffect(){return this.effect;}addEffect(id,ticks,options){this.effects.push({id,ticks,options});this.effect={duration:ticks,amplifier:options.amplifier};}
 getRotation(){return this.rotation??{x:0,y:-90};}
 getVelocity(){return {...this.velocity};}
 getAllBlocksStandingOn(){if(this.failSurface)throw Error("surface unavailable");return this.isOnGround?[{typeId:this.surface??"minecraft:grass_block"}]:[];}
 getAABB(){return {center:{x:this.location.x,y:this.location.y+.9,z:this.location.z},extent:{x:.3,y:.9,z:.3}};}
 applyImpulse(v){if(this.throwImpulse)throw Error('native failed');this.impulses.push({...v});this.pendingImpulse.x+=v.x;this.pendingImpulse.y+=v.y;this.pendingImpulse.z+=v.z;}
 tryTeleport(){throw Error('TP prohibido');}teleport(){throw Error('TP prohibido');}setRotation(){throw Error('rotación prohibida');}clearVelocity(){throw Error('borrado de velocidad prohibido');}
 // Este integrador NO acredita física Bedrock: velocidad, colisión y fricción simples.
 physics(){
  const drag=this.drag??(this.isOnGround?.546:.91);
  this.velocity.x=this.velocity.x*drag+this.pendingImpulse.x+(this.inputX??0);this.velocity.y+=this.pendingImpulse.y;this.velocity.z=this.velocity.z*drag+this.pendingImpulse.z;this.pendingImpulse={x:0,y:0,z:0};
  if(!this.stalled){
   const next={x:this.location.x+this.velocity.x,y:this.location.y+this.velocity.y,z:this.location.z+this.velocity.z};let blocked=false;
   for(const x of [Math.floor(next.x-.299),Math.floor(next.x+.299)])for(const y of [Math.floor(next.y+.001),Math.floor(next.y+1.799)])for(const z of [Math.floor(next.z-.299),Math.floor(next.z+.299)]){
    const b=this.dimension.getBlock({x,y,z});if(!b||(!b.isAir&&!b.isLiquid&&b.typeId!=='minecraft:tall_grass'))blocked=true;
   }
   if(blocked){this.velocity.x=0;this.velocity.z=0;}else this.location=next;
  }
  if(!this.isOnGround)this.velocity.y=(this.velocity.y-.08)*.98;
 }
}
`);
registerHooks({resolve(specifier,context,next){
 if(specifier==='@minecraft/server')return {url:engine,shortCircuit:true};
 if(context.parentURL?.endsWith('/bedrock/ShadowDaggers.js')&&specifier==='./Presentation.js')return {url:url('export const isCameraActive=p=>!!p.camera;'),shortCircuit:true};
 return next(specifier,context);
}});
const {world,system,dimension,Player}=await import('@minecraft/server');
const {registerShadowDaggers,registerShadowDaggersComponents}=await import('../src/bedrock/ShadowDaggers.js');
const {SHADOW:C}=await import('../src/equipment/ShadowStep.js');
registerShadowDaggers();let serial=0;
function player(){const p=new Player('daggers-'+(++serial));world.players.push(p);return p;}
function advance(n=1){for(let i=0;i<n;i++){system.currentTick++;for(const p of world.players)p.physics();const q=system.queue.splice(0);for(const f of q)f();system.update();}}
function use(p){world.beforeEvents.itemUse.emit({cancel:false,itemStack:p.item,source:p});}
function release(p){world.afterEvents.itemStopUse.emit({source:p});}
function leave(p){world.afterEvents.playerLeave.emit({playerId:p.id});world.players=world.players.filter(x=>x!==p);}
function hit(p){const e={cancel:false,damage:6,hurtEntity:{id:'target'},damageSource:{damagingEntity:p,cause:'entityAttack'}};world.beforeEvents.entityHurt.emit(e);if(!e.cancel)world.afterEvents.entityHurt.emit(e);return e;}
function swing(p,source='Attack'){world.afterEvents.playerSwingStart.emit({player:p,heldItemStack:p.item,swingSource:source});}
test('Dagas: custom use y daño nativo sin daño secundario',()=>{
 let component;registerShadowDaggersComponents({registerCustomComponent:(id,c)=>component={id,c}});assert.equal(component.id,C.component);assert.equal(typeof component.c.onUse,'function');
 const p=player();assert.equal(hit(p).cancel,false);assert.equal(p.native.length,1);assert.equal(hit(p).cancel,true);advance(6);assert.equal(hit(p).cancel,true);advance();assert.equal(hit(p).cancel,false);assert.equal(p.native.length,2);leave(p);
});
test('Dagas: swing al aire inicia7ticks; spam no prolonga y golpe mismo tick se correlaciona',()=>{
 const p=player();swing(p,'None');assert.equal(p.native.length,1);assert.equal(hit(p).cancel,false);assert.equal(hit(p).cancel,true);
 for(let i=0;i<6;i++){advance();swing(p);assert.equal(hit(p).cancel,true);}
 assert.equal(p.native.length,1);advance();swing(p);assert.equal(hit(p).cancel,false);assert.equal(p.native.length,2);leave(p);
});
test('Dagas: fallo de lectura antes de identificar arma no cancela daño ajeno',()=>{
 const p=player(),previous=p.getComponent;p.getComponent=()=>{throw Error('inventario descargado');};assert.equal(hit(p).cancel,false);
 p.getComponent=previous;p.item.getComponent=()=>{throw Error('cooldown incompatible');};assert.equal(hit(p).cancel,true);leave(p);
});
test('Dagas: impulso suelo finito,4emisiones,recarga persistente y no renueva efecto largo',()=>{
 const p=player();p.effect={duration:200,amplifier:1};const particles=dimension.particles.length;use(p);advance(13);
 assert.ok(p.location.x>4&&p.location.x<5.1);assert.equal(p.location.y,64);assert.equal(p.effects.length,0);
 assert.ok(p.impulses.length>1&&p.impulses.length<=12);for(const v of p.impulses)assert.equal(v.y,0);
 assert.equal(dimension.particles.length-particles,4);
 const raw=p.getDynamicProperty(C.cooldownKey),cd=JSON.parse(raw),count=p.impulses.length;assert.equal(cd.expires-cd.started,17000);
 advance(30);assert.equal(p.impulses.length,count);assert.ok(p.location.x<5.1);assert.ok(p.bar.some(t=>t.includes('s')));assert.equal(p.getDynamicProperty(C.cooldownKey),raw);leave(p);
});
test('Dagas: aire un impulso Sports, caída/inercia nativa y sin rotar cámara',()=>{
 const p=player();p.isOnGround=false;p.rotation={x:-90,y:-90};p.location.y=100;p.velocity.y=-.2;use(p);advance(40);
 assert.equal(p.impulses.length,1);assert.equal(p.impulses[0].x,.39);assert.equal(p.impulses[0].y,0);
 assert.ok(p.location.x>4.5&&p.location.x<4.9);assert.ok(p.location.y<100);assert.ok(p.velocity.y<-.2);assert.deepEqual(p.rotation,{x:-90,y:-90});leave(p);
});
test('Dagas: correr conserva input y recibe arranque más refuerzos; no se confunde con hielo',()=>{
 const p=player(),baseline=player();p.velocity.x=baseline.velocity.x=.3;p.inputX=baseline.inputX=.13;
 use(p);advance(13);assert.ok(p.impulses[0].x>.3);assert.ok(p.impulses.length>1);assert.ok(p.location.x>baseline.location.x+1);assert.equal(p.inputX,.13);assert.equal(p.velocity.y,0);
 leave(p);leave(baseline);
});
test('Dagas: agua, vuelo, hielo y apoyo desconocido conservan solo arranque',()=>{
 for(const mode of ['water','flying','unknown','ice']){
  const p=player();if(mode==='water')p.isInWater=true;if(mode==='flying')p.isFlying=true;if(mode==='unknown')p.failSurface=true;if(mode==='ice')p.surface='minecraft:packed_ice';
  use(p);advance(15);assert.equal(p.impulses.length,1,mode);assert.equal(p.impulses[0].x,.39);leave(p);
 }
});
test('Dagas: hielo no multiplica cola; empuje frontal no recibe refuerzos ni frenado',()=>{
 const ice=player();ice.drag=.91;ice.surface="minecraft:ice";use(ice);advance(40);assert.equal(ice.impulses.length,1);assert.ok(ice.location.x>4.5&&ice.location.x<4.9);leave(ice);
 const p=player();use(p);advance(2);const count=p.impulses.length,pending=p.pendingImpulse.x;p.velocity.x=2.5;advance(1);
 assert.equal(p.impulses.length,count);assert.ok(Math.abs(p.velocity.x-(2.5*.546+pending))<1e-9);advance(15);assert.equal(p.impulses.length,count);leave(p);
});
test('Dagas: pared/cabeza/esquina/descargado cortan aporte y motor no atraviesa',()=>{
 for(const mode of ['wall','head','corner','unloaded']){
  const p=player();use(p);advance(1);assert.equal(p.location.x,.5);assert.equal(p.impulses.length,1);
  const y=mode==='head'?65:64,z=mode==='corner'?1:0;if(mode==='corner')p.location.z=.9;
  dimension.blocks.set([1,y,z].join(','),mode==='unloaded'?undefined:{typeId:'minecraft:glass_pane',isAir:false,isLiquid:false});
  advance(20);assert.ok(p.location.x<.71,mode);assert.ok(p.impulses.length<=2);assert.ok(p.getDynamicProperty(C.cooldownKey));leave(p);dimension.blocks.clear();
 }
});
test('Dagas: sin movimiento observado no acumula impulsos indefinidamente',()=>{
 const p=player();p.stalled=true;use(p);advance(30);assert.equal(p.location.x,.5);assert.ok(p.impulses.length<=2);assert.ok(p.bar.some(t=>t.includes('camino bloqueado')));leave(p);
});
test('Dagas: invis20ticks; mantenerusar/reconectar no reserva otra recarga',()=>{
 const p=player();use(p);advance(13);assert.equal(p.effects.length,1);assert.equal(p.effects[0].ticks,20);
 const raw=p.getDynamicProperty(C.cooldownKey),count=p.impulses.length;use(p);advance(10);assert.equal(p.impulses.length,count);
 leave(p);world.players.push(p);release(p);use(p);advance(10);assert.equal(p.getDynamicProperty(C.cooldownKey),raw);assert.ok(p.impulses.length>count);leave(p);
});
test('Dagas: slot/ítem/dimensión/muerte/cámara/TPajeno cortan sin cancelar inercia',()=>{
 for(const mode of ['slot','item','dimension','dead','camera','teleport','verticalTeleport']){
  const p=player();use(p);advance(1);const raw=p.getDynamicProperty(C.cooldownKey),count=p.impulses.length;
  if(mode==='slot')p.selectedSlotIndex=1;if(mode==='item')p.item={typeId:'minecraft:stick'};
  if(mode==='dimension')p.dimension={...dimension,id:'nether'};if(mode==='dead')p.health=0;if(mode==='camera')p.camera=true;if(mode==='teleport')p.location.x+=10;if(mode==='verticalTeleport')p.location.y+=10;
  advance(10);assert.equal(p.impulses.length,count,mode);assert.ok(p.velocity.x>0,mode);assert.equal(p.getDynamicProperty(C.cooldownKey),raw);leave(p);
 }
});
test('Dagas: empuje externo contrario/lateral no se contrarresta',()=>{
 for(const v of [{x:-1,y:.8,z:0},{x:0,y:.8,z:1}]){
  const p=player();use(p);advance(1);const count=p.impulses.length,pending={...p.pendingImpulse};p.velocity={...v};p.isOnGround=false;advance(1);
  assert.equal(p.impulses.length,count);assert.ok(Math.abs(p.velocity.x-(v.x*.91+pending.x))<1e-9);assert.ok(Math.abs(p.velocity.z-(v.z*.91+pending.z))<1e-9);assert.ok(p.velocity.y>0);leave(p);
 }
});
test('Dagas: doble reproduce aporte diferido medido; lectura inmediata no cambia',()=>{
 const p=player();p.applyImpulse({x:.39,y:0,z:0});assert.equal(p.getVelocity().x,0);p.physics();assert.equal(p.getVelocity().x,.39);
 p.applyImpulse({x:.11,y:0,z:0});assert.equal(p.getVelocity().x,.39);p.physics();assert.ok(Math.abs(p.getVelocity().x-(.39*.546+.11))<1e-12);leave(p);
});
test('Dagas: persistencia corrupta/fallida/montura/camino bloqueado no dan impulso',()=>{
 const warn=console.warn;console.warn=()=>{};
 try{for(const mode of ['corrupt','write','riding','blocked']){
  const p=player();if(mode==='corrupt')p.props.set(C.cooldownKey,'bad');if(mode==='write')p.failPersist=true;if(mode==='riding')p.riding={};
  if(mode==='blocked')dimension.blocks.set('1,64,0',{typeId:'minecraft:stone',isAir:false,isLiquid:false});
  use(p);advance(10);assert.equal(p.impulses.length,0);assert.equal(p.effects.length,0);leave(p);dimension.blocks.clear();
 }}finally{console.warn=warn;}
});
test('Dagas: excepción impulso avisa una vez, conserva recarga y no reintenta',()=>{
 const warning=console.warn,logs=[];console.warn=t=>logs.push(t);
 try{const p=player();p.throwImpulse=true;use(p);advance(30);assert.equal(p.location.x,.5);assert.ok(p.bar.some(s=>s.includes('no disponible')));assert.ok(p.getDynamicProperty(C.cooldownKey));leave(p);}finally{console.warn=warning;}
 assert.equal(logs.length,1);assert.match(logs[0],/Movimiento interrumpido/);
});
test('Dagas: ruta no escribe TP/cámara/rotación ni borra velocidad',()=>{
 const source=readFileSync(new URL('../src/bedrock/ShadowDaggers.js',import.meta.url),'utf8');
 assert.doesNotMatch(source,/\.(?:tryTeleport|teleport|setRotation|clearVelocity|setCamera)\s*\(/);
 assert.doesNotMatch(source,/inputPermissions/);assert.match(source,/\.applyImpulse\(/);
});

const THE_END={...dimension,id:'minecraft:the_end'};
test('Dagas: el End bloquea el desplazamiento con aviso, sin consumir recarga ni dañar el ataque normal',()=>{
 const p=player();p.dimension=THE_END;const e={cancel:false,itemStack:p.item,source:p};
 world.beforeEvents.itemUse.emit(e);assert.equal(e.cancel,true);advance(2);
 assert.deepEqual(p.bar.at(-1),'§7El Umbral bloquea el desplazamiento de este objeto.');
 assert.equal(p.impulses.length,0);assert.equal(p.getDynamicProperty(C.cooldownKey),undefined);
 assert.equal(hit(p).cancel,false);leave(p);
});
test('Dagas: entrar al End corta el desplazamiento en curso sin tocar el reloj de recarga',()=>{
 const p=player();use(p);advance(3);assert.ok(p.impulses.length>0);const raw=p.getDynamicProperty(C.cooldownKey);assert.ok(raw);
 p.dimension=THE_END;world.afterEvents.playerDimensionChange.emit({player:p});
 const count=p.impulses.length;advance(10);assert.equal(p.impulses.length,count);assert.equal(p.getDynamicProperty(C.cooldownKey),raw);leave(p);
});
