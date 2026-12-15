// Disposable BDS only. Exercises native biome, journal, one repaired Impostor and two player ledgers.
import {world,system,GameMode} from '@minecraft/server';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {visitLandscape,landscapes} from './components/warland_bp/biome-visits.js';
import {createRegionTracker,regionKey,regionHere} from './components/warland_bp/region-discovery.js';
import {regionPages} from './components/warland_bp/bitacora-guide.js';
import {observe,goals} from './components/warland_bp/global-goals.js';
import {journal} from './components/warland_bp/bitacora.js';
import {discoveryStatus} from './components/warland_bp/discovery-hud.js';
const wait=n=>new Promise(done=>system.runTimeout(done,n)),checks=[];
const check=(name,ok,detail)=>{checks.push({name,passed:!!ok,detail});console.warn('[MENU_STEP] '+name+' '+!!ok);if(!ok)throw Error(name+' '+JSON.stringify(detail))};
const all='warland:guide_all',medals='warland:discovery_medals_1',imp='warland:impostor';
system.runTimeout(async()=>{
 const d=world.getDimension('overworld'),initial={x:1240.5,y:123,z:-1368.5},players=[],prev=world.getDynamicProperty(all);
 try{
  world.setDynamicProperty(all,false);
  d.runCommand('tickingarea add circle 1240 100 -1368 1 regions_start true');await wait(40);
  for(const name of ['DanielGamerSC','AtlasGuest']){
   const p=spawnSimulatedPlayer({dimension:d,...initial},name,GameMode.Creative);
   p.setDynamicProperty('warland:welcome_hud_107',true);p.setDynamicProperty('warland:first_journey_v1','complete');p.setDynamicProperty('warland:lobby_arrived_v1',true);
   players.push(p);
  }
  await wait(20);
  const [p,q]=players;
  const book=(player,path,admin=false)=>journal({teams:[],w3:{},records:new Map()},player,{id:player.id},{},'library/'+path,admin,{});
  const unlocked=player=>book(player,'open/7').rows.filter(r=>r.text!=='???'&&r.text!=='Volver');
  check('Biomas next to creatures',book(p,'open').rows[2].text==='Biomas');
  check('18 hidden in one list',book(p,'open/7').rows.length===19&&!unlocked(p).length);
  check('locked explanation',book(p,'open/7/locked-region').body.includes('10 segundos'));
  for(const [id,name,,icon] of regionPages){
   const info=book(p,'preview/7/'+id,true);
   check('preview '+id,info.title===name&&info.rows[0].icon===icon&&!book(p,'open/7/'+id).guide)
  }
  check('no credit for preview',!p.getDynamicProperty(regionKey));
  const target=await visitLandscape(p,landscapes[0].id);
  d.runCommand('tickingarea add circle '+[target.x,target.y,target.z].map(Math.floor).join(' ')+' 1 regions_test true');
  const start=system.currentTick;
  const id=regionHere(d,Math.floor(p.location.x),Math.floor(p.location.y),Math.floor(p.location.z),{});
  check('real terrain',id==='atlas_bosque_amatista',{id,target,position:p.location});
  await wait(104);check('short visit locked',!unlocked(p).length);
  p.teleport(initial,{dimension:d});await wait(10);
  p.teleport(target,{dimension:d});
  const diag=()=>{let k;try{k=regionHere(d,Math.floor(p.location.x),Math.floor(p.location.y),Math.floor(p.location.z),{})}catch(e){k=String(e)}return {k,tick:system.currentTick,tags:p.getTags(),mode:p.getGameMode(),state:p.getDynamicProperty(regionKey),badge:discoveryStatus(p.id)}};
  const trace=[diag()];await wait(113);trace.push(diag());
  check('crossing resets',!unlocked(p).length&&system.currentTick-start>200);
  await wait(86);check('199 ticks still locked',!unlocked(p).length,diag());await wait(7);trace.push(diag());check('long visit visible',unlocked(p)[0]?.text===landscapes[0].name,{row:unlocked(p)[0],loc:p.location,trace});
  check('progress and badge',book(p,'open/7').body.startsWith('1/18')&&discoveryStatus(p.id)?.current===id,discoveryStatus(p.id));
  check('other player stays locked',!unlocked(q).length&&!q.getDynamicProperty(regionKey));
  check('independent of safari',goals(p,{})[0][2]===0);
  check('new personal detail',book(p,'open/7/'+id).guide);
  await wait(90);
  p.setGameMode(GameMode.Survival);await wait(5);
  p.setDynamicProperty(medals,[id,imp].join('|'));
  p.setDynamicProperty('warland:wildlife_1',imp);
  observe(p,imp);await wait(6);
  check('old blank medal can be shown again',discoveryStatus(p.id)?.current===imp&&p.getDynamicProperty(medals).includes(imp+'@portrait2'),discoveryStatus(p.id));
  check('impostor name and icon',book(p,'open/1').rows.some(r=>r.text==='Impostor'&&r.icon==='textures/ui/bitacora/mob_impostor'));
  check('no extra Safari',goals(p,{})[0][2]===1);
  await wait(80);observe(p,imp);await wait(8);check('no duplicated toast',discoveryStatus(p.id)?.current!==imp);
  check('no duplicated regions',p.getDynamicProperty(regionKey)===id);
  console.warn('[MENU_RESULT] '+JSON.stringify({passed:true,checks,visualVerified:false}));
 }catch(e){console.warn('[MENU_RESULT] '+JSON.stringify({passed:false,error:String(e),stack:e.stack,checks}))}
 finally{for(const p of players)try{p.disconnect()}catch{}world.setDynamicProperty(all,prev);try{d.runCommand('tickingarea remove regions_test');d.runCommand('tickingarea remove regions_start')}catch{}}
},100);
