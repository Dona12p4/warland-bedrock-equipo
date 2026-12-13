// Solo Venue Smoke: orden/cancelación nativos sin Player; no valida input ni HUD.
import {world,system,ItemStack,EntityDamageCause} from '@minecraft/server';
import {AttackCooldown} from './equipment/AttackCooldown.js';
const gate=new AttackCooldown(),admissions=new Set(),area='venue_attack_probe';
let actor,targets=[],observations=[],cooldown,item,inside=false;
const check=(ok,text)=>{if(!ok)throw Error(text);};
const delay=ticks=>new Promise(resolve=>system.runTimeout(resolve,ticks));
world.beforeEvents.entityHurt.subscribe(e=>{
 if(!actor||e.damageSource.damagingEntity?.id!==actor.id)return;
 const admitted=admissions.delete(e.hurtEntity.id),ticks=cooldown.cooldownTicks;
 const allowed=admitted||gate.tryAttack(actor.id,system.currentTick,ticks);
 if(!allowed)e.cancel=true;
 observations.push({tick:system.currentTick,target:e.hurtEntity.id,allowed,admitted,synchronous:inside,ticks});
});
world.afterEvents.worldLoad.subscribe(()=>system.runTimeout(()=>void run(),20));
async function run(){
 try{
  check(world.getAllPlayers().length===0,'Sonda sin jugadores');
  const d=world.getDimension('overworld');
  await world.tickingAreaManager.createTickingArea(area,{dimension:d,from:{x:112,y:216,z:112},to:{x:127,y:225,z:127}});
  item=new ItemStack('warland_meteor:void_scythe');cooldown=item.getComponent('minecraft:cooldown');
  check(cooldown?.cooldownTicks===14,'14ticks desde componente generado');
  console.warn('[Venue attack probe] Componente leído fuera de before-event: '+cooldown.cooldownTicks);
  actor=d.spawnEntity('minecraft:cow',{x:116,y:220,z:116});
  targets=Array.from({length:7},(_,i)=>d.spawnEntity('minecraft:cow',{x:118+i%3,y:220,z:118+Math.floor(i/3)}));
  for(const mob of [actor,...targets])mob.addEffect('slow_falling',200,{showParticles:false});
  function attempt(index,expected,admitted=false){
   const target=targets[index],health=target.getComponent('minecraft:health'),before=health.currentValue,n=observations.length;
   if(admitted)admissions.add(target.id);
   inside=true;
   try{target.applyDamage(1,{cause:EntityDamageCause.entityAttack,damagingEntity:actor});}
   finally{inside=false;admissions.delete(target.id);}
   check(observations.length===n+1&&observations.at(-1).synchronous,'beforeHurt se ejecuta durante applyDamage');
   check(observations.at(-1).allowed===expected,'Decisión incorrecta');
   check(health.currentValue===before-(expected?1:0),'Daño cancelado/aceptado nativo');
  }
  const start=system.currentTick;
  attempt(0,true);attempt(1,true,true);attempt(2,true,true);attempt(3,false);
  // Otro ataque a un objetivo distinto no se beneficia de los permisos secundarios.
  await delay(1);attempt(4,false);
  await delay(12);check(system.currentTick-start===13,'Medición tick13');attempt(5,false);
  await delay(1);check(system.currentTick-start===14,'Medición tick14');attempt(6,true);
  await delay(14);const airStart=system.currentTick;
  check(gate.trySwing(actor.id,airStart,cooldown.cooldownTicks),'Reserva al aire');
  await delay(1);attempt(4,false);
  await delay(12);check(system.currentTick-airStart===13,'Aire tick13');attempt(5,false);
  await delay(1);check(system.currentTick-airStart===14,'Aire tick14');attempt(0,true);
  console.warn('[Venue attack probe] PASS '+JSON.stringify({durationTicks:cooldown.cooldownTicks,airReservation:true,observations,limits:'API nativa sin Player; input, animación, startCooldown(Player) y HUD requieren cliente'}));
 }catch(error){console.error('[Venue attack probe] FAIL '+String(error)+' '+error.stack);}
 finally{
  for(const e of [actor,...targets])try{e?.remove();}catch{}
  if(world.tickingAreaManager.hasTickingArea(area))world.tickingAreaManager.removeTickingArea(area);
 }
}
