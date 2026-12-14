import {world,system,GameMode} from '@minecraft/server';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {biomeAt} from './components/warland_dark_bp/terrain.js';
import {caveHabitats} from './components/warland_dark_bp/umbral-caverns.js';
import {adminBiomeTrip} from './components/warland_dark_bp/main.js';
import {cfg} from './components/warland_dark_bp/void-config.js';
const wait=n=>new Promise(done=>system.runTimeout(done,n));
const checks=[];
const check=(name,ok,detail)=>{checks.push({name,passed:!!ok,detail});console.warn('[MENU_STEP] '+name+' '+!!ok+' '+JSON.stringify(detail))};
system.runTimeout(async()=>{
 let p;const d=world.getDimension('overworld'),initial={x:1240.5,y:123,z:-1368.5};
 try{
 d.runCommand('tickingarea add circle 1240 100 -1368 1 wl_atlas_test true');await wait(40);
 p=spawnSimulatedPlayer({dimension:d,...initial},'DanielGamerSC',GameMode.Creative);
 p.setDynamicProperty('warland:first_journey_v1','complete');p.setDynamicProperty('warland:lobby_arrived_v1',true);
 await wait(12);
 const umbral=world.getDimension('the_end');
 for(const [list,cave] of [[cfg.biomes.catalog,false],[caveHabitats,true]]){
  for(const entry of list){
   try{
    const dest=await adminBiomeTrip(p,entry.id,cave);
    const foot={x:Math.floor(dest.x),y:Math.floor(dest.y),z:Math.floor(dest.z)};
    const column=()=>[-1,0,1].map(dy=>umbral.getBlock({...foot,y:foot.y+dy})?.typeId);
    const first=column(),loading=umbral.isChunkLoaded(foot);
    await wait(9);
    const early=column(),loaded=umbral.isChunkLoaded(foot);
    await wait(21);
    const actual=p.location,ok=p.dimension.id===umbral.id&&Math.hypot(actual.x-dest.x,actual.z-dest.z)<2;
    check('arrival '+entry.name,ok,{dest,actual});
    check('clear '+entry.name,loading&&loaded&&umbral.isChunkLoaded(foot)&&early.every((v,i)=>v===first[i])&&umbral.getBlock(foot)?.isAir&&umbral.getBlock({...foot,y:foot.y+1})?.isAir&&!umbral.getBlock({...foot,y:foot.y-1})?.isAir,{first,loading,early,loaded,settled:column(),ready:umbral.isChunkLoaded(foot),foot});
    if(!cave)check('biome '+entry.name,biomeAt(dest.x,dest.z).id===entry.id);
   }catch(e){check(entry.name,false,[String(e),e.stack])}
  }
 }
 await wait(78);
 for(const key of ['wl_dark_landing_0','wl_dark_landing_1']){
  // A successful remove would mean the travel code leaked a forced area.
  let found=false;try{found=umbral.runCommand('tickingarea remove '+key).successCount>0}catch{}
  check('released '+key,!found);
 }
 console.warn('[MENU_RESULT] '+JSON.stringify({passed:checks.every(c=>c.passed),checks}));
 }catch(e){console.warn('[MENU_RESULT] '+JSON.stringify({passed:false,error:String(e),stack:e.stack,checks}));}
 finally{try{p?.disconnect()}catch{}try{d.runCommand('tickingarea remove wl_atlas_test')}catch{}}
},100);
