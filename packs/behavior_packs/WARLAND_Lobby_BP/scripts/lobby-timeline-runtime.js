import {gateOwns} from './lobby-gates.js';
import {world,system,Player,BlockPermutation,CommandPermissionLevel,CustomCommandStatus} from '@minecraft/server';
import {ActionFormData} from '@minecraft/server-ui';
import {timelinePalette,timelineChunks} from './timeline-data.js';
import {nativePermutation} from './lobby-block-palette.js';
import {crystalTick,crystalOwns,crystalReady} from './lobby-crystal.js';
import {timelineAdmin,assertAdvance,weeksFrom,daysAfter,weekOf,dayInWeek,STAGE_TITLES,TIMELINE,WEEK_NAMES,WEEK_INFO,stageLight,dimmingLevel,weeklyIndex,accents} from './lobby-timeline-policy.js';

const KEY='warland:lobby_timeline_v1',AREA='wl_lobby_timeline',catalog=1;
let state,loaded=false,fault='',active,perms,readyAt=0,loadAttempts=0,lightDay=0;
const forms=new Set(),cache=new Map();
const d=()=>world.getDimension('overworld');
function readState(){
 if(loaded)return state;
 const raw=world.getDynamicProperty(KEY);
 state=raw===undefined?{catalog,day:1,job:null,history:[]}:JSON.parse(String(raw));
 if(state.catalog!==catalog||!Number.isInteger(state.day)||state.day<1||state.day>TIMELINE.days)throw Error('Estado de la línea del tiempo incompatible.');
 if(state.job&&(!Number.isInteger(state.job.to)||state.job.to<1||state.job.to>TIMELINE.days||state.job.from!==state.day||!Number.isInteger(state.job.chunk)||state.job.chunk<0||state.job.chunk>timelineChunks.length||!Number.isInteger(state.job.cursor)||state.job.cursor<0))throw Error('Avance incompleto no válido; se ha detenido para conservar el lobby.');
 loaded=true;return state;
}
function save(){world.setDynamicProperty(KEY,JSON.stringify(state));}
export function currentDay(){try{return readState().day;}catch{return 1;}}
export function manualDay(){try{const s=readState();return s.manual?s.day:0;}catch{return 0;}}
export function timelineStatus(){const s=readState();return JSON.parse(JSON.stringify(s));}
function actor(p){return {player:p.name,nameTag:p.nameTag,dimension:p.dimension.id,position:{...p.location}};}
function audit(action,who,extra={}){console.warn('[WARLAND_AUDIT] '+JSON.stringify({schema:2,category:'security',action,outcome:'confirmed',at:Date.now(),...who,...extra,protectedTerritory:'Lobby'}));}
function removeArea(){try{d().runCommand('tickingarea remove '+AREA);}catch{}}
export function requestTimelineAdvance(p,to,expected=currentDay(),restore=false,revision){
 const s=readState();assertAdvance(p,expected,to,s.day,!!s.job,world);
 if(revision!==undefined&&revision!==(s.revision??0))throw Error('La fecha cambió. Vuelve a abrir el panel.');
 if(restore&&(!s.manual||to!==s.previous))throw Error('Revisa la fecha original antes de restaurarla.');
 if(to===s.day&&s.manual&&!restore)throw Error('Ese día ya está activo.');
 if(!crystalReady(s.day))throw Error('Acércate al lobby y espera a que termine de prepararse el corazón de cristal.');
 // Persist the intent before the first block edit. Real names, never nameTag permissions.
 const who=actor(p);s.job={from:s.day,to,manual:!restore,chunk:to===s.day?timelineChunks.length:0,cursor:0,changed:0,preserved:0,actor:who,startedAt:Date.now(),error:''};save();active=undefined;
 audit('lobby_timeline_started',who,{from:s.day,to});return timelineStatus();
}
function chunkData(index){
 if(cache.has(index))return cache.get(index);
 const c=timelineChunks[index];const rows=c.data.split(';').map(line=>line.split('.').map(v=>parseInt(v,36)));
 const key='warland:lobby_edits_'+index,raw=world.getDynamicProperty(key),overrides=new Set(raw===undefined?[]:JSON.parse(String(raw)));
 if([...overrides].some(n=>!Number.isInteger(n)||n<0||n>=rows.length))throw Error('Registro de construcciones no válido.');
 const value={rows,overrides,key};cache.set(index,value);
 while(cache.size>4){const first=cache.keys().next().value;if(first===active?.index){const old=cache.get(first);cache.delete(first);cache.set(first,old);}else cache.delete(first);}
 return value;
}
function preserve(c,index){if(!c.overrides.has(index)){c.overrides.add(index);world.setDynamicProperty(c.key,JSON.stringify([...c.overrides]));}}
const weeklyKeys=()=>timelinePalette.map(p=>p.id?.startsWith('warland:cuna_')?p.id.slice(13):undefined);
let paletteNames;
function initPalette(){
 paletteNames??=weeklyKeys();
 if(!perms)perms=timelinePalette.map(p=>p.source?nativePermutation(p.source):BlockPermutation.resolve(p.id,p.states))
  .concat(accents.map(name=>BlockPermutation.resolve('minecraft:'+name)));
}
function phase(c,row,day){
 const base=row[2+Math.min(day,7)];
 if(day<=7)return base;
 return weeklyIndex(paletteNames[base],c.x*16+row[0],row[1],c.z*16+row[2],day,base,timelinePalette.length);
}
export function timelinePermutation(index){initPalette();return perms[index];}
function matches(block,p){
 if(block.typeId!==p.type.id)return false;
 // Native stair corners are derived from neighbours; leaf updates are engine-owned.
 const actual=block.permutation.getAllStates();
 return Object.entries(p.getAllStates()).every(([k,v])=>k==='minecraft:corner'||k==='update_bit'||actual[k]===v);
}
// Transitions are visual only. Loading a world resumes the settled day.
let dimming=null;
function writeLight(level){
 try{
  const b=d().getBlock({x:1240,y:76,z:-1368});if(!b)return false;
  const id='minecraft:light_block_'+level;
  if(b.typeId!==id&&b.typeId.startsWith('minecraft:light_block_'))b.setType(id);
  return true;
 }catch{return false;}
}
// The active season can advance while the last manually built lobby is
// still on an earlier day. Read its shared score at most once per pulse.
let sampledTick=-1,sampledDay=0;
export function beamDay(){
 const s=readState();
 if(s.manual||s.job)return s.day;
 if(sampledTick!==system.currentTick){
  sampledTick=system.currentTick;sampledDay=0;
  try{sampledDay=world.scoreboard?.getObjective('wl_season')?.getScore('day')??0}catch{}
 }
 return Number.isInteger(sampledDay)&&sampledDay>0&&sampledDay<=TIMELINE.days?sampledDay:s.day;
}
export function ensureTimelineLight(){
 if(dimming)return;
 const day=beamDay();
 if(lightDay!==day&&writeLight(stageLight(day)))lightDay=day;
}
// Driven by the existing 5-tick lobby loop. All viewers share the same
// phase, independent of crowd size. Don't start before the next emission.
export function lightFrame(emit){
 if(!dimming)return;
 if(dimming.start===undefined){
  if(!emit)return;
  dimming.start=system.currentTick;
 }
 const {from,to,start}=dimming,ticks=system.currentTick-start;
 if(ticks>=60){dimming=null;ensureTimelineLight();return;}
 const level=dimmingLevel(from,to,ticks);
 if(level!==dimming.level&&writeLight(level))dimming.level=level;
 if(emit)return {from,to,seconds:ticks/20};
}
function beginChunk(job){
 if(active?.index===job.chunk)return true;
 if(job.chunk>=timelineChunks.length)return false;
 removeArea();const c=timelineChunks[job.chunk],data=chunkData(job.chunk);
 const work=[];for(let i=0;i<data.rows.length;i++){const row=data.rows[i];if(phase(c,row,job.from)!==phase(c,row,job.to))work.push(i);}
 if(!work.length){job.chunk++;job.cursor=0;save();return false;}
 if(job.cursor>work.length)throw Error('Punto de recuperación no válido.');
 const x=c.x*16,z=c.z*16;
 d().runCommand(`tickingarea add ${x} 0 ${z} ${x+15} 0 ${z+15} ${AREA} true`);
 active={index:job.chunk,c,data,work};readyAt=system.currentTick+10;loadAttempts=0;return true;
}
function complete(){
 const j=state.job;
 if(j.manual===true&&!state.manual)state.previous=j.from;
 if(j.manual===false)delete state.previous;
 // An unfinished legacy job has no manual flag. Let it finish without starting a new clock.
 if(typeof j.manual==='boolean')state.manual=j.manual;
 state.revision=(state.revision??0)+1;
 state.day=j.to;state.history.push({from:j.from,to:j.to,actor:j.actor,at:Date.now(),changed:j.changed,preserved:j.preserved});state.history=state.history.slice(-30);state.job=null;save();
 removeArea();active=undefined;lightDay=0;
 dimming=((j.from<j.to&&j.to<=7)||weekOf(j.from)!==weekOf(j.to))?{from:j.from,to:j.to}:null;
 ensureTimelineLight();
 audit('lobby_timeline_completed',j.actor,{from:j.from,to:j.to,changed:j.changed,preserved:j.preserved});
 for(const p of world.getAllPlayers())if(timelineAdmin(p,world))p.sendMessage('§aLobby actualizado · Semana '+weekOf(state.day)+' · Día '+dayInWeek(state.day));
}
function step(){
 if(fault)return;
 try{
  const s=readState(),j=s.job;crystalTick(s.day,!!j,crystalWasEdited);if(!j||j.error)return;
  initPalette();if(j.chunk>=timelineChunks.length){complete();return;}
  if(!beginChunk(j)||system.currentTick<readyAt)return;
  const start=Date.now();let count=0;
  while(j.cursor<active.work.length&&count<64&&Date.now()-start<3){
   const idx=active.work[j.cursor],row=active.data.rows[idx];
   if(active.data.overrides.has(idx)){j.preserved++;j.cursor++;count++;continue;}
   const loc={x:active.c.x*16+row[0],y:row[1],z:active.c.z*16+row[2]};let b;
   if(gateOwns(loc)||crystalOwns(loc)){j.cursor++;count++;continue;}
   try{b=d().getBlock(loc);}catch{}
   if(!b){if(++loadAttempts>100)throw Error('No se pudo cargar una parte del lobby. Puedes reintentar desde el panel.');readyAt=system.currentTick+10;break;}
   loadAttempts=0;const from=perms[phase(active.c,row,j.from)],to=perms[phase(active.c,row,j.to)];
   if(b.getComponent('minecraft:inventory')){preserve(active.data,idx);j.preserved++;}
   else if(matches(b,to)){/* Already written before a restart/checkpoint. */}
   else if(matches(b,from)){b.setPermutation(to);j.changed++;}
   else{preserve(active.data,idx);j.preserved++;}
   j.cursor++;count++;
  }
  save();
  if(j.cursor===active.work.length){j.chunk++;j.cursor=0;save();active=undefined;removeArea();}
 }catch(e){
  removeArea();active=undefined;
  if(loaded&&state?.job){state.job.error=String(e);try{save();}catch{fault=String(e);}}
  else fault=String(e);
  console.warn('[WARLAND_TIMELINE_PAUSED] '+String(e));
 }
}
function crystalWasEdited(loc){
 const cx=Math.floor(loc.x/16),cz=Math.floor(loc.z/16),i=timelineChunks.findIndex(c=>c.x===cx&&c.z===cz);if(i<0)return false;
 const c=chunkData(i);if(!c.overrides.size)return false;
 for(const n of c.overrides){const r=c.rows[n];if(r[0]===loc.x-cx*16&&r[1]===loc.y&&r[2]===loc.z-cz*16)return true;}
 return false;
}
export function retryTimeline(p){if(!timelineAdmin(p,world))throw Error('Solo administradores autorizados.');const s=readState();if(!s.job)return;s.job.error='';save();active=undefined;fault='';}
function rememberEdit(e,loc){
 if(e.dimension?.id!=='minecraft:overworld')return;
 const cx=Math.floor(loc.x/16),cz=Math.floor(loc.z/16),index=timelineChunks.findIndex(c=>c.x===cx&&c.z===cz);
 if(index<0)return;
 try{const c=chunkData(index),i=c.rows.findIndex(r=>r[0]===loc.x-cx*16&&r[1]===loc.y&&r[2]===loc.z-cz*16);if(i>=0)preserve(c,i);}catch(err){fault=String(err);removeArea();console.warn('[WARLAND_TIMELINE_PAUSED] '+fault);}
}
world.afterEvents.playerPlaceBlock.subscribe(e=>rememberEdit(e,e.block.location));
world.afterEvents.playerBreakBlock.subscribe(e=>rememberEdit(e,e.block.location));

export async function showTimeline(p,initialWeek){
 if(!timelineAdmin(p,world)||forms.has(p.id))return;forms.add(p.id);
 try{
  let page=initialWeek?'days':'weeks',week=initialWeek||weekOf(currentDay());
  while(p.isValid&&timelineAdmin(p,world)){
   const s=readState(),day=s.day,revision=s.revision??0;
   if(fault)throw Error(fault);
   if(s.job){
    const j=s.job,form=new ActionFormData().title('Línea del tiempo').body('Semana '+weekOf(j.to)+' · Día '+dayInWeek(j.to)+' · '+Math.floor(j.chunk/timelineChunks.length*100)+' %'+(j.error?'\n\nEl avance está guardado. '+j.error:''));
    if(j.error)form.button('Reintentar','textures/ui/bitacora/quest');form.button('Cerrar','textures/ui/bitacora/close');const r=await form.show(p);
    if(!r.canceled&&r.selection===0&&j.error)retryTimeline(p);return;
   }
   if(page==='weeks'){
    const list=weeksFrom(day),f=new ActionFormData().title('Línea del tiempo').body('Semana '+weekOf(day)+' · Día '+dayInWeek(day)+'\n'+(STAGE_TITLES[day-1]??WEEK_NAMES[weekOf(day)-1])+(s.manual?'\nFecha manual para todos':'\nDesbloqueos según temporada'));
    for(const w of list)f.button('Semana '+w.week+'\n'+w.title,'textures/ui/bitacora/sanctuary');
    f.button('Semana de administración','textures/ui/bitacora/crown');
    if(s.manual)f.button('Volver al calendario real','textures/items/clock_item');
    const r=await f.show(p);if(r.canceled)return;
    if(r.selection===list.length){
     const key='warland:guide_all',prior=world.getDynamicProperty(key)===true;
     const opts=await new ActionFormData().title('Semana de administración')
      .body('Solo cambia la Guía de todos. El lobby, la fecha y las criaturas se conservan.')
      .button(prior?'Restaurar calendario':'Desbloquear toda la Guía','textures/ui/bitacora/guide').button('Volver','textures/ui/bitacora/back').show(p);
     if(!opts.canceled&&opts.selection===0&&timelineAdmin(p,world)&&(world.getDynamicProperty(key)===true)===prior){
      world.setDynamicProperty(key,prior?undefined:true);
      audit('guide_all',actor(p),{enabled:!prior});
      p.sendMessage(prior?'§7Guía según calendario.':'§6Guía completa para todos.');return;
     }
     continue;
    }
    if(r.selection===list.length+1&&s.manual){
     const restore=s.previous;
     const ask=await new ActionFormData().title('Volver al calendario real')
      .body('Se recuperará el lobby del día '+restore+' y los desbloqueos volverán a la fecha de temporada. Las grutas generadas y los objetos se conservan.')
      .button('Restaurar','textures/items/clock_item').button('Cancelar','textures/ui/bitacora/close').show(p);
     if(!ask.canceled&&ask.selection===0&&p.isValid){requestTimelineAdvance(p,restore,day,true,revision);p.sendMessage('§7Restaurando calendario…');return;}
     continue;
    }
    if(!list[r.selection])return;
    week=list[r.selection].week;page='days';continue;
   }
   const days=daysAfter(day,week);
   const f=new ActionFormData().title('Semana '+week+' · '+WEEK_NAMES[week-1]).body(WEEK_INFO[week-1]+'\nElige el día para todos los jugadores.');
   for(const n of days)f.button((n.label===1?'Activar semana '+week:'Día '+n.label)+(s.manual&&n.active?' · Activo':'')+'\nDía '+n.day+' de 30','textures/items/clock_item');
   f.button('Volver','textures/ui/bitacora/back');
   const r=await f.show(p);if(r.canceled)return;
   const selected=days[r.selection];if(!selected){page='weeks';continue;}
   if(s.manual&&selected.active)continue;
   const confirm=await new ActionFormData().title('Semana '+week+' · Día '+selected.label)
    .body((week===1?selected.title+'\n':'')+WEEK_INFO[week-1]+'\n\nEl día '+selected.day+' quedará fijo hasta que lo cambies. Afecta al lobby, la Guía, las nuevas misiones y la dificultad. Se conservan los inventarios, las grutas ya generadas y la regla de muerte.')
    .button('Activar para todos','textures/ui/bitacora/next').button('Cancelar','textures/ui/bitacora/close').show(p);
   if(!confirm.canceled&&confirm.selection===0&&p.isValid){requestTimelineAdvance(p,selected.day,day,false,revision);p.sendMessage('§7Actualizando el lobby…');return;}
  }
 }catch(e){try{p.sendMessage('§e'+String(e.message??e));}catch{}}finally{forms.delete(p.id);}
}
system.beforeEvents.startup.subscribe(({customCommandRegistry:r})=>r.registerCommand({name:'warland:linea_del_tiempo',description:'Administradores: elegir la semana y el día de WARLAND',permissionLevel:CommandPermissionLevel.Any,cheatsRequired:false},o=>{
 const p=o.sourceEntity;if(!(p instanceof Player))return{status:CustomCommandStatus.Failure,message:'Solo jugadores.'};
 // Client command callbacks can reject Player.name in restricted execution.
 // Resolve real-name permissions on the next tick, before opening any form.
 system.run(()=>{
  try{
   if(!p.isValid)return;
   if(!timelineAdmin(p,world)){p.sendMessage('§eSolo administradores autorizados.');return;}
   void showTimeline(p);
  }catch(e){console.warn('[WARLAND_TIMELINE_COMMAND] '+String(e));}
 });return{status:CustomCommandStatus.Success};
}));
world.afterEvents.worldLoad.subscribe(()=>system.run(()=>{removeArea();try{readState();ensureTimelineLight();}catch(e){fault=String(e);console.warn('[WARLAND_TIMELINE_PAUSED] '+fault);}}));
world.afterEvents.playerLeave.subscribe(({playerId})=>forms.delete(playerId));
system.runInterval(step,1);
