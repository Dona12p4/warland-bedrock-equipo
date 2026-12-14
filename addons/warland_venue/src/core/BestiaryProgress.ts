import {creatures,type ColossusKind} from './Colossi.js';

export const observationKey=(kind:ColossusKind)=>'warland_venue:observed_'+kind;
export const species=Object.keys(creatures) as ColossusKind[];
export const observationGoal=3;
const completionHistory=16;

export type CompletionMode={quick?:boolean;completedMs?:number;exceptional?:true};
type SpeciesProgress={
  practice?:number; full?:number; bestMs?:number; perfect?:true; exceptional?:true;
  observations:number; shared:number; completed:number;
  lastObservation?:string; lastShared?:string; completions:string[];
};
export type BestiaryProgress={schema:1;species:Partial<Record<ColossusKind,SpeciesProgress>>};
export const emptyBestiary=():BestiaryProgress=>({schema:1,species:{}});
const emptySpecies=():SpeciesProgress=>({observations:0,shared:0,completed:0,completions:[]});
export function speciesProgress(progress:BestiaryProgress,kind:ColossusKind):SpeciesProgress {
  return progress.species[kind]??emptySpecies();
}
const count=(value:unknown)=>typeof value==='number'&&Number.isSafeInteger(value)&&value>=0;
const token=(value:unknown):value is string=>typeof value==='string'&&value.length>0&&value.length<=96;

export function decodeBestiary(value:unknown):BestiaryProgress {
  if(value===undefined)return emptyBestiary();
  if(typeof value!=='string')throw Error('Progreso de bestiario incompatible');
  const data=JSON.parse(value) as BestiaryProgress;
  if(!data||data.schema!==1||!data.species||typeof data.species!=='object'||Array.isArray(data.species))
    throw Error('Progreso de bestiario no válido');
  for(const [kind,entry] of Object.entries(data.species)){
    if(!Object.hasOwn(creatures,kind)||!entry||!count(entry.observations)||!count(entry.shared)||!count(entry.completed)||
      (entry.practice!==undefined&&!count(entry.practice))||(entry.full!==undefined&&!count(entry.full))||
      (entry.practice??0)+(entry.full??0)>entry.completed||
      (entry.bestMs!==undefined&&(!count(entry.bestMs)||entry.bestMs<=0||!entry.full))||
      (entry.perfect!==undefined&&entry.perfect!==true)||
      (entry.exceptional!==undefined&&(entry.exceptional!==true||kind!=='geode_colossus'||!entry.practice&&!entry.full))||
      entry.shared>entry.observations||(entry.lastObservation!==undefined&&!token(entry.lastObservation))||
      (entry.lastShared!==undefined&&!token(entry.lastShared))||!Array.isArray(entry.completions)||
      entry.completions.length>completionHistory||entry.completions.length>entry.completed||
      !entry.completions.every(token)||new Set(entry.completions).size!==entry.completions.length){
      throw Error('Registro de especie no válido');
    }
  }
  return data;
}

export function addObservation(progress:BestiaryProgress,kind:ColossusKind,encounter:string,shared:boolean):boolean {
  if(!token(encounter))return false;
  const entry=speciesProgress(progress,kind);
  const seen=entry.lastObservation!==encounter,together=shared&&entry.lastShared!==encounter;
  if(!seen&&!together)return false;
  if(seen){entry.lastObservation=encounter;entry.observations++;}
  if(together){entry.lastShared=encounter;entry.shared++;}
  progress.species[kind]=entry;
  return true;
}

export function addCompletion(progress:BestiaryProgress,kind:ColossusKind,encounter:string,mode:CompletionMode={}):boolean {
  if(!token(encounter))return false;
  const entry=speciesProgress(progress,kind);
  if(entry.completions.includes(encounter))return false;
  entry.completed++;
  // Earlier records do not distinguish trial runs. Leave these unclassified.
  if(mode.quick===true){
    entry.practice=(entry.practice??0)+1;
  }else if(mode.quick===false){
    entry.full=(entry.full??0)+1;
    if(mode.completedMs&&count(mode.completedMs))
      entry.bestMs=Math.min(entry.bestMs??Infinity,mode.completedMs);
  }
  if(mode.exceptional&&kind==='geode_colossus'&&typeof mode.quick==='boolean')entry.exceptional=true;
  entry.completions=[...entry.completions.slice(1-completionHistory),encounter];
  progress.species[kind]=entry;
  return true;
}

export function bestiarySummary(progress:BestiaryProgress,notes:readonly ColossusKind[]){
  const entries=Object.values(progress.species);
  return {notes:new Set(notes).size,completedSpecies:entries.filter(entry=>entry.completed>0).length,
    sharedSpecies:entries.filter(entry=>entry.shared>0).length,
    completed:entries.reduce((sum,entry)=>sum+entry.completed,0)};
}
