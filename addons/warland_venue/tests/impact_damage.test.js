import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';

// Ejecuta Impact real; motor y custodia son dobles. No prueba la clasificación
// nativa de daño en Pacífico, muerte/respawn ni mitigaciones del Player real.
const data=code=>'data:text/javascript,'+encodeURIComponent(code);
const engine=data(`
export const GameMode={Survival:'survival',Creative:'creative',Spectator:'spectator'};
export const EntityDamageCause={fallingBlock:'fallingBlock',entityExplosion:'entityExplosion',fall:'fall',fire:'fire'};
export class Player {
 constructor(id,location={x:100,y:100,z:100}){Object.assign(this,{id,location,isValid:true,health:20,mode:'survival',dimension:{id:'minecraft:overworld'},messages:[],hits:[],pushes:[],props:new Map(),inventoryRuns:0,cameraClears:0});}
 getComponent(id){if(id==='minecraft:health')return {currentValue:this.health};}
 getGameMode(){return this.mode;} getEffect(){return this.resistance;}
 sendMessage(text){this.messages.push(text);}
 applyDamage(amount,options){this.hits.push({amount,options});this.onDamage?.(amount,options);if(this.damageThrows)throw Error('motor rechazó llamada');return this.damageResult??true;}
 applyKnockback(horizontal,vertical){this.pushes.push({horizontal,vertical});}
 getDynamicProperty(key){return this.props.get(key);} setDynamicProperty(key,value){this.props.set(key,value);}
 tryTeleport(){throw Error('El golpe no debe teletransportar');}
}
export const world={players:[],afterEvents:{playerSpawn:{subscribe(){}},playerLeave:{subscribe(){}}},getAllPlayers(){return this.players;},getDifficulty(){return 'peaceful';},getEntity(){throw Error('El daño ambiental no requiere entidad visual');}};
export const system={currentTick:1,run(fn){fn();}};
`);
const inventory=data(`export function withImpactInventory(p,callback){p.inventoryRuns++;if(p.inventoryBlocked)return {applied:false,reason:'cursor ocupado'};const applied=callback();return {applied,...(!applied?{reason:'El jugador no recibió daño; no se repetirá este golpe.'}:{})};}`);
const presentation=data('export function clearOwnedCamera(p){p.cameraClears++;}');
registerHooks({resolve(specifier,context,next){
 if(specifier==='@minecraft/server')return {url:engine,shortCircuit:true};
 if(/\/src\/bedrock\/Impact\.(?:js|ts)$/.test(context.parentURL??'')){
  const replacement={'./InventoryImpact.js':inventory,'./Presentation.js':presentation}[specifier];
  if(replacement)return {url:replacement,shortCircuit:true};
 }
 return next(specifier,context);
}});
const {Player,world,EntityDamageCause,GameMode}=await import('@minecraft/server');
const {applyImpact,ownImpactDamage}=await import('../src/bedrock/Impact.js');
const center={x:100,y:100,z:100};
const event=()=>({id:'impact-ambient-test',dimension:'minecraft:overworld',center,impactV3:true});
const hurt=(p,cause=EntityDamageCause.fallingBlock,extra={})=>({hurtEntity:p,damageSource:{cause,...extra},cancel:false});

test('Daño ambiental: solo víctima/causa sin entidad ni proyectil dentro del callback; permiso único',()=>{
 const p=new Player('own'),other=new Player('other');world.players=[p];
 assert.equal(ownImpactDamage(hurt(p)),false);
 p.onDamage=(amount,options)=>{
  assert.equal(amount,40);assert.deepEqual(options,{cause:EntityDamageCause.fallingBlock});
  assert.equal(ownImpactDamage(hurt(other)),false);
  assert.equal(ownImpactDamage(hurt(p,EntityDamageCause.entityExplosion)),false);
  assert.equal(ownImpactDamage(hurt(p,undefined,{damagingEntity:{id:'alien'}})),false);
  assert.equal(ownImpactDamage(hurt(p,undefined,{damagingProjectile:{id:'arrow'}})),false);
  const accepted=hurt(p);assert.equal(ownImpactDamage(accepted),true);assert.equal(accepted.cancel,false);
  assert.equal(ownImpactDamage(hurt(p)),false);
 };
 applyImpact(event(),false,false);
 assert.equal(p.inventoryRuns,1);assert.ok(p.cameraClears>=1);assert.equal(p.hits.length,1);
 assert.equal(ownImpactDamage(hurt(p)),false);
});

test('Daño ambiental: una cancelación ajena permanece y nunca se reintenta el false',()=>{
 const p=new Player('cancelled');world.players=[p];p.damageResult=false;
 p.onDamage=()=>{const before=hurt(p);before.cancel=true;assert.equal(ownImpactDamage(before),true);assert.equal(before.cancel,true);};
 applyImpact(event(),true,false);
 assert.equal(p.hits.length,1);assert.equal(p.inventoryRuns,1);assert.equal(p.pushes.length,1);
 assert.ok(p.messages.some(s=>s.includes('no recibió daño')));assert.equal(ownImpactDamage(hurt(p)),false);
});

test('Daño ambiental: una excepción limpia el permiso síncrono sin repetir daño',()=>{
 const p=new Player('throws');world.players=[p];p.damageThrows=true;
 p.onDamage=()=>assert.equal(ownImpactDamage(hurt(p)),true);
 applyImpact(event(),false,false);
 assert.equal(p.hits.length,1);assert.equal(ownImpactDamage(hurt(p)),false);
 assert.ok(p.messages.some(s=>s.includes('motor rechazó llamada')));
 assert.equal(p.pushes.length,1,'Una excepción de daño no deshabilita el empuje V3');
});

test('Daño por distancia: cifra letal cercana conserva custodia, admite mitigación y V3 no permite desactivar empuje',()=>{
 const near=new Player('near',{...center,x:106}),mitigated=new Player('mitigated',{...center,x:106}),blocked=new Player('blocked');
 near.onDamage=amount=>{near.health=Math.max(0,near.health-amount);};
 // Mitigación simulada: este caso no acredita armaduras ni resistencia de Bedrock.
 mitigated.onDamage=amount=>{mitigated.health=Math.max(0,mitigated.health-amount*.25);};blocked.inventoryBlocked=true;
 world.players=[near,mitigated,blocked];applyImpact(event(),false,false);
 assert.equal(near.hits[0].amount,22.5);assert.equal(near.health,0);assert.equal(near.pushes.length,0);
 assert.equal(mitigated.hits[0].amount,22.5);assert.equal(mitigated.health,14.375);assert.equal(mitigated.pushes.length,1);
 assert.equal(blocked.hits.length,0);assert.equal(blocked.health,20);assert.equal(blocked.pushes.length,1);
 for(const p of world.players){assert.equal(p.inventoryRuns,1);assert.ok(p.cameraClears>=1);}
 const legacy=new Player('legacy');world.players=[legacy];applyImpact({...event(),impactV3:false},false,false);
 assert.equal(legacy.hits.length,1);assert.equal(legacy.pushes.length,0,'El parámetro de eventos anteriores sigue interpretándose igual');
});

test('Daño ambiental: preflight bloqueado omite solo el golpe y mantiene empuje directo',()=>{
 const p=new Player('cursor');world.players=[p];p.inventoryBlocked=true;
 applyImpact(event(),true,false);
 assert.equal(p.inventoryRuns,1);assert.equal(p.hits.length,0);assert.equal(p.pushes.length,1);
 assert.ok(p.messages.some(s=>s.includes('cursor ocupado')));assert.equal(ownImpactDamage(hurt(p)),false);
});

test('Daño ambiental: centro se empuja de inmediato; fallecido no recibe empuje',()=>{
 const live=new Player('live'),dead=new Player('dead');world.players=[live,dead];
 live.onDamage=()=>assert.equal(live.pushes.length,0);
 dead.onDamage=()=>{dead.health=0;};
 applyImpact(event(),true,false);
 assert.equal(live.hits.length,1);assert.equal(live.pushes.length,1);assert.deepEqual(live.location,center);
 assert.equal(dead.hits.length,1);assert.equal(dead.pushes.length,0);
 assert.ok(live.pushes[0].horizontal.x>0);assert.ok(live.pushes[0].vertical>0);
});

test('Daño ambiental: ámbitos y modos excluidos no abren custodia ni llaman applyDamage',()=>{
 const creative=new Player('creative'),spectator=new Player('spectator'),far=new Player('far',{...center,x:125}),nether=new Player('nether'),dead=new Player('dead');
 creative.mode=GameMode.Creative;spectator.mode=GameMode.Spectator;nether.dimension.id='minecraft:nether';dead.health=0;
 world.players=[creative,spectator,far,nether,dead];applyImpact(event(),true,false);
 for(const p of world.players){assert.equal(p.hits.length,0,p.id);assert.equal(p.inventoryRuns,0,p.id);}
 assert.equal(creative.pushes.length,1);for(const p of [spectator,far,nether,dead])assert.equal(p.pushes.length,0,p.id);
});

test('Daño ambiental: diagnóstico distingue respuesta false, contexto y cancelación observada',()=>{
 const p=new Player('diagnostic');world.players=[p];p.damageResult=false;p.resistance={amplifier:4};
 p.onDamage=()=>{const before=hurt(p);before.cancel=true;ownImpactDamage(before);};
 const lines=[],warn=console.warn;console.warn=text=>lines.push(text);
 try{applyImpact(event(),false,true);}finally{console.warn=warn;}
 assert.equal(lines.length,1);assert.match(lines[0],/aplicado=false/);assert.match(lines[0],/causa=fallingBlock; origen=ambiental/);
 assert.match(lines[0],/dificultad=peaceful; salud=20->20/);assert.match(lines[0],/resistencia=4; before=true; cancelObservado=true/);
 assert.equal(p.hits.length,1);
});
