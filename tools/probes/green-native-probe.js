// Runs on a disposable copy of the pre-upgrade lobby.
import {world,system,GameMode} from '@minecraft/server';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {beamDay,timelineStatus} from './components/warland_lobby_bp/lobby-timeline-runtime.js';
import {crystalReady,crystalStatus} from './components/warland_lobby_bp/lobby-crystal.js';
import {pattern,atGate,gateInView} from './components/warland_lobby_bp/lobby-gates.js';
import {frameAt,frameStages,gateTitles} from './components/warland_lobby_bp/gate-stages.js';
import {safeLanding,withinRange} from './components/warland_bp/wild-destination.js';
const checks=[],wait=t=>new Promise(r=>system.runTimeout(r,t));
async function until(fn,max){for(let i=0;i<max;i+=4){try{if(fn())return true}catch{}await wait(4)}return false}
function check(name,ok,details){checks.push({name,passed:!!ok,details});if(!ok)throw Error(name+' '+JSON.stringify(details))}
system.runTimeout(async()=>{
 let p;
 try{
  const d=world.getDimension('overworld'),foot={x:1240,y:71,z:-1368};
  d.runCommand('tickingarea add circle 1240 72 -1368 4 green_test true');
  const entry={x:1240.5,y:80,z:-1330.5},back={...entry,z:-1331.5};
  check('portal loaded',await until(()=>d.getBlock(atGate(2,0,37,80)).typeId==='warland:umbral_lobby_mundo',300));
  // Model a saved floating name and a duplicate from a reloaded chunk.
  const old=atGate(0,0,37,86),marker='warland:rotulo_portal';
  for(let i=0;i<100&&!d.isChunkLoaded(old);i++)await wait(4);
  for(let i=0;i<2;i++){
   const label=d.spawnEntity(marker,{x:old.x+.5,y:86.35,z:old.z+.5});
   label.nameTag=gateTitles[0];
  }
  p=spawnSimulatedPlayer({dimension:d,...back},'Portal106',GameMode.Survival);
  p.setDynamicProperty('warland:welcome_hud_107',true);
  p.setDynamicProperty('warland:first_journey_v1','complete');
  p.setDynamicProperty('warland:lobby_arrived_v1',true);
  await wait(20);
  const day=beamDay();
  check('crystal migration',await until(()=>crystalReady(day),700),{...crystalStatus(),job:timelineStatus().job});
  const floor=d.getBlock(foot).typeId;
  check('glass above beacon',d.getBlock({...foot,y:70}).typeId==='minecraft:beacon'&&floor==='minecraft:'+['white','light_blue','cyan','blue','purple','gray','black','orange','magenta','red','yellow'][day<=7?day-1:7+Math.floor((day-8)/7)]+'_stained_glass',{day,floor});
  const signs=()=>d.getEntities({type:'warland:rotulo_portal',location:foot,maxDistance:58});
  const labels=await until(()=>signs().length===4&&new Set(signs().map(e=>e.getProperty('warland:lado'))).size===4,450);
  const metadata={names:signs().map(e=>e.nameTag),location:p.location,dim:p.dimension.id,day:beamDay(),
   sides:[0,1,2,3].map(i=>[world.getDynamicProperty('warland:gate_v1_'+i),d.isChunkLoaded(atGate(i,0,37,86)),d.getBlock(atGate(i,0,37,79))?.typeId])};
  console.warn('[MENU_STEP] '+JSON.stringify(metadata));
  check('four signs',labels,metadata);
  // Plaques appear before, rather than at the end of, the masonry pass.
  check('last frame slice',await until(()=>[0,1,2,3].every(side=>{
   const final=atGate(side,5,37,88),f=frameStages(pattern(side,5,37,88),5,37,88);
   return f&&d.getBlock(final).typeId===frameAt(f,day);
  }),360));
  for(let side=0;side<4;side++){
   const pt=atGate(side,0,35,88);
   check('panel '+gateTitles[side],signs().some(e=>!e.nameTag&&e.getProperty('warland:lado')===side&&Math.abs(e.location.y-88.05)<.1&&Math.abs(Math.sin((e.getRotation().y-side*90)*Math.PI/360))<.001&&Math.abs(e.location.x-pt.x-.5)<.1&&Math.abs(e.location.z-pt.z-.5)<.1));
   let cells=0,faces=0,errors=[];
   for(let v=36;v<=37;v++)for(let y=79;y<=89;y++)for(let u=-5;u<=5;u++){
    const name=pattern(side,u,v,y),f=frameStages(name,u,v,y);
    if(!f&&name==='air')continue;
    const pt=atGate(side,u,v,y),id=d.getBlock(pt).typeId,wanted=f?frameAt(f,day):name;
    if(id!==wanted)errors.push({pt,id,wanted});
    if(f)cells++;else faces++;
   }
   check('frame and portal '+side,cells===113&&faces===47&&!errors.length,{cells,faces,sample:errors.slice(0,3)});
  }
  p.teleport({x:1240.5,y:72,z:-1367.5});await wait(3);
  for(let side=0;side<4;side++){
   p.setRotation({x:-18,y:[180,-90,0,90][side]});await wait(3);
   check('read destination at spawn '+side,gateInView(p)===gateTitles[side],{direction:p.getViewDirection(),actual:gateInView(p)});
  }
  p.teleport(entry);await wait(14);
  check('green charging',p.hasTag('warland_lobby_gate')&&!p.hasTag('warland_green_charge'),p.location);
  p.teleport(back);await wait(48);
  check('cancel by leaving',!p.hasTag('warland_lobby_gate')&&Math.abs(p.location.z-back.z)<1,p.location);
  p.teleport(entry);
  const moved=await until(()=>withinRange(Math.floor(p.location.x),Math.floor(p.location.z)),580);
  const {x,y,z}=p.location;
  check('travel',moved,{x,y,z,tags:p.getTags()});
  const landing=()=>safeLanding(d,Math.floor(x),Math.floor(z),()=>false);
  const spot=landing();
  check('dry landing',spot&&Math.abs(spot.y-y)<.1&&p.dimension.id===d.id,spot);
  await wait(30);
  check('stable after area release',await until(()=>!!landing(),60)&&Math.abs(p.location.y-y)<.1&&p.isOnGround,p.location);
  check('charge cleared',!p.hasTag('warland_lobby_gate')&&!p.hasTag('warland_green_charge'));
  check('labels not duplicated',signs().length===4);
  console.warn('[MENU_RESULT] '+JSON.stringify({passed:true,checks}));
 }catch(e){console.warn('[MENU_RESULT] '+JSON.stringify({passed:false,checks,error:String(e)+' '+e.stack}))}
 finally{try{p?.disconnect()}catch{}}
},80);
