import {speciesProgress,type BestiaryProgress} from './BestiaryProgress.js';
import {creatures,type ColossusKind} from './Colossi.js';
import {bestiary} from './JournalPages.js';

export const masteryTitle='Maestría de Warland · ';
export function formatRecord(ms:number|undefined){
  if(ms===undefined)return 'Sin marca';
  const seconds=Math.floor(ms/1000);
  return Math.floor(seconds/60)+' min '+String(seconds%60).padStart(2,'0')+' s';
}
export function masteryLines(progress:BestiaryProgress,kind:ColossusKind){
  const e=speciesProgress(progress,kind);
  return ['Recorridos completos · '+(e.full??0),'Ensayos · '+(e.practice??0),'Mejor tiempo · '+formatRecord(e.bestMs)];
}
export function masteryPages(progress:BestiaryProgress){
  const pages:{title:string;body:string}[]=[];
  for(const {kind} of bestiary){
    const e=speciesProgress(progress,kind);
    const add=(title:string,label:string)=>pages.push({
      title:masteryTitle+title,
      body:[label,...masteryLines(progress,kind)].join('\n')
    });
    if(e.perfect)add(creatures[kind].name,'Esquiva perfecta');
    if(e.exceptional&&kind==='geode_colossus')add('Geoda excepcional','Variante descubierta');
  }
  return pages;
}
