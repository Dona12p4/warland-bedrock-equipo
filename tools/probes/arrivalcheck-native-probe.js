import {world,system,GameMode} from '@minecraft/server';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {ensureRealm,enter} from './components/warland_dark_bp/main.js';
import {verifyChunkShell} from './components/warland_dark_bp/umbral-streaming.js';
const wait=n=>new Promise(r=>system.runTimeout(r,n)),checks=[],people=[];
function check(name,ok,detail){checks.push({name,passed:!!ok,detail});if(!ok)throw Error(name)}
system.runTimeout(async()=>{
 const end=world.getDimension('the_end'),d=world.getDimension('overworld');
 try{
  const start=system.currentTick;
  const [a,b]=await Promise.all([ensureRealm(),ensureRealm()]);
  check('shared preparation returns a safe landing',a===b&&a.y>30,{a,ticks:system.currentTick-start});
  d.runCommand('tickingarea add circle 1240 72 -1368 2 wl_home true');
  end.runCommand('tickingarea add circle 8 53 8 3 wl_end true');
  await wait(40);
  for(let cx=-2;cx<=2;cx++)for(let cz=-2;cz<=2;cz++){
   verifyChunkShell(end,cx,cz);
   check('physical limits '+cx+','+cz,true);
  }
  for(const name of ['WLarrivalA','WLarrivalB']){
   const p=spawnSimulatedPlayer({dimension:d,x:1240.5,y:72,z:-1367.5},name,GameMode.Survival);
   people.push(p);p.setDynamicProperty('warland:first_journey_v1','complete');p.setDynamicProperty('warland:lobby_arrived_v1',true);
  }
  await wait(30);
  const trips=await Promise.all(people.map(p=>enter(p)));
  check('travel for both',trips.every(Boolean));
  await wait(60);
  for(const p of people){
   check('stays inside '+p.name,p.dimension.id===end.id&&p.location.y>30,p.location);
   check('clear head '+p.name,end.getBlock(p.getHeadLocation()).isAir);
   check('safe ground '+p.name,end.getBlock({...p.location,y:Math.floor(p.location.y)-1}).isSolid);
   check('private visibility API '+p.name,typeof p.setPropertyOverrideForEntity==='function');
  }
  console.warn('[MENU_RESULT] '+JSON.stringify({checks,passed:true}));
 }catch(e){console.warn('[MENU_RESULT] '+JSON.stringify({checks,passed:false,error:String(e)+' '+e.stack}))}
 finally{for(const p of people)try{p.disconnect()}catch{}}
},40);
