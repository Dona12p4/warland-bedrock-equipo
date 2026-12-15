// Test-only: run with a copy of a closed El Pasado fixture, never a player world.
import {world,system,GameMode,InputPermissionCategory} from '@minecraft/server';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {pastDebug,startPastFilm,stopPastFilm,unstuckPast,enterPast,exitPast,recoverFirstOrigin} from './components/warland_bp/past.js';
import {performAction} from './components/warland_bp/actions.js';
import {PAST} from './components/warland_bp/past-policy.js';
import {PAST_INTRO} from './components/warland_bp/past-intro-policy.js';
import {startPastArrival,pastArrivalActive,pastArrivalDebug} from './components/warland_bp/past-arrival.js';
import {HEART_OVERLAY,HEART_STATE,heartDebug} from './components/warland_bp/heart-death.js';
const wait=t=>new Promise(resolve=>system.runTimeout(resolve,t));
const checks=[],party=[],journey='warland:first_journey_v1';
const check=(name,ok,detail)=>{checks.push({name,passed:!!ok,detail});console.warn('[MENU_STEP] '+name+' '+!!ok);if(!ok)throw Error(name+' '+JSON.stringify(detail))};
async function until(fn,msg,ticks=1100){for(let i=0;i<ticks;i+=2){if(fn())return;await wait(2)}throw Error(msg)}
const controls=(p,on)=>['Camera','Movement'].every(k=>p.inputPermissions.isPermissionCategoryEnabled(InputPermissionCategory[k])===on);
const position=p=>({x:p.location.x,y:p.location.y,z:p.location.z,mode:p.getGameMode(),stage:p.getDynamicProperty(journey)});
const inCave=p=>p.dimension.id===PAST.dimension&&Math.hypot(...['x','y','z'].map(k=>p.location[k]-PAST_INTRO.spawn[k]))<1.8;
system.runTimeout(async()=>{
 const d=world.getDimension('overworld');
 let sub,deaths=0;
 try{
  if(world.getAllPlayers().length)throw Error('Empty isolated stage required');
  d.runCommand('tickingarea add circle 600 202 400 1 wl_film_death true');await wait(50);
  d.runCommand('fill 592 201 392 608 201 408 stone');
  d.runCommand('fill 592 202 392 608 213 408 air');
  // Only in the disposable fixture. Make a distant floor and let the
  // chunk unload during the story and the spectator tests.
  const remote={x:2675.5,y:202,z:-1755.5},remote2={x:2678.5,y:202,z:-1755.5};
  try{
   d.runCommand('tickingarea add 2672 201 -1760 2687 205 -1745 wl_test_far true');
   await until(()=>{try{return !!d.getBlock(remote)}catch{return false}},'far fixture never loaded',130);
   d.runCommand('fill 2673 201 -1758 2683 201 -1750 stone');
   d.runCommand('fill 2673 202 -1758 2683 208 -1750 air');
  }finally{try{d.runCommand('tickingarea remove wl_test_far')}catch{}}
  for(const name of ['ViajeUno','ViajeDos','CorazonTres']){
   const p=spawnSimulatedPlayer({dimension:d,x:599+party.length,y:202,z:400},name,GameMode.Survival);
   party.push(p);
   p.setDynamicProperty('warland:welcome_hud_107',true);p.setDynamicProperty(journey,'complete');
   p.setDynamicProperty('warland:lobby_arrived_v1',true);
  }
  await wait(55);
  const [a,b,victim]=party,viewers=[a,b];
  victim.setSpawnPoint({dimension:d,x:603,y:202,z:401});
  sub=world.afterEvents.entityDie.subscribe(e=>{if(e.deadEntity.id===victim.id)deaths++;});
  const accountHP=()=>JSON.parse(world.getDynamicProperty('warland3:account_'+victim.getDynamicProperty('warland:player_id'))).maximumHealth;
  const noticeKey='warland:death_notices_v1';
  world.setDynamicProperty('warland:insurance_preview',true);
  // Exercise the existing beta action with a disposable simulated admin.
  // Restore the lab's delegated flag before the next engine tick.
  world.setDynamicProperty('warland:beta',true);
  function mandate(on){
   const role='warland:operator_'+victim.id,old=world.getDynamicProperty(role);
   try{
    world.setDynamicProperty(role,victim.name);
    performAction('betaprueba',victim,on?'mandato_on':'mandato_off');
   }finally{world.setDynamicProperty(role,old)}
  }
  mandate(false);
  const die=async nth=>{
   if(nth===2)mandate(true);
   if(nth===3){
    const key='warland3:account_'+victim.getDynamicProperty('warland:player_id');
    const account=JSON.parse(world.getDynamicProperty(key));
    account.maximumHealth=2;world.setDynamicProperty(key,JSON.stringify(account));
    victim.triggerEvent('warland3:health_2');
    await wait(2);
   }
   const hp=accountHP();
   if(nth===1)victim.setDynamicProperty('warland:insurance_used',true);
   victim.getComponent('health').setCurrentValue(0);await wait(4);
   check('public heart and personal recovery '+nth,deaths===nth&&world.getDynamicProperty(HEART_OVERLAY)===true&&!!victim.getDynamicProperty(HEART_STATE),{deaths});
   const loss=hp-accountHP(),label=heartDebug().active?.caption;
   check('caption matches ledger '+nth,loss===[0,2,1][nth-1]&&label===victim.name+(loss===2?' perdió un corazón':loss===1?' perdió medio corazón':' ha muerto'),{hp,loss,label});
   if(victim.getComponent('health').currentValue<=0)victim.respawn();
  };
  for(const p of viewers){
   p.setDynamicProperty(journey,'film');p.setDynamicProperty('warland:past_bridge_seen_v1',true);
  }
  const started=await Promise.all(viewers.map(p=>startPastFilm(p,true)));
  await until(()=>viewers.every(p=>pastDebug(p).film?.playing),'both introductions did not start',300);
  check('two introductions playing',started.every(Boolean)&&viewers.every(p=>pastDebug(p).film.intro),started);
  const start=pastDebug(a).film.elapsed;
  await die(1);
  await wait(24);
  check('private insurance receipt waits through heart',JSON.parse(victim.getDynamicProperty(noticeKey)??'{}').insurance==='Seguro consumido.');
  for(const p of viewers){
   const shot=pastDebug(p).film;
   check('camera stays on '+p.name,shot?.playing&&shot.elapsed>start&&p.getGameMode()===GameMode.Spectator&&controls(p,false)&&p.hasTag(PAST.filmTag)&&!p.getDynamicProperty(HEART_STATE),position(p));
  }
  await until(()=>!victim.getDynamicProperty(HEART_STATE),'death recovery',180);
  await wait(3);
  check('private receipt released after recovery',!victim.getDynamicProperty(noticeKey));
  check('other player recovered independently',!world.getDynamicProperty(HEART_OVERLAY)&&controls(victim,true)&&victim.dimension.id===d.id,position(victim));
  await until(()=>pastDebug(a).film?.elapsed>PAST_INTRO.duration-1.6,'no final shot');
  await die(2);
  await until(()=>viewers.every(p=>!pastDebug(p).film),'camera still active after ending',95);
  check('end frame overlapped second heart',world.getDynamicProperty(HEART_OVERLAY)===true);
  for(const p of viewers){
   check('arrival at the cave '+p.name,inCave(p)&&p.getGameMode()===GameMode.Adventure&&controls(p,true)&&!p.getDynamicProperty(PAST.filmKey)&&!p.hasTag(PAST.filmTag),position(p));
   check('guide and bridge rearmed '+p.name,p.getDynamicProperty(journey)==='guide'&&p.getDynamicProperty('warland:past_bridge_seen_v1')!==true,position(p));
  }
  await until(()=>!victim.getDynamicProperty(HEART_STATE),'second death recovery',180);
  check('guide visible after overlay',viewers.every(p=>typeof pastDebug(p).lightHintAt==='number'&&inCave(p)));
  check('separate flight starts',startPastArrival(a));
  await wait(48);await die(3);await wait(26);
  check('half heart receipt in queue',(JSON.parse(victim.getDynamicProperty(noticeKey)??'{}').health??'').includes('Has perdido medio corazón.'));
  check('unrelated death does not cancel the flight',pastArrivalDebug().some(x=>x.id===a.id&&x.emissions>0)&&controls(a,false),pastArrivalDebug());
  await until(()=>!pastArrivalActive(a),'flight stranded',335);
  check('last half preserved in game',accountHP()===1&&victim.getComponent('minecraft:health').effectiveMax===1&&!victim.getDynamicProperty(noticeKey),{actual:victim.getComponent('minecraft:health').effectiveMax,account:accountHP()});
  check('flight lands with both controls free',inCave(a)&&controls(a,true)&&!a.getDynamicProperty('warland:past_arrival_v1'),position(a));
  // Inject an error only in this disposable viewer's running film.
  a.setDynamicProperty(journey,'film');
  check('test replay for interrupted first entry',await startPastFilm(a,true));
  stopPastFilm(a,'error');
  check('failed camera releases',!pastDebug(a).film&&controls(a,true)&&!a.getDynamicProperty(PAST.filmKey));
  await until(()=>pastDebug(a).film?.playing,'first movie did not retry',390);
  check('only interrupted viewer restarted',controls(a,false)&&!pastDebug(b).film&&b.getDynamicProperty(journey)==='guide');
  const cave=a.dimension,spot={x:353,y:63,z:-742},block=cave.getBlock(spot),saved=block.permutation;
  try{
   // Only this disposable cave. Simulate the exact arrival cell becoming
   // occupied while the camera is away. Its neighbour is still dry.
   b.teleport({x:352.5,y:63,z:-743.5});
   block.setType('minecraft:stone');
   stopPastFilm(a,'error');
   check('never landed in the obstructed cell',Math.floor(a.location.x)!==353||Math.floor(a.location.z)!==-742,position(a));
   await until(()=>a.getDynamicProperty(journey)==='guide','lost second camera did not hand back control',108);
   await wait(60);
   check('two faults return to the path, never a third preload',inCave(a)&&controls(a,true)&&!pastDebug(a).film&&a.getGameMode()===GameMode.Adventure&&a.getDynamicProperty(journey)==='guide'&&!a.getDynamicProperty(PAST.filmKey),position(a));
   check('no bridge skip or changes to another visitor',!a.getDynamicProperty('warland:past_bridge_seen_v1')&&!a.getDynamicProperty('warland:first_film_failures_v1')&&!pastDebug(b).film&&b.getDynamicProperty(journey)==='guide'&&cave.getBlock(spot).typeId==='minecraft:stone');
  }finally{cave.getBlock(spot).setPermutation(saved)}
  a.setDynamicProperty(journey,'film');
  check('separate voluntary stop starts',await startPastFilm(a,true));
  stopPastFilm(a);await wait(60);
  check('explicit stop remains stopped',!pastDebug(a).film&&controls(a,true)&&!a.getDynamicProperty(PAST.filmKey));
  // An obstructed old entrance must not capture the manual rescue or
  // outside-bounds correction. Restore the exact original block afterwards.
  const entry={x:250,y:64,z:-783},oldEntry=cave.getBlock(entry).permutation;
  try{
   cave.getBlock(entry).setType('minecraft:stone');
   check('manual rescue rejects a blocked fountain',unstuckPast(b)&&inCave(b)&&controls(b,true),position(b));
   b.teleport({x:352.5,y:205,z:-742.5});
   await until(()=>b.location.y<180,'outside bounds did not recover',48);
   check('out of bounds goes to verified ground',inCave(b)&&b.getDynamicProperty(journey)==='guide'&&cave.getBlock(entry).typeId==='minecraft:stone',position(b));
  }finally{cave.getBlock(entry).setPermutation(oldEntry)}
  // Force two real deaths in consecutive lives. The second happens one
  // tick after the first playerSpawn, before the spectator handoff.
  const hpKey='warland3:account_'+victim.getDynamicProperty('warland:player_id');
  world.setDynamicProperty(hpKey,JSON.stringify({...JSON.parse(world.getDynamicProperty(hpKey)),maximumHealth:3}));
  victim.triggerEvent('warland3:health_3');
  await wait(5);
  const modeBefore=victim.getGameMode();
  let spawnTick,secondTick,failed;
  const witness=world.afterEvents.playerSpawn.subscribe(({player,initialSpawn})=>{
   if(initialSpawn||player.id!==victim.id||spawnTick!==undefined)return;
   spawnTick=system.currentTick;
   system.runTimeout(()=>{
    try{secondTick=system.currentTick;victim.getComponent('minecraft:health').setCurrentValue(0)}
    catch(e){failed=String(e)}
   },1);
  });
  try{
   victim.getComponent('minecraft:health').setCurrentValue(0);
   for(let i=0;i<40&&deaths<5;i++){
    await wait(1);
    if(deaths===4&&spawnTick===undefined&&victim.getComponent('health').currentValue<=0)victim.respawn();
   }
   check('second death in respawn gap',deaths===5&&secondTick-spawnTick===1,{deaths,spawnTick,secondTick,failed});
   if(victim.getComponent('health').currentValue<=0)victim.respawn();
   await wait(5);
   const early=heartDebug(),saved=JSON.parse(victim.getDynamicProperty(noticeKey)??'{}');
   check('first caption not replaced',early.queued===1&&early.active?.caption===victim.name+' perdió un corazón',early);
   check('two personal outcomes preserved',accountHP()===1&&saved.earlier?.length===1&&saved.earlier[0].includes('Has perdido un corazón.')&&saved.health.includes('Ya estabas en el mínimo.'),{saved,hp:accountHP()});
   await until(()=>heartDebug().active?.caption===victim.name+' ha muerto','second announcement missing',80);
   check('second caption belongs to the next life',heartDebug().queued===0&&deaths===5,heartDebug());
   await until(()=>!victim.getDynamicProperty(HEART_STATE),'rapid respawn stranded',150);
   await wait(5);
   check('player back in control once',!victim.hasTag('warland_heart_spectator')&&!victim.getDynamicProperty(noticeKey)&&controls(victim,true)&&victim.getGameMode()===modeBefore&&victim.getComponent('health').effectiveMax===1&&heartDebug().jobs===0,{deaths,debug:heartDebug(),mode:victim.getGameMode()});
  }finally{world.afterEvents.playerSpawn.unsubscribe(witness)}
  const record=location=>JSON.stringify({dimension:d.id,rotation:{x:0,y:0},mode:GameMode.Survival,location});
  const flag='warland:journey_paused_v1',bridge='warland:past_bridge_seen_v1';
  const blocked=record({x:604.5,y:201,z:401.5});
  b.setDynamicProperty(PAST.returnKey,blocked);b.setDynamicProperty(bridge,true);
  check('blocked manual origin preserves the return point',!(await exitPast(b))&&b.dimension.id===PAST.dimension&&b.getDynamicProperty(PAST.returnKey)===blocked,position(b));
  let unloaded=false;
  try{unloaded=!d.getBlock(remote)}catch{unloaded=true}
  check('far origin column starts unloaded',unloaded,{remote});
  a.setDynamicProperty(PAST.returnKey,record(remote));b.setDynamicProperty(PAST.returnKey,record(remote2));
  const auto=recoverFirstOrigin(a),manual=exitPast(b);
  const keys=[0,1,2].map(i=>'warland:past_origin_area_'+i),held=()=>keys.filter(k=>world.getDynamicProperty(k)===d.id);
  check('one shared temporary area for players in the same column',held().length===1,{held:held(),a:position(a),b:position(b)});
  const [returnedA,returnedB]=await Promise.all([auto,manual]);
  check('separate verified landings in the same remote column',returnedA&&returnedB&&a.dimension.id===d.id&&b.dimension.id===d.id&&Math.abs(a.location.x-remote.x)<.6&&Math.abs(b.location.x-remote2.x)<.6,{returnedA,returnedB,a:position(a),b:position(b)});
  check('origin area released when the second visitor returns',!held().length,held());
  await wait(60);
  check('manual pause does not replay the bridge or restart the introduction',a.getDynamicProperty(flag)===true&&b.getDynamicProperty(flag)===true&&a.getDynamicProperty(journey)==='film'&&b.getDynamicProperty(journey)==='guide'&&b.getDynamicProperty(bridge)===true&&viewers.every(p=>p.dimension.id===d.id&&!p.getDynamicProperty(PAST.returnKey)&&controls(p,true)),viewers.map(position));
  // The disposable walker continues from the cave with the bridge seen.
  // Exercise the real transfer handler directly, independently of gate geometry.
  b.setDynamicProperty(flag,undefined);
  check('re-enter with preserved checkpoint',await enterPast(b,false,true)&&b.getDynamicProperty(bridge)===true&&inCave(b),position(b));
  await wait(30);
  const moved=await exitPast(b,true);
  check('lobby handoff only closes its own journey',moved&&b.dimension.id===d.id&&b.getDynamicProperty(journey)==='complete'&&!b.getDynamicProperty(PAST.returnKey)&&b.hasTag('warland_lobby_cinematic')&&controls(b,false)&&a.getDynamicProperty(flag)&&a.getDynamicProperty(journey)==='film',viewers.map(position));
  await until(()=>!b.hasTag('warland_lobby_cinematic'),'arrival did not release the walker',620);
  check('lobby landing restores survival and both controls',controls(b,true)&&!b.getDynamicProperty('warland:lobby_cinematic_v1')&&b.getGameMode()===GameMode.Survival&&b.dimension.id===d.id&&Math.hypot(b.location.x-1240.5,b.location.z+1367.5)<2,position(b));
  console.warn('[MENU_RESULT] '+JSON.stringify({passed:true,checks,visualVerified:false}));
 }catch(e){console.warn('[MENU_RESULT] '+JSON.stringify({passed:false,error:String(e),stack:e.stack,checks}));}
 finally{
  if(sub)world.afterEvents.entityDie.unsubscribe(sub);
  for(const p of party)try{if(p.isValid)p.disconnect()}catch{}
  try{d.runCommand('tickingarea remove wl_film_death')}catch{}
 }
},120);
