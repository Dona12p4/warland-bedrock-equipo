import type {Entity} from '@minecraft/server';
import type {ColossusAudit} from '../core/ColossusAudit.js';

import type {ColossusCombat} from '../core/ColossusCombat.js';

// Scope strictly to the synchronous encounter update. Never intercept another system's damage events.
let current:ColossusAudit|undefined;
let active:ColossusCombat|undefined;
let canStrike:(()=>boolean)|undefined;
export function monitorEncounter(audit:ColossusAudit|undefined,run:()=>void,combat?:ColossusCombat,eligible?:()=>boolean){
  const outer=current,previous=active,previousGate=canStrike;active=combat;canStrike=eligible;
  current=audit;
  try{run();}finally{current=outer;active=previous;canStrike=previousGate;}
}
export function encounterPressure(id:string){return active?.pressure(id);}
// Base already includes vanilla mitigation, shield and the normal ceiling.
// A committed frenzy doubles that result once, replacing pressure.
export function encounterDamage(base:number,pressured:number,cap:number){
  if(active?.frenzy?.state!=='attack'||base<=0)return pressured;
  return 2*Math.min(cap,base);
}
function hp(target:Entity){
  try{return target.getComponent('minecraft:health')?.currentValue;}catch{return;}
}
export function contactDamage(target:Entity,amount:number,source:Parameters<Entity['applyDamage']>[1]){
  // A projectile or delayed animation can reach its contact after a duel closed.
  if(canStrike&&!canStrike())return false;
  const f=active?.frenzy;
  if(f?.active){
    // Geometry and line of sight were already tested by the species. A blocked
    // or immune hit is still physical contact. Never retry a rejected hit.
    if(!f.contact(target.id))return false;
    current?.frenzyContact(f.action,target.id===f.target);
  }
  const audit=current;
  const before=audit?hp(target):undefined;
  const accepted=target.applyDamage(amount,source);
  if(accepted&&active)active.connected(target.id);
  const after=audit?hp(target):undefined;
  audit?.contact(accepted,before!==undefined&&after!==undefined?before-after:0);
  return accepted;
}
