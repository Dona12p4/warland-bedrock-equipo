import assert from 'node:assert/strict';
import test from 'node:test';
import {registerHooks} from 'node:module';

const moduleURL=source=>'data:text/javascript,'+encodeURIComponent(source);
const engine=moduleURL(`
export const EntityDamageCause={fall:'fall'};export const Direction={Up:'Up',Down:'Down',North:'North',South:'South',East:'East',West:'West'},GameMode={Spectator:'spectator',Creative:'creative'};
const signal=()=>({subscribe(f){this.fire=f;},fire(){}});
export const system={currentTick:0,scheduled:[],run(f){this.scheduled.push(f);},runInterval(f){this.step=f;}};
const xyz={x:8,y:65,z:0};
export const anchor={location:xyz,...xyz,typeId:'minecraft:stone',permutation:{getAllStates:()=>({})},matches(id){return this.typeId===id;}};
const hit={block:anchor,face:Direction.West,faceLocation:{x:0,y:.45,z:.5}};
export const dim={id:'overworld',tips:[],getEntities({type}){return this.tips.filter(t=>t.typeId===type&&t.isValid);},
 getBlock(){return anchor;},getBlockFromRay(p,dir,opts){return this.ray?this.ray(p,dir,opts):hit;},playSound(){},
 spawnEntity(typeId,position){
  const e={id:String(this.tips.length),typeId,location:position,isValid:true,remove(){this.isValid=false;},
    setRotation(){},setProperty(){},teleport(p){this.location=p;}};
  this.tips.push(e);return e;
 }};
export const world={beforeEvents:{entityHurt:signal()},getDimension(){return dim;},afterEvents:Object.fromEntries(['playerLeave','playerDimensionChange','entityDie','entityLoad','playerHotbarSelectedSlotChange'].map(k=>[k,signal()]))};
export class Player {
 id='user';dimension=dim;location={x:.5,y:64,z:.5};selectedSlotIndex=0;isValid=true;props=new Map();impulses=[];cooldowns=[];animations=0;
 wear={damage:0,maxDurability:2031,getDamageChance:()=>100};
 item={typeId:'warland_venue:molt_hook',getDynamicProperty:k=>this.ranks?.[k],getComponent:k=>k==='minecraft:durability'?this.wear:undefined};
 getComponent(id){if(id==='minecraft:inventory')return {container:{getItem:()=>this.item,getSlot:()=>({getItem:()=>this.item,setItem:i=>{this.item=i;}})}};}
 playSound(){}
 getDynamicProperty(k){return this.props.get(k);} setDynamicProperty(k,v){this.props.set(k,v);}
 getGameMode(){return 'survival';}getHeadLocation(){return {x:.5,y:65.6,z:.5};}
 getBlockFromViewDirection(opts){this.budget=opts.maxDistance;return this.miss?undefined:(this.aim??hit);}getViewDirection(){return {x:1,y:0,z:0};}
 getRotation(){return {x:0,y:-90};}getVelocity(){return {x:0,y:0,z:0};}
 applyImpulse(v){this.impulses.push(v);}startItemCooldown(id,t){this.cooldowns.push(t);}playAnimation(){this.animations++;}
 onScreenDisplay={setActionBar:t=>{this.text=t;}};
}
`);
registerHooks({resolve(id,context,next){
  if(id==='@minecraft/server')return {url:engine,shortCircuit:true};
  if(id==='./Presentation.js'&&context.parentURL?.endsWith('/bedrock/MoltHook.js'))
    return {url:moduleURL('export const isCameraActive=()=>false'),shortCircuit:true};
  return next(id,context);
}});
const {system,world,dim,Player}=await import('@minecraft/server');
const {registerMoltHook,registerMoltHookComponent,hookLanding,hookHitPoint}=await import('../src/bedrock/MoltHook.js');
const {MOLT_HOOK:C}=await import('../src/equipment/MoltHook.js');
let component;
registerMoltHookComponent({registerCustomComponent(id,c){assert.equal(id,C.item);component=c;}});
const oldTip=dim.spawnEntity(C.tip,{x:0,y:0,z:0});
const unrelated=dim.spawnEntity('minecraft:cow',{x:0,y:0,z:0});
registerMoltHook();
function advance(ticks){
  for(let n=0;n<ticks;n++){system.currentTick++;system.scheduled.splice(0).forEach(f=>f());system.step();}
}
test('Gancho: un único disparo por usar en bloque + aire, incluso al reconectar antes del fin del gesto',()=>{
  const p=new Player();
  p.miss=true;component.onUse({source:p});assert.equal(p.props.size,0);assert.equal(p.wear.damage,0);assert.ok(p.text.includes('2–25'));
  p.miss=false;component.onUseOn({source:p});component.onUse({source:p});
  assert.equal(p.animations,1);assert.equal(p.wear.damage,1);assert.deepEqual(p.cooldowns,[85]);
  advance(C.pull+1);assert.ok(p.impulses.length>0);const count=p.impulses.length;
  const [tip]=dim.getEntities({type:C.tip});assert.ok(tip);
  world.afterEvents.entityLoad.fire({entity:tip});advance(1);assert.equal(tip.isValid,true);
  p.selectedSlotIndex=1;world.afterEvents.playerHotbarSelectedSlotChange.fire({player:p,newSlotSelected:1});
  assert.equal(tip.isValid,false);assert.equal(p.cooldowns.at(-1),0);
  const atCut=p.impulses.length;advance(12);assert.equal(p.impulses.length,atCut);
  world.afterEvents.playerLeave.fire({playerId:p.id});component.onUse({source:p});
  assert.ok(atCut>=count);assert.equal(p.animations,1);
});
test('Gancho: limpia sólo cabezales huérfanos al cargar el mundo y al cargar después un chunk',()=>{
  assert.equal(oldTip.isValid,false);assert.ok(unrelated.isValid);
  const late=dim.spawnEntity(C.tip,{x:2,y:64,z:6});world.afterEvents.entityLoad.fire({entity:late});
  advance(1);assert.equal(late.isValid,false);assert.ok(unrelated.isValid);
});

test('Gancho: mantiene una cara a distancia fraccionaria, incluso si el segundo rayo roza el borde',()=>{
  const p=new Player();
  const budgets=[];
  dim.ray=(at,dir,{maxDistance})=>{
    budgets.push(maxDistance);
    return undefined;
  };
  try{
    component.onUse({source:p});advance(C.pull+1);
    assert.ok(p.impulses.length>0);
    assert.ok(budgets.length>3&&budgets.every(Number.isInteger));
    assert.equal(p.text,undefined);
  }finally{world.afterEvents.playerLeave.fire({playerId:p.id});delete dim.ray;}
});
test('Gancho: una pared corta la cuerda y romper el bloque original pierde el anclaje',()=>{
  for(const mode of ['wall','removed']){
    const p=new Player();
    component.onUse({source:p});
    const b=dim.getBlock();
    if(mode==='removed')b.typeId='minecraft:air';
    else dim.ray=()=>({block:{location:{x:3,y:65,z:0},x:3,y:65,z:0},faceLocation:{x:0,y:.5,z:.5}});
    try{
      advance(2);
      assert.ok(p.text.includes(mode==='wall'?'camino bloqueado':'anclaje perdido'));
      assert.equal(p.impulses.length,0);
    }finally{b.typeId='minecraft:stone';delete dim.ray;world.afterEvents.playerLeave.fire({playerId:p.id});}
  }
});


test('El disparo lee ambos encantamientos del objeto usado, guarda la recarga y usa el alcance de la fibra equipado',()=>{
  for(const [reach,reel,distance,duration] of [[2,1,40,70],[1,2,32,55],['2',9,25,85]]){
    const p=new Player();p.ranks={'warland_venue:hook_reach':reach,'warland_venue:hook_reel':reel};
    component.onUse({source:p});assert.equal(p.budget,distance);
    assert.equal(p.cooldowns[0],duration);assert.equal(p.animations,1);
    world.afterEvents.playerLeave.fire({playerId:p.id});
  }
});
test('Sondeo real del adaptador: golpe lateral e inferior en hojas asciende al borde disponible; un techo sin salida conserva el destino inferior',()=>{
  const block=(x,y,z,type='minecraft:oak_leaves')=>({location:{x,y,z},x,y,z,typeId:type,isAir:false,isLiquid:false});
  const base=block(6,7,0),topHit={block:base,face:'Up',faceLocation:{x:.5,y:1,z:.5}};
  const p={x:5,y:2,z:.5};
  const volume={getBlock:()=>({isAir:true}),getBlockFromRay(_at,dir){return dir.y<0?topHit:undefined;}};
  const side={block:base,face:'West',faceLocation:{x:0,y:.1,z:.5}};
  const lateral=hookLanding(volume,side,p);
  assert.ok(lateral.lip&&lateral.end.y>8&&lateral.lip.x<6);
  const underside={block:base,face:'Down',faceLocation:{x:.5,y:0,z:.5}};
  const isolated=hookLanding(volume,underside,p);assert.ok(isolated.under&&isolated.lip&&isolated.end.y>8);
  volume.getBlockFromRay=(at,dir)=>dir.y<0?topHit:(at.y<7?{block:block(Math.floor(at.x),7,Math.floor(at.z)),faceLocation:{x:.5,y:0,z:.5}}:undefined);
  const roof=hookLanding(volume,underside,p);assert.ok(!roof.lip&&roof.end.y<=5);
});


test('BDS 1.26.70: fracción cero en cara positiva corresponde al borde de la celda, las colisiones de losas conservan su fracción',()=>{
  const block={x:-19,y:201,z:-5};
  for(const [face,expected] of [['Up',[-19,202,-5]],['Down',[-19,201,-5]],['East',[-18,201,-5]],['West',[-19,201,-5]],['South',[-19,201,-4]],['North',[-19,201,-5]]]){
    const p=hookHitPoint({block,face,faceLocation:{x:0,y:0,z:0}});
    assert.deepEqual([p.x,p.y,p.z],expected);
  }
  for(const portion of [.5,.9375,1])assert.equal(hookHitPoint({block,face:'Up',faceLocation:{x:0,y:portion,z:0}}).y,201+portion);
});


test('Una repisa con exactamente dos bloques libres usa el paso bajo y un hueco de uno no entra',()=>{
  const base={x:6,y:7,z:0},block={...base,location:base};
  const side={block,face:'West',faceLocation:{x:0,y:.45,z:.5}};
  const feet={x:2,y:6,z:.5};
  for(const height of [1,2,3]){
    const world={getBlock:()=>({isAir:true}),getBlockFromRay:(p,dir)=>dir.y<0?
      {block,face:'Up',faceLocation:{x:.5,y:0,z:.5}}:
      {block:{x:Math.floor(p.x),y:8+height,z:Math.floor(p.z)},face:'Down',faceLocation:{x:.5,y:0,z:.5}}};
    const dest=hookLanding(world,side,feet);
    if(height===1)assert.equal(dest.lip,undefined);
    else{assert.ok(dest.lip);assert.equal(dest.low,height===2);}
  }
});

test('El último uso del gancho completa la tracción aunque ya se haya roto',()=>{
 const p=new Player();p.wear.damage=2031;
 try{component.onUse({source:p});assert.equal(p.item,undefined);advance(C.pull+1);assert.ok(p.impulses.length);}
 finally{world.afterEvents.playerLeave.fire({playerId:p.id});}
});
test('Sólo la caída sobre el suelo anclado se amortigua, una vez por lanzamiento',()=>{
 for(const mode of ['ok','otro suelo','otro daño','anclaje perdido','cambio de mano','fallido','recogido']){
  const p=new Player(),block=dim.getBlock();p.location={x:8.5,y:78,z:.5};
  p.getHeadLocation=()=>({...p.location,y:p.location.y+1.6});
  p.aim={block,face:'Up',faceLocation:{x:.5,y:1,z:.5}};p.miss=mode==='fallido';
  try{
   component.onUse({source:p});
   if(mode==='ok'){p.location.y-=3.5;advance(1);}
   if(mode==='recogido')advance(C.end);
   p.location={x:mode==='otro suelo'?10.5:8.5,y:66,z:.5};
   if(mode==='anclaje perdido')block.typeId='minecraft:air';
   if(mode==='cambio de mano')p.selectedSlotIndex=1;
   const e={hurtEntity:p,damageSource:{cause:mode==='otro daño'?'attack':'fall'},cancel:false};
   world.beforeEvents.entityHurt.fire(e);assert.equal(e.cancel,mode==='ok',mode);
   e.cancel=false;world.beforeEvents.entityHurt.fire(e);assert.equal(e.cancel,false);
  }finally{block.typeId='minecraft:stone';world.afterEvents.playerLeave.fire({playerId:p.id});}
 }
});

test('Gancho: en el End no dispara, avisa y no gasta recarga, desgaste ni animación',()=>{
  const p=new Player();p.dimension={...dim,id:'minecraft:the_end'};
  component.onUse({source:p});component.onUseOn({source:p});
  assert.equal(p.text,'§7El Umbral bloquea el desplazamiento de este objeto.');
  assert.equal(p.props.size,0);assert.equal(p.wear.damage,0);assert.equal(p.animations,0);assert.deepEqual(p.cooldowns,[]);
});
