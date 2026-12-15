import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';

const api='data:text/javascript,'+encodeURIComponent(`
const signal=()=>({subscribe(f){this.emit=f;}});
export const world={players:[],getAllPlayers(){return this.players;},
 beforeEvents:{entityHurt:signal(),effectAdd:signal()},afterEvents:{playerSpawn:signal(),playerLeave:signal(),playerDimensionChange:signal(),entityDie:signal()}};
export const system={currentTick:1,runInterval(f){this.update=f;}};
export const ItemStack=class {};
export const EntityDamageCause={fall:'fall'},GameMode={Spectator:'spectator'},EquipmentSlot={Feet:'feet'};
export class Player {
 isValid=true;id='player';isOnGround=true;isSprinting=false;props=new Map();effect=undefined;reads=0;at=64;
 get location(){this.reads++;return {x:0,y:this.at,z:0};}
 get dimension(){return {id:this.dim??'overworld'};}
 getComponent(k){
  if(k==='minecraft:equippable')return {getEquipment:()=>({typeId:'minecraft:leather_boots',getDynamicProperty:()=>2}),getEquipmentSlot:()=>undefined};
  if(k==='minecraft:riding')this.reads++;
 }
 getGameMode(){this.reads++;return 'survival';}
 getEffect(){return this.effect;}
 addEffect(_id,duration,{amplifier}){return this.effect={duration,amplifier};}
 removeEffect(){this.effect=undefined;}
 getVelocity(){return {x:0,y:.72,z:0};}
 getDynamicProperty(k){return this.props.get(k);}
 setDynamicProperty(k,v){this.props.set(k,v);}
}
`);
registerHooks({resolve(id,context,next){return id==='@minecraft/server'?{url:api,shortCircuit:true}:next(id,context);}});
const {Player,world,system}=await import('@minecraft/server');
const {registerKineticLeap,KINETIC}=await import('../src/bedrock/KineticLeap.js');
registerKineticLeap();
const tick=()=>{system.currentTick++;system.update();};

test('Impulso Cinético omite físicas en reposo y conserva salto, recarga y aterrizaje tras dejar de esprintar',()=>{
 const p=new Player();world.players=[p];
 for(let i=0;i<20;i++)tick();
 assert.equal(p.reads,0);
 p.isSprinting=true;tick();assert.equal(p.effect.amplifier,2);
 p.at+=.72;p.isOnGround=false;p.isSprinting=false;tick();
 assert.equal(p.effect,undefined);assert.ok(p.getDynamicProperty(KINETIC.cooldown));
 p.at=68;tick();p.at=64;p.isOnGround=true;tick();
 const hurt={hurtEntity:p,damageSource:{cause:'fall'},damage:2,cancel:false};
 world.beforeEvents.entityHurt.emit(hurt);assert.equal(hurt.cancel,true);
});

test('Impulso Cinético: en el End no se arma, y entrar al End libera la concesión sin cambiar la recarga',()=>{
 const p=new Player();world.players=[p];tick();tick();
 p.isSprinting=true;tick();assert.equal(p.effect.amplifier,2);
 p.dim='minecraft:the_end';world.afterEvents.playerDimensionChange.emit({player:p});
 assert.equal(p.effect,undefined);assert.equal(p.getDynamicProperty(KINETIC.cooldown),undefined);
 for(let i=0;i<5;i++)tick();assert.equal(p.effect,undefined);
 p.dim='the_end';tick();assert.equal(p.effect,undefined);
 p.dim='minecraft:overworld';tick();assert.equal(p.effect.amplifier,2);
});
