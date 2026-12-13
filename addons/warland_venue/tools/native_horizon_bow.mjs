// Sonda exclusiva de Venue Smoke: sin Player, no valida disparo/animación móvil.
import {world,system,ItemStack,EnchantmentTypes} from '@minecraft/server';
import {prepareForgeCandidate} from './bedrock/Forge.js';
import {restoreHorizonGravity} from './bedrock/HorizonBow.js';
import {BOW as C} from './config/HorizonBow.js';
const area='venue_bow_probe',position={x:112,y:245,z:112};
const check=(ok,message)=>{if(!ok)throw Error(message);};
world.afterEvents.worldLoad.subscribe(()=>system.runTimeout(()=>void run(),20));
async function run(){let arrow;try{
  const d=world.getDimension('overworld');
  if(!world.tickingAreaManager.hasTickingArea(area))await world.tickingAreaManager.createTickingArea(area,{dimension:d,from:{x:112,y:240,z:112},to:{x:127,y:250,z:127}});
  const base=new ItemStack('minecraft:bow'),bow=new ItemStack(C.id);
  check(base.getComponent('minecraft:durability').maxDurability===384,'Durabilidad base');
  check(bow.getComponent('minecraft:durability').maxDurability===384,'Durabilidad custom');
  const compatible=[];
  for(const type of EnchantmentTypes.getAll()){
    const b=new ItemStack('minecraft:bow'),e=b.getComponent('minecraft:enchantable'),entry={type,level:type.maxLevel};
    if(!e.canAddEnchantment(entry))continue;
    e.addEnchantment(entry);b.nameTag='Arco de prueba';b.setLore(['Laboratorio']);b.setDynamicProperty('warland_venue:bow_probe',42);b.getComponent('minecraft:durability').damage=113;
    const out=prepareForgeCandidate(b,'bow');
    check(out.getComponent('minecraft:enchantable').getEnchantment(type).level===type.maxLevel,'Encantamiento '+type.id);
    check(out.getComponent('minecraft:durability').damage===113&&out.nameTag==='Arco de prueba'&&out.getDynamicProperty('warland_venue:bow_probe')===42,'Metadata/desgaste');
    compatible.push(type.id);
  }
  arrow=d.spawnEntity('minecraft:arrow',position);const projectile=arrow.getComponent('minecraft:projectile'),original=projectile.gravity;
  arrow.setDynamicProperty(C.gravityKey,JSON.stringify({schema:1,original}));arrow.addTag(C.tag);projectile.gravity=original*C.gravityFactor;
  check(Math.abs(projectile.gravity-original*.25)<1e-7,'Gravedad mutable');
  const reduced=projectile.gravity;restoreHorizonGravity(arrow);
  check(Math.abs(projectile.gravity-original)<1e-7&&!arrow.hasTag(C.tag)&&arrow.getDynamicProperty(C.gravityKey)===undefined,'Restauración exacta');
  check(arrow.isValid&&arrow.typeId==='minecraft:arrow','No sustituye/borra flecha');
  console.warn('[Venue bow probe] PASS '+JSON.stringify({compatibleEnchantments:compatible,baseDurability:384,outputDurability:384,transferredDamage:113,originalGravity:original,reducedGravity:reduced,restoredGravity:projectile.gravity,components:bow.getComponents().map(c=>c.typeId),limits:'Sin Player: controles, ammo, daño encantado, owner/eventos, vuelo y FP/TP pendientes'}));
}catch(error){console.error('[Venue bow probe] FAIL '+String(error)+' '+(error.stack??''));}
finally{try{if(arrow?.isValid)arrow.remove();}catch{}try{world.tickingAreaManager.removeTickingArea(area);}catch{}}}
