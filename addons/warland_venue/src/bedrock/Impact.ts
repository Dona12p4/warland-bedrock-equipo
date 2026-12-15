import {world,system,Player,GameMode,EntityDamageCause,type EntityHurtBeforeEvent} from '@minecraft/server';
import type {EventRecord} from '../core/Types.js';
import {distanceXZ,inCylinder} from '../core/Rules.js';
import {IMPACT,impactDamage,impactStrength,impulse} from '../events/meteor/ImpactPlan.js';
import {withImpactInventory} from './InventoryImpact.js';
import {clearOwnedCamera} from './Presentation.js';
import {MSG} from '../config/Messages.js';
import {tickPlayers} from './TickPlayers.js';
// Daño ambiental: atribuirlo a un mob puede anularlo en Pacífico. El permiso
// propio solo existe durante applyDamage y se consume en un único before-event.
type ImpactCall={observed:boolean;cancelled?:boolean};
const applying=new Map<string,ImpactCall>();
const FALL='warland_venue:impact_fall_started';
export function ownImpactDamage(event:EntityHurtBeforeEvent):boolean{
 const call=applying.get(event.hurtEntity.id),source=event.damageSource;
 if(!call||call.observed||source.cause!==EntityDamageCause.fallingBlock||source.damagingEntity||source.damagingProjectile)return false;
 call.observed=true;call.cancelled=event.cancel;
 return true; // Nunca revoca event.cancel establecido por otro suscriptor.
}
export function pushPlayer(player:Player,e:EventRecord,power:number):void{
 if(!player.isValid||(player.getComponent('minecraft:health')?.currentValue??0)<=0||player.getGameMode()===GameMode.Spectator)return;
 try{clearOwnedCamera(player);}catch{/* La devolución de cámara no debe impedir el impulso físico. */}
 const v=impulse(player.location,e.center,power),prior=player.getDynamicProperty(FALL);
 player.setDynamicProperty(FALL,Date.now());
 try{player.applyKnockback(v.horizontal,v.vertical);}catch(error){player.setDynamicProperty(FALL,prior);throw error;}
}
/** Solo caída causada por retirar un bloque propio que sostenía al jugador. */
export function protectRemovalFall(player:Player):void{
 if(player.isValid)player.setDynamicProperty(FALL,Date.now());
}
export function applyImpact(e:EventRecord,knockback:boolean,diagnostics:boolean):void{
 for(const p of world.getAllPlayers()){
  let move=false,power=0;
  try{
   if(!inCylinder(p.location,p.dimension.id,e,IMPACT.radius))continue;
   const distance=distanceXZ(p.location,e.center),damage=impactDamage(distance);power=impactStrength(distance);
   if(damage<=0||(p.getComponent('minecraft:health')?.currentValue??0)<=0)continue;
   const mode=p.getGameMode();
   move=(e.impactV3===true||knockback)&&mode!==GameMode.Spectator;
   if(mode===GameMode.Creative||mode===GameMode.Spectator){p.sendMessage(MSG.impactCreative);}
   else{
    clearOwnedCamera(p);
    const call:ImpactCall={observed:false},before=p.getComponent('minecraft:health')?.currentValue;
    let difficulty:string='no disponible',resistance:number|undefined;
    if(diagnostics)try{difficulty=world.getDifficulty();resistance=p.getEffect('resistance')?.amplifier;}catch{/* Contexto opcional. */}
    const outcome=withImpactInventory(p,()=>{
     applying.set(p.id,call);
     try{return p.applyDamage(damage,{cause:EntityDamageCause.fallingBlock});}
     finally{applying.delete(p.id);}
    });
    if(outcome.reason)p.sendMessage(`${MSG.impactInventoryNotice} ${outcome.reason}`);
    if(diagnostics)try{
     let after:number|undefined;
     try{if(p.isValid)after=p.getComponent('minecraft:health')?.currentValue;}catch{/* Jugador ya no disponible tras morir. */}
     console.warn(`[Venue diagnóstico] ${e.id}: golpe ${damage} a ${distance.toFixed(1)} bloques; aplicado=${outcome.applied}; causa=fallingBlock; origen=ambiental; modo=${mode}; dificultad=${difficulty}; salud=${before}->${after??'no disponible'}; resistencia=${resistance??'ninguna'}; before=${call.observed}; cancelObservado=${call.cancelled??'sin evento'}; ${outcome.reason??''}`);
    }catch{/* El diagnóstico no interrumpe el empuje ni reintenta el golpe. */}
   }
  }catch(error){try{p.sendMessage(`${MSG.impactInventoryNotice} ${String(error)}`);}catch{/* Desconectado. */}}
  if(move)try{pushPlayer(p,e,power);}catch(error){try{p.sendMessage(`${MSG.impactInventoryNotice} ${String(error)}`);}catch{/* Desconectado. */}}
 }
}

// Solo cubre caída derivada de nuestro empuje/retirada; persiste hasta aterrizar, sin invulnerabilidad general.
export function protectImpactFall(event:EntityHurtBeforeEvent):void{
 if(!(event.hurtEntity instanceof Player)||event.damageSource.cause!==EntityDamageCause.fall)return;
 const player=event.hurtEntity,stamp=player.getDynamicProperty(FALL);if(typeof stamp!=='number')return;
 event.cancel=true;
 system.run(()=>{if(player.isValid&&player.getDynamicProperty(FALL)===stamp)player.setDynamicProperty(FALL,undefined);});
}
export function tickImpactFalls(players:ReadonlyArray<Player>=tickPlayers()):void{
 for(const p of players)try{
  const stamp=p.getDynamicProperty(FALL);
  if(typeof stamp==='number'&&Date.now()-stamp>=750&&p.isOnGround)p.setDynamicProperty(FALL,undefined);
 }catch{/* Reentrada conserva el marcador hasta aterrizar; ningún ítem intervenido. */}
}
