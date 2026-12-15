// Real time-line worker on a disposable copy only. The fixture edits never leave this world.
import {world,system} from '@minecraft/server';
import {currentDay,manualDay,timelineStatus,requestTimelineAdvance} from './components/warland_lobby_bp/lobby-timeline-runtime.js';
import {crystalReady,crystalStatus} from './components/warland_lobby_bp/lobby-crystal.js';
import {crystalData} from './components/warland_lobby_bp/crystal-data.js';
import {rootAdapter} from './components/warland_bp/root-runtime.js';
import {mix,ORE,LOG} from './components/warland_bp/root-grotto.js';
import {available} from './components/warland_bp/bitacora-guide.js';
const checks=[],wait=t=>new Promise(r=>system.runTimeout(r,t));
function check(name,test,detail){checks.push({name,passed:!!test,detail});if(!test)throw Error(name+' '+JSON.stringify(detail))}
const until=async(fn,max=4100)=>{for(let t=0;t<max;t+=10){if(fn())return true;await wait(10)}return false};
const active=()=>world.scoreboard.getObjective('wl_season')?.getScore('day');
const original=()=>['warland:beta_season','warland3:season'].map(key=>world.getDynamicProperty(key)).join('|');
system.runTimeout(async()=>{
 const d=world.getDimension('overworld');
 const op={name:'DanielGamerSC',nameTag:'test',dimension:d,location:{x:1240,y:72,z:-1368}};
 try{
  d.runCommand('tickingarea add circle 1240 72 -1368 3 wl_test_lobby true');
  d.runCommand('tickingarea add circle 10008 100 10008 1 wl_test_grotto true');
  await wait(45);
  check('crystal initially ready',await until(()=>crystalReady(currentDay())&&d.isChunkLoaded({x:10008,y:-24,z:10008}),700),crystalStatus().error);
  const prior=original(),home=currentDay();
  let rejected=false;
  try{requestTimelineAdvance({...op,name:'NotAuthorized'},8)}catch{rejected=true}
  check('only admins',rejected&&!timelineStatus().job);
  const row=crystalData.rows.find(r=>crystalData.palette[r[16]].id==='minecraft:white_stained_glass'&&!crystalStatus().edits.includes(crystalData.rows.indexOf(r)));
  check('glass present',!!row);
  const loc={x:1240+row[0],y:64+row[1],z:-1368+row[2]};
  const protect=crystalData.rows.find(r=>r!==row&&r[16]===row[16]);
  const safe={x:1240+protect[0],y:64+protect[1],z:-1368+protect[2]};
  d.getBlock(safe).setType('minecraft:diamond_block');
  const goto=async(day,color,restore=false)=>{
   const from=currentDay(),start=system.currentTick;
   requestTimelineAdvance(op,day,from,restore);
   let busy=false;
   try{requestTimelineAdvance(op,3)}catch{busy=true}
   check('parallel request stopped '+day,busy);
   check('timeline finishes '+day,await until(()=>!timelineStatus().job&&currentDay()===day&&crystalReady(day)),timelineStatus().job?.error??(system.currentTick-start));
   await wait(15);
   check('calendar and difficulty '+day,restore?!manualDay():manualDay()===day&&active()===day,[active(),manualDay()]);
   if(color)check('glass '+day,d.getBlock(loc).typeId==='minecraft:'+color+'_stained_glass',d.getBlock(loc).typeId);
   check('preserve edits '+day,d.getBlock(safe).typeId==='minecraft:diamond_block');
   check('no clock or mandate rewrite '+day,prior===original());
   console.warn('[WEEK_DONE] '+JSON.stringify(timelineStatus().history.at(-1)));
  };
  d.runCommand('fill 10000 -54 10000 10015 -6 10015 deepslate');
  d.runCommand('fill 10002 -48 10002 10013 -12 10013 air');
  let salt=7;
  while(mix(625,625,salt)%3!==0)salt++;
  const errors=[];
  const cave=rootAdapter(d,world,[],active,it=>{for(const v of it){}},e=>errors.push(String(e)),salt);
  if(home!==1||active()>=8)await goto(1);
  check('original cave still asleep',!cave.request(625,625)&&!cave.book.done(625,625));
  await goto(8,'yellow');
  check('guide entries for amber and gear',available(manualDay()).length===available(7).length+8);
  check('old chunk awakens',cave.request(625,625)&&cave.book.done(625,625)&&errors.length===0,errors);
  const deposit=[];
  for(let x=10000;x<=10015;x++)for(let z=10000;z<=10015;z++)for(let y=-52;y<=-8;y++){
   const id=d.getBlock({x,y,z}).typeId;
   if(id===ORE||id===LOG)deposit.push({x,y,z,id});
  }
  check('wood and amber placed',deposit.some(c=>c.id===LOG)&&deposit.some(c=>c.id===ORE),deposit.length);
  await goto(29,'white');await goto(15,'purple');await goto(22,'orange');await goto(1);
  check('return preserves deposit',deposit.every(c=>d.getBlock(c).typeId===c.id));
  await goto(home,null,true);
  check('manual choice restored',!manualDay()&&!timelineStatus().manual);
  console.warn('[CRYSTAL_RESULT] '+JSON.stringify({passed:true,checks,clientVisualVerified:false}));
 }catch(e){console.warn('[CRYSTAL_RESULT] '+JSON.stringify({passed:false,checks,error:String(e),stack:e.stack,crystal:crystalStatus().error}));}
 finally{for(const name of ['wl_test_lobby','wl_test_grotto'])try{d.runCommand('tickingarea remove '+name)}catch{}}
},125);
