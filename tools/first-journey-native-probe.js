import {BRIDGE,bridgeVisible,bridgeFrame} from './components/warland_bp/past-encounter.js';
// Disposable BDS only: real fresh-world journey, two players and reconnect.
import {world,system,GameMode,InputPermissionCategory,ItemStack} from '@minecraft/server';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {FIRST_JOURNEY,requestFirstJourney} from './components/warland_bp/first-journey.js';
import {pastDebug,startPastFilm,pastMusicDebug} from './components/warland_bp/past.js';
import {PAST} from './components/warland_bp/past-policy.js';
import {PAST_INTRO,introFrame} from './components/warland_bp/past-intro-policy.js';
import {PAST_GUIDE,createPastGuide} from './components/warland_bp/past-environment.js';
import {arrivalDebug,queueArrival} from './components/warland_lobby_bp/arrival-runtime.js';
import {arrive} from './components/warland_lobby_bp/main.js';
import {lobbyConfig} from './components/warland_lobby_bp/lobby-config.js';
const wait=t=>new Promise(r=>system.runTimeout(r,t)),checks=[];
const check=(name,ok,detail)=>{checks.push({name,passed:!!ok,detail});if(!ok)throw Error(name+' '+JSON.stringify(detail))};
async function until(fn,ticks=2400){for(let n=0;n<ticks;n+=5){if(fn())return;await wait(5)}throw Error('Timed out: '+fn)}
world.afterEvents.worldLoad.subscribe(()=>system.runTimeout(async()=>{
 let p,q,r;
 try{
  check('fresh world fixture',world.getDynamicProperty('warland:beta_fresh_start_v1')===true);
  const d=world.getDimension('overworld'),pd=world.getDimension(PAST.dimension),spawn=lobbyConfig.spawn;
  d.runCommand(`tickingarea add circle ${spawn.x} ${spawn.y} ${spawn.z} 2 journey_lobby true`);await wait(40);
  p=spawnSimulatedPlayer({dimension:d,...spawn},'Journey First',GameMode.Survival);
  q=spawnSimulatedPlayer({dimension:d,...spawn},'Journey Second',GameMode.Survival);
  await until(()=>pastDebug().film?.playing);
  const f=pastDebug().film;
  const musicId=pastMusicDebug(q)?.soundId;check('Native background handle created once',typeof musicId==='string',pastMusicDebug(q));
  check('both newcomers share complete movie',f.viewers.includes(p.name)&&f.viewers.includes(q.name),f);
  check('no lobby descent before movie',arrivalDebug().active.length===0,arrivalDebug());
  check('movie in old WARLAND',p.dimension.id===PAST.dimension&&q.dimension.id===PAST.dimension);
  check('short introduction skips the Colossus',f.intro&&f.duration<30&&pd.getEntities({type:PAST.actor}).length===0,f);
  for(let t=27.5;t<PAST_INTRO.duration;t+=.05){
   const c=introFrame(t),v={x:c.position[0],y:c.position[1],z:c.position[2]},floor=pd.getBlock(v);
   check('glitch camera remains clear '+t,!!floor&&(floor.isAir||floor.typeId.startsWith('minecraft:light_block')),{at:v,type:floor?.typeId});
   if(c.reveal){
    const focus={...PAST_INTRO.spawn,y:PAST_INTRO.spawn.y+1.3},delta={x:focus.x-v.x,y:focus.y-v.y,z:focus.z-v.z},length=Math.hypot(delta.x,delta.y,delta.z),blocked=[];
    for(let u=0;u<length;u+=.25){const at={x:v.x+delta.x*u/length,y:v.y+delta.y*u/length,z:v.z+delta.z*u/length},b=pd.getBlock(at);if(!b||(!b.isAir&&!b.typeId.startsWith('minecraft:light_block')))blocked.push({at,type:b?.typeId})}
    check('player reveal visible from camera '+t,!blocked.length,blocked.slice(0,2));
   }
  }
  check('guide absent from movie',!createPastGuide().emit(p));
  check('cinema controls owned',!p.inputPermissions.isPermissionCategoryEnabled(InputPermissionCategory.Movement));
  p.getComponent('inventory').container.setItem(8,new ItemStack('minecraft:diamond',3));
  // A disconnect must not stop the other player's movie or destroy its actor.
  p.disconnect();await wait(20);
  check('other viewer continues after lead disconnect',pastDebug().film?.playing&&pastDebug().film.viewers.includes(q.name),pastDebug());
  check('no hidden Colossus starts after disconnect',pd.getEntities({type:PAST.actor}).length===0);
  await until(()=>pastDebug().film?.revealed.includes(q.name),800);
  const reveal=pastDebug().film;
  check('glitch alternates sets before appearance',reveal.flashes>=3,reveal);
  check('native first entry without video layer',reveal.presentation==='native',reveal);
  check('real player appears on dry ground',q.getGameMode()===GameMode.Adventure&&Math.hypot(q.location.x-PAST_INTRO.spawn.x,q.location.z-PAST_INTRO.spawn.z)<.05,q.location);
  check('camera still frames player briefly before release',!q.inputPermissions.isPermissionCategoryEnabled(InputPermissionCategory.Movement));
  await until(()=>q.getDynamicProperty(FIRST_JOURNEY)==='guide',1600);
  check('Same sound continues from intro to exploration',pastMusicDebug(q)?.soundId===musicId,pastMusicDebug(q));
  check('movie ends in walking ruins',q.dimension.id===PAST.dimension&&q.getGameMode()===GameMode.Adventure);
  check('exit remains dark after introduction',!createPastGuide().emit(q));
  check('walking starts exactly where player was revealed',Math.hypot(q.location.x-PAST_INTRO.spawn.x,q.location.z-PAST_INTRO.spawn.z)<.05&&Math.abs(q.location.y-PAST_INTRO.spawn.y)<.1,q.location);
  check('arrival is outside the guide trigger',Math.hypot(q.location.x-PAST_GUIDE.at.x,q.location.z-PAST_GUIDE.at.z)>20,q.location);
  check('walking controls restored',q.inputPermissions.isPermissionCategoryEnabled(InputPermissionCategory.Movement)&&q.inputPermissions.isPermissionCategoryEnabled(InputPermissionCategory.Camera));
  check('cannot manually replay as nonadmin',!await startPastFilm(q));
  check('guide checkpoint reconnect claimed',requestFirstJourney(q));await wait(45);
  check('guide checkpoint does not replay film',!pastDebug().film&&q.dimension.id===PAST.dimension);
  q.teleport({x:292.5,y:62,z:-781.5},{rotation:{x:-9,y:90}});await wait(2);
  check('bridge actor is visible from approach',bridgeVisible(q),q.getViewDirection());
  check('first glimpse retains control',!pastDebug().film);
  await until(()=>pastDebug().film?.bridge,100);
  check('encounter owns camera only after seeing actor',!q.inputPermissions.isPermissionCategoryEnabled(InputPermissionCategory.Camera));
  await until(()=>q.getDynamicProperty(BRIDGE.key)===true,480);
  check('Same sound continues through Colossus encounter',pastMusicDebug(q)?.soundId===musicId,pastMusicDebug(q));
  check('encounter returns near approach',Math.hypot(q.location.x-292.5,q.location.z+781.5)<1,q.location);
  check('exit lights after disappearance',createPastGuide().emit(q));
  check('encounter restores first person control',q.inputPermissions.isPermissionCategoryEnabled(InputPermissionCategory.Camera));
  await wait(45);check('encounter does not replay for completed player',!pastDebug().film);
  q.teleport(PAST_GUIDE.at);await until(()=>arrivalDebug().active.some(s=>s.id===q.id),120);
  check('guide starts real lobby arrival',q.dimension.id===d.id&&q.getDynamicProperty(FIRST_JOURNEY)==='complete');
  await until(()=>arrivalDebug().active.find(s=>s.id===q.id)?.elapsed>=64,100);
  const sky=arrivalDebug().active.find(s=>s.id===q.id);
  check('Same sound survives dimension handoff and descent',sky.continuousMusic&&pastMusicDebug(q)?.soundId===musicId&&pastMusicDebug(q)?.phase==='arrival',pastMusicDebug(q));
  check('two cloud lightning events',sky.bolts===2,sky);
  check('two thunder events',sky.thunder===2,sky);
  check('rotating spiral re-emits',sky.spiralBursts>=5,sky);
  check('Mixkit Reverse accompanies the full descent',sky.sound==='warland.arrival.reverse'&&sky.descentStarted);
  check('body stays hidden until light arrives',sky.visualHidden);
  await until(()=>!arrivalDebug().active.some(s=>s.id===q.id),240);
  check('Native fade begins only after arrival ends',pastMusicDebug(q)?.phase==='fading'&&pastMusicDebug(q)?.soundId===musicId,pastMusicDebug(q));
  await wait(105);check('Background stops after four-second fade',pastMusicDebug(q)===null&&!q.getDynamicProperty('warland:past_music_v1'));
  check('survival returned after guide and descent',q.getGameMode()===GameMode.Survival);
  check('controls released at end',q.inputPermissions.isPermissionCategoryEnabled(InputPermissionCategory.Camera)&&q.inputPermissions.isPermissionCategoryEnabled(InputPermissionCategory.Movement));
  check('reconnect does not restart completed journey',arrive(q,true)==='keep');
  // Replaying the lobby alone remains available without replaying the old world.
  check('repeat arrival still accepted',queueArrival(q,'preview'));await wait(12);
  check('repeat starts a fresh spiral',arrivalDebug().active.some(s=>s.id===q.id&&s.elapsed<20));
  await wait(230);
  // Stale permission recovery at a guide checkpoint (disconnect during queue).
  r=spawnSimulatedPlayer({dimension:pd,...PAST.spawn},'Journey Recovery',GameMode.Adventure);
  r.setDynamicProperty(FIRST_JOURNEY,'guide');r.setDynamicProperty('warland:first_journey_wait_v1',JSON.stringify({permissions:[[InputPermissionCategory.Camera,true],[InputPermissionCategory.Movement,true]],hidden:[]}));
  r.inputPermissions.setPermissionCategory(InputPermissionCategory.Movement,false);r.addTag(PAST.filmTag);
  await wait(60);
  check('queued reconnect releases input lock',r.inputPermissions.isPermissionCategoryEnabled(InputPermissionCategory.Movement)&&!r.hasTag(PAST.filmTag));
  check('recovery retains guide stage',r.getDynamicProperty(FIRST_JOURNEY)==='guide'&&!pastDebug().film);
  console.warn('[JOURNEY_RESULT] '+JSON.stringify({passed:true,checks,clientVisualVerified:false}));
 }catch(e){console.warn('[JOURNEY_RESULT] '+JSON.stringify({passed:false,error:String(e),stack:e.stack,checks}));}
 finally{for(const x of [p,q,r])try{if(x?.isValid)x.disconnect()}catch{}try{world.getDimension('overworld').runCommand('tickingarea remove journey_lobby')}catch{}}
},20));
