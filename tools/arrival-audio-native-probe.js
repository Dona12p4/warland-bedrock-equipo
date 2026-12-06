import {world,system,GameMode,InputPermissionCategory,ItemStack,DisplaySlotId} from '@minecraft/server';
import {personalHudDebug} from './components/warland_bp/personal-hud.js';
import * as GameTest from '@minecraft/server-gametest';
import {lobbyConfig as cfg} from './components/warland_lobby_bp/lobby-config.js';
import {ARRIVAL,RECOVERY,CINEMATIC_TAG,arrivalFrame} from './components/warland_lobby_bp/arrival-policy.js';
import {startArrival,arrivalDebug,recoverArrival,selectArrivalVariant,selectedArrivalVariant} from './components/warland_lobby_bp/arrival-runtime.js';
import {ARRIVAL_AUDIO_KEY,ARRIVAL_AUDIO} from './components/warland_lobby_bp/arrival-audio-policy.js';
const checks=[],wait=t=>new Promise(r=>system.runTimeout(r,t));
const check=(name,ok,detail)=>{checks.push({name,passed:!!ok,detail});if(!ok)throw Error(name+' '+JSON.stringify(detail));};
const active=p=>arrivalDebug().active.find(s=>s.id===p.id);
const until=async(fn,max=280)=>{for(let i=0;i<max;i+=2){if(fn())return true;await wait(2)}return false;};
world.afterEvents.worldLoad.subscribe(()=>system.runTimeout(async()=>{
 let p,q;const d=world.getDimension('overworld'),before=world.getDynamicProperty(ARRIVAL_AUDIO_KEY);
 try{
  d.runCommand(`tickingarea add circle ${cfg.spawn.x} ${cfg.spawn.y} ${cfg.spawn.z} 1 wl_arrival_audio_test true`);await wait(40);
  p=GameTest.spawnSimulatedPlayer({dimension:d,...cfg.spawn},'ArrivalAudioA',GameMode.Survival);
  q=GameTest.spawnSimulatedPlayer({dimension:d,...cfg.spawn},'ArrivalAudioB',GameMode.Survival);
  for(const player of [p,q]){player.setDynamicProperty('warland:lobby_arrived_v1',true);player.setDynamicProperty('warland:first_journey_v1','complete');}
  await wait(32);for(const player of [p,q])recoverArrival(player);
  const hud=player=>personalHudDebug().find(v=>v.id===player.id);
  await until(()=>hud(p)&&hud(q),50);
  check('Private HUD initialized for both real simulated players',!!hud(p)&&!!hud(q));
  const objective=world.scoreboard.addObjective('wl_hud_probe','Misiones');objective.setScore('saved',32);world.scoreboard.setObjectiveAtDisplaySlot(DisplaySlotId.Sidebar,{objective});await wait(6);
  check('Old missions sidebar removed without deleting scores',!world.scoreboard.getObjectiveAtDisplaySlot(DisplaySlotId.Sidebar)&&objective.getScore('saved')===32);
  const hudBefore=[hud(p).count,hud(q).count];
  const inv=p.getComponent('inventory').container;inv.setItem(8,new ItemStack('minecraft:diamond',3));const spawn=p.getSpawnPoint();
  check('Global selection persists without changing an active sequence',selectArrivalVariant('reverse')==='reverse');
  check('Primary starts',startArrival(p,'preview','reverse'));
  check('Alternative starts concurrently',startArrival(q,'preview','drama'));
  check('Primary has no extra wait',active(p).elapsed===0&&!active(p).intro);
  check('Drama starts with brief logo',active(q).intro&&active(q).elapsed===-24);
  check('Separate soundtracks per player',active(p).sound==='warland.arrival.reverse'&&active(q).sound==='warland.arrival.drama');
  check('Drama includes only 1.2 seconds of intro',ARRIVAL_AUDIO.drama.intro===24);
  await wait(26);
  check('Black intro ends and spiral begins',!active(q).intro&&active(q).elapsed>=0&&active(q).emissions>0,active(q));
  check('Player remains hidden through longer variant',active(q).visualHidden);
  check('Private HUD does not overwrite either cinematic',hud(p).count===hudBefore[0]&&hud(q).count===hudBefore[1]);
  await until(()=>active(p)?.elapsed>=66);
  check('Both variants descend',active(p)?.descentStarted&&await until(()=>active(q)?.descentStarted,40));
  check('Original distant shot retained',arrivalFrame(110,cfg.spawn).wide>.9);
  check('Original spiral center retained',Math.hypot(arrivalFrame(60,cfg.spawn).location.x-cfg.spawn.x,arrivalFrame(60,cfg.spawn).location.z-cfg.spawn.z)<.3);
  await until(()=>active(p)?.elapsed>=162);
  check('Movie impact at primary landing',active(p)?.impactPlayed&&active(p).elapsed<170,active(p));
  check('Drama does not land prematurely',!active(q)?.impactPlayed,active(q));
  await until(()=>active(q)?.impactPlayed,40);
  check('Movie impact at alternative landing',active(q)?.impactPlayed&&active(q).elapsed>=ARRIVAL.impact&&active(q).elapsed<170,active(q));
  await until(()=>!active(p)&&!active(q),100);
  await wait(6);
  check('Same balance restored after both variants',hud(p).count===hudBefore[0]+1&&hud(q).count===hudBefore[1]+1,{before:hudBefore,after:[hud(p).count,hud(q).count]});
  for(const player of [p,q]){
   check('Ended and recovery record removed '+player.name,!active(player)&&!player.hasTag(CINEMATIC_TAG)&&!player.getDynamicProperty(RECOVERY));
   check('Camera and movement restored '+player.name,[InputPermissionCategory.Camera,InputPermissionCategory.Movement].every(c=>player.inputPermissions.isPermissionCategoryEnabled(c)));
   check('Survival retained '+player.name,player.getGameMode()===GameMode.Survival);
  }
  check('Inventory unchanged',inv.getItem(8)?.amount===3&&inv.getItem(8)?.typeId==='minecraft:diamond');
  check('Bed unchanged',JSON.stringify(p.getSpawnPoint())===JSON.stringify(spawn));
  check('Select alternative',selectArrivalVariant('drama')==='drama'&&selectedArrivalVariant()==='drama');
  check('Default arrival uses selected alternative',startArrival(p,'past')&&active(p).variant==='drama');
  recoverArrival(p);check('Cancelling inside logo cleans ownership',!active(p)&&!p.getDynamicProperty(RECOVERY)&&p.inputPermissions.isPermissionCategoryEnabled(InputPermissionCategory.Movement));
  selectArrivalVariant('invalid');check('Unknown selection safely falls back',selectedArrivalVariant()==='reverse');
  p.inputPermissions.setPermissionCategory(InputPermissionCategory.Movement,false);
  check('External movement lock respected',!startArrival(p,'preview','drama'));p.inputPermissions.setPermissionCategory(InputPermissionCategory.Movement,true);
  check('Restart after interruption works',startArrival(p,'preview','drama'));await wait(6);
  p.teleport({...cfg.spawn,x:cfg.spawn.x+8});await wait(4);
  check('Leaving during logo restores controls without pulling player back',!active(p)&&p.location.x>cfg.spawn.x+6&&p.inputPermissions.isPermissionCategoryEnabled(InputPermissionCategory.Movement));
  console.warn('[ARRIVAL_AUDIO_RESULT] '+JSON.stringify({passed:true,checks,clientVisualVerified:false,audibleClientVerified:false}));
 }catch(e){console.warn('[ARRIVAL_AUDIO_RESULT] '+JSON.stringify({passed:false,checks,error:String(e),stack:e.stack}));}
 finally{world.setDynamicProperty(ARRIVAL_AUDIO_KEY,before);for(const player of [p,q])try{recoverArrival(player);player.disconnect()}catch{}try{world.scoreboard.removeObjective('wl_hud_probe')}catch{}try{d.runCommand('tickingarea remove wl_arrival_audio_test')}catch{}}
},40));
