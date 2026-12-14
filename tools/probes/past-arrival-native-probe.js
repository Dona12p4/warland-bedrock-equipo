import {BRIDGE,bridgeVisible,bridgeFrame} from './components/warland_bp/past-encounter.js';
// TEST ONLY: full addon plus a previously closed copy of the real Past terrain.
import {world,system,GameMode,ItemStack,InputPermissionCategory} from '@minecraft/server';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {PAST,ACTOR_START,ACTOR_VANISH,cameraAt} from './components/warland_bp/past-policy.js';
import {CAVE_ROUTE} from './components/warland_bp/past-guide-route.js';
import {createPathLighting,PATH_LIGHT} from './components/warland_bp/past-path-lighting.js';
import {shoreProbe} from './components/warland_bp/past-shore.js';
import {safeLanding} from './components/warland_bp/past-travel.js';
import {enterPast,exitPast,startPastFilm,stopPastFilm,pastDebug,pastMusicDebug} from './components/warland_bp/past.js';
import {pastArrivalActive,pastArrivalDebug,startPastArrival,stopPastArrival} from './components/warland_bp/past-arrival.js';
import {PAST_ARRIVAL,pastArrivalFrame} from './components/warland_bp/past-arrival-policy.js';
import {createPastGuide,PAST_GUIDE,emitPastAsh} from './components/warland_bp/past-environment.js';
import {arrivalDebug} from './components/warland_lobby_bp/arrival-runtime.js';
import {ARRIVAL_AUDIO} from './components/warland_lobby_bp/arrival-audio-policy.js';
import {ARRIVAL,arrivalFrame} from './components/warland_lobby_bp/arrival-policy.js';
import {lobbyConfig} from './components/warland_lobby_bp/lobby-config.js';
import {pastAdminPage} from './components/warland_bp/past-admin-menu.js';
const checks=[],wait=t=>new Promise(r=>system.runTimeout(r,t));
const check=(name,ok,detail)=>{checks.push({name,passed:!!ok,detail});if(!ok)throw Error(name+' '+JSON.stringify(detail))};
const air=b=>!!b&&(b.isAir||/^minecraft:light(_block(_[0-9]+)?)?$/.test(b.typeId));
const loadedBlock=(d,at)=>{try{return d.getBlock(at)}catch(e){if(String(e).startsWith('LocationInUnloadedChunkError:'))return undefined;throw e;}};
const transparent=b=>air(b)||!!b&&/^minecraft:(?:[a-z_]*glass(?:_pane)?)$/.test(b.typeId);
world.afterEvents.worldLoad.subscribe(()=>system.runTimeout(async()=>{
 let p,q;
 try{
  const od=world.getDimension('overworld'),d=world.getDimension(PAST.dimension);
  od.runCommand('tickingarea add circle 10000 150 10000 1 arrival_fixture true');await wait(30);
  od.runCommand('fill 9998 149 9998 10002 149 10002 stone');
  p=spawnSimulatedPlayer({dimension:od,x:10000.5,y:150,z:10000.5},'DanielGamerSC',GameMode.Creative);
  p.setDynamicProperty('warland:first_journey_v1','complete');p.setDynamicProperty('warland:lobby_arrived_v1',true);
  await wait(20);p.teleport({x:10000.5,y:150,z:10000.5});p.setGameMode(GameMode.Creative);
  const inventory=p.getComponent('inventory').container;inventory.setItem(8,new ItemStack('minecraft:diamond',3));
  const spawn=p.getSpawnPoint();
  const menu=pastAdminPage(p);check('admin menu exposes only approved journeys',menu.rows.filter(r=>r.id).map(r=>r.id).join(',')==='past-film,past-archive,past-intact,past-lobby');
  p.addEffect('night_vision',6000,{amplifier:1,showParticles:false});
  check('retained cave entry starts from script',await enterPast(p,false));
  check('Past suppresses native night vision',!p.getEffect('night_vision')&&!!p.getDynamicProperty('warland:past_suspended_nv_v1'));
  check('enters on foot',!pastArrivalActive(p)&&p.getGameMode()===GameMode.Creative);
  // A native dimension transfer can finish before the chunk exposes block handles.
  // Wait for loaded handles, then keep the same floor/body assertions.
  let entryFloor,entryBody,entryHead;
  for(let attempt=0;attempt<40;attempt++){
   entryFloor=loadedBlock(d,{...PAST.spawn,y:PAST.spawn.y-1});entryBody=loadedBlock(d,PAST.spawn);entryHead=loadedBlock(d,{...PAST.spawn,y:PAST.spawn.y+1});
   if(entryFloor&&entryBody&&entryHead)break;await wait(5);
  }
  check('entry floor safe',!!entryFloor&&!air(entryFloor)&&!entryFloor.isLiquid,{type:entryFloor?.typeId});
  check('entry body and head clear',air(entryBody)&&air(entryHead));
  for(const id of ['warland:past_ash','warland:past_ash_near','warland:past_ash_far']){p.spawnParticle(id,p.location);check('native private ash request '+id,true);}
  emitPastAsh(p,p.location,60);await wait(6);check('native private ash helper including drift executes',true);
  for(const [x,y,z]of CAVE_ROUTE){
   const pass=b=>air(b)||['minecraft:vine','minecraft:glow_lichen','minecraft:fern','minecraft:short_grass','minecraft:tallgrass','minecraft:deadbush','minecraft:snow_layer'].includes(b?.typeId);
   let feet,head,below;
   for(let attempt=0;attempt<40;attempt++){
    feet=loadedBlock(d,{x,y,z});head=loadedBlock(d,{x,y:y+1,z});below=loadedBlock(d,{x,y:y-1,z});
    if(feet&&head&&below)break;await wait(5);
   }
   check('dry cave route '+x+','+y+','+z,pass(feet)&&pass(head)&&!!below&&!below.isLiquid,{feet:feet?.typeId,head:head?.typeId,below:below?.typeId});
  }
  d.runCommand('tickingarea add circle 212 70 -850 1 review_house true');await wait(20);
  check('collapsed upper storey is open',air(d.getBlock({x:212,y:73,z:-850})));
  d.runCommand('tickingarea remove review_house');
  // Real API/blocks; no client is controlled. A separate fixture avoids the
  // production guide's own lights and preserves every original cell afterward.
  const lightRoute=Array.from({length:14},(_,i)=>[410+i,136,-850]);
  d.runCommand('tickingarea add circle 416 137 -850 1 guide_fixture true');
  let lightCells=[];
  for(let i=0;i<40;i++){lightCells=lightRoute.map(([x,y,z])=>loadedBlock(d,{x,y:y+1,z}));if(lightCells.every(Boolean))break;await wait(5)}
  check('native guide fixture loaded',lightCells.length===14&&lightCells.every(Boolean));
  const lightBefore=lightCells.map(b=>b.permutation),lightProps=new Map();
  const lightStore={getDynamicProperty:k=>lightProps.get(k),setDynamicProperty:(k,v)=>lightProps.set(k,v)};
  const testLamps=createPathLighting(()=>d,lightStore),fixture={location:{x:410.5,y:136,z:-849.5}};
  try{
   lightCells.forEach(b=>b.setType('minecraft:air'));lightCells[1].setType('minecraft:stone');lightCells[4].setType('minecraft:water');
   testLamps.update([{player:fixture,route:lightRoute}]);
   check('native path light preserves solid block',lightCells[1].typeId==='minecraft:stone');
   check('native path light preserves water',lightCells[4].typeId==='minecraft:water');
   check('native path illumination exists',lightCells.filter(b=>b.typeId===PATH_LIGHT.type).length===3);
   check('native path light ownership persists',JSON.parse(lightProps.get(PATH_LIGHT.key)).length===3);
   testLamps.update([{player:fixture,route:lightRoute}],99);check('native path increases to light level fifteen',lightCells.filter(b=>b.typeId==='minecraft:light_block_15').length===3);
   createPathLighting(()=>d,lightStore).update([]);
   check('native restarted cleanup removes owned lights',lightCells.every(b=>!b.typeId.startsWith('minecraft:light_block_'))&&!lightProps.get(PATH_LIGHT.key));
  }finally{lightCells.forEach((b,i)=>b.setPermutation(lightBefore[i]));d.runCommand('tickingarea remove guide_fixture');}
  for(let t=0;t<14.54;t+=1){
   const c=bridgeFrame(t),cam={x:c.position[0],y:c.position[1],z:c.position[2]},focus={x:BRIDGE.at.x,y:BRIDGE.at.y+4.3,z:BRIDGE.at.z};
   check('bridge camera clear '+t,air(d.getBlock(cam)),cam);
   check('bridge movie keeps approved three-quarter angle '+t,BRIDGE.yaw===90&&cam.x>BRIDGE.at.x+2.9&&cam.x<BRIDGE.at.x+3.5&&cam.z<BRIDGE.at.z-3.9&&cam.z>BRIDGE.at.z-4.3&&c.fov===55);
   const length=Math.hypot(...['x','y','z'].map(k=>focus[k]-cam[k])),blocked=[];
   for(let u=0;u<length;u+=.25){const at=Object.fromEntries(['x','y','z'].map(k=>[k,cam[k]+(focus[k]-cam[k])*u/length]));if(!transparent(d.getBlock(at)))blocked.push({at,type:d.getBlock(at)?.typeId})}
   check('bridge actor sightline clear '+t,!blocked.length,blocked.slice(0,3));
  }
  for(const memory of [false,true])for(let t=20.634;t<27.5;t+=.5){const c=cameraAt(t),point={x:c.position[0],y:c.position[1]-(memory?0:256),z:c.position[2]};check('cave overlook camera clear '+memory+' '+t,air(d.getBlock(point)),point)}
  check('starts far from exit beacon',Math.hypot(p.location.x-PAST_GUIDE.at.x,p.location.z-PAST_GUIDE.at.z)>100,p.location);
  await wait(80);
  check('does not automatically exit or start a flight',p.dimension.id===PAST.dimension&&!pastArrivalActive(p)&&p.getGameMode()===GameMode.Creative);
  check('controls restored',p.inputPermissions.isPermissionCategoryEnabled(InputPermissionCategory.Movement)&&p.inputPermissions.isPermissionCategoryEnabled(InputPermissionCategory.Camera));
  check('inventory retained',inventory.getItem(8)?.amount===3&&inventory.getItem(8)?.typeId==='minecraft:diamond');
  check('personal spawn retained',JSON.stringify(p.getSpawnPoint())===JSON.stringify(spawn));
  check('arrival recovery record cleared',!p.getDynamicProperty(PAST_ARRIVAL.key));
  p.setGameMode(GameMode.Survival);await wait(45);check('admin can choose survival inside Past',p.getGameMode()===GameMode.Survival);
  p.runCommand('gamemode creative @s');await wait(65);check('creative command survives repeated patrols',p.getGameMode()===GameMode.Creative);
  p.teleport({x:395.5,y:210,z:-830.5});await wait(25);check('creative admin is not snapped back at visitor height limit',Math.abs(p.location.x-395.5)<.2,p.location);
  p.teleport(PAST.spawn);
  const second=spawnSimulatedPlayer({dimension:d,...PAST.spawn},'Hatsudemiku',GameMode.Creative);
  second.setDynamicProperty('warland:first_journey_v1','complete');second.setDynamicProperty('warland:lobby_arrived_v1',true);
  await wait(45);check('Hatsudemiku keeps creative after spawn and patrol',second.getGameMode()===GameMode.Creative);second.disconnect();
  const guest=spawnSimulatedPlayer({dimension:d,...PAST.spawn},'Past visitor',GameMode.Creative);guest.nameTag='DanielGamerSC';
  guest.setDynamicProperty('warland:first_journey_v1','complete');guest.setDynamicProperty('warland:lobby_arrived_v1',true);
  await wait(45);check('visitor and forged display name remain adventure',guest.getGameMode()===GameMode.Adventure);guest.disconnect();
  const oldMusic=pastMusicDebug(p)?.soundId;
  check('music handle exists in ruins before replay',typeof oldMusic==='string');
  // Reproduce a stopped client stream with a stale server handle.
  p.runCommand('stopsound @s warland.past.ambient');
  check('admin film starts from creative',await pastAdminPage(p).rows.find(r=>r.id==='past-film').run());
  const replayMusic=pastMusicDebug(p)?.soundId;
  check('menu in same dimension restarts the missing music',typeof replayMusic==='string'&&oldMusic!==replayMusic,{oldMusic,replayMusic});
  await wait(25);check('film still uses spectator',p.getGameMode()===GameMode.Spectator);
  check('background persists across first patrol',pastMusicDebug(p)?.soundId===replayMusic);
  stopPastFilm(p);
  await wait(25);check('film restores selected creative mode',p.getGameMode()===GameMode.Creative);
  // Visitor walking safeguards are still exercised with an explicit Adventure choice.
  p.setGameMode(GameMode.Adventure);
  // The detached water fixture at x395..403 is outside the pond shoot.
  d.runCommand('tickingarea add circle 399 146 -830 1 shore_fixture true');
  for(let j=0;j<40&&(!loadedBlock(d,{x:395,y:149,z:-832})||!loadedBlock(d,{x:403,y:149,z:-828}));j++)await wait(5);
  check('shore fixture loaded',!!loadedBlock(d,{x:395,y:149,z:-832})&&!!loadedBlock(d,{x:403,y:149,z:-828}));
  // Disposable terrain only: dry landing, open water and a bridge over it.
  d.runCommand('fill 395 146 -832 403 153 -828 air');
  d.runCommand('fill 395 146 -832 403 146 -828 stone');
  d.runCommand('fill 395 147 -832 398 149 -828 stone');
  d.runCommand('fill 399 147 -832 403 149 -828 water');
  const dry={x:396.5,y:150,z:-830.5};await wait(20);
  check('fixture dry floor exists',d.getBlock({...dry,y:149}).typeId==='minecraft:stone',{type:d.getBlock({...dry,y:149}).typeId,liquid:d.getBlock({...dry,y:149}).isLiquid,safe:safeLanding(d,dry),probe:shoreProbe(d,dry)});
  check('fixture water detected',shoreProbe(d,{x:400.5,y:149.9,z:-830.5}).water,{type:d.getBlock({x:400,y:149,z:-830}).typeId,probe:shoreProbe(d,{x:400.5,y:149.9,z:-830.5})});
  p.teleport(dry);await wait(25);
  const pace=p.getComponent('minecraft:movement')?.currentValue;
  check('adventure walking attribute capped',pace>0 && pace<=.08501,pace);
  check('dry checkpoint saved',Math.abs(p.location.y-dry.y)<.2&&p.getDynamicProperty('warland:past_dry_ground_v1')!==undefined,{location:p.location,saved:p.getDynamicProperty('warland:past_dry_ground_v1'),probe:shoreProbe(d,p.location),loaded:pastDebug().loaded});
  p.teleport({x:398.85,y:150,z:-830.5});await wait(6);
  check('bank edge does not teleport before water contact',Math.abs(p.location.x-398.85)<.05,p.location);
  p.teleport({x:400.5,y:153,z:-830.5});await wait(2);
  check('fall above water remains free until contact',Math.abs(p.location.x-400.5)<.05&&p.location.y>150,p.location);
  await wait(20);
  check('water contact returns to dry land',Math.hypot(p.location.x-dry.x,p.location.z-dry.z)<.15&&p.location.y>=149.9,p.location);
  p.teleport({x:400.5,y:148,z:-830.5});await wait(6);
  check('submerged visitor returns to dry land',Math.hypot(p.location.x-dry.x,p.location.z-dry.z)<.15&&p.location.y>=149.9,p.location);
  d.runCommand('fill 399 151 -832 403 151 -828 stone');
  p.teleport({x:401.5,y:152,z:-830.5});await wait(12);
  check('bridge over water remains usable',Math.abs(p.location.x-401.5)<.15&&Math.abs(p.location.y-152)<.15,p.location);
  p.setGameMode(GameMode.Creative);p.teleport({x:400.5,y:148,z:-830.5});await wait(6);
  check('creative admin can edit underwater without shore bounce',Math.abs(p.location.x-400.5)<.2,p.location);p.setGameMode(GameMode.Adventure);
  p.teleport(PAST.spawn);await wait(10);
  d.runCommand('tickingarea remove shore_fixture');
  q=spawnSimulatedPlayer({dimension:d,...PAST.spawn},'Arrival Companion',GameMode.Adventure);q.setDynamicProperty('warland:first_journey_v1','complete');q.setDynamicProperty('warland:lobby_arrived_v1',true);await wait(20);
  check('movie starts from exploration',await startPastFilm(p,false,true));
  check('no arrival during movie',!pastArrivalActive(p)&&!startPastArrival(p));
  const guide=createPastGuide();check('gate hidden from film viewer',guide.emit(p)===false);
  check('locked exit stays hidden for companion',guide.emit(q)===false);q.setDynamicProperty(BRIDGE.key,true);check('completed companion sees exit',guide.emit(q)===true);
  await wait(25);check('film still has no arrival emitter',!pastArrivalDebug().some(s=>s.id===p.id));
  const colossus=d.getEntities({type:PAST.actor})[0];check('Colossus rotation preserved for rear shot',colossus&&Math.abs(Math.abs(colossus.getRotation().y)-180)<.1);
  for(let t=ACTOR_START;t<ACTOR_VANISH;t+=1){
   const c=cameraAt(t),cam={x:c.position[0],y:c.position[1],z:c.position[2]},focus={x:PAST.actorAt.x,y:PAST.actorAt.y+4.1,z:PAST.actorAt.z+.5};
   check('rear camera clear '+t,air(d.getBlock(cam)),cam);
   const dx=cam.x-PAST.actorAt.x,dz=cam.z-PAST.actorAt.z;check('archive keeps approved three-quarter movie '+t,dx>=3.99&&dx<=4.26&&dz>=2.99&&dz<=3.41&&c.fov===55,{dx,dz});
   const len=Math.hypot(...['x','y','z'].map(k=>focus[k]-cam[k])),blocked=[];
   for(let u=0;u<len;u+=.25){const at=Object.fromEntries(['x','y','z'].map(k=>[k,cam[k]+(focus[k]-cam[k])*u/len]));const b=d.getBlock(at);if(!air(b))blocked.push({at,type:b?.typeId})}
   check('cape visible without terrain obstruction '+t,!blocked.length,blocked.slice(0,3));
  }
  check('short reel starts without the previous movie',colossus.getProperty('warland:performance_time')<3);
  await wait(40);
  const clockStart=colossus.getProperty('warland:performance_time');
  check('performance starts at the actor shot',colossus.getProperty('warland:performance')&&clockStart>0&&clockStart<5,{clockStart});
  check('native actor is not covered by a recorded HUD shot',pastDebug().film.presentation==='native');
  await wait(120);
  const clockHand=colossus.getProperty('warland:performance_time');
  check('performance clock advances through hand gesture',clockHand>7&&clockHand<12&&clockHand-clockStart>5,{clockStart,clockHand});
  check('native hand gesture stays on the shared film clock',Math.abs(clockHand-(pastDebug().film.elapsed))<.15,{clockHand});
  for(let n=0;n<160&&colossus.isValid&&colossus.getProperty('warland:performance_time')<14.4;n++)await wait(1);
  const closureClock=colossus.isValid?colossus.getProperty('warland:performance_time'):-1;
  check('actor remains loaded through the last four closure frames',closureClock>=14.4&&closureClock<14.534,{closureClock,filmTime:pastDebug().film.elapsed});
  await wait(35);
  check('actor retires after client-visible teleport',!colossus.isValid);
  stopPastFilm(p);check('archive preview does not unlock exit',guide.emit(p)===false);p.setDynamicProperty(BRIDGE.key,true);check('completed guide returns after film',guide.emit(p)===true);
  check('exit restores original dimension',await exitPast(p)&&p.dimension.id===od.id);
  check('exit restores unexpired night vision',p.getEffect('night_vision')?.amplifier===1&&p.getEffect('night_vision').duration>0&&p.getEffect('night_vision').duration<6000&&!p.getDynamicProperty('warland:past_suspended_nv_v1'));
  check('exit restores original mode',p.getGameMode()===GameMode.Creative);
  check('gate scenario enters Past',await enterPast(p,false,true));
  await wait(30);p.teleport(PAST_GUIDE.at);await wait(2);
  // The transfer reserves the player on contact, then covers three ticks in white.
  check('Portal starts transfer immediately before changing dimension',
   p.dimension.id===PAST.dimension&&pastMusicDebug(p)?.phase==='transfer',pastMusicDebug(p));
  await wait(4);
  check('Portal changes dimension after the white cover',p.dimension.id===od.id,p.location);await wait(6);
  check('crossing light reaches Lobby',p.dimension.id===od.id&&Math.hypot(p.location.x-lobbyConfig.spawn.x,p.location.z-lobbyConfig.spawn.z)<.2,p.location);
  check('real lobby cinematic starts from gate',arrivalDebug().active.some(s=>s.id===p.id&&s.reason==='past'),arrivalDebug());
  for(let t=0;t<ARRIVAL.returnView;t+=2){
   const f=arrivalFrame(t,lobbyConfig.spawn),cam=f.location,light=f.facingLocation;
   check('lobby camera clear '+t,air(od.getBlock(cam)),{at:cam,type:od.getBlock(cam)?.typeId});
   const len=Math.hypot(...['x','y','z'].map(k=>light[k]-cam[k])),blocked=[];
   for(let u=0;u<len;u+=.4){const at=Object.fromEntries(['x','y','z'].map(k=>[k,cam[k]+(light[k]-cam[k])*u/len]));if(!transparent(od.getBlock(at)))blocked.push({at,type:od.getBlock(at)?.typeId})}
   check('lobby light visible '+t,!blocked.length,blocked.slice(0,3));
  }
  check('Past return record cleared after handoff',!p.getDynamicProperty(PAST.returnKey));
  check('Past ambient continues through Lobby sequence',!!p.getDynamicProperty('warland:past_music_v1')&&!p.getDynamicProperty('warland:past_wind_v1'));
  const entryVariant=arrivalDebug().active.find(s=>s.id===p.id).variant;
  await wait(ARRIVAL_AUDIO[entryVariant].intro+ARRIVAL.ticks+15);
  check('lobby cinematic ends without replay',!arrivalDebug().active.some(s=>s.id===p.id)&&arrivalDebug().pending===0,arrivalDebug());
  check('lobby hands back control',p.inputPermissions.isPermissionCategoryEnabled(InputPermissionCategory.Camera)&&p.inputPermissions.isPermissionCategoryEnabled(InputPermissionCategory.Movement));
  check('Lobby transfer keeps inventory',inventory.getItem(8)?.amount===3&&inventory.getItem(8)?.typeId==='minecraft:diamond');
  check('Lobby transfer preserves personal spawn',JSON.stringify(p.getSpawnPoint())===JSON.stringify(spawn));
  check('Lobby preserves original mode',p.getGameMode()===GameMode.Creative);
  // Replaying from the admin menu must re-arm the entire route, not just film.
  p.setDynamicProperty(BRIDGE.key,true);p.setDynamicProperty('warland:first_journey_v1','complete');
  check('menu intro replay starts after a completed journey',await pastAdminPage(p).rows.find(r=>r.id==='past-film').run());
  check('replay is intro, not a direct Colossus reel',pastDebug().film?.intro);
  const newIntroMusic=pastMusicDebug(p)?.soundId;
  check('intro from lobby starts a fresh private track',typeof newIntroMusic==='string'&&newIntroMusic!==replayMusic,pastMusicDebug(p));
  for(let n=0;n<850&&pastDebug().film;n++)await wait(1);
  check('replay returns to cave',p.dimension.id===PAST.dimension&&Math.hypot(p.location.x-PAST.spawn.x,p.location.z-PAST.spawn.z)<.1,p.location);
  check('cave retains the same intro track',pastMusicDebug(p)?.soundId===newIntroMusic);
  check('replay re-arms only own encounter',!p.getDynamicProperty(BRIDGE.key)&&q.getDynamicProperty(BRIDGE.key)===true);
  check('replay resumes full walking journey',p.getDynamicProperty('warland:first_journey_v1')==='guide'&&!createPastGuide().emit(p));
  await wait(10);const waiting=d.getEntities({type:PAST.actor})[0];
  check('encounter respawns at requested location',waiting&&Math.hypot(waiting.location.x-275,waiting.location.y-62,waiting.location.z+782)<.01,waiting?.location);
  check('encounter faces away from east approach',waiting&&Math.abs(waiting.getRotation().y-90)<.1,waiting?.getRotation());
  check('replayed intro keeps inventory and bed',inventory.getItem(8)?.amount===3&&JSON.stringify(p.getSpawnPoint())===JSON.stringify(spawn));
  console.warn('[PAST_ARRIVAL_RESULT] '+JSON.stringify({passed:true,checks,clientVisualVerified:false}));
 }catch(e){console.warn('[PAST_ARRIVAL_RESULT] '+JSON.stringify({passed:false,error:String(e),stack:e.stack,checks}));}
 finally{try{if(p?.isValid){stopPastArrival(p);stopPastFilm(p);p.disconnect()}q?.disconnect();world.getDimension('overworld').runCommand('tickingarea remove arrival_fixture')}catch{}}
},40));
