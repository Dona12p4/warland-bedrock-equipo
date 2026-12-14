import {requestTimelineAdvance,currentDay,manualDay} from './components/warland_lobby_bp/lobby-timeline-runtime.js';
import {atGate} from './components/warland_lobby_bp/lobby-gates.js';
import {days} from './components/warland_bp/season-days.js';
import {advance} from './components/warland_bp/season.js';
import {rootDay} from './components/warland_bp/main.js';
import {world,system,GameMode} from '@minecraft/server';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {islands,tables} from './components/warland_bp/recreation-layout.js';
import {ultimateByFieldEnabled} from './components/warland_sports_bp/ultimate/UltimateMode.js';
import {kit,prepareIsland,visit,placeOf,play,doorway} from './components/warland_bp/recreation.js';
import {inPast,inMarket} from './components/warland_bp/past-policy.js';
const wait=n=>new Promise(done=>system.runTimeout(done,n)),checks=[];
const check=(name,ok,detail)=>{checks.push({name,passed:!!ok,detail});if(!ok)throw Error(name+' '+JSON.stringify(detail))};
system.runTimeout(async()=>{
 let p;
 const home=world.getDimension('overworld');
 try{
  home.runCommand('tickingarea add circle 1240 72 -1368 4 arcade_test true');await wait(32);
  p=spawnSimulatedPlayer({dimension:home,x:1240.5,y:72,z:-1367.5},'Arco',GameMode.Survival);
  p.setDynamicProperty('warland:first_journey_v1','complete');p.setDynamicProperty('warland:lobby_arrived_v1',true);
  for(let i=0;i<80&&!world.getDynamicProperty('warland:gate_v1_3');i++)await wait(4);
  await wait(24);
  check('30 goals',days.length===30,rootDay());
  for(const side of [3,1]){
   const center=atGate(side,0,37,80);center.x+=.5;center.z+=.5;
   check('physical '+side,home.getBlock(center).typeId==='warland:umbral_lobby_'+(side===3?'reserva':'juegos'),home.getBlock(center).typeId);
   // The test world has no Cuna under these floating arches. Supply the same landing as pattern().
   for(const dx of [-1,0,1]){const b=home.getBlock({x:Math.floor(center.x)+dx,y:79,z:Math.floor(center.z)});if(!b.isSolid)b.setType('minecraft:stone_bricks')}
   p.teleport(center);await wait(33);
   check('contact '+side,p.dimension.id===home.id&&p.hasTag('warland_lobby_gate'),p.location);
   const key=side===3?'casino':'paseo',c=islands[key];
   for(let j=0;j<75&&placeOf(p)!==key;j++)await wait(4);
   check('entered '+key,placeOf(p)===key,p.location);
   await wait(22);
   p.teleport({x:c.x+.5,y:c.y,z:c.z+c.h-3.5});
   for(let j=0;j<70&&p.dimension.id!==home.id;j++)await wait(4);
   check('came back '+key,p.dimension.id===home.id,p.location);
   await wait(24);
  }
  if(!rootDay()){
   requestTimelineAdvance({name:'DanielGamerSC',nameTag:'test',dimension:home,location:{x:1240,y:72,z:-1368}},1,currentDay(),false);
   for(let i=0;i<250&&!manualDay();i++)await wait(5)
  }
  check('day 1 on test world',rootDay()===1,rootDay());
  if(rootDay()===1){
   const count=id=>{const c=p.getComponent('inventory').container;let n=0;for(let i=0;i<c.size;i++)if(c.getItem(i)?.typeId==='minecraft:'+id)n+=c.getItem(i).amount;return n};
   const old=count('totem_of_undying'),bread=count('bread');
   for(let i=0;i<30;i++){advance(p,'hostile');advance(p,'log')}
   check('only one totem',count('totem_of_undying')===old+1);
   check('only eight bread',count('bread')===bread+8);
  }
  for(const k of Object.keys(islands)){
   const c=islands[k],d=await prepareIsland(k);
   const get=(x,y,z)=>d.getBlock({x:x+c.x,y:y+c.y,z:z+c.z}).typeId;
   check(k+' made',world.getDynamicProperty('warland:isla_'+k)==='ready',get(0,-1,0));
   check(k+' no rebuild',await prepareIsland(k)===d);
   await wait(22);
   check(k+' trip',await visit(p,k));await wait(8);
   check(k+' landed',placeOf(p)===k&&!inPast(p)&&!inMarket(p),p.location);
   if(k==='casino'){
    for(const t of tables)check(t.kind,get(t.x,1,t.z)==='warland:gruta_mando');
    p.teleport({x:c.x+.5,y:c.y,z:c.z-7.5});await wait(5);
    await play(p,tables[0]);check('spin',p.getDynamicProperty('warland:sala_partidas')===1);
   }else if(k==='paseo'){
    for(const s of [-1,1])check('arch '+s,doorway(k,{x:c.x+s*10+.5,z:c.z-4.5,y:c.y})===(s<0?'futbol':'disco'));
   }else{
    const bag=p.getComponent('inventory').container,free=bag.emptySlotsCount;
    kit(p,k);kit(p,k);
    check('kit once '+k,free-bag.emptySlotsCount===(k==='futbol'?3:1),{free,after:bag.emptySlotsCount});
    if(k==='disco')check('per field mode',ultimateByFieldEnabled());
    check('lights '+k,get(0,5,0)==='minecraft:light_block_15',get(0,5,0));
    check('registered '+k,get(0,-1,0)==='warland:center_spot_block');
    check('arch '+k,get(0,0,34)==='warland:umbral_lobby_juegos');
   }
  }
  console.warn('[MENU_RESULT] '+JSON.stringify({passed:true,checks,visualVerified:false}));
 }catch(e){console.warn('[MENU_RESULT] '+JSON.stringify({passed:false,error:String(e),stack:e.stack,checks}));}
 finally{try{p?.disconnect()}catch{}try{home.runCommand('tickingarea remove arcade_test')}catch{}}
},120);
