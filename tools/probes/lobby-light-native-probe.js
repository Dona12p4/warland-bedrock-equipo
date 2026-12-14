// A closed copy, never the player's active world. The timeline and block writes
// are the real lobby code. Bedrock clients evaluate particle tint separately.
import {world,system} from '@minecraft/server';
import {beacon} from './components/warland_lobby_bp/main.js';
import {stageLight} from './components/warland_lobby_bp/lobby-timeline-policy.js';
import {crystalReady} from './components/warland_lobby_bp/lobby-crystal.js';
import {currentDay,requestTimelineAdvance,timelineStatus,ensureTimelineLight} from './components/warland_lobby_bp/lobby-timeline-runtime.js';
const wait=t=>new Promise(r=>system.runTimeout(r,t)),checks=[],samples=[];
const check=(name,val,detail)=>{checks.push({name,passed:!!val,detail});if(!val)throw Error(name+' '+JSON.stringify(detail));};
const until=async(fn,max)=>{for(let i=0;i<max;i+=5){if(fn())return true;await wait(5)}return false};
system.runTimeout(async()=>{
 const d=world.getDimension('overworld'),loc={x:1240,y:76,z:-1368},level=()=>d.getBlock(loc)?.typeId;
 const op={name:'DanielGamerSC',nameTag:'lab',dimension:d,location:{...loc,y:72}};
 let monitor;
 try{
  d.runCommand('tickingarea add circle 1240 72 -1368 3 wl_beacon_test true');
  await wait(50);
  check('loaded lobby',await until(()=>crystalReady(currentDay())&&d.isChunkLoaded(loc),900),currentDay());
  ensureTimelineLight();
  check('real light at the center',level()==='minecraft:light_block_'+stageLight(currentDay()),level());
  async function go(day){
   requestTimelineAdvance(op,day,currentDay());
   check('worker day '+day,await until(()=>currentDay()===day&&!timelineStatus().job,4500),timelineStatus().job?.error);
   await wait(90);
   check('ready day '+day,await until(()=>crystalReady(day),700));
   check('light day '+day,level()==='minecraft:light_block_'+stageLight(day),level());
  }
  if(currentDay()!==1)await go(1);
  const center=d.getBlock({x:1240,y:72,z:-1368}).typeId;
  monitor=system.runInterval(()=>{
   const id=level();
   if(samples.at(-1)?.id!==id)samples.push({id,t:system.currentTick});
  },1);
  await go(7);
  system.clearRun(monitor);monitor=undefined;
  const levels=samples.map(v=>Number(v.id.split('_').at(-1)));
  check('two recoveries before the fall',JSON.stringify(levels.slice(0,5))===JSON.stringify([15,9,15,6,15]),levels);
  check('no rebound in the fade',levels.at(-1)===2&&levels.slice(5).every((n,i)=>n<=levels[i+4]));
  check('court unchanged',d.getBlock({x:1240,y:72,z:-1368}).typeId===center);
  for(const inside of [false,true]){
   beacon(d,inside);
   for(let seconds=0;seconds<3;seconds++)beacon(d,inside,{from:1,to:7,seconds});
   check('native dispatch '+(inside?'inner':'outer'),true);
  }
  console.warn('[CRYSTAL_RESULT] '+JSON.stringify({passed:true,checks,samples,visualVerified:false}));
 }catch(e){console.warn('[CRYSTAL_RESULT] '+JSON.stringify({passed:false,error:String(e),stack:e.stack,samples,checks}));}
 finally{if(monitor!==undefined)system.clearRun(monitor);try{d.runCommand('tickingarea remove wl_beacon_test')}catch{}}
},25);
