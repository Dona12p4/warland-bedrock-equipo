import {world,system,GameMode,InputButton,ButtonState} from '@minecraft/server';
import {protectSteps} from './echo-contact.js';
import {inSanctuary} from './sanctuary.js';
import {isHostileDefenseTarget} from './hostile-defense.js';
import {suitAt,rootHit,stoke,sneakEdge,damageFactor} from './forge-powers-rules.js';

const HEAT='warland:brasa_heat',ECHO='warland:echo_worn';
const slots=['raiz','brasa','corona'];
const isPlayer=e=>e?.typeId==='minecraft:player';
const near=(a,b,r)=>a.dimension.id===b.dimension.id&&Math.hypot(a.location.x-b.location.x,a.location.y-b.location.y,a.location.z-b.location.z)<=r;
const living=e=>e?.isValid&&(e.getComponent('minecraft:health')?.currentValue??0)>0;
const active=p=>p?.isValid&&isPlayer(p)&&[GameMode.Survival,GameMode.Adventure].includes(p.getGameMode())&&
 !p.hasTag('warland_past_film')&&!p.hasTag('warland_lobby_cinematic')&&!inSanctuary(p.dimension.id,p.location);
function hostile(e){
 if(!e?.isValid||isPlayer(e)||e.typeId==='warland:coloso_pasivo'||e.getComponent('minecraft:tameable')?.isTamed)return false;
 return isHostileDefenseTarget(e)||!!e.getComponent('minecraft:type_family')?.hasTypeFamily('monster');
}
function source(s){
 const a=s.damagingEntity;
 return (s.damagingProjectile?.isValid&&s.damagingProjectile.getComponent('minecraft:projectile')?.owner)||a;
}
export function wornSuit(p){
 const eq=p.getComponent('minecraft:equippable');
 return eq&&suitAt(k=>eq.getEquipment(k)?.typeId);
}
function pulse(d,key,at){
 try{d.spawnParticle('warland:forge_'+key,{...at,y:at.y+.15});}catch{}
}
function push(p,e,power){
 const a=p.location,b=e.location,dx=b.x-a.x,dz=b.z-a.z,n=Math.hypot(dx,dz)||1;
 e.applyKnockback({x:dx/n*power,z:dz/n*power},.32);
}
function allowedArea(e){
 return !inSanctuary(e.dimension.id,e.location)&&living(e);
}
function around(p,r,action){
 for(const e of p.dimension.getEntities({location:p.location,maxDistance:r,closest:32,excludeTypes:['minecraft:item','minecraft:xp_orb']})){
  if(!hostile(e)||!allowedArea(e))continue;
  action(e);
 }
}
function restrain(e){
 const boss=e.typeId==='minecraft:warden'||e.typeId==='minecraft:wither'||e.typeId==='minecraft:ender_dragon'||
  e.typeId==='warland:shadow_boss_prototype'||e.typeId.startsWith('warland_meteor:')||!!e.getComponent('minecraft:boss');
 const slow=e.getEffect('slowness');
 // Do not erase a pre-existing stronger or longer debuff.
 if(!slow||(slow.duration>=0&&slow.duration<=40&&slow.amplifier<(boss?1:10)))
  e.addEffect('slowness',40,{amplifier:boss?1:10,showParticles:false});
 pulse(e.dimension,'roots',e.location);
}
export function registerForgePowers({ready,sameTeam,canAttack}){
 const states=new Map(),crowns=new Map();
 const monitor=protectSteps(p=>active(p)&&wornSuit(p)==='eco');
 const tick=()=>system.currentTick;
 function state(p){
  let s=states.get(p.id);
  if(!s){
   s={};
   for(const k of slots)s[k]={cool:tick()+Math.max(0,Number(p.getDynamicProperty('warland:cd_'+k)??0)-world.getAbsoluteTime())};
   s.raiz.hits=[];s.corona.tap=-100;s.brasa.heat=0;s.brasa.last=-1;
   states.set(p.id,s);
  }
  return s;
 }
 function save(p,s,k){p.setDynamicProperty('warland:cd_'+k,world.getAbsoluteTime()+s[k].cool-tick());}
 function sync(p,off=false){
  const set=!off&&active(p)?wornSuit(p):undefined;
  const quiet=set==='eco';
  monitor(p,quiet);
  if(quiet!==(p.getProperty(ECHO)===true))p.triggerEvent(quiet?'warland:quiet_on':'warland:quiet_off');
  if(set==='corona')crowns.set(p.id,p);else crowns.delete(p.id);
  const s=states.get(p.id);
  if(s&&s.worn!==set){s.raiz.hits=[];s.brasa.heat=0;s.corona.tap=-100;s.worn=set;}
  if((p.getProperty(HEAT)??0)!==(s?.brasa.heat??0))p.setProperty(HEAT,s?.brasa.heat??0);
  return set;
 }
 function protectedByCrown(p){
  for(const other of crowns.values())if(other.isValid&&p.id!==other.id&&near(p,other,8)&&sameTeam(p,other)&&active(other)&&living(other)&&wornSuit(other)==='corona')return true;
  return false;
 }
 function crownTap(p){
  if(!ready()||!active(p)||wornSuit(p)!=='corona')return false;
  const s=state(p);s.worn='corona';
  const fire=sneakEdge(s.corona,tick());
  if(!fire)return false;
  save(p,s,'corona');pulse(p.dimension,'gold',p.location);
  around(p,8,e=>push(p,e,1.35));
  for(const a of p.dimension.getPlayers({location:p.location,maxDistance:8})){
   if(a.id===p.id||!active(a)||!sameTeam(p,a))continue;
   const old=a.getEffect('speed');
   if(!old||(old.amplifier===0&&old.duration>=0&&old.duration<100))a.addEffect('speed',100,{amplifier:0,showParticles:false});
  }
  return true;
 }
 world.afterEvents.playerButtonInput.subscribe(({player,button,newButtonState})=>{
  if(button===InputButton.Sneak&&newButtonState===ButtonState.Pressed)crownTap(player);
 });
 world.beforeEvents.entityHurt.subscribe(e=>{
  const p=e.hurtEntity;
  if(!ready()||e.cancel||e.damage<=0||!isPlayer(p)||!active(p))return;
  const aura=crowns.size>0&&hostile(source(e.damageSource))&&protectedByCrown(p);
  e.damage*=damageFactor(wornSuit(p),e.damageSource.cause,aura);
 });
 world.afterEvents.entityHurt.subscribe(e=>{
  const p=e.hurtEntity;
  if(!ready()||!isPlayer(p)||!(e.damage>0)||!active(p)||!living(p)||wornSuit(p)!=='raiz')return;
  const a=source(e.damageSource);
  if(!a?.isValid||!['entityAttack','projectile','maceSmash'].includes(e.damageSource.cause))return;
  if(isPlayer(a)?a.id===p.id||sameTeam(a,p)||!active(a):!hostile(a))return;
  const s=state(p);s.worn='raiz';
  const fire=rootHit(s.raiz,tick());
  if(!fire)return;
  save(p,s,'raiz');pulse(p.dimension,'green',p.location);
  around(p,4,restrain);
  if(isPlayer(a)&&near(a,p,4)&&canAttack(p,a))restrain(a);
 });
 // Only called for a primary melee hit confirmed by the Java damage clock.
 function landed(p,target,hit){
  if(hit.charge<1||hit.tool==='hand'||!active(p)||wornSuit(p)!=='brasa'||!target?.isValid)return;
  if(isPlayer(target)?!active(target)||sameTeam(p,target)||target.id===p.id||!canAttack(p,target):!hostile(target))return;
  const s=state(p);s.worn='brasa';
  const fire=stoke(s.brasa,tick(),hit.charge);
  p.setProperty(HEAT,s.brasa.heat);
  if(!fire)return;
  save(p,s,'brasa');
  const d=p.dimension,at=target.location;
  pulse(d,'fire',at);
  d.playSound('random.explode',at,{volume:.65,pitch:1.25});
  // No explosion object, fire blocks or secondary damage calls.
  for(const e of d.getEntities({location:at,maxDistance:3,closest:24,excludeTypes:['minecraft:item','minecraft:xp_orb']})){
   if(e.id===p.id||!allowedArea(e))continue;
   if(isPlayer(e)?e.id!==target.id||!active(e)||sameTeam(p,e)||!canAttack(p,e):!hostile(e))continue;
   push(p,e,.95);e.setOnFire(3,true);
  }
 }
 system.runInterval(()=>{if(ready())for(const p of world.getAllPlayers())sync(p);},4);
 world.afterEvents.entityDie.subscribe(({deadEntity:p})=>{
  if(!isPlayer(p))return;
  crowns.delete(p.id);states.delete(p.id);
 });
 world.afterEvents.playerDimensionChange.subscribe(({player})=>{states.delete(player.id);sync(player);});
 world.afterEvents.playerLeave.subscribe(({playerId})=>{
  states.delete(playerId);
  crowns.delete(playerId);
 });
 return {landed,crownTap,sync};
}
