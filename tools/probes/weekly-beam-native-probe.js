// Runs on a disposable lobby. Observe the real week clock through a complete month.
import {world,system} from '@minecraft/server';
import {beacon} from './components/warland_lobby_bp/main.js';
import {beamDay,manualDay} from './components/warland_lobby_bp/lobby-timeline-runtime.js';
const checks=[],wait=n=>new Promise(resolve=>system.runTimeout(resolve,n));
function check(name,value,detail){checks.push({name,passed:!!value,detail});if(!value)throw Error(name)}
system.runTimeout(async()=>{
 const d=world.getDimension('overworld');
 const o=world.scoreboard.getObjective('wl_season');
 let prior;
 try{
  const area=d.runCommand('tickingarea add circle 1240 72 -1368 2 wl_beam_month true');
  const anchor={x:1240,y:75,z:-1368};
  await wait(40);
  for(let n=0;n<120&&!d.isChunkLoaded(anchor);n++)await wait(3);
  check('the emitting column finished loading',area.successCount===1&&d.isChunkLoaded(anchor),area.successCount);
  await wait(8);
  if(manualDay()){
   const selected=manualDay(),index=selected<=7?selected:7+Math.floor((selected-1)/7);
   prior=o.getScore('day');
   o.setScore('day',selected===1?22:1);
   check('manual day has priority',beamDay()===selected,[selected,beamDay()]);
   for(const inside of [false,true]){
    const ids=[];
    const target={spawnParticle(id,at,m){ids.push(id);d.spawnParticle(id,at,m)}};
    beacon(target,inside);
    check('manual beam '+inside,ids[0]==='warland:lobby_light_'+(inside?'inner_':'')+'d'+index,ids[0]);
    beacon(target,inside,{from:1,to:selected,seconds:2});
    check('manual transition '+inside,ids[1]==='warland:lobby_light_shift',ids[1]);
   }
   console.warn('[CRYSTAL_RESULT] '+JSON.stringify({passed:true,checks,clientVerified:false}));
   return;
  }
  check('active season clock',o&&!manualDay(),manualDay());
  prior=o.getScore('day');
  for(let day=1;day<=30;day++){
   await wait(1);
   // Choose a tick other than the 20-tick emitter to avoid its shared cached value.
   if(system.currentTick%5===0)await wait(1);
   // The crystal also reads the day at the beginning of each tick. Observe
   // the next pulse, outside the regular season scoreboard refresh.
   while(system.currentTick%200>=198||system.currentTick%200<11)await wait(1);
   o.setScore('day',day);await wait(1);
   check('effective day '+day,beamDay()===day,beamDay());
   const emit=(inner,change)=>{
    const ids=[];
    beacon({spawnParticle(id,at,vars){ids.push(id);d.spawnParticle(id,at,vars)}},inner,change);
    return ids.join();
   };
   const n=day<=7?day:7+Math.floor((day-1)/7);
   for(const inner of [false,true]){
    const expected='warland:lobby_light_'+(inner?'inner_':'')+'d'+n;
    const actual=emit(inner);
    check(expected,actual===expected,actual);
    if([8,15,22,29].includes(day)){
     check('fade '+day,emit(inner,{from:day-1,to:day,seconds:2})==='warland:lobby_light_shift');
     check('rewind '+day,emit(inner,{from:day,to:1,seconds:1})==='warland:lobby_light_shift');
    }
   }
  }
  console.warn('[CRYSTAL_RESULT] '+JSON.stringify({passed:true,checks,clientVerified:false}));
 }catch(e){console.warn('[CRYSTAL_RESULT] '+JSON.stringify({passed:false,checks,error:String(e),stack:e.stack}))}
 finally{if(prior!==undefined)o.setScore('day',prior);try{d.runCommand('tickingarea remove wl_beam_month')}catch{}}
},80);
