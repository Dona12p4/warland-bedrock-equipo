import type {Point} from './RiftLayout.js';

// Player impact only. The crystal has a separate damage budget.
export const HERALD_HIT = {power:20, ceiling:16.8} as const;

// Relative to the native 400 HP pool. New defenders harden the remaining
// health; an increase never heals the boss or changes its HUD percentage.
const enduranceByDefenders = [1, 1.4, 1.8, 2.2] as const;
export function heraldRosterPeak(previous:unknown, present:number):number {
  const saved=typeof previous==='number' && Number.isInteger(previous)?previous:1;
  return Math.min(enduranceByDefenders.length,Math.max(1,saved,present));
}
export function heraldDamageReceived(damage:number,peak:unknown):number {
  return damage/enduranceByDefenders[heraldRosterPeak(peak,0)-1]!;
}

export const HERALD_ATTACKS = {
  1: {name:'tajo', contact:42, end:64, reach:4.45},
  2: {name:'barrido', contact:28, end:56, reach:3.6},
  3: {name:'estocada', contact:22, end:48, reach:5.2},
} as const;
export type HeraldAttack = keyof typeof HERALD_ATTACKS;

// Both posts are north of the crystal. The line between them follows the outer altar step.
export const HERALD_POSTS = [[-2.2,-3.5],[2.2,-3.5]] as const;
export const RECOVERY_TICKS = 30;

export function chooseHeraldAttack(distance:number, previous:HeraldAttack|0):HeraldAttack {
  if(distance>HERALD_ATTACKS[1].reach)return 3;
  if(distance>HERALD_ATTACKS[2].reach)return previous===1?3:1;
  return previous===2?3:previous===1?2:1;
}

// X/Z projection in the committed facing direction. A player can step back,
// dodge the thrust sideways or move behind the sweep during its wind-up.
export function heraldConnects(kind:HeraldAttack,origin:Point,facing:{x:number;z:number},at:Point):boolean{
  const x=at.x-origin.x,z=at.z-origin.z,y=at.y-origin.y;
  const forward=x*facing.x+z*facing.z;
  const side=Math.abs(x*facing.z-z*facing.x);
  if(y < -1.5 || y > 3 || forward < -.05 || Math.hypot(x,z)>HERALD_ATTACKS[kind].reach)return false;
  if(kind===3)return side<=.82;
  return side <= (kind===2?2.25:.48)*forward + .42;
}
