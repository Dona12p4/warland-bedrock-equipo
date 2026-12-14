import type {Entity,Player} from '@minecraft/server';
import {creatures,type ColossusKind} from '../core/Colossi.js';
import {type ColossusCombat,trialCombat} from '../core/ColossusCombat.js';
import {actionBar} from './ActionBar.js';

const openingText='§aContraataca ahora';
const soloText=openingText+' · +'+Math.round((trialCombat.openingMultiplier-1)*100)+' %';
export function trialSignals(mob:Entity,kind:ColossusKind,attackers:Player[],
  cue:'phase'|'opening'|undefined,combat:ColossusCombat,tick:number){
  const d=mob.dimension;
  if(cue==='phase'){
    for(const p of d.getPlayers({location:mob.location,maxDistance:40})){
      try{p.onScreenDisplay.setTitle('§6FASE II',{subtitle:creatures[kind].name+' · 50 %',fadeInDuration:2,stayDuration:23,fadeOutDuration:6});}
      catch{/* El aviso del mundo permanece. */}
    }
  }
  if(cue==='opening')for(const p of attackers){
    const expiry=combat.openingUntil(p.id,tick);
    if(expiry!==undefined)actionBar(p,'defense',attackers.length===1?soloText:openingText,expiry);
  }
}
