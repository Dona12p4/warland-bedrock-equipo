// Inserted ONLY into a disposable native validation server.
import {world,system,GameMode,ItemStack} from '@minecraft/server';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {END_PORTAL_BLOCKS,clearEndPortalVolume} from './components/warland_bp/beta-end-portals.js';
import {missionPacket} from './components/warland_bp/personal-hud.js';
import {ARRIVAL_TITLE} from './components/warland_lobby_bp/arrival-policy.js';
import {arrive} from './components/warland_lobby_bp/main.js';
import {arrivalDebug} from './components/warland_lobby_bp/arrival-runtime.js';
import {lobbyConfig} from './components/warland_lobby_bp/lobby-config.js';
const checks=[];const check=(name,ok,details)=>{checks.push({name,passed:!!ok,details});if(!ok)throw Error(name);};
const wait=t=>new Promise(r=>system.runTimeout(r,t));
world.afterEvents.worldLoad.subscribe(()=>system.runTimeout(async()=>{
 let player;
 try{
  const d=world.getDimension('overworld');d.runCommand('tickingarea add circle 10000 100 10000 2 beta_probe true');await wait(40);
  d.runCommand('fill 9998 99 9998 10008 99 10008 stone');
  d.runCommand('fill 9998 100 9998 10008 105 10008 air');
  for(const [i,id]of END_PORTAL_BLOCKS.entries())d.setBlockType({x:10000+i,y:100,z:10002},id);
  d.setBlockType({x:10003,y:100,z:10002},'minecraft:stone');
  d.setBlockType({x:10004,y:100,z:10002},'minecraft:portal');
  clearEndPortalVolume(d,{x:10000,y:100,z:10002},{x:10004,y:100,z:10002});
  for(const [i,id]of END_PORTAL_BLOCKS.entries())check('removed '+id,d.getBlock({x:10000+i,y:100,z:10002}).typeId==='minecraft:air');
  check('adjacent stone preserved',d.getBlock({x:10003,y:100,z:10002}).typeId==='minecraft:stone');
  check('Nether portal preserved',d.getBlock({x:10004,y:100,z:10002}).typeId==='minecraft:portal');
  check('all three missions counted',missionPacket({days:{today:{easy:{paid:true},medium:{paid:true},hard:{paid:true}}}},'today')==='WL_QUEST|3/3');
  check('new day zero missions',missionPacket({days:{}},'tomorrow')==='WL_QUEST|0/3');
  check('exact beta arrival text',ARRIVAL_TITLE.text==='WARLAND 3 BETA');
  const fresh=world.getDynamicProperty('warland:beta_fresh_start_v1')===true;
  player=spawnSimulatedPlayer({dimension:d,x:10000.5,y:100,z:10000.5},fresh?'DanielGamerSC':'Beta usability probe',GameMode.Survival);
  // The full first journey has its own native probe. This fixture isolates
  // fresh economy, menu and legacy fallback arrival without playing two films.
  player.setDynamicProperty('warland:first_journey_v1','complete');await wait(35);
  player.teleport({x:10000.5,y:100,z:10000.5},{dimension:d});
  const inv=player.getComponent('minecraft:inventory').container;
  const menus=[];for(let i=0;i<inv.size;i++){const item=inv.getItem(i);if(item?.typeId==='warland:administracion')menus.push(item);}
  check('one menu given automatically',menus.length===1,menus.length);
  check('menu has player-facing name',menus[0]?.nameTag==='Â§6WARLAND',menus[0]?.nameTag);
  inv.setItem(8,new ItemStack('minecraft:diamond',3));
  d.setBlockType({x:10002,y:100,z:10000},'minecraft:end_portal_frame');await wait(12);
  check('new nearby frame removed',d.getBlock({x:10002,y:100,z:10000}).typeId==='minecraft:air');
  check('inventory untouched by cleanup',inv.getItem(8)?.amount===3);
  if(fresh){
   check('fresh administrator stays in survival',player.getGameMode()===GameMode.Survival);
   const id=player.getDynamicProperty('warland:player_id'),a=JSON.parse(world.getDynamicProperty('warland3:account_'+id));
   check('fresh balance is zero',a.balance===0);
   check('fresh health is 20',a.maximumHealth===20&&player.getComponent('minecraft:health').effectiveMax===20);
   check('no team or insurance',a.teamId===null&&!a.insurance);
   check('season remains unstarted',JSON.parse(world.getDynamicProperty('warland:beta_season')).startedAt===null);
   check('no free shop from prior tests',world.getDynamicProperty('warland:beta_free_shop')===false);
   d.runCommand(`tickingarea add circle ${lobbyConfig.spawn.x} ${lobbyConfig.spawn.y} ${lobbyConfig.spawn.z} 2 beta_lobby true`);await wait(40);
   // Native initialSpawn may already have queued it while the area loaded.
   // Assert the real running sequence and persisted marker, not call ordering.
   arrive(player,true);await wait(24);
   check('legacy name receives first arrival',arrivalDebug().active.some(s=>s.id===player.id&&s.reason==='first'));
   check('first arrival marker is saved',player.getDynamicProperty('warland:lobby_arrived_v1')===true);
   await wait(230);check('first arrival finishes',!arrivalDebug().active.some(s=>s.id===player.id));
   check('reconnect does not repeat first arrival',arrive(player,true)==='keep');
   check('survival remains after arrival',player.getGameMode()===GameMode.Survival);
   d.runCommand('tickingarea remove beta_lobby');
  }
  console.warn('[BETA_RESULT] '+JSON.stringify({passed:true,checks}));
 }catch(e){console.warn('[BETA_RESULT] '+JSON.stringify({passed:false,error:String(e),checks}));}
 finally{try{player?.disconnect();world.getDimension('overworld').runCommand('tickingarea remove beta_probe');}catch{}}
},20));
