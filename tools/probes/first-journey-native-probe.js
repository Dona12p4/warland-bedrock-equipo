function journals(p){
 const inv=p.getComponent('inventory').container;
 return Array.from({length:inv.size},(_,i)=>inv.getItem(i)).filter(it=>it?.typeId==='warland:administracion').length;
}
import {BRIDGE,bridgeVisible,bridgeFrame} from './components/warland_bp/past-encounter.js';
import {bridgePath,HANDOFF_TICKS} from './components/warland_bp/past-bridge-path.js';
import {BRIDGE_ROUTE} from './components/warland_bp/past-guide-route.js';
// Disposable BDS only: real fresh-world journey, two players and reconnect.
import {world,system,GameMode,InputPermissionCategory,ItemStack,WeatherType} from '@minecraft/server';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {ActionFormData} from '@minecraft/server-ui';
import {FIRST_JOURNEY,requestFirstJourney} from './components/warland_bp/first-journey.js';
import {pastDebug,startPastFilm,pastMusicDebug,pastThunderTick} from './components/warland_bp/past.js';
import {PAST} from './components/warland_bp/past-policy.js';
import {PAST_INTRO,introFrame} from './components/warland_bp/past-intro-policy.js';
import {PAST_GUIDE,createPastGuide} from './components/warland_bp/past-environment.js';
import {arrivalDebug,queueArrival,selectArrivalVariant} from './components/warland_lobby_bp/arrival-runtime.js';
import {arrive} from './components/warland_lobby_bp/main.js';
import {lobbyConfig} from './components/warland_lobby_bp/lobby-config.js';
const wait=t=>new Promise(r=>system.runTimeout(r,t)),checks=[];
const bolts=[];
world.afterEvents.entitySpawn.subscribe(({entity:e})=>{
 if(e.typeId==='minecraft:lightning_bolt')bolts.push({dimension:e.dimension.id,at:e.location,tick:system.currentTick,film:!!pastDebug().film});
});
const check=(name,ok,detail)=>{checks.push({name,passed:!!ok,detail});if(!ok)throw Error(name+' '+JSON.stringify(detail))};
async function until(fn,ticks=2400){for(let n=0;n<ticks;n+=5){if(fn())return;await wait(5)}throw Error('Timed out: '+fn)}
world.afterEvents.worldLoad.subscribe(()=>system.runTimeout(async()=>{
 let p,q,r;
 // Only the new guest is asked. A simulated player cannot press a form button.
 const proto=ActionFormData.prototype,{title,show}=proto,notices=new WeakSet(),reads=[];
 proto.title=function(text){if(text==='WARLAND · Antes de empezar')notices.add(this);return title.call(this,text)};
 proto.show=async function(player){
  if(!notices.has(this))return show.call(this,player);
  reads.push(player.name);
  return {canceled:false,selection:0};
 };
 try{
  check('fresh world fixture',world.getDynamicProperty('warland:beta_fresh_start_v1')===true);
  const d=world.getDimension('overworld'),pd=world.getDimension(PAST.dimension),spawn=lobbyConfig.spawn;
  d.setWeather(WeatherType.Clear,1800);
  d.runCommand(`tickingarea add circle ${spawn.x} ${spawn.y} ${spawn.z} 2 journey_lobby true`);await wait(40);
  p=spawnSimulatedPlayer({dimension:d,...spawn},'Hatsudemiku',GameMode.Survival);
  p.setDynamicProperty('warland:welcome_hud_107',true);p.setDynamicProperty(FIRST_JOURNEY,'complete');
  p.setDynamicProperty('warland:lobby_arrived_v1',true);
  p.getComponent('inventory').container.setItem(2,new ItemStack('warland:administracion'));
  q=spawnSimulatedPlayer({dimension:d,...spawn},'Journey Second',GameMode.Survival);
  // Measure each viewer when their own clock starts. Waiting on both before
  // inspecting the first would measure the other player's preload instead.
  const firstFrame=async player=>{
   await until(()=>pastDebug(player).film?.playing);
   return pastDebug(player).film;
  };
  const [f,owner]=await Promise.all([firstFrame(q),firstFrame(p)]);
  check('only newcomer received video and sound recommendations',reads.length===1&&reads[0]===q.name,reads);
  check('returning viewer starts at frame zero',owner.elapsed<.4,owner);
  const musicId=pastMusicDebug(q)?.soundId;check('Native background handle created once',typeof musicId==='string',pastMusicDebug(q));
  check('a returning owner and a newcomer have independent opening clocks',pastDebug(p).film.viewers.includes(p.name)&&f.viewers.includes(q.name)&&!f.viewers.includes(p.name),f);
  check('original city starts clear at the first frame',d.getWeather()===WeatherType.Clear&&f.elapsed<.4&&introFrame(0).position[0]===229,f);
  check('no journal in movie even for returning owner',journals(p)===0&&journals(q)===0);
  check('no lobby descent before movie',arrivalDebug().active.length===0,arrivalDebug());
  check('movie in old WARLAND',p.dimension.id===PAST.dimension&&q.dimension.id===PAST.dimension);
  check('short introduction skips the Colossus',f.intro&&f.duration>35&&f.duration<36&&pd.getEntities({type:PAST.actor}).length===0,f);
  check('daylight on both viewers',p.getEffect('night_vision')?.duration>360&&q.getEffect('night_vision')?.duration>360);
  let warm=0;
  for(let z=-864;z<=-721;z+=16)for(let x=208;x<=383;x+=16)if(pd.getBlock({x:x+8,y:320,z:z+8}))warm++;
  check('all 99 film chunks before first cut',warm===99,warm);
  const pano=introFrame(PAST_INTRO.panAt);
  const eye={x:pano.position[0],y:pano.position[1],z:pano.position[2]};
  check('tripod located above pond',pano.pan&&pd.getBlock(eye)?.isAir,eye);
  const pond={x:252,y:318,z:-845},lily={x:251,y:319,z:-846};
  check('inside pond water and lily loaded',pd.getBlock(pond)?.isLiquid&&pd.getBlock(lily)?.typeId==='minecraft:waterlily',pd.getBlock(lily)?.typeId);
  const turn=Array.from({length:206},(_,i)=>{
   const a=introFrame(PAST_INTRO.panAt+i/30);
   return Math.atan2(a.position[0]-a.target[0],a.target[2]-a.position[2])*180/Math.PI;
  });
  check('right to left 135 degree sweep',turn.every((h,i)=>i===0||h<turn[i-1])&&Math.abs(turn[0]-turn[205]-135)<.5,[turn[0],turn[205]]);
  const blocked=[];
  for(const t of [PAST_INTRO.panEnd,PAST_INTRO.panEnd+3,PAST_INTRO.glitchAt-.01,PAST_INTRO.glitchAt+.05]){
   const c=introFrame(t);
   for(let n=0;n<95;n++){
    const [x,y,z]=c.position.map((v,i)=>v+(c.target[i]-v)*n/100);
    const block=pd.getBlock({x,y,z});
    if(!block||/leaves|vine|log|roots/.test(block.typeId))blocked.push([x,y,z,block?.typeId]);
   }
  }
  check('overlook clears foliage in both sets',blocked.length===0,blocked.slice(0,3));
  const crown={x:254,y:357,z:-728};
  check('intact Nether crown is loaded',pd.getBlock(crown)?.typeId?.includes('yellow'),pd.getBlock(crown)?.typeId);
  for(let t=PAST_INTRO.glitchAt;t<PAST_INTRO.duration;t+=.05){
   const c=introFrame(t),v={x:c.position[0],y:c.position[1],z:c.position[2]},floor=pd.getBlock(v);
   check('glitch camera remains clear '+t,!!floor&&(floor.isAir||floor.typeId.startsWith('minecraft:light_block')),{at:v,type:floor?.typeId});
   if(c.reveal){
    const focus={...PAST_INTRO.spawn,y:PAST_INTRO.spawn.y+1.3},delta={x:focus.x-v.x,y:focus.y-v.y,z:focus.z-v.z},length=Math.hypot(delta.x,delta.y,delta.z),blocked=[];
    for(let u=0;u<length;u+=.25){const at={x:v.x+delta.x*u/length,y:v.y+delta.y*u/length,z:v.z+delta.z*u/length},b=pd.getBlock(at);if(!b||(!b.isAir&&!b.typeId.startsWith('minecraft:light_block')))blocked.push({at,type:b?.typeId})}
    check('player reveal visible from camera '+t,!blocked.length,blocked.slice(0,2));
   }
  }
  check('no lower hint during intro',pastDebug(p).lightHintAt===undefined&&pastDebug(q).lightHintAt===undefined);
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
  const promptTick=pastDebug(q).lightHintAt;
  check('private prompt at handoff',Number.isInteger(promptTick)&&system.currentTick-promptTick<10,promptTick);
  check('Same sound continues from intro to exploration',pastMusicDebug(q)?.soundId===musicId,pastMusicDebug(q));
  check('movie ends in walking ruins',q.dimension.id===PAST.dimension&&q.getGameMode()===GameMode.Adventure);
  check('exit remains dark after introduction',!createPastGuide().emit(q));
  check('walking starts exactly where player was revealed',Math.hypot(q.location.x-PAST_INTRO.spawn.x,q.location.z-PAST_INTRO.spawn.z)<.05&&Math.abs(q.location.y-PAST_INTRO.spawn.y)<.1,q.location);
  check('arrival is outside the guide trigger',Math.hypot(q.location.x-PAST_GUIDE.at.x,q.location.z-PAST_GUIDE.at.z)>20,q.location);
  check('walking controls restored',q.inputPermissions.isPermissionCategoryEnabled(InputPermissionCategory.Movement)&&q.inputPermissions.isPermissionCategoryEnabled(InputPermissionCategory.Camera));
  check('no lightning in the first film',bolts.length===0,bolts);
  const walkStart=system.currentTick;
  await until(()=>pastThunderTick(q)!==undefined,270);
  const firstThunder=pastThunderTick(q);
  check('natural thunder after cave without lightning',firstThunder-walkStart>=150&&firstThunder-walkStart<=235&&bolts.length===0,{walkStart,firstThunder,bolts:bolts.slice()});
  await until(()=>pastThunderTick(q)>firstThunder,470);
  const gap=pastThunderTick(q)-firstThunder;
  check('periodic private thunder without strikes',gap>=240&&gap<=430&&bolts.length===0,{gap});
  check('cannot manually replay as nonadmin',!await startPastFilm(q));
  check('no journal on the walk',journals(q)===0);
  check('guide checkpoint reconnect claimed',requestFirstJourney(q));await wait(45);
  check('prompt refreshed after reconnect',pastDebug(q).lightHintAt>promptTick&&system.currentTick-pastDebug(q).lightHintAt<=20);
  check('guide checkpoint does not replay film',!pastDebug().film&&q.dimension.id===PAST.dimension);
  // Use the actual path and its untouched terrain rather than a shortcut TP.
  const actor=pd.getEntities({type:PAST.actor})[0];
  check('walk begins with one kneeling Colossus',actor?.getProperty('warland:rest_state')===1);
  let crossed=false,observations=[];
  for(const [x,y,z] of BRIDGE_ROUTE.filter(([x])=>x<=310&&x>=304)){
   const loc={x:x+.5,y,z:z+.5};
   q.teleport(loc,{rotation:{x:0,y:90}});await wait(6);
   const eye=q.getHeadLocation(),pos=q.location;
   const distance=Math.hypot(pos.x-BRIDGE.at.x,pos.y-BRIDGE.at.y,pos.z-BRIDGE.at.z);
   const heights=[2,3,4,5,6].filter(h=>{
    const delta={x:BRIDGE.at.x-eye.x,y:BRIDGE.at.y+h-eye.y,z:BRIDGE.at.z-eye.z};
    const len=Math.hypot(delta.x,delta.y,delta.z);
    return !pd.getBlockFromRay(eye,{x:delta.x/len,y:delta.y/len,z:delta.z/len},{maxDistance:len-.6,includeLiquidBlocks:false,includePassableBlocks:false});
   });
   observations.push({pos,distance,heights,state:actor.getProperty('warland:rest_state')});
   if(distance<=35){crossed=true;break;}
   check('kneeling on the approach '+x,actor.getProperty('warland:rest_state')===1,observations.at(-1));
  }
  check('35-block crossing on real road starts the same actor',crossed&&actor.getProperty('warland:rest_state')===2,observations);
  check('first road crossing retains free camera',!pastDebug().film&&q.inputPermissions.isPermissionCategoryEnabled(InputPermissionCategory.Camera));
  const riseStart=pastDebug().bridgeRest.start;
  q.teleport({x:297.5,y:63,z:-770.5},{rotation:{x:-6,y:117}});await wait(2);
  const proximity=Math.hypot(q.location.x-BRIDGE.at.x,q.location.z-BRIDGE.at.z);
  check('outside the former 23-block limit on the real path',proximity>23&&proximity<=26,proximity);
  check('bridge actor is visible from approach',bridgeVisible(q),q.getViewDirection());
  check('first glimpse retains control',!pastDebug().film);
  const approach={...q.location},cameraPath=bridgePath(q.getHeadLocation(),q.getViewDirection(),BRIDGE.at,bridgeFrame(0));
  const obstacles=[];
  for(let n=0;n<=HANDOFF_TICKS*3;n++){
   const [x,y,z]=cameraPath(n/(HANDOFF_TICKS*3)).position;
   const stone=pd.getBlock({x:Math.floor(x),y:Math.floor(y),z:Math.floor(z)});
   if(!stone||stone.isSolid)obstacles.push([n,x,y,z,stone?.typeId]);
  }
  check('lens path clear on the real approach',!obstacles.length,obstacles.slice(0,5));
  await until(()=>pastDebug().film?.bridge,300);
  const riseElapsed=system.currentTick-riseStart;
  check('camera begins at the upright pose',riseElapsed>=160&&riseElapsed<170,riseElapsed);
  check('encounter owns camera only after seeing actor',!q.inputPermissions.isPermissionCategoryEnabled(InputPermissionCategory.Camera));
  const phases=[];
  for(let n=0;n<50&&!pastDebug().film?.playing;n++){
   phases.push([actor.getProperty('warland:handoff'),actor.getProperty('warland:rest_state'),Math.hypot(q.location.x-approach.x,q.location.z-approach.z),actor.getProperty('warland:performance')]);
   await wait(1);
  }
  check('no reset, early playback or teleport in live rise',phases.length>=32&&phases.every(([weight,state,distance,playing],i)=>state===2&&distance<.1&&!playing&&(!i||weight>=phases[i-1][0])),phases);
  // Synced properties become readable on the tick after the script sets them.
  await wait(1);
  check('one continuous shared actor at the join',actor.isValid&&pd.getEntities({type:PAST.actor}).length===1&&actor.getProperty('warland:handoff')===1&&actor.getProperty('warland:performance')&&pastDebug().film?.playing,{valid:actor.isValid,state:actor.getProperty('warland:rest_state'),weight:actor.getProperty('warland:handoff'),film:pastDebug().film});
  check('ruins did not start rain in the Overworld',d.getWeather()===WeatherType.Clear,{overworld:d.getWeather(),past:pd.getWeather()});
  // Exercise rain before the transfer without introducing random vanilla lightning during the scene.
  d.setWeather(WeatherType.Rain,1200);
  await until(()=>d.getWeather()===WeatherType.Rain,180);
  check('rain fixture before portal',d.getWeather()===WeatherType.Rain);
  await until(()=>q.getDynamicProperty(BRIDGE.key)===true,480);
  check('Same sound continues through Colossus encounter',pastMusicDebug(q)?.soundId===musicId,pastMusicDebug(q));
  check('encounter returns near approach',Math.hypot(q.location.x-297.5,q.location.z+770.5)<1,q.location);
  check('no bolt through the encounter',bolts.length===0&&pastThunderTick(q)===undefined,bolts.slice());
  check('prompt remains after Titan',system.currentTick-pastDebug(q).lightHintAt<=20);
  check('exit lights after disappearance',createPastGuide().emit(q));
  check('encounter restores first person control',q.inputPermissions.isPermissionCategoryEnabled(InputPermissionCategory.Camera));
  await wait(45);check('encounter does not replay for completed player',!pastDebug().film);
  await until(()=>d.getWeather()===WeatherType.Clear,150);
  check('the route clears the sky before the first lobby frame',d.getWeather()===WeatherType.Clear);
  selectArrivalVariant('reverse'); // the production world may have saved Drama
  q.teleport({...PAST_GUIDE.at,x:PAST_GUIDE.at.x+1.45});await wait(5);
  check('approach reaches the light before transfer',q.dimension.id===PAST.dimension);
  q.teleport({...PAST_GUIDE.at,x:PAST_GUIDE.at.x+.55});await until(()=>arrivalDebug().active.some(s=>s.id===q.id),120);
  check('prompt cleared on departure',pastDebug(q).lightHintAt===undefined);
  check('guide starts real lobby arrival',q.dimension.id===d.id&&q.getDynamicProperty(FIRST_JOURNEY)==='complete');
  await until(()=>arrivalDebug().active.find(s=>s.id===q.id)?.elapsed>=64,100);
  check('no journal mid descent',journals(q)===0);
  const sky=arrivalDebug().active.find(s=>s.id===q.id);
  check('Same sound survives dimension handoff and descent',sky.continuousMusic&&pastMusicDebug(q)?.soundId===musicId&&pastMusicDebug(q)?.phase==='arrival',pastMusicDebug(q));
  check('two native bolts high above the lobby',bolts.length===2&&bolts.every(b=>b.at.y>=185&&b.dimension==='minecraft:overworld'),bolts.slice());
  check('single native thunder on arrival',sky.thunder===1,sky);
  check('rotating spiral re-emits',sky.spiralBursts>=5,sky);
  check('Mixkit Reverse accompanies the full descent',sky.sound==='warland.arrival.reverse'&&sky.descentStarted);
  check('body stays hidden until light arrives',sky.visualHidden);
  await until(()=>!arrivalDebug().active.some(s=>s.id===q.id),240);
  check('lobby clears the Overworld storm',d.getWeather()===WeatherType.Clear,d.getWeather());
  check('Native fade begins only after arrival ends',pastMusicDebug(q)?.phase==='fading'&&pastMusicDebug(q)?.soundId===musicId,pastMusicDebug(q));
  await wait(110);check('music still fading after five seconds',pastMusicDebug(q)?.phase==='fading');await wait(95);check('Background stops after nine-second fade',pastMusicDebug(q)===null&&!q.getDynamicProperty('warland:past_music_v1'));
  check('single journal after landing',journals(q)===1);
  await wait(6);
  check('guide mask removed on landing',!q.getEffect('invisibility')&&q.nameTag.includes(q.name),[q.nameTag,q.getEffect('invisibility')?.duration]);
  check('survival returned after guide and descent',q.getGameMode()===GameMode.Survival);
  check('controls released at end',q.inputPermissions.isPermissionCategoryEnabled(InputPermissionCategory.Camera)&&q.inputPermissions.isPermissionCategoryEnabled(InputPermissionCategory.Movement));
  check('reconnect does not restart completed journey',arrive(q,true)==='keep');
  // Replaying the lobby alone remains available without replaying the old world.
  // A visitor is already in the lobby, so no storm may persist there.
  d.setWeather(WeatherType.Thunder,1200);await wait(42);
  // Bedrock interpolates rain strength before reporting Clear. Verify
  // sustained clear twice and that the actor stayed in the occupied lobby.
  const transition=d.getWeather();
  await until(()=>d.getWeather()===WeatherType.Clear,180);
  await wait(24);
  check('occupied lobby rejects another storm',q.dimension.id===d.id&&Math.hypot(q.location.x-spawn.x,q.location.z-spawn.z)<=128&&d.getWeather()===WeatherType.Clear,{transition,at:q.location,sky:d.getWeather()});
  d.setWeather(WeatherType.Thunder,1200);
  selectArrivalVariant('drama');
  check('repeat arrival still accepted',queueArrival(q,'preview'));await wait(12);
  check('repeat starts a fresh spiral',arrivalDebug().active.some(s=>s.id===q.id&&s.elapsed<20));
  await until(()=>arrivalDebug().active.find(s=>s.id===q.id)?.elapsed>=64,220);
  check('Drama also begins the descent',arrivalDebug().active.some(s=>s.id===q.id&&s.sound==='warland.arrival.drama'&&s.descentStarted));
  await until(()=>!arrivalDebug().active.some(s=>s.id===q.id),260);
  check('direct arrival also clears a pre-existing storm',d.getWeather()===WeatherType.Clear);
  // Stale permission recovery at a guide checkpoint (disconnect during queue).
  r=spawnSimulatedPlayer({dimension:pd,...PAST.spawn},'Journey Recovery',GameMode.Adventure);
  r.setDynamicProperty('warland:welcome_hud_107',true);r.setDynamicProperty(FIRST_JOURNEY,'guide');r.setDynamicProperty('warland:first_journey_wait_v1',JSON.stringify({permissions:[[InputPermissionCategory.Camera,true],[InputPermissionCategory.Movement,true]],hidden:[]}));
  r.inputPermissions.setPermissionCategory(InputPermissionCategory.Movement,false);r.addTag(PAST.filmTag);
  await wait(60);
  check('queued reconnect releases input lock',r.inputPermissions.isPermissionCategoryEnabled(InputPermissionCategory.Movement)&&!r.hasTag(PAST.filmTag));
  check('restored prompt isolated from lobby',system.currentTick-pastDebug(r).lightHintAt<=20&&pastDebug(q).lightHintAt===undefined);
  check('recovery retains guide stage',r.getDynamicProperty(FIRST_JOURNEY)==='guide'&&!pastDebug().film);
  p=spawnSimulatedPlayer({dimension:d,...spawn},'Hatsudemiku',GameMode.Survival);
  p.setDynamicProperty(FIRST_JOURNEY,'guide');
  p.setDynamicProperty('warland:lobby_arrived_v1',true);
  p.getComponent('inventory').container.setItem(21,new ItemStack('minecraft:emerald',7));
  await until(()=>pastDebug().film?.playing,500);
  const replay=pastDebug().film;
  check('journal hidden again only for reconnect',journals(p)===0&&journals(q)===1);
  check('only Hatsudemiku starts from the beginning on second login',replay.intro&&replay.elapsed<1&&replay.viewers.length===1&&replay.viewers[0]===p.name&&p.getDynamicProperty(FIRST_JOURNEY)==='film',replay);
  check('previous checkpoint and completed visitor undisturbed',r.getDynamicProperty(FIRST_JOURNEY)==='guide'&&q.getDynamicProperty(FIRST_JOURNEY)==='complete');
  check('test owner keeps inventory and arrival history',p.getComponent('inventory').container.getItem(21)?.amount===7&&p.getDynamicProperty('warland:lobby_arrived_v1')===true);
  console.warn('[JOURNEY_RESULT] '+JSON.stringify({passed:true,checks,clientVisualVerified:false}));
 }catch(e){console.warn('[JOURNEY_RESULT] '+JSON.stringify({passed:false,error:String(e),stack:e.stack,checks}));}
 finally{Object.assign(proto,{title,show});for(const x of [p,q,r])try{if(x?.isValid)x.disconnect()}catch{}try{world.getDimension('overworld').runCommand('tickingarea remove journey_lobby')}catch{}}
},20));
