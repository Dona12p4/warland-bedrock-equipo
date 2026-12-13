import {creatures,type ColossusKind} from './Colossi.js';
import type {EventSchedule} from './EventSchedule.js';

export const chapters=[
  {id:'meteor',title:'Meteorito',activity:'Explora la zona del impacto y busca las vetas lilas entre la corteza.'},
  {id:'smith',title:'Herrero Nómada',activity:'Visita el campamento. Lleva tu equipo, los materiales de mejora y polvo de blaze.'},
  {id:'colossi',title:'Colosos errantes',activity:'Para conocer a las criaturas y su botín, fabrica el bestiario con un libro y una pluma.'},
  {id:'rift',title:'Grietas del Vacío',activity:'Entra en la fisura y defiende el cristal. Entre asaltos puedes ayudar a repararlo.'},
] as const;
export const journalTitle='Agenda de Warland · ';
export const bestiaryTitle='Bestiario de Warland · ';
export type ChapterId=typeof chapters[number]['id'];
export type LiveEvents=Partial<Record<ChapterId,string>>;

export const bestiary=[
  {kind:'geode_colossus',description:'Rinoceronte de piedra con musgo entre las placas.',note:'Su lomo se petrifica. Combina el fragmento con amatista.'},
  {kind:'astral_centipede',description:'Sus placas cobrizas se confunden con la arena.',note:'Se entierra en la arena. Mezcla el fragmento con polvo de blaze.'},
  {kind:'coastal_crab',description:'Bajo el caparazón turquesa asoman dos pinzas desiguales.',note:'La pinza se aferra a la roca. Añade dos hilos para hacer un gancho.'},
  {kind:'golden_owl',description:'Un búho de pizarra nevada con runas de viento.',note:'Alza el vuelo. Sus plumas sirven para hacer Paño del Céfiro.'},
  {kind:'gorilla',description:'Lomo plateado y lianas entre el pelaje. Busca claros bajo el dosel de la selva.',note:'Camina sobre los nudillos. Su tótem tallado reúne al grupo con un rugido.'},
] as const satisfies ReadonlyArray<{kind:ColossusKind;description:string;note:string}>;

export const observationKey=(kind:ColossusKind)=>'warland_venue:observed_'+kind;
export const observationMark=' ✎';

export type JournalPage={section:'agenda'|'bestiary';index:number};
export function turnJournal(page:JournalPage,button:number):JournalPage|undefined {
  if(button!==0&&button!==2)return;
  const total=page.section==='bestiary'?bestiary.length:chapters.length;
  return {section:page.section,index:(page.index+(button===0?-1:1)+total)%total};
}
export function beastEntry(index:number,observed=false){
  const page=bestiary[index]!,creature=creatures[page.kind];
  return {title:creature.name+(observed?observationMark:''),body:{rawtext:[
    {text:page.description+'\nBotín · '},{translate:'item.'+creature.fragment+'.name'},
    {text:'\n\n'+(observed?page.note:'Nota por descubrir. Obsérvalo en su entorno.')}
  ]}};
}

function nextAttempt(at:number,now:number){
  const minutes=Math.ceil((at-now)/60000);
  if(minutes<=0)return 'A la espera de condiciones.';
  const h=Math.floor(minutes/60),m=minutes%60;
  return 'Intento en '+(h?h+' h'+(m?' '+m+' min':''):m+' min')+'.';
}
export function journalEntry(id:ChapterId,s:EventSchedule,live:LiveEvents,meteorEnabled:boolean,now:number){
  if(live[id])return live[id]!;
  switch(id){
    case 'meteor':return s.meteorAuto&&meteorEnabled?nextAttempt(s.nextMeteor,now):'Sin fecha programada.';
    case 'colossi':return s.colossiAuto?nextAttempt(s.nextColossi,now):'Sin fecha programada.';
    case 'rift':return s.riftAuto?nextAttempt(s.nextRift,now):'Apertura manual.';
    case 'smith':{
      if(!s.visits||!s.smithAuto)return 'Sin fecha programada.';
      const remaining=Math.max(0,s.smithMeteors-s.completed);
      if(s.smithMode==='meteors'&&remaining)return remaining===1?'Falta 1 meteorito.':'Faltan '+remaining+' meteoritos.';
      return nextAttempt(s.nextSmith,now);
    }
  }
}
