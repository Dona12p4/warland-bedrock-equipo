import type {Player} from '@minecraft/server';
import {addCompletion,addObservation,bestiarySummary,decodeBestiary,observationKey,species,speciesProgress,type CompletionMode} from '../core/BestiaryProgress.js';
import type {ColossusKind} from '../core/Colossi.js';
import {writeConfirmed} from '../core/Persistence.js';

const key='warland_venue:bestiary_progress';
export const readBestiaryProgress=(p:Player)=>decodeBestiary(p.getDynamicProperty(key));
export const observedSpecies=(p:Player)=>species.filter(kind=>p.getDynamicProperty(observationKey(kind))===true);
export const readBestiarySummary=(p:Player)=>bestiarySummary(readBestiaryProgress(p),observedSpecies(p));

export function recordColossusCompletion(p:Player,kind:ColossusKind,encounterToken:string,mode?:CompletionMode):boolean {
  if(!p.isValid)return false;
  const progress=readBestiaryProgress(p);
  if(!addCompletion(progress,kind,encounterToken,mode))return false;
  writeConfirmed(p,key,JSON.stringify(progress));
  return true;
}

export function recordColossusObservation(p:Player,kind:ColossusKind,encounterToken:string,shared:boolean):void {
  const progress=readBestiaryProgress(p);
  if(addObservation(progress,kind,encounterToken,shared))writeConfirmed(p,key,JSON.stringify(progress));
}

export function hasCompletedBestiary(p:Player):boolean {
  try{return p.isValid&&bestiarySummary(readBestiaryProgress(p),[]).completedSpecies===species.length;}
  catch{return false;}
}

export function recordPerfectDodge(p:Player,kind:ColossusKind){
  const progress=readBestiaryProgress(p),entry=speciesProgress(progress,kind);
  if(entry.perfect)return false;
  entry.perfect=true;
  progress.species[kind]=entry;
  writeConfirmed(p,key,JSON.stringify(progress));
  return true;
}
