// Disposable BDS only: real fresh-world journey, two players and reconnect.
import {world,system,GameMode,InputPermissionCategory,ItemStack} from '@minecraft/server';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {FIRST_JOURNEY,requestFirstJourney} from './components/warland_bp/first-journey.js';
import {pastDebug,startPastFilm} from './components/warland_bp/past.js';
import {PAST,ACTOR_START} from './components/warland_bp/past-policy.js';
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
  check('both newcomers share complete movie',f.viewers.includes(p.name)&&f.viewers.includes(q.name),f);
  check('no lobby descent before movie',arrivalDebug().active.length===0,arrivalDebug());
  check('movie in old WARLAND',p.dimension.id===PAST.dimension&&q.dimension.id===PAST.dimension);
  check('one shared Colossus',pd.getEntities({type:PAST.actor}).length===1);
  check('guide absent from movie',!createPastGuide().emit(p));
  check('cinema controls owned',!p.inputPermissions.isPermissionCategoryEnabled(InputPermissionCategory.Movement));
  p.getComponent('inventory').container.setItem(8,new ItemStack('minecraft:diamond',3));
  // A disconnect must not stop the other player's movie or destroy its actor.
  p.disconnect();await wait(20);
  check('other viewer continues after lead disconnect',pastDebug().film?.playing&&pastDebug().film.viewers.includes(q.name),pastDebug());
  check('actor retained for remaining viewer',pd.getEntities({type:PAST.actor}).length===1);
  await until(()=>pastDebug().film?.elapsed>=ACTOR_START+.5,1200);
  const nativeActor=pd.getEntities({type:PAST.actor})[0];
  check('remaining viewer receives native Colossus motion',pastDebug().film.presentation==='native'&&nativeActor?.getProperty('warland:performance')&&nativeActor?.getProperty('warland:performance_time')>=.5,pastDebug().film);
  await until(()=>q.getDynamicProperty(FIRST_JOURNEY)==='guide',1600);
  check('movie ends in walking ruins',q.dimension.id===PAST.dimension&&q.getGameMode()===GameMode.Adventure);
  check('guide visible after movie',createPastGuide().emit(q));
  check('walking begins away from exit',Math.hypot(q.location.x-PAST_GUIDE.at.x,q.location.z-PAST_GUIDE.at.z)>100,q.location);
  check('walking controls restored',q.inputPermissions.isPermissionCategoryEnabled(InputPermissionCategory.Movement)&&q.inputPermissions.isPermissionCategoryEnabled(InputPermissionCategory.Camera));
  check('cannot manually replay as nonadmin',!await startPastFilm(q));
  check('guide checkpoint reconnect claimed',requestFirstJourney(q));await wait(45);
  check('guide checkpoint does not replay film',!pastDebug().film&&q.dimension.id===PAST.dimension);
  q.teleport(PAST_GUIDE.at);await until(()=>arrivalDebug().active.some(s=>s.id===q.id),120);
  check('guide starts real lobby arrival',q.dimension.id===d.id&&q.getDynamicProperty(FIRST_JOURNEY)==='complete');
  await until(()=>arrivalDebug().active.find(s=>s.id===q.id)?.elapsed>=64,100);
  const sky=arrivalDebug().active.find(s=>s.id===q.id);
  check('two cloud lightning events',sky.bolts===2,sky);
  check('two thunder events',sky.thunder===2,sky);
  check('rotating spiral re-emits',sky.spiralBursts>=5,sky);
  check('creeper void audio is scheduled on descent',sky.voidPlayed);
  check('body stays hidden until light arrives',sky.visualHidden);
  await until(()=>!arrivalDebug().active.some(s=>s.id===q.id),240);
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
