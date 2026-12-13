// Sonda aislada: daño nativo repetido y trayectoria. Sin jugador ni validación visual.
import {world,system,EntityDamageCause,Difficulty} from '@minecraft/server';
import {EQUIPMENT as C,SACRIFICE_REACTION as R} from './config/Equipment.js';
const wait=t=>new Promise(resolve=>system.runTimeout(resolve,t));
const area='venue_drain_probe',mobs=[];
const check=(ok,msg)=>{if(!ok)throw Error(msg);};
world.afterEvents.worldLoad.subscribe(()=>system.runTimeout(()=>void run(),20));
async function run(){
 const d=world.getDimension('overworld'),hurt=[],previousDifficulty=world.getDifficulty();
 world.setDifficulty(Difficulty.Normal);
 const listener=e=>{if(mobs.some(m=>m.id===e.hurtEntity.id))hurt.push({id:e.hurtEntity.id,damage:e.damage,cause:e.damageSource.cause,tick:system.currentTick});};
 world.afterEvents.entityHurt.subscribe(listener);
 try{
  if(!world.tickingAreaManager.hasTickingArea(area))await world.tickingAreaManager.createTickingArea(area,{dimension:d,from:{x:112,y:190,z:112},to:{x:143,y:250,z:143}});
  const trials=[];
  for(const [protection,amount] of [['none',1],['armor',1],['resistance',1],['absorption',1]]){
   const m=d.spawnEntity('minecraft:husk',{x:116,y:220,z:116});mobs.push(m);
   m.addEffect('levitation',200,{amplifier:0,showParticles:false});
   if(protection==='armor')m.runCommand('replaceitem entity @s slot.armor.chest 0 minecraft:netherite_chestplate');
   if(protection==='resistance')m.addEffect('resistance',200,{amplifier:4});
   if(protection==='absorption')m.addEffect('absorption',200,{amplifier:1});
   const hp=m.getComponent('minecraft:health'),before=hp.currentValue,steps=[];
   for(let i=0;i<(protection==='absorption'?9:C.cut.drainSteps);i++){await wait(C.cut.drainIntervalTicks);const pre=hp.currentValue;const accepted=m.applyDamage(amount,{cause:EntityDamageCause.override});steps.push({accepted,before:pre,after:hp.currentValue});}
   await wait(1);
   check(steps.every(x=>x.accepted),'Pagos nativos rechazados');
   check(hp.currentValue===before-(protection==='absorption'?1:C.cut.hp),'Saldo nativo '+protection);
   check(hurt.filter(e=>e.id===m.id).length===steps.length,'Falta evento nativo '+protection);
   trials.push({amount,protection,before,after:hp.currentValue,steps,events:hurt.filter(e=>e.id===m.id).map(({id,...x})=>x)});
   m.remove();
  }
  // Ruta aprobada: coste rojo directo conserva los ocho HP de Absorción.
  const absorbed=d.spawnEntity('minecraft:husk',{x:116,y:220,z:116});mobs.push(absorbed);
  absorbed.addEffect('levitation',200,{amplifier:0,showParticles:false});
  absorbed.addEffect('absorption',200,{amplifier:1});
  const ah=absorbed.getComponent('minecraft:health');
  for(let i=0;i<C.cut.drainSteps;i++){
   await wait(C.cut.drainIntervalTicks);ah.setCurrentValue(ah.currentValue-C.cut.hp/C.cut.drainSteps);
   absorbed.playAnimation(R.animation,{controller:R.controller,blendOutTime:.02});
  }
  check(ah.currentValue===16,'Coste directo rojo con Absorción');
  check(!!absorbed.getEffect('absorption'),'Absorción sigue activa');
  check(!hurt.some(e=>e.id===absorbed.id),'Reacción cosmética no produce daño nativo');
  const redAfterPayment=ah.currentValue;
  for(let i=0;i<9;i++){await wait(4);check(absorbed.applyDamage(1,{cause:EntityDamageCause.override}),'Sonda de saldo dorado');}
  check(ah.currentValue===15,'Los ocho HP dorados se conservaron');
  const cosmetic={redAfterPayment,goldenHpPreserved:8,animationCalls:4,redAfterNineProbeHits:ah.currentValue};absorbed.remove();
  // Comparación con las mismas condiciones, sin suelo ni techo cerca.
  const trajectories=[];
  for(const lift of [.35,C.pulse.lift]){
   const m=d.spawnEntity('minecraft:cow',{x:120,y:220,z:120});mobs.push(m);
   m.applyKnockback({x:1.2,z:0},lift);m.addEffect('slow_falling',C.pulse.slowFallTicks,{amplifier:0,showParticles:true});
   const start=m.location;let maxRise=0,peakTick=0;
   for(let tick=1;tick<=60;tick++){await wait(1);const rise=m.location.y-start.y;if(rise>maxRise){maxRise=rise;peakTick=tick;}}
   trajectories.push({lift,maxRise,peakTick,heightAt60:m.location.y-start.y});m.remove();
  }
  console.warn('[Venue drain probe] PASS '+JSON.stringify({trials,cosmetic,trajectories,limits:'Mobs sin Player: reacción visual, controles y armadura del jugador pendientes'}));
 }catch(e){console.error('[Venue drain probe] FAIL '+String(e));}
 finally{world.setDifficulty(previousDifficulty);world.afterEvents.entityHurt.unsubscribe(listener);for(const m of mobs)try{if(m.isValid)m.remove();}catch{}if(world.tickingAreaManager.hasTickingArea(area))world.tickingAreaManager.removeTickingArea(area);}
}
