import {world} from '@minecraft/server';
import {combatLineClear} from './java-combat-rules.js';
// Longer native arm reach must never become attacks through solid walls.
const melee=new Set(['warland:shadow_boss_prototype','warland:palpador_prototype','warland:rastreador_prototype','warland:garganta_abierta_prototype']);
world.beforeEvents.entityHurt.subscribe(e=>{
 const a=e.damageSource.damagingEntity,b=e.hurtEntity;
 if(e.cancel||e.damageSource.cause!=='entityAttack'||!a||!melee.has(a.typeId)||a.dimension.id!==b.dimension.id)return;
 // Phase 2 removes melee. The pulse already checks visibility for witnesses
 // and deliberately follows its locked target; keep normal armor mitigation.
 if(a.typeId==='warland:garganta_abierta_prototype'&&a.getProperty('warland:phase')===2)return;
 const from={x:a.location.x,y:a.location.y+Math.min(1.5,a.typeId.includes('rastreador')?.8:1.5),z:a.location.z};
 try{
  for(const to of [b.getHeadLocation(),{...b.location,y:b.location.y+.6}]){
   if(combatLineClear(a.dimension,from,to))return;
  }
  e.cancel=true;
 }catch{e.cancel=true;}
});
