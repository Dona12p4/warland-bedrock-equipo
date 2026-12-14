// Manual, global lobby chronology. It does not start WARLAND's season clock.
export const TIMELINE = {days:30,preparedThrough:30,version:1};
export const STAGE_TITLES=['Refugio intacto','La primera mancha','Raíces invasoras','La luz se debilita','El santuario enferma','El último resplandor','La Cuna corrompida'];
export const timelineAdmin=(p,store)=>!!p&&(['danielgamersc','hatsudemiku'].includes(String(p.name).toLowerCase())||!!p.id&&typeof store?.getDynamicProperty?.('warland:operator_'+p.id)==='string');
export const weekOf=day=>Math.floor((day-1)/7)+1;
export const dayInWeek=day=>(day-1)%7+1;
export const WEEK_NAMES=['La caída','El despertar del ámbar','La invasión','El contraataque','El último amanecer'];
export const WEEK_INFO=[
 'Las siete fases originales de La Cuna. Se pausa la aparición de nuevas raíces y la forja.',
 'Vetas de ámbar en el lobby. Aparecen raíces en cuevas aptas y se habilita la forja de las cuatro piezas.',
 'El Vacío tiñe la piedra y el cristal de violeta. Continúan las raíces y la forja.',
 'Vetillas doradas atraviesan la piedra negra. Continúan las raíces y la forja.',
 'La piedra negra cubre la Cuna. Continúan las raíces y la forja.'
];
export function weeksFrom(){
 return Array.from({length:Math.ceil(TIMELINE.days/7)},(_,i)=>({week:i+1,first:i*7+1,last:Math.min(i*7+7,TIMELINE.days),title:WEEK_NAMES[i]}));
}
export function daysAfter(day,week){
 const start=(week-1)*7+1;
 return Array.from({length:7},(_,i)=>start+i).filter(n=>n<=TIMELINE.days)
  .map(n=>({day:n,label:dayInWeek(n),active:n===day,title:STAGE_TITLES[n-1]??WEEK_NAMES[week-1]}));
}
export function assertAdvance(player,from,to,current,busy,store){
 if(!timelineAdmin(player,store))throw Error('Solo administradores autorizados.');
 if(busy)throw Error('El lobby todavía está cambiando.');
 if(from!==current)throw Error('Otro administrador ya cambió la fecha. Vuelve a abrir el panel.');
 if(!Number.isInteger(to)||to<1||to>TIMELINE.days)throw Error('Elige un día del 1 al 30.');
}
// Keep the saved edit indices from the first seven stages. Only swap full solid
// blocks in the original footprint. Doors, cut blocks, paths and air keep their shape.
export const accents=[
 'resin_block','ochre_froglight','crying_obsidian','sculk','amethyst_block',
 'gilded_blackstone','cracked_deepslate_bricks','gold_block','calcite','quartz_bricks','blackstone','polished_blackstone_bricks','obsidian'
];
const variants=new Map(accents.map((key,i)=>[key,i]));
const roots=new Set(['oakroot__dark','wood__dark','corruption_root']);
const walls=new Set(['stone__dark','brick__dark','mossbrick__dark','grass__dead']);
const trim=new Set(['quartz__dark','pillar__dark','stone_carved__dark','chiseled__dark']);
export function weeklyIndex(key,x,y,z,day,base,offset,classic=false){
 if(day<=7||!key)return base;
 const root=roots.has(key),wall=walls.has(key),inlay=trim.has(key);
 if(!root&&!wall&&!inlay)return base;
 const week=weekOf(day),age=dayInWeek(day)-1;
 // Broad bands with irregular seams, continuous across negative chunk boundaries.
 const vein=Math.abs(x+2*z+Math.floor(y/2)+Math.floor(3*Math.sin((z-x)*.28)))%13;
 const mark=(Math.imul(x,73856093)^Math.imul(z,19349663)^Math.imul(y,83492791))>>>0;
 const bright=mark%11===0,threshold=(root?32:inlay?44:10)+age*4;
 if(week===5&&!classic){
  const dark=day===30?93:78;
  if(mark%100>=dark)return base;
  const finish=inlay&&vein===0&&mark%5===0?'crying_obsidian':root?'obsidian':wall?'blackstone':'polished_blackstone_bricks';
  return offset+variants.get(finish);
 }
 if(mark%100>=threshold&&vein!==0)return base;
 let next;
 if(week===2)next=root||inlay?bright?'ochre_froglight':'resin_block':vein===0?'resin_block':null;
 else if(week===3)next=inlay?'amethyst_block':root||vein===0?'crying_obsidian':'sculk';
 else if(week===4)next=inlay&&bright?'gold_block':wall&&vein!==0?'cracked_deepslate_bricks':'gilded_blackstone';
 else next=vein===0?'gold_block':root?'gilded_blackstone':inlay?'quartz_bricks':'calcite';
 return next?offset+variants.get(next):base;
}
export const stageLight=day=>day<=7?[15,13,11,9,7,4,2][day-1]:[12,8,13,3][weekOf(day)-2];
export const lightVariant=day=>day<=7?day:6+weekOf(day);

// Linear RGB multipliers for the white lobby sprite, outside and inside.
// tools/lobby-light.mjs bakes steady colours into the resource pack.
export const lightTints=[
 [1,1,1],[.30,.87,1],[.18,.64,1],[.25,.37,.93],
 [.46,.14,.74],[.33,.055,.49],[.16,.018,.28],
 // Weeks 2–5. Match the amber, purple, ember and eclipse crystal phases.
 [1,.50,.045],[.53,.14,1],[1,.145,.035],[.12,.04,.24]
];
export function dimmingLevel(from,to,ticks){
 const a=stageLight(from),b=stageLight(to);
 // Two dips and partial recoveries, then fade to the new day's level.
 if(ticks<10)return a;
 if(ticks<15)return Math.max(1,Math.round(a*.62));
 if(ticks<20)return a;
 if(ticks<25)return Math.max(1,Math.round(a*.38));
 if(ticks<30)return a;
 const f=Math.max(0,Math.min(1,(ticks-30)/30));
 return Math.round(a+(b-a)*f*f*(3-2*f));
}
