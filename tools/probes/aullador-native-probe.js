// Disposable Bedrock lab. Live scream state machine, two independent players.
import {world,system,GameMode,EntityDamageCause} from '@minecraft/server';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {stateFor} from './components/warland_gargantaabierta_bp/main.js';
import {observe} from './components/warland_bp/global-goals.js';
import {regionPages} from './components/warland_bp/bitacora-guide.js';
import {journal} from './components/warland_bp/bitacora.js';
import {discoveryStatus,enqueueDiscovery} from './components/warland_bp/discovery-hud.js';
import {phaseSlot} from './components/warland_bp/hud-timing.js';
import {personalHudDebug} from './components/warland_bp/personal-hud.js';
import {trialSignals} from './components/warland_venue_bp/bedrock/TrialSignals.js';
import {firstDiscovery,observeColossus} from './components/warland_venue_bp/bedrock/ColossusObservation.js';
const wait=n=>new Promise(done=>system.runTimeout(done,n)),checks=[];
const check=(name,ok,detail)=>{checks.push({name,passed:!!ok,detail});console.warn('[MENU_STEP] '+name+' '+!!ok);if(!ok)throw Error(name+' '+JSON.stringify(detail))};
const at=(x,z=0)=>({x:x+.5,y:202,z:z+.5});
const mob='warland:garganta_abierta_prototype';
const health=p=>p.getComponent('minecraft:health');
const medals=p=>(p.getDynamicProperty('warland:discovery_medals_1')??'').split('|');
system.runTimeout(async()=>{
 const d=world.getDimension('the_end'),home=world.getDimension('overworld'),players=[],hits=[];
 try{
  home.runCommand('tickingarea add circle 200 92 200 1 entrant true');
  home.runCommand('difficulty normal');
  d.runCommand('tickingarea add -32 170 -32 63 216 32 cave_test true');await wait(40);
  for(const name of ['DanielGamerSC','VisitanteVoz']){
   const p=spawnSimulatedPlayer({dimension:home,x:200,y:92,z:200},name,GameMode.Creative);
   p.setDynamicProperty('warland:welcome_hud_107',true);
   p.setDynamicProperty('warland:first_journey_v1','complete');p.setDynamicProperty('warland:lobby_arrived_v1',true);
   // The End arena also earns its own biome medal. Isolate the creature notification sequence.
   p.setDynamicProperty('warland:discovery_medals_1',regionPages.map(a=>a[0]).join('|'));
   players.push(p);
  }
  const [p,q]=players;
  await wait(20);for(const a of players)a.teleport({x:8.5,y:53,z:8.5},{dimension:d});
  await wait(90);
  d.runCommand('fill -24 201 -16 50 201 16 stone');
  d.runCommand('fill -24 202 -16 50 213 16 air');
  const move=(a,x,z=0)=>a.teleport(at(x,z),{dimension:d,rotation:{x:0,y:0}});
  move(p,8);move(q,-23);await wait(26);
  check('deck loaded',d.getBlock({x:0,y:201,z:0}).isSolid&&Math.abs(p.location.y-202)<1,p.location);
  world.afterEvents.entityHurt.subscribe(({hurtEntity:v,damage,damageSource:src})=>{
   if(src.damagingEntity?.typeId===mob&&players.some(a=>a.id===v.id))hits.push([v.id===p.id?'target':'witness',damage,system.currentTick]);
  });
  for(const a of players){a.setGameMode(GameMode.Survival);health(a).resetToMaxValue()}
  const provoke=async()=>{
   const e=d.spawnEntity(mob,at(0));
   await wait(2);check('provocation',e.applyDamage(1,{damagingEntity:p,cause:EntityDamageCause.entityAttack}));
   await wait(6);const s=stateFor(e.id);
   check('opening locked',s?.phase==='alarm'&&s.target===p.id,s);
   return [e,s];
  };
  const [first,s]=await provoke();
  move(p,30);move(q,24,6);
  d.runCommand('fill 12 202 -6 12 209 6 stone');
  await wait(18);
  check('no damage before pulse',!hits.length&&s.target===p.id,[s,hits]);
  await wait(27);
  check('tracked behind wall beyond 14',s.lastScreamHits?.length===1&&s.lastScreamHits[0]===p.id&&hits.length===1&&hits[0][0]==='target'&&health(p).currentValue<20,{hits:[...hits],s,hp:health(p).currentValue});
  check('distant bystander safe',health(q).currentValue===20,health(q).currentValue);
  first.remove();d.runCommand('fill 12 202 -6 12 209 6 air');
  move(p,8);await wait(14);health(p).resetToMaxValue();
  const [other,lost]=await provoke();
  // Only the disposable arena. The Umbral generator can reseal its roof at
  // y=202 between deck setup and teleport. Inspect the cells, then clear
  // breathing room exactly as for initial setup before entering each chunk.
  const arenaMove=x=>{
   const cell=y=>d.getBlock({x,y,z:0});
   const before=[cell(202).typeId,cell(203).typeId];
   d.runCommand('fill '+(x-1)+' 201 -1 '+(x+1)+' 201 1 stone');
   d.runCommand('fill '+(x-1)+' 202 -1 '+(x+1)+' 206 1 air');
   check('dry deck with headroom '+x,cell(201).isSolid&&cell(202).isAir&&cell(203).isAir,before);
   move(p,x);
  };
  arenaMove(47);await wait(8);
  check('lock lost outside pursuit',!lost.target,lost);
  arenaMove(25);await wait(40);
  check('returning during pulse does not restore lock',lost.pulseDone&&!lost.lastScreamHits.length&&health(p).currentValue===20&&hits.length===1,{hits,lost,hp:health(p).currentValue,position:p.location});
  other.remove();move(p,7);move(q,6,5);await wait(10);
  const [third,near]=await provoke();await wait(46);
  check('one impact each inside radius',near.lastScreamHits.length===2&&hits.length===3&&new Set(near.lastScreamHits).size===2,{near,hits});
  third.remove();await wait(8);for(const a of players)health(a).resetToMaxValue();
  const read=(a,id)=>journal({teams:[],w3:{},records:new Map()},a,{id:a.id},{},'library/open/1/'+id,false,{});
  const a='warland:candil',b='warland:cascajo';
  observe(p,a);observe(p,a);observe(p,b);
  await wait(6);
  check('private badge queue',discoveryStatus(p.id)?.current===a&&discoveryStatus(p.id)?.waiting.join()===b&&!medals(q).includes(a),[discoveryStatus(p.id),discoveryStatus(q.id)]);
  check('personal guide opens early',read(p,a).title==='Candil'&&read(q,a).title!=='Candil',[read(p,a).title,read(q,a).title]);
  check('one record per encounter',p.getDynamicProperty('warland:wildlife_1').split('|').filter(x=>x===a).length===1&&medals(p).includes(a));
  const owl='warland_meteor:golden_owl';
  observe(q,owl);check('event does not unlock by generic sight alone',!discoveryStatus(q.id)&&!medals(q).includes(owl));
  q.setDynamicProperty('warland_venue:observed_golden_owl',true);firstDiscovery(q,'golden_owl');await wait(6);
  check('venue listener connected',discoveryStatus(q.id)?.current===owl&&medals(q).includes(owl),discoveryStatus(q.id));
  await wait(77);
  check('sequential badges',discoveryStatus(p.id)?.current===b&&medals(p).includes(b),discoveryStatus(p.id));
  await wait(82);observe(p,a);observe(q,owl);await wait(4);
  check('explicit close and no duplicates',!discoveryStatus(p.id)&&!discoveryStatus(q.id),[discoveryStatus(p.id),discoveryStatus(q.id)]);
  const watched=d.spawnEntity(mob,at(0));
  move(q,22,8);
  p.teleport(at(6),{dimension:d,facingLocation:{...at(0),y:203}});
  await wait(27);
  check('real sight ray only awards the observer',medals(p).includes(mob)&&!medals(q).includes(mob)&&discoveryStatus(p.id)?.current===mob,
   {p:medals(p),q:medals(q),status:discoveryStatus(p.id),aim:p.getViewDirection(),visible:p.getEntitiesFromViewDirection({maxDistance:36}).map(hit=>hit.entity.typeId)});
  // Exercise the real witness filter and dimension query. The existing
  // fixture is only an actor for the ray, not the entire gorilla encounter.
  const key='warland_venue:observed_gorilla';
  q.setGameMode(GameMode.Spectator);move(q,22,0);await wait(3);
  const eye=q.getHeadLocation(),aim={...eye,z:eye.z+4};
  const included=d.getPlayers({location:aim,maxDistance:40}).some(v=>v.id===q.id);
  observeColossus('gorilla',watched,aim,system.currentTick);
  check('spectator cannot unlock a special action',q.getGameMode()===GameMode.Spectator&&q.getDynamicProperty(key)!==true,{included,mode:q.getGameMode(),unlocked:q.getDynamicProperty(key)===true});
  q.setGameMode(GameMode.Survival);move(q,22,0);await wait(8);
  observeColossus('gorilla',watched,aim,system.currentTick);
  check('same view after leaving spectator unlocks the action',q.getDynamicProperty(key)===true,{look:q.getViewDirection(),eye:q.getHeadLocation(),aim});
  watched.remove();
  // Hold the same flag that covers the heart sequence. Leave death,
  // accounts, actual lives and recovery logic untouched in this fixture.
  await wait(8);
  const gorilla='warland_meteor:gorilla',firstCard=discoveryStatus(q.id);
  const previous=world.getDynamicProperty('warland:heart_overlay_v1');
  check('first gorilla notice on the eligible viewer',firstCard?.current===gorilla&&medals(q).includes(gorilla),firstCard);
  try{
   world.setDynamicProperty('warland:heart_overlay_v1',true);
   await wait(86);
   check('pending card preserved behind global heart',discoveryStatus(q.id)?.current===gorilla&&system.currentTick>firstCard.until,discoveryStatus(q.id));
  }finally{world.setDynamicProperty('warland:heart_overlay_v1',previous)}
  await wait(6);
  const resumed=discoveryStatus(q.id),left=resumed?.until-system.currentTick;
  check('only the unseen interval resumes after the overlay',resumed?.current===gorilla&&left>40&&left<76,{firstCard,resumed,left});
  await wait(83);
  check('once-only receipt and eventual close',medals(q).filter(id=>id===gorilla).length===1&&!discoveryStatus(q.id),discoveryStatus(q.id));
  // Call the real publisher from the unified entry without changing boss combat.
  const stamp=system.currentTick, sent=()=>personalHudDebug().find(v=>v.id===q.id)?.count??0;
  const oldCount=sent(),fake='warland:probe_fase';
  trialSignals({dimension:q.dimension,location:q.location},'golden_owl',[],'phase',{},stamp);
  check('wired native phase title claims exactly the requested window',phaseSlot(q.id,stamp),{stamp});
  enqueueDiscovery(q,fake,'Candil',true);
  await wait(22);
  const pending=discoveryStatus(q.id);
  check('no discovery or balance packet interrupts the boss',phaseSlot(q.id,system.currentTick)&&sent()===oldCount&&!pending?.current&&pending?.waiting.includes(fake),{pending,oldCount,count:sent()});
  await wait(20);
  check('the preview starts only after the phase',!phaseSlot(q.id,system.currentTick)&&discoveryStatus(q.id)?.current===fake&&discoveryStatus(q.id)?.until>=stamp+31+76,discoveryStatus(q.id));
  await wait(79);
  check('wallet republished and preview closed without any new medal',sent()>oldCount&&!discoveryStatus(q.id)&&!medals(q).includes(fake),{oldCount,count:sent(),medals:medals(q)});
  console.warn('[MENU_RESULT] '+JSON.stringify({passed:true,checks,visualVerified:false}));
 }catch(e){console.warn('[MENU_RESULT] '+JSON.stringify({passed:false,error:String(e),stack:e.stack,checks}));}
 finally{
  for(const p of players)try{p.disconnect()}catch{}
  for(const [dim,name] of [[d,'cave_test'],[home,'entrant']])try{dim.runCommand('tickingarea remove '+name)}catch{}
 }
},120);
