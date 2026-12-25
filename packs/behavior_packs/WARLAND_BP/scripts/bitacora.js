import {world} from '@minecraft/server';
import {localDay,W3,activeMission,seasonDay,heartCount} from './warland3/domain.js';
import {teamFor,canReleaseClaim,plotZones,zoneKey} from './core.js';
import {guideMetals} from './forge-metals.js';
import {eventCategory,eventChapters,eventBadges,eventDiscoveries} from './guide-events.js';
import {guideDiagram,diagramForm} from './guide-visual.js';
import {guideRecipes} from './guide-recipes.js';
import {buildReferences,inlinePage} from './guide-links.js';
import {available,entries,CALENDAR,regionPages} from './bitacora-guide.js';

const TABS=['Perfil','Misiones','Guía','Equipos','Parcelas','Ir al lobby'];
const tabs=['profile','main','library/open','roster','plots','visit'];
const PAGES=['main','plots','roster','profile','guide','visit'];
const ART='textures/ui/bitacora/';
const TASKS={easy:'Tiempo conectado',medium:'Enemigos derrotados',hard:'Chunks explorados'};
const connectedLabel=ms=>Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+' / 10:00';
const PIN='warland:book_pin';
let transfer,readDay;
export function registerJournal(travel,currentDay){transfer=travel;readDay=currentDay;}
const timeLabel=ms=>Math.floor(ms/3600000)+' h '+Math.floor((ms%3600000)/60000)+' min';
const lines=(heading,...detail)=>['§6'+heading+'§r',...detail].join('\n');
const link=(text,page,icon)=>({text,page,icon:icon&&ART+icon});
const countText=(n,one,many=one+'s')=>n+' '+(n===1?one:many);
export const groups=['Fundamentos','Criaturas','Objetos','Mundos',...eventChapters,'Biomas'];
const guardianRewards=new Map([['warland:astado','warland:corona_resina'],['warland:quebramareas','warland:perla_tormenta']]);
const cavePrizes=new Set(guardianRewards.values());
export function lockedRoute(chapter,id){
 if(chapter===7)return 'locked-region';
 if((chapter===2||chapter===3)&&CALENDAR[id]?.[0]===3)return 'locked-umbral';
 if(guardianRewards.has(id)||cavePrizes.has(id))return 'locked-guardian';
 if(chapter!==1)return 'locked';
 if(id.startsWith('warland_venue:rift_'))return 'locked-rift';
 if(id.startsWith('warland_venue:')||id.startsWith('warland_meteor:'))return 'locked-beast';
 if(id==='warland:mummy_creeper'||id==='warland:skeleton_creeper')return 'locked-future';
 return Array.isArray(CALENDAR[id])?'locked-week':'locked-sighting';
}
const lockedDescriptions={
 'locked-umbral':'Se abre al registrar un bioma del Umbral o al empezar la tercera semana.',
 'locked-sighting':'Mira a la criatura de frente en supervivencia o aventura para registrar el encuentro.',
 'locked-week':'Descúbrela al verla en supervivencia o aventura. La ficha también se abrirá en la segunda semana.',
 'locked-future':'Esta criatura está reservada para una dificultad futura.',
 'locked-guardian':'Busca a un guardián en las grutas del Umbral y míralo de frente para descubrir su ficha y su recompensa.',
 'locked-rift':'La ficha se puede consultar durante el asalto de la grieta y el reparto del botín. El encuentro queda en Safari.',
 'locked-beast':'Observa a la criatura durante su acción especial a 40 bloques o menos, sin obstáculos. El Bestiario guardará el encuentro.'
};
export const category=id=>id.startsWith('atlas_')?7:eventCategory.has(id)?eventCategory.get(id):['warcoins','claims','teams','market'].includes(id)?0:
 ['past','umbral'].includes(id)?3:
 cavePrizes.has(id)?2:
 ['warland:ambar_ancestral','warland:botas_raiz',...guideMetals.map(([id])=>id)].includes(id)?2:
 ['hog:confetti_gun','warland:peto_del_osario','warland:alarma','plush','warland:espada_espectral_prueba','warland:vision_umbral','warland:brujula_umbral_prueba','warland:claridad_umbral','warland:claridad_umbral_i'].includes(id)?2:1;
const glyphs=['quest','creature','craft','sanctuary'];
function visibleCards(day,player,pool=entries){
 if(world.getDynamicProperty?.('warland:guide_all')===true)return pool;
 const found=eventDiscoveries(player,world);
 // A personal sighting can reveal the mob early. Event encounters keep
 // their own observation and rift conditions, including in linked pages.
 const list=player?.getDynamicProperty?.('warland:wildlife_1');
 if(typeof list==='string')for(const id of list.split('|')){
  if(id.startsWith('warland:')&&category(id)===1)found.add(id);
  if(guardianRewards.has(id))found.add(guardianRewards.get(id));
 }
 const regions=player?.getDynamicProperty?.('warland:biomas_1');
 if(typeof regions==='string')for(const id of regions.split('|'))if(id.startsWith('atlas_'))found.add(id);
 return available(day,undefined,found,pool);
}
let refs;
export function guideIndex(){return refs??=buildReferences(entries,category,guideRecipes)}
// These are shortcuts to the same cards (including the astral forge).
// Keep the canonical routes for recipe links, discovery rules and back history.
const itemGroups=[
 ['armor','Armaduras','coraza_corona'],
 ['weapons','Armas','warland_meteor_astral_spear'],
 ['picks','Picos','pico_eco'],
 ['materials','Materiales','lingote_brasa'],
 ['umbral','Exploración del Umbral','vision_umbral'],
 ['gear','Accesorios','warland_venue_zephyr_cloak'],
 ['other','Utilidades y decoración','confetti_gun']
];
function itemSection(id){
 if(cavePrizes.has(id))return 'umbral';
 const part=id.split(':').at(-1);
 if(id.startsWith('warland:pico_'))return 'picks';
 if(/_(helmet|chestplate|leggings|boots)$|^(capucha|casco|yelmo|diadema|coraza|grebas|botas)_|^peto_del_osario$/.test(part))return 'armor';
 if(['espada_espectral_prueba','astral_spear','horizon_bow','void_scythe','shadow_daggers','telluric_hammer','chitin_staff'].includes(part))return 'weapons';
 if(['vision_umbral','brujula_umbral_prueba','claridad_umbral','claridad_umbral_i'].includes(part))return 'umbral';
 if(['molt_hook','zephyr_cloak','primordial_totem'].includes(part))return 'gear';
 if(['hog:confetti_gun','plush','warland:alarma'].includes(id))return 'other';
 return 'materials';
}
// Cache only static membership. Unlocks and personal discoveries are evaluated per request.
let folders;
function chapter(i,group){
 if(!folders){
  folders=new Map();
  const push=(k,entry)=>{if(!folders.has(k))folders.set(k,[]);folders.get(k).push(entry)};
  for(const entry of entries){
   const id=entry[0],key=category(id);
   push(key,entry);
   if(key===2||key===5)push(itemSection(id),entry);
  }
 }
 return folders.get(group?group[0]:i)??[];
}
function library(day,page,isAdmin,player){
 const [,mode,folder,item,view]=page.split('/');
 const preview=mode==='preview'&&isAdmin;

 const root='library/'+(preview?'preview':'open'),note=preview?'Vista previa\nSolo admin':'Semana '+(1+Math.floor((day-1)/7))+'\nDía '+((day-1)%7+1);
 if(folder===undefined){
  const rows=groups.map((label,i)=>({text:label,page:root+'/'+i,icon:i===7?ART+'atlas_bosque_amatista':i<4?ART+glyphs[i]:eventBadges[i-4]}));
  rows.splice(2,0,rows.pop()); // Display after creatures, retain old route numbers.
  if(isAdmin&&!preview)rows.unshift(link('Vista de administrador','library/preview','admin'));
  return {title:preview?'Catálogo':'Guía',symbol:'help',body:note,rows:[...rows,link('Volver',preview?'library/open':'profile','back')]};
 }
 const i=Number(folder);
 const group=i===2&&itemGroups.find(([key])=>item==='section-'+key);
 const detail=!group&&item&&!item.startsWith('locked');
 const pool=detail?entries:chapter(i,group);
 const visible=preview?pool:visibleCards(day,player,pool);
 if(i===2&&!group&&(!item||(!item.startsWith('locked')&&
     !visible.some(([id])=>id===item)&&!guideIndex().byId.get(item)?.extra))){
  const rows=itemGroups.map(([key,text,icon])=>({text,icon:'textures/items/'+icon,page:root+'/2/section-'+key}));
  return {title:groups[2],symbol:'craft',body:note,rows:[...rows,link('Volver',root,'back')]};
 }
 if(detail){
  const {byId,read}=guideIndex(),seen=new Set(visible.map(row=>row[0]));
  const allowed=r=>r&&(r.extra?(!r.guard||seen.has(r.guard)):seen.has(r.id));
  const entry=byId.get(item);
  if(allowed(entry)&&entry.chapter===i){
   const diagram=view!=='info'&&guideDiagram(item,byId,allowed,view==='build');
   const full=diagram&&(!diagram.smith||view==='build')?diagramForm(diagram,root+'/'+folder,byId):undefined;
   const {id,title,body,icon}=entry;
   const picture=i===1&&icon?.startsWith(ART+'mob_')?icon.replace('/mob_','/motion_'):icon;
   const rows=[{text:'Volver',page:root+'/'+folder,icon:picture||ART+glyphs[i],guideBack:true}];
   const {links,runs}=read(id);
   for(const dest of links){
    const r=byId.get(dest);
    if(allowed(r))rows.push({id:dest,text:r.title,page:root+'/'+r.chapter+'/'+dest,icon:r.icon,guideJump:true});
   }
   const drawing=full||view==='build'?null:guideDiagram(id,byId,allowed,true);
   const sheet=full||(drawing&&diagramForm(drawing,root+'/'+folder,byId));
   const visual=sheet&&{page:root+'/'+folder+'/'+id+'/build',cells:sheet.rows.slice(2)};
   const article={title,body,runs,visual,detail:true,guide:true,recipe:false,rows};
   return full?{...full,article}:article;
  }
 }
 const unlocked=new Set(visible);
 const rows=chapter(i,group).map(entry=>{
  const [id,label,,icon]=entry;
  if(unlocked.has(entry))return {guideKey:id,text:label,page:root+'/'+category(id)+'/'+id,icon:icon||ART+glyphs[i],guideJump:!!group};
  const lock=lockedRoute(i,id);
  const sprite=i===7?id:icon===ART+'face'?'face':icon?.startsWith(ART+'mob_')?icon.slice(ART.length):
    i===1&&icon?.startsWith('textures/ui/grutas/')?'mob_'+icon.split('/').pop():i===2||i===5?'craft':'help';
  return {guideKey:id,text:'???',icon:ART+'locked_'+sprite,page:root+'/'+i+'/'+lock,guideJump:!!group};
 });
 // Offer the same field notes in Worlds, without leaking undiscovered areas.
 if(i===3){
  const known=new Set(visibleCards(day,player,regionPages).map(([key])=>key));
  for(const note of guideIndex().byId.values()){
   if(note.extra&&note.chapter===3&&(preview||known.has(note.guard))){
    rows.push({text:note.title,icon:note.icon,page:root+'/3/'+note.id});
   }
  }
 }
 // List public support pages with their chapter. Keep guarded notes behind discovery.
 if([0,4,5,6].includes(i)){
  for(const note of guideIndex().byId.values()){
   if(note.extra&&note.chapter===i&&!note.guard)rows.push({text:note.title,icon:note.icon,page:root+'/'+i+'/'+note.id});
  }
 }
 if(item==='locked-region')return {title:'Bioma por descubrir',body:'Pasa 10 segundos seguidos en la misma zona de WARLAND. Si sales, el tiempo vuelve a cero. Para las grutas, baja hasta la sala.',detail:true,rows:[{...link('Volver',root+'/7','back'),guideBack:true}]};
 if(item?.startsWith('locked'))return {title:'???',body:lockedDescriptions[item]??'Se revelará al avanzar la línea del tiempo.',detail:true,rows:[{...link('Volver',root+'/'+i,'locked_help'),guideBack:true}]};
 if(!rows.length)return {title:groups[i],body:'Las fichas aparecerán al desbloquearse en la línea del tiempo.',detail:true,rows:[link('Volver',root,glyphs[i])]};
 const count=i===7?new Set((player?.getDynamicProperty?.('warland:biomas_1')||'').split('|')):null;
 const progress=i===7&&!preview?chapter(i).filter(([id])=>count.has(id)).length+'/'+chapter(i).length+' biomas\n10 s seguidos':note;
 return {guideList:true,title:group?group[1]:groups[i],symbol:glyphs[i]||'help',body:progress,rows:[...rows,link('Volver',group?root+'/2':root,'back')]};
}
// The scrolling panel keeps a single native index for each action.
export function paginate(data,position=0){
 if(data.article)data=data.article;
 if(data.guide&&!data.recipe)return {...data,...inlinePage(data),index:0};
 if(data.title.startsWith('WARLAND | ')||data.detail||data.recipe)return {...data,index:0};
 // Bedrock rebuilds each ActionForm at the top. Resume a long chapter
 // around its last selection. Never reuse old rows or trust display names:
 // several locked cards share the same route and label. The key stays local.
 if(data.guideList&&typeof position==='string'){
  const items=data.rows.slice(0,-1);
  const selected=items.findIndex(row=>(row.guideKey??row.page)===position);
  if(selected>=0){
   const start=Math.max(0,Math.min(selected-2,items.length-5));
   items[selected]={...items[selected],resumeHere:true};
   return {...data,index:0,footer:true,rows:[data.rows.at(-1),...items.slice(start),...items.slice(0,start)]};
  }
 }
 return {...data,index:0,footer:true,rows:[data.rows.at(-1),...data.rows.slice(0,-1)]};
}
export function journal(ctx,p,r,a,page,isAdmin,execute){
 const season=ctx.w3?.getSeason?.();
 const index=PAGES.indexOf(page),day=Math.max(readDay?.()??1,Math.min(30,ctx.w3?.getPlayDay?.()??(season?seasonDay(season,Date.now()):0)));
 if(page==='guide')return library(day,'library/open',isAdmin,p);
 if(page.startsWith('library/'))return library(day,page,isAdmin,p);
 const team=teamFor(ctx.teams,r.id),leader=team?.owner===r.id;
 const name=id=>ctx.records.get(id)?.name??'Jugador';
 const act=(text,key,arg)=>({text,run:()=>execute.action(key,arg),close:true});
 const back=page=>link('Volver',page,'back');
 if(page==='members'&&team){
  const online=new Set(world.getAllPlayers().map(q=>q.name));
  return {title:'Miembros',symbol:'team',body:team.name+'§r\n'+countText(team.members.length,'miembro'),rows:[
   ...team.members.map(id=>({text:(id===team.owner?'§6':'§f')+name(id),icon:ART+(id===team.owner?'crown':'face'),run:()=>execute.info(name(id),lines(id===team.owner?'Líder':'Integrante',team.name+'§r',online.has(name(id))?'En línea':'Sin conexión'),'face')})),back('roster')]};
 }
 if(page==='team-manage'&&team){
  const ask=(text,warning,key,arg)=>({text,icon:ART+'close',run:()=>execute.confirm(warning,()=>execute.action(key,arg))});
  return {title:'Equipo',symbol:'team',body:team.name+'§r',rows:[...(leader?[
   {text:'Invitar jugador',icon:ART+'face',run:execute.invite},{text:'Cambiar nombre',icon:ART+'quest',run:()=>execute.rename(team.name)},
   ask('Disolver equipo','¿Disolver '+team.name+'§r y liberar '+countText(plotZones(team).length,'zona')+'? Las construcciones se conservan.','disolver',team.id)
  ]:[]),...(!leader||team.members.length>1?[ask('Salir del equipo','Al salir, tu parcela quedará libre y perderás el acceso a las demás. Las construcciones se conservan.','salir',team.id)]:[]),back('roster')]};
 }
 function zoneRow(zone,i){
  const c=zone[0],mine=c.contributor===r.id;
  const who=mine?'Tu zona':c.contributor?name(c.contributor):'Zona '+(i+1);
  const point=c.x*16+', '+c.z*16;
  const title=who+' · '+point;
  if(!zone.every(v=>canReleaseClaim(team,r.id,v)))return {text:title,icon:ART+'plot',run:()=>
   execute.info('Zona',lines(who,point,'Solo el titular o el líder pueden liberarla.'),'plot')};
  const request=JSON.stringify({...c,team:team.id,zone:zoneKey(zone)});
  const question='¿Eliminar la protección de '+(mine?'tu zona':who)+'?\n'+point+'\nLas construcciones se conservan.';
  return {text:who+'\n'+point,icon:ART+'close',run:()=>execute.confirm(question,()=>execute.action('liberarparcela',request))};
 }
 if(page==='land'){
  const zones=plotZones(team),rows=zones.map(zoneRow);
  const total=zones.length>1?lines('Total protegido',team.claims.length*256+' m²'):rows.length?'Zona protegida':'Sin zonas';
  return {title:'Mis zonas',symbol:'plot',body:total,rows:[act('Ver límites aquí','verparcela'),...rows,back('plots')]};
 }
 if(['members','team-manage'].includes(page))return journal(ctx,p,r,a,'roster',isAdmin,execute);
 if(page==='progress'){
  return {title:'Progreso',symbol:'face',body:p.name,rows:[
   ['Bloques rotos',r.broken,'plot'],['Colocados',r.placed,'plot'],['Misiones y logros',a.generatedMissions+' WC','quest']
  ].map(([text,n,icon])=>({text:text+'   §6'+n,icon:ART+icon,page:'profile'})).concat(back('profile'))};
 }
 if(index<0)return;
 const rows=TABS.map((text,i)=>link(text,tabs[i]));
 let primary,secondary={text:'§r'},body,stats,art=['missions','plots','teams','profile','guide','lobby'][index];
 if(index===0){
  secondary=link('Globales','goals');
  ctx.w3.sync(p);
  const today=localDay(Date.now()),current=ctx.w3.repo.get(r.id),missions=current.days[today];
  const k=activeMission(missions);
  if(!k){
   body=lines('Todo al día','Vuelve mañana');primary=link('Actualizar','main');
  }else{
   const task=missions[k],scale=k==='easy'?60000:1,pin=today+':'+k,active=p.getDynamicProperty(PIN)===pin;
   body=lines('Misión diaria   ·   '+W3.missionRewards[k]+' WC',TASKS[k],(k==='easy'?connectedLabel(task.progress):Math.floor(task.progress/scale)+' / '+task.target/scale)+'   §7Pago automático');
   art='missions_'+k;
   const missionId=task.id;
   primary={text:active?'Ocultar avance':'Ver en HUD',run:()=>{
    // The player can finish a tier or cross midnight while the form stays open.
    const latest=ctx.w3.repo.get(r.id)?.days?.[today];
    if(localDay(Date.now())!==today||activeMission(latest)!==k||latest[k].id!==missionId)
     throw Error('La misión cambió.');
    if((p.getDynamicProperty(PIN)===pin)!==active)return;
    p.setDynamicProperty(PIN,active?undefined:pin);
   },close:true};
  }
 }else if(index===1){
  const zones=plotZones(team),owned=zones.find(zone=>zone[0].contributor===r.id);
  body=owned?lines('Tu zona protegida',zones.length>1?'Equipo · '+team.claims.length*256+' m²':'Límites en Mis zonas',owned[0].x*16+', '+owned[0].z*16):
   lines('Tu parcela',zones.length?'Apunta a una zona del equipo para ampliarla.':'Apunta al terreno que quieres proteger.');
  primary=owned?{text:'Eliminar',run:zoneRow(owned,0).run}:team?act('Asegurar','reclamar'):{text:'Uso personal',run:()=>execute.confirm('¿Preparar tu zona personal?',execute.personal)};
  secondary=link('Mis zonas','land');
 }else if(index===2){
  body=team?lines(team.name,countText(team.members.length,'integrante'),'Líder · '+name(team.owner)):lines('Equipos','Sin equipo',countText(ctx.teams.filter(t=>(t.invites[r.id]??0)>Date.now()).length,'invitación','invitaciones'));
  primary=team?link('Miembros','members'):{text:'Crear equipo',run:execute.create};
  secondary=team?link('Gestionar','team-manage'):{text:'Invitaciones',run:execute.invites};
 }else if(index===3){
  body=(a.market?.badge?'§d✦ §r':'')+p.name;
  stats=[timeLabel(r.playMs),r.kills,r.mobs,r.deaths,a.balance,heartCount(a.maximumHealth,true)];
  primary={text:'Progreso',page:'progress'};
 }else{
  if(!isAdmin&&p.dimension?.id==='minecraft:the_end'){
   body=lines('Viaje bloqueado','Busca la grieta para salir del Umbral.');
   primary=link('Volver','profile');
  }else{
   body=lines('¿Ir al lobby?');
   primary={text:'Viajar',run:()=>{if(!transfer)throw Error('Lobby no disponible.');return transfer(p)},close:true};
   secondary=link('Cancelar','profile');
  }
 }
 rows.push({...primary,icon:ART+art},secondary);
 if(isAdmin)rows.push(link('Administración','admin'));
 if(stats){
  if(!isAdmin)rows.push({text:'§r'});
  stats.forEach((n,i)=>rows.push({text:'§'+i+'§r'+n}));
 }
 return {title:'WARLAND | '+TABS[tabs.indexOf(page)],body,rows};
}
