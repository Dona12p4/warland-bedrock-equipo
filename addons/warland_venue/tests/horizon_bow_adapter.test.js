import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
const url=code=>'data:text/javascript,'+encodeURIComponent(code);
const engine=url(`
const signal=()=>({listeners:[],subscribe(f){this.listeners.push(f);},emit(e){for(const f of this.listeners)f(e);}});
export const system={currentTick:100,runInterval(f){this.update=f;}};
export const world={players:[],afterEvents:Object.fromEntries(['entitySpawn','itemReleaseUse','projectileHitBlock','projectileHitEntity','playerLeave','playerSpawn','entityDie','entityLoad'].map(k=>[k,signal()])),getAllPlayers(){return this.players;},getDimension(){return dimension;}};
export const dimension={id:'overworld',targets:[],particles:[],getEntities(){return this.targets;},spawnParticle(id,p){this.particles.push({id,p});}};
export class ItemStack {
 typeId='warland_meteor:horizon_bow';amount=1;nameTag='bow';wear={damage:1,maxDurability:384,unbreakable:false};
 clone(){const n=new ItemStack();Object.assign(n,structuredClone(this));return n;}
 getComponent(id){if(id==='minecraft:durability')return this.wear;}
}
export class Entity {
 constructor(id,owner){this.id=id;this.typeId='minecraft:arrow';this.props=new Map();this.tags=new Set();this.isValid=true;this.dimension=dimension;this.location={x:0,y:1.6,z:0};this.projectile={owner,gravity:.05};}
 getComponent(id){if(id==='minecraft:projectile')return this.projectile;if(id==='minecraft:health')return {currentValue:20};}
 getDynamicProperty(k){return this.props.get(k);}setDynamicProperty(k,v){this.props.set(k,v);}
 addTag(t){this.tags.add(t);}removeTag(t){this.tags.delete(t);}
 getEffect(){return this.effect;}addEffect(id,ticks,options){this.effect={amplifier:options.amplifier,duration:ticks};(this.applied??=[]).push({id,ticks,options});}
}
export class Player extends Entity {
 constructor(id){super(id);this.typeId='minecraft:player';this.selectedSlotIndex=0;this.item=new ItemStack();this.isSneaking=false;this.bar=[];this.onScreenDisplay={setActionBar:t=>this.bar.push(t)};this.container={getItem:()=>this.item?.clone(),setItem:(_,item)=>{if(this.failWrite)throw Error('inventory');this.item=item.clone();}};}
 getComponent(id){if(id==='minecraft:inventory')return {container:this.container};return super.getComponent(id);}
 getHeadLocation(){return this.location;}
}
`);
registerHooks({resolve(specifier,context,next){
 if(specifier==='@minecraft/server')return {url:engine,shortCircuit:true};
 if(context.parentURL?.endsWith('/bedrock/HorizonBow.js')){
  if(specifier==='./Equipment.js')return {url:url('export const equipmentCanAffect=(p,e)=>p.id!==e.id&&!e.protected;'),shortCircuit:true};
  if(specifier==='./Presentation.js')return {url:url('export const isCameraActive=p=>!!p.camera;'),shortCircuit:true};
  if(specifier==='./Forge.js')return {url:url('export const snapshotForgeItem=i=>i?{typeId:i.typeId,amount:i.amount,metadata:{name:i.nameTag,durability:{...i.wear}}}:null;'),shortCircuit:true};
 }
 return next(specifier,context);
}});
const {world,system,dimension,Player,Entity}=await import('@minecraft/server');
const {registerHorizonBow,restoreHorizonGravity}=await import('../src/bedrock/HorizonBow.js');
const {BOW:C}=await import('../src/config/HorizonBow.js');
registerHorizonBow();let serial=0;
function player(){const p=new Player('player-'+(++serial));world.players.push(p);return p;}
function advance(n=2){for(let i=0;i<n;i++){system.currentTick++;system.update();}}
function shoot(p,{active=false,owner=p,releaseFirst=false}={}){
 p.isSneaking=active;const arrow=new Entity('arrow-'+(++serial),owner);
 const release=()=>world.afterEvents.itemReleaseUse.emit({source:p,itemStack:p.item.clone()});
 const spawn=()=>world.afterEvents.entitySpawn.emit({entity:arrow});
 if(releaseFirst){release();spawn();}else{spawn();release();}
 return arrow;
}
function leave(p){world.afterEvents.playerLeave.emit({playerId:p.id});world.players=world.players.filter(x=>x!==p);}
test('Adapter: ambos órdenes nativos conservan flecha, daño y dueño, y restauran gravedad tras 40 de recorrido',()=>{
 for(const releaseFirst of [false,true]){
  const p=player(),a=shoot(p,{releaseFirst});advance();assert.equal(a.projectile.gravity,.0125);assert.equal(a.projectile.owner,p);assert.equal(a.isValid,true);
  a.location.x=20;advance(1);assert.equal(a.projectile.gravity,.0125);
  a.location.x=0;advance(1);assert.equal(a.projectile.gravity,.05);assert.equal(a.getDynamicProperty(C.gravityKey),undefined);assert.equal(p.item.wear.damage,1);leave(p);
 }
});
test('Adapter: sin munición/propietario o dos flechas ambiguas no hay coste ni alteración',()=>{
 for(const mode of ['empty','owner','ambiguous']){
  const p=player();p.isSneaking=true;
  const arrows=[];
  if(mode==='empty')world.afterEvents.itemReleaseUse.emit({source:p,itemStack:p.item.clone()});
  else {arrows.push(shoot(p,{active:true,owner:mode==='owner'?null:p}));if(mode==='owner')arrows[0].projectile.owner=undefined;
   if(mode==='ambiguous'){const a=new Entity('extra-'+(++serial),p);world.afterEvents.entitySpawn.emit({entity:a});arrows.push(a);}}
  advance(3);assert.equal(p.item.wear.damage,1);assert.equal(p.getDynamicProperty(C.cooldownKey),undefined);for(const a of arrows)assert.equal(a.projectile.gravity,.05);leave(p);
 }
});
test('Adapter: las flechas de criaturas no consumen cupos de atribución del Arco de Horizonte',()=>{
 const p=player(),skeleton=new Entity('skeleton');skeleton.typeId='minecraft:skeleton';
 for(let i=0;i<C.maxPending;i++)world.afterEvents.entitySpawn.emit({entity:new Entity('mob-arrow-'+i,skeleton)});
 const a=shoot(p,{active:true});advance();
 assert.equal(a.projectile.gravity,.0125);assert.equal(p.item.wear.damage,13);leave(p);
});
test('Adapter: anclaje cobra una vez, no reinicia cooldown, campo finito respeta protección/efecto fuerte',()=>{
 const p=player(),a=shoot(p,{active:true});advance();assert.equal(p.item.wear.damage,13);
 const raw=p.getDynamicProperty(C.cooldownKey),cd=JSON.parse(raw);assert.equal(cd.expires-cd.started,14000);
 const target=new Entity('target'),protectedTarget=new Entity('protected'),strong=new Entity('strong');protectedTarget.protected=true;strong.effect={amplifier:3,duration:40};dimension.targets=[target,protectedTarget,strong];
 world.afterEvents.projectileHitBlock.emit({projectile:a,source:p,dimension,location:{x:0,y:0,z:0}});advance(5);
 assert.equal(target.applied.length,1);assert.equal(target.applied[0].ticks,60);assert.equal(target.applied[0].options.amplifier,2);assert.equal(protectedTarget.applied,undefined);assert.equal(strong.applied,undefined);assert.equal(a.projectile.gravity,.05);
 const b=shoot(p,{active:true});advance();assert.equal(p.item.wear.damage,13);assert.equal(p.getDynamicProperty(C.cooldownKey),raw);
 world.afterEvents.projectileHitBlock.emit({projectile:b,source:p,dimension,location:{x:0,y:0,z:0}});
 advance(65);const count=target.applied.length;advance(10);assert.equal(target.applied.length,count);
 leave(p);assert.equal(p.getDynamicProperty(C.cooldownKey),raw);dimension.targets=[];
});
test('Adapter: impacto inmediato permite campo aunque el motor haya borrado la flecha',()=>{
 const p=player(),a=shoot(p,{active:true});
 const dead=new Entity('hit-target');dead.isValid=false;dead.protected=true;
 world.afterEvents.projectileHitEntity.emit({projectile:a,source:p,dimension,location:{x:1,y:1,z:0},getEntityHit:()=>({entity:dead})});a.isValid=false;
 const before=dimension.particles.filter(x=>x.id===C.field).length;
 advance();assert.equal(p.item.wear.damage,13);assert.ok(p.getDynamicProperty(C.cooldownKey));leave(p);
 assert.equal(dimension.particles.filter(x=>x.id===C.field).length,before+1);
});
test('Adapter: cambio de slot, otra pieza y desgaste insuficiente no cobran otra arma',()=>{
 for(const mode of ['slot','piece','wear']){
  const p=player();if(mode==='wear')p.item.wear.damage=372;
  const a=shoot(p,{active:true});if(mode==='slot')p.selectedSlotIndex=1;if(mode==='piece')p.item.nameTag='otro';
  advance();assert.equal(p.item.wear.damage,mode==='wear'?372:1);assert.equal(p.getDynamicProperty(C.cooldownKey),undefined);leave(p);assert.equal(a.projectile.gravity,.05);
 }
});
test('Adapter: errores de inventario no conceden anclaje; cooldown reservado impide repetir',()=>{
 const p=player();p.failWrite=true;const a=shoot(p,{active:true});const warn=console.warn;console.warn=()=>{};try{advance();}finally{console.warn=warn;}
 assert.equal(p.item.wear.damage,1);assert.ok(p.getDynamicProperty(C.cooldownKey));
 const count=dimension.particles.filter(x=>x.id===C.field).length;
 world.afterEvents.projectileHitBlock.emit({projectile:a,source:p,dimension,location:{x:0,y:0,z:0}});
 assert.equal(dimension.particles.filter(x=>x.id===C.field).length,count);leave(p);
});
test('Adapter: entityLoad restaura nuestra gravedad, sin sobrescribir otros addons ni borrar flechas',()=>{
 const p=player(),a=shoot(p);advance();world.afterEvents.entityLoad.emit({entity:a});assert.equal(a.projectile.gravity,.05);assert.equal(a.isValid,true);
 const b=new Entity('other');b.projectile.gravity=.2;b.setDynamicProperty(C.gravityKey,JSON.stringify({schema:1,original:.05}));restoreHorizonGravity(b);assert.equal(b.projectile.gravity,.2);leave(p);
});
test('Adapter: un receptor que lanza excepción no cancela el campo; salir lo detiene sin borrar recarga',()=>{
 const p=player(),a=shoot(p,{active:true});advance();
 const bad=new Entity('unloaded'),good=new Entity('good');bad.getEffect=()=>{throw Error('unloaded');};dimension.targets=[bad,good];
 world.afterEvents.projectileHitBlock.emit({projectile:a,source:p,dimension,location:{x:0,y:0,z:0}});advance(5);
 assert.ok(good.applied?.length>0);const applied=good.applied.length,cd=p.getDynamicProperty(C.cooldownKey);
 leave(p);advance(10);assert.equal(good.applied.length,applied);assert.equal(p.getDynamicProperty(C.cooldownKey),cd);dimension.targets=[];
});
