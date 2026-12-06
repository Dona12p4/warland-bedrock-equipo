import {previewArrival} from './components/warland_lobby_bp/past-return.js';
import {world,system,GameMode,InputPermissionCategory,ItemStack,DisplaySlotId} from '@minecraft/server';
import {personalHudDebug} from './components/warland_bp/personal-hud.js';

import * as GameTest from '@minecraft/server-gametest';
import {lobbyConfig as cfg} from './components/warland_lobby_bp/lobby-config.js';
import {ARRIVAL,RECOVERY,CINEMATIC_TAG,arrivalFrame} from './components/warland_lobby_bp/arrival-policy.js';
import {startArrival,arrivalDebug,recoverArrival,selectArrivalVariant,selectedArrivalVariant,observeArrivalSpawn} from './components/warland_lobby_bp/arrival-runtime.js';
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
  observeArrivalSpawn(p,false);
  check('Primary has no extra wait',active(p).elapsed===0&&!active(p).intro);
  check('Drama starts with brief logo',active(q).intro&&active(q).elapsed===-124);
  check('Separate soundtracks per player',active(p).sound==='warland.arrival.reverse'&&active(q).sound==='warland.arrival.drama');
  check('Drama has 6.2 seconds of black logo',ARRIVAL_AUDIO.drama.intro===124);
  const seen={reverseImpact:false,dramaImpact:false,reverseDescent:false,dramaDescent:false,logoEnded:false};
  for(let t=0;t<360;t+=2){
   await wait(2);const r=active(p),a=active(q);
   if(t===6)check('Private HUD stays hidden during both variants',hud(p).count===hudBefore[0]&&hud(q).count===hudBefore[1]);
   if(t===6)check('Delayed spawn callback cannot cancel active arrival',!!r&&p.hasTag(CINEMATIC_TAG));
   if(r?.descentStarted)seen.reverseDescent=true;if(a?.descentStarted)seen.dramaDescent=true;
   if(a&&!a.intro)seen.logoEnded=true;
   if(r?.impactPlayed&&!seen.reverseImpact){check('Primary impact on approved tick',r.elapsed>=160&&r.elapsed<=163,r);seen.reverseImpact=true;}
   if(a?.impactPlayed&&!seen.dramaImpact){check('Drama impact after longer logo',a.elapsed>=160&&a.elapsed<=163,a);seen.dramaImpact=true;}
   if(a?.intro)check('Logo keeps player hidden',a.visualHidden);
  }
  check('Same balance restored after both variants',hud(p).count===hudBefore[0]+1&&hud(q).count===hudBefore[1]+1,{before:hudBefore,after:[hud(p).count,hud(q).count]});
  check('Both variants descend and impact',Object.values(seen).every(Boolean),seen);
  check('Original distant shot retained',arrivalFrame(110,cfg.spawn).wide>.9);
  check('Original spiral center retained',Math.hypot(arrivalFrame(60,cfg.spawn).location.x-cfg.spawn.x,arrivalFrame(60,cfg.spawn).location.z-cfg.spawn.z)<.3);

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
  p.teleport({...cfg.spawn,x:cfg.spawn.x+30});
  check('Preview works away from the light',await previewArrival(p,'reverse')&&!!active(p));
  observeArrivalSpawn(p,false);await wait(10);check('Preview survives delayed native spawn recovery',!!active(p));recoverArrival(p);
  console.warn('[ARRIVAL_AUDIO_RESULT] '+JSON.stringify({passed:true,checks,clientVisualVerified:false,audibleClientVerified:false}));
 }catch(e){console.warn('[ARRIVAL_AUDIO_RESULT] '+JSON.stringify({passed:false,checks,error:String(e),stack:e.stack}));}
 finally{world.setDynamicProperty(ARRIVAL_AUDIO_KEY,before);for(const player of [p,q])try{recoverArrival(player);player.disconnect()}catch{}try{world.scoreboard.removeObjective('wl_hud_probe')}catch{}try{d.runCommand('tickingarea remove wl_arrival_audio_test')}catch{}}
},40));
