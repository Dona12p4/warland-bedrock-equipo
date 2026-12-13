// Sonda exclusiva de Venue Smoke. No hay Player: no acredita controles ni render.
import {world,system,ItemStack,MolangVariableMap,EntityDamageCause} from '@minecraft/server';
import {EQUIPMENT as C,EQUIPMENT_FX as F} from './config/Equipment.js';
const area='venue_abilities_probe';
const check=(ok,text)=>{if(!ok)throw Error(text);};
world.afterEvents.worldLoad.subscribe(()=>system.runTimeout(()=>void run(),20));
async function run(){
 let mob;
 try{
  const dimension=world.getDimension('overworld');
  if(!world.tickingAreaManager.hasTickingArea(area))await world.tickingAreaManager.createTickingArea(area,{dimension,from:{x:112,y:218,z:112},to:{x:127,y:223,z:127}});
  mob=dimension.spawnEntity('minecraft:cow',{x:116,y:220,z:116});
  const effects=[];
  for(const [name,amplifier,duration] of [['slow_falling',0,C.pulse.slowFallTicks],['wither',1,C.cut.witherTicks]]){
   const returned=mob.addEffect(name,duration,{amplifier,showParticles:true}),current=mob.getEffect(name);
   check(current?.amplifier===amplifier&&current.duration===duration,'Efecto nativo '+name);
   effects.push({name,amplifier,duration:current.duration,returnType:typeof returned,returnsEffect:!!returned});
  }
  // Saldo leído tras cada operación, sin aproximar daño nominal con armadura.
  const health=mob.getComponent('minecraft:health'),before=health.currentValue;
  for(let i=0;i<C.cut.drainSteps;i++)health.setCurrentValue(health.currentValue-C.cut.hp/C.cut.drainSteps);
  check(health.currentValue===before-4,'Cuatro pagos nativos de1HP');
  const damageBefore=health.currentValue;
  check(mob.applyDamage(4,{cause:EntityDamageCause.entityAttack}),'applyDamage nativo');
  check(health.currentValue===damageBefore-4,'Daño nominal sin armadura');
  const items=[];
  for(const id of [C.spear,C.scythe]){
   const item=new ItemStack(id),durability=item.getComponent('minecraft:durability'),cooldown=item.getComponent('minecraft:cooldown');
   check(durability&&cooldown,'Componentes de arma');
   if(id===C.spear){durability.damage+=C.pulse.durability;check(durability.damage===12,'Coste durabilidad');}
   items.push({id,maxDurability:durability.maxDurability,damage:durability.damage,cooldownTicks:cooldown.cooldownTicks,category:cooldown.cooldownCategory});
  }
  const vars=new MolangVariableMap();vars.setVector3('variable.venue_forward',{x:0,y:0,z:1});
  for(const id of Object.values(F))dimension.spawnParticle(id,{x:116,y:221,z:116},vars);
  console.warn('[Venue abilities probe] PASS '+JSON.stringify({effects,items,paymentSteps:4,totalHp:4,secondaryDamage:4,particleCalls:Object.values(F).length,limits:'Sin Player, controles, drenaje temporal, UI, inmunidad y render requieren cliente'}));
 }catch(error){console.error('[Venue abilities probe] FAIL '+String(error));}
 finally{try{mob?.remove();}finally{if(world.tickingAreaManager.hasTickingArea(area))world.tickingAreaManager.removeTickingArea(area);}}
}
