// Disposable closed copy only. Use WARLAND_PLOTS_PROBE=1 --menu-probe.
import {world,system,GameMode} from '@minecraft/server';
import {ActionFormData,ModalFormData} from '@minecraft/server-ui';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {performAction} from './components/warland_bp/actions.js';
import {canAccess,plotZones,zoneKey} from './components/warland_bp/core.js';
import {connectedArea} from './components/warland_bp/territory-selection.js';
const players=[],checks=[];
const wait=t=>new Promise(r=>system.runTimeout(r,t));
function check(name,ok,detail){checks.push({name,passed:!!ok,detail});if(!ok)throw Error(name);}
const id=p=>p.getDynamicProperty('warland:player_id');
const teams=()=>world.getDynamicPropertyIds().filter(k=>k.startsWith('warland:t_')).map(k=>JSON.parse(world.getDynamicProperty(k))).filter(t=>t.members.length);
const team=p=>teams().find(t=>t.members.includes(id(p)));
const use=p=>p.useItemInSlot(p.selectedSlotIndex);
const held=p=>p.getComponent('minecraft:inventory').container.getItem(p.selectedSlotIndex)?.typeId;
system.runTimeout(async()=>{
 const d=world.getDimension('overworld'),ap=ActionFormData.prototype,mp=ModalFormData.prototype;
 const title=ap.title,button=ap.button,show=ap.show,modalTitle=mp.title,modalShow=mp.show;
 try{
  d.runCommand('tickingarea add circle 10008 151 10008 2 wl_plots true');
  await wait(48);
  d.runCommand('fill 10000 150 10000 10015 150 10015 stone');
  d.runCommand('fill 10000 151 10000 10015 156 10015 air');
  for(const [i,name] of ['PlotAlpha','PlotBeta','PlotGamma'].entries()){
   const p=spawnSimulatedPlayer({dimension:d,x:10004.5+i*3,y:151,z:10008.5},name,GameMode.Survival);
   players.push(p);
   p.setDynamicProperty('warland:first_journey_v1','complete');
   p.setDynamicProperty('warland:lobby_arrived_v1',true);
  }
  await wait(40);
  const [a,b,c]=players;
  const titles=new WeakMap(),buttons=new WeakMap(),trace=[];
  let answers=[];
  ap.title=function(t){titles.set(this,t);return title.call(this,t)};
  mp.title=function(t){titles.set(this,t);return modalTitle.call(this,t)};
  ap.button=function(...args){if(!buttons.has(this))buttons.set(this,[]);buttons.get(this).push(args[0]);return button.apply(this,args)};
  ap.show=async function(){
   const pick=answers.shift(),names=buttons.get(this)||[],i=names.indexOf(pick);
   trace.push([titles.get(this),pick,i]);
   return i<0?{canceled:true}:{canceled:false,selection:i};
  };
  mp.show=async function(){trace.push([titles.get(this),'text']);return {canceled:false,formValues:['Equipo Prueba']}};
  answers=['Equipos','Crear equipo'];
  performAction('menu',a);await wait(26);
  check('single plain name form',trace[2]?.[0]==='WL_TEAM|Nuevo equipo'&&trace.filter(t=>t[1]==='text').length===1&&!trace.some(t=>t[0]?.includes('WL +')),trace.slice());
  check('created via journal',team(a)?.name==='Equipo Prueba');
  performAction('invitar',a,b.name);performAction('aceptar',b,team(a).name);
  performAction('crear',c,'Equipo Rival');
  check('two independent teams',team(a).id===team(b).id&&team(c).id!==team(a).id);
  await wait(4);
  check('chat tag for both players and rival',a.chatMessagePrefix==='[Equipo Prueba§r]§r '&&b.chatMessagePrefix===a.chatMessagePrefix&&
   c.chatMessagePrefix==='[Equipo Rival§r]§r '&&!a.chatNamePrefix,[a.chatMessagePrefix,b.chatMessagePrefix,c.chatMessagePrefix]);
  for(const p of players)p.lookAtLocation({...p.location,y:205});
  await wait(8);
  for(const p of players)performAction('reclamar',p);
  check('three concurrent previews',players.every(p=>held(p)==='warland:selector_terreno'));
  check('not saved until contact',team(a).claims.length===0&&team(c).claims.length===0);
  use(a);await wait(5);
  check('first contribution',team(a).claims.length===4,team(a).claims);
  use(c);await wait(5);
  check('rival refused on second validation',team(c).claims.length===0);
  use(b);await wait(5);
  const t=team(a),first=t.claims[0];
  check('8 unique connected chunks',connectedArea(t.claims,first).length===8,t.claims);
  check('2048 blocks and one contribution each',t.claims.length*256===2048&&plotZones(t).every(z=>z.length===4)&&plotZones(t).length===2);
  check('rival may not build',!canAccess(teams(),id(c),d.id,first.x*16,first.z*16));
  check('owners can build',canAccess(teams(),id(b),d.id,first.x*16,first.z*16));
  const cells=plotZones(t).find(z=>z[0].contributor===id(a));
  const request=JSON.stringify({...cells[0],team:t.id,zone:zoneKey(cells)});
  let blocked=false;try{performAction('liberarparcela',b,request)}catch{blocked=true;}
  check('cannot remove teammate',blocked&&team(a).claims.length===8);
  trace.length=0;answers=['Parcelas','Eliminar','Cancelar'];
  performAction('menu',b);await wait(14);
  check('direct cancel remains protected',trace[1]?.[2]===6&&trace[2]?.[0]==='WL * Confirmar'&&team(b).claims.length===8,trace.slice());
  performAction('salir',b);
  check('departure frees its four chunks',!team(b)&&team(a).claims.length===4);
  check('leader keeps exact same cells',zoneKey(team(a).claims)===zoneKey(cells));
  check('build remains',d.getBlock({x:10007,y:150,z:10008}).typeId==='minecraft:stone');
  trace.length=0;answers=['Parcelas','Eliminar','Confirmar'];
  performAction('menu',a);await wait(14);
  check('one confirmation releases from the right button',trace[1]?.[2]===6&&trace[2]?.[2]===1&&!team(a).claims.length,trace);
  await wait(4);check('no stale chat team after leaving',!b.chatMessagePrefix&&!!a.chatMessagePrefix);
  check('no protection after release',canAccess(teams(),id(c),d.id,first.x*16,first.z*16));
  console.warn('[MENU_RESULT] '+JSON.stringify({passed:true,checks,visualVerified:false}));
 }catch(e){console.warn('[MENU_RESULT] '+JSON.stringify({passed:false,error:String(e),stack:e.stack,checks}));}
 finally{
  Object.assign(ap,{title,button,show});Object.assign(mp,{title:modalTitle,show:modalShow});
  for(const p of players)try{p.disconnect()}catch{}
  try{d.runCommand('tickingarea remove wl_plots')}catch{}
 }
},120);
