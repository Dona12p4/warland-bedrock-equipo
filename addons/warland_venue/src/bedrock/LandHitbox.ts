import {landBoxes} from '../core/ColossusBody.js';
import type {Entity} from '@minecraft/server';
import type {Journey} from '../core/Colossi.js';
import {landProjection,landReset} from '../core/LandHitbox.js';

const active=new WeakMap<Entity,ReturnType<typeof landProjection>&{boxes:ReturnType<typeof landBoxes>}>();
export const landBody=(actor:Entity)=>active.get(actor);

/** Run after the movement/pose update. During a burrow the physical heading
 * can differ from the saved route. Always use the actual entity rotation. */
export function syncLandHitbox(t:Journey,mob:Entity){
  if(!t.duel||t.phase!=='walk'||t.closing||(t.kind!=='geode_colossus'&&t.kind!=='astral_centipede'))return;
  const front=Number(mob.getProperty('warland_venue:grade_front')??0);
  const rear=t.kind==='geode_colossus'?front:Number(mob.getProperty('warland_venue:grade_rear')??0);
  const pose=landProjection(t.kind,mob.getRotation().y,front,rear);
  const previous=active.get(mob)?.key,next=pose.key;
  if(previous===next)return;
  // On reload an arbitrary old profile may still be active. Subsequent
  // changes remove just that profile. Neither event modifies health or loot.
  active.delete(mob);
  mob.triggerEvent(previous?previous+'_off':landReset);
  mob.triggerEvent(next);
  active.set(mob,{...pose,boxes:landBoxes(t.kind,pose)});
}
