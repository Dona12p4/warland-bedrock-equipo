// Only installed in a disposable BDS with an already closed terrain fixture.
import {world,system,GameMode,InputPermissionCategory,ItemStack} from '@minecraft/server';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {enterPast,pastDebug,stopPastFilm} from './components/warland_bp/past.js';
import {pastAdminPage} from './components/warland_bp/past-admin-menu.js';
import {createPastLighting} from './components/warland_bp/past-lighting.js';
import {BRIDGE_LIGHTS} from './components/warland_bp/past-path-lighting.js';
import {BRIDGE} from './components/warland_bp/past-encounter.js';
import {PAST} from './components/warland_bp/past-policy.js';
const checks=[],wait=t=>new Promise(r=>system.runTimeout(r,t));
const check=(name,ok,detail)=>{checks.push({name,passed:!!ok,detail});if(!ok)throw Error(name+' '+JSON.stringify(detail));};
async function until(fn,max=260){for(let t=0;t<max;t+=2){if(fn())return;await wait(2);}throw Error('Timed out: '+fn);}
const free=p=>[InputPermissionCategory.Movement,InputPermissionCategory.Camera].every(c=>p.inputPermissions.isPermissionCategoryEnabled(c));
world.afterEvents.worldLoad.subscribe(()=>system.runTimeout(async()=>{
 let p,q,cameraProto,originalCamera,originalFade,cameraCalls=0;
 const fades=[],poses=[];
 try{
  const od=world.getDimension('overworld'),d=world.getDimension(PAST.dimension);
  od.runCommand('tickingarea add circle 10000 150 10000 1 rise_fixture true');await wait(30);
  od.runCommand('fill 9998 149 9998 10002 149 10002 stone');
  p=spawnSimulatedPlayer({dimension:od,x:10000.5,y:150,z:10000.5},'DanielGamerSC',GameMode.Creative);
  p.setDynamicProperty('warland:welcome_hud_107',true);
  p.setDynamicProperty('warland:first_journey_v1','complete');p.setDynamicProperty('warland:lobby_arrived_v1',true);
  await wait(20);p.setDynamicProperty(BRIDGE.key,true);
  const menu=pastAdminPage(p);
  check('main entry offers the intro',menu.rows[0].id==='past-film');
  check('real cave entry after previous completion',await enterPast(p,false));await wait(30);
  check('previous completion no longer suppresses the actor',p.getDynamicProperty(BRIDGE.key)===undefined&&!pastDebug().film);
  for(let i=0;i<40&&!pastDebug(p).actorId;i++)await wait(2);
  const a=d.getEntities({type:PAST.actor}).find(ent=>ent.id===pastDebug(p).actorId);check('bridge actor exists',a?.isValid,pastDebug(p));
  check('kneeling at the start of the walk',a.getProperty('warland:rest_state')===1);
  // Sample the original marked route before preparing the flat boundary fixture.
  p.teleport({x:307.5,y:64,z:-766.5},{rotation:{x:0,y:90}});await wait(10);
  check('still kneeling on the real approach between 35 and 50',a.getProperty('warland:rest_state')===1,p.location);
  // Keep the boundary fixture level and clear, exclusively in this test copy.
  d.runCommand('fill 307 61 -784 326 61 -780 stone');
  d.runCommand('fill 307 62 -784 326 65 -780 air');
  p.teleport({x:325,y:62,z:-782},{rotation:{x:0,y:0}});await wait(10);
  check('old 50 block threshold no longer starts the rise',a.getProperty('warland:rest_state')===1);
  p.teleport({x:310.125,y:62,z:-782},{rotation:{x:0,y:0}});await wait(10);
  check('kneeling outside 35 blocks',a.getProperty('warland:rest_state')===1,{position:p.location,state:a.getProperty('warland:rest_state')});
  check('waiting without cinema or restricted controls',!pastDebug().film&&free(p));
  cameraProto=Object.getPrototypeOf(p.camera);originalCamera=cameraProto.setCamera;
  cameraProto.setCamera=function(...args){cameraCalls++;poses.push(args[1]);return originalCamera.apply(this,args);};
  originalFade=cameraProto.fade;
  cameraProto.fade=function(...args){fades.push({tick:system.currentTick,time:args[0]?.fadeTime});return originalFade.apply(this,args);};
  p.getComponent('inventory').container.setItem(8,new ItemStack('minecraft:diamond',3));
  p.teleport({x:310,y:62,z:-782},{rotation:{x:0,y:0}});
  await until(()=>a.getProperty('warland:rest_state')===2,20);
  const started=pastDebug().bridgeRest.start;
  check('starts at 35 blocks while looking away',started!==null&&Math.abs(p.location.x-310)<.01,pastDebug());
  await wait(30);
  check('native phase advances',a.getProperty('warland:rest_time')>=1.4,a.getProperty('warland:rest_time'));
  const lightTypes=BRIDGE_LIGHTS.map(point=>d.getBlock(point)?.typeId);
  check('actor fill present during rise',lightTypes.filter(k=>k==='minecraft:light_block_15').length>=2,lightTypes);
  check('no camera call during rising',cameraCalls===0,cameraCalls);
  check('no automatic teleport or rotation during rising',Math.hypot(p.location.x-310,p.location.y-62,p.location.z+782)<.05&&Math.abs(p.getRotation().y)<.05,p.location);
  p.teleport({x:312,y:62,z:-782});await wait(15);
  check('walking away does not rewind',pastDebug().bridgeRest.start===started&&a.getProperty('warland:rest_time')>=2);
  q=spawnSimulatedPlayer({dimension:od,x:10000.5,y:150,z:10000.5},'Rise companion',GameMode.Creative);
  q.setDynamicProperty('warland:welcome_hud_107',true);
  q.setDynamicProperty('warland:first_journey_v1','complete');q.setDynamicProperty('warland:lobby_arrived_v1',true);
  await wait(20);q.teleport({x:312,y:62,z:-782},{dimension:d,rotation:{x:0,y:0}});await wait(16);
  check('second viewer has independent kneeling actor',d.getEntities({type:PAST.actor}).length===2&&pastDebug(p).bridgeRest.start===started&&pastDebug(q).bridgeRest.state===1&&pastDebug(q).actorId!==a.id,[pastDebug(p),pastDebug(q)]);
  p.teleport({x:292.5,y:62,z:-781.5},{rotation:{x:-9,y:90}});await wait(30);
  check('nearby cinematic waits for standing',!pastDebug().film&&a.getProperty('warland:rest_state')===2);
  check('both players retain camera and movement',free(p)&&free(q)&&cameraCalls===0,{cameraCalls});
  // Look away to observe the rest indefinitely without triggering the old scene.
  p.setRotation({x:0,y:0});
  await until(()=>a.getProperty('warland:rest_state')===3);
  check('standing only after rise and settling',system.currentTick-started>=184&&system.currentTick-started<194,system.currentTick-started);
  check('final phase is replicated for late observers',Math.abs(a.getProperty('warland:rest_time')-9.2)<.00001);
  await wait(50);
  check('breathing/look state remains active',a.getProperty('warland:rest_state')===3&&!pastDebug().film&&free(p)&&cameraCalls===0);
  check('standing does not mark cinematic completed',p.getDynamicProperty(BRIDGE.key)!==true);
  check('inventory unchanged',p.getComponent('inventory').container.getItem(8)?.amount===3);
  fades.length=0;
  p.setRotation({x:-9,y:90});await until(()=>pastDebug().film?.bridge,80);
  check('separate cinematic still starts after deliberate look',pastDebug().film.bridge&&!free(p));
  const cameraTick=system.currentTick,body={...p.location};
  await wait(6);
  check('late look blends from live breathing',a.getProperty('warland:rest_state')===3&&a.getProperty('warland:handoff')>0&&a.getProperty('warland:handoff')<.4,a.getProperty('warland:handoff'));
  check('no early reel or orb',cameraCalls>0&&!pastDebug().film?.playing&&!a.getProperty('warland:performance')&&a.getProperty('warland:performance_time')===0,{cameraCalls,film:pastDebug().film});
  await until(()=>pastDebug().film?.playing,80);
  const travel=poses.slice(0,20),last=travel[19]?.location;
  check('interpolated approach to approved frame',travel.length===20&&travel.every(t=>t?.easeOptions?.easeTime===.1)&&Math.hypot(last.x-278.4,last.y-69.4,last.z+786.25)<.01,travel.map(t=>t?.location));
  check('body stayed on bridge',Math.hypot(p.location.x-body.x,p.location.z-body.z)<.01,p.location);
  check('clock starts at zero after visible camera lead',system.currentTick-cameraTick>=38&&pastDebug().film.elapsed<.25,{ticks:system.currentTick-cameraTick,elapsed:pastDebug().film.elapsed});
  await wait(1);
  check('movie resets rest pose layer',a.getProperty('warland:rest_state')===0);
  for(const seconds of [1,3.5,5.5,8]){
   await until(()=>pastDebug().film?.elapsed>=seconds,100);
   const t=a.getProperty('warland:performance_time');
   check('continuous movie playback at '+seconds+' s',a.getProperty('warland:performance')&&Math.abs(t-seconds)<.25,{t});
  }
  check('nothing masks the glance, lift or purple particles',fades.length===0,fades);
  const cell={x:10000,y:158,z:10000},type=()=>od.getBlock(cell).typeId,transform=()=>[cell.x,cell.y,cell.z];
  const palm=createPastLighting();palm.update(od,1,transform);
  check('early hand fill before the power appears',type()==='minecraft:light_block_12',type());
  palm.update(od,8,transform);check('hand full light during gesture',type()==='minecraft:light_block_15',type());
  palm.update(od,14.54,transform);check('gesture cleanup',type()==='minecraft:air',type());
  od.getBlock(cell).setType('minecraft:stone');palm.update(od,8,transform);palm.clear();
  check('fill does not replace solid cell',type()==='minecraft:stone',type());
  console.warn('[COLOSO_RISE_RESULT] '+JSON.stringify({passed:true,checks,clientVisualVerified:false}));
 }catch(e){console.warn('[COLOSO_RISE_RESULT] '+JSON.stringify({passed:false,error:String(e),stack:e.stack,checks}));}
 finally{
  if(cameraProto&&originalCamera)cameraProto.setCamera=originalCamera;
  if(cameraProto&&originalFade)cameraProto.fade=originalFade;
  try{if(p?.isValid){stopPastFilm(p);p.disconnect();}q?.disconnect();world.getDimension('overworld').runCommand('tickingarea remove rise_fixture');}catch{}
 }
},40));
