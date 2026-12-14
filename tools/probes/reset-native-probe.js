// Only injected into a disposable copy by verify_unified_native.py.
import {world,system,GameMode,BlockVolume} from '@minecraft/server';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {prepareCavern,caverns,oreTerrain} from './components/warland_dark_bp/terrain.js';
import {localToWorld} from './components/warland_dark_bp/umbral-caverns.js';
import {rootDay} from './components/warland_bp/main.js';
const wait=t=>new Promise(r=>system.runTimeout(r,t));
const checks=[],values={};
function check(label,condition){if(!condition)throw Error(label);checks.push(label);}
system.runTimeout(async()=>{
 let player;
 const dark=world.getDimension('the_end'),d=world.getDimension('overworld');
 try{
  values.day=rootDay();check('late season',values.day>=8);
  check('fresh market',!world.getDynamicProperty('warland:market_built_v1')&&!world.getDynamicProperty('warland:market_blocks_v2'));
  d.runCommand('tickingarea add circle 1240 72 -1368 1 wl_cuna true');await wait(35);
  check('lobby spawn',[-1368,-1366].every(z=>!d.getBlock({x:1240,y:71,z}).isAir&&d.getBlock({x:1240,y:72,z}).isAir));
  const spot=await prepareCavern({x:8.5,z:8.5});
  values.entrance=spot.location;
  const site=caverns.saved(Math.floor(spot.location.x/16),Math.floor(spot.location.z/16));
  dark.runCommand('tickingarea add circle '+(site.x+24)+' 64 '+(site.z+24)+' 3 wl_cavtest true');await wait(40);
  const here=(u,v)=>localToWorld(site,u,v);
  const path=[];for(let u=5;u<=36;u++)path.push(here(u,7));
  const line=([a,b],[x,z])=>{const n=Math.max(Math.abs(a-x),Math.abs(b-z));for(let i=1;i<=n;i++)path.push(here(Math.round(a+(x-a)*i/n),Math.round(b+(z-b)*i/n)));};
  line([36,7],site.first);line(site.first,site.vault);line(site.vault,site.last);line(site.last,site.first);
  let prev=site.top;
  for(const {x,z} of path){
   const y=caverns.column(site,x,z).floor;
   if(Math.abs(y-prev)>1||dark.getBlock({x,y,z}).isAir||![1,2,3].every(dy=>dark.getBlock({x,y:y+dy,z}).isAir))throw Error('path '+[x,y,z,prev]);
   prev=y;
  }
  values.route=path.length;check('walkable loop',path.length>50);
  const pockets=[];
  for(let i=0;i<3;i++)for(let j=0;j<3;j++)pockets.push(...oreTerrain.pockets(site.x/16+i,site.z/16+j));
  values.vault=pockets.map(p=>dark.getBlock(p).typeId);
  check('two pockets',pockets.length===6);
  dark.runCommand('tickingarea remove wl_cavtest');
  for(const x of [1528,1704,1944]){
   const z=-1368;
   d.runCommand('tickingarea add circle '+x+' 64 '+z+' 4 wl_raiz true');await wait(55);
   if(!player){
    player=spawnSimulatedPlayer({dimension:d,x:x+.5,y:90,z:z+.5},'WLTest',GameMode.Spectator);
    player.setDynamicProperty('warland:first_journey_v1','complete');player.setDynamicProperty('warland:lobby_arrived_v1',true);await wait(18);
   }
   player.setGameMode(GameMode.Spectator);player.teleport({x:x+.5,y:-30,z:z+.5},{dimension:d});
   await wait(275);
   values['position'+x]=player.location;
   const amber=[];
   for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){
    const a=x-8+i*16,b=z-8+j*16;
    if(!d.isChunkLoaded({x:a,y:-24,z:b}))continue;
    const region=new BlockVolume({x:a,y:-52,z:b},{x:a+15,y:-8,z:b+15});
    for(const p of d.getBlocks(region,{includeTypes:['warland:ambar_colgante']},true).getBlockLocationIterator())amber.push(p);
   }
   d.runCommand('tickingarea remove wl_raiz');
   if(amber.length){values.amber=amber[0];values.totalAmber=amber.length;break;}
  }
  check('natural amber in spectator',!!values.amber);
  const {x,z}=here(...site.vault);
  const y=caverns.column(site,x,z).floor+1;
  dark.runCommand('tickingarea add circle '+(site.x+24)+' 64 '+(site.z+24)+' 3 wl_vault true');
  await wait(35);
  player.teleport({x:x+.5,y,z:z+.5},{dimension:dark});await wait(150);
  values.atVault=player.location;values.atDimension=player.dimension.id;
  values.afterVisit=pockets.map(p=>dark.getBlock(p).typeId);
  check('corona revealed at player approach',values.afterVisit.every(id=>id==='warland:veta_corona'));
  dark.runCommand('tickingarea remove wl_vault');
  console.warn('[MENU_RESULT] '+JSON.stringify({passed:true,checks,values}));
 }catch(e){console.warn('[MENU_RESULT] '+JSON.stringify({passed:false,error:String(e)+' '+e.stack,checks,values}));}
 finally{try{player?.disconnect();}catch{}}
},130);
