// Disposable BDS, WARLAND_WELCOME_PROBE=1 --menu-probe --closed-world <prepared Past>.
import {world,system,GameMode,InputPermissionCategory,ItemStack} from '@minecraft/server';
import {ActionFormData,FormCancelationReason} from '@minecraft/server-ui';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {performAction} from './components/warland_bp/actions.js';
import {previewNotice} from './components/warland_bp/journey-notice.js';
import {FIRST_JOURNEY,requestFirstJourney,loadingDebug,WELCOME_ROUND} from './components/warland_bp/first-journey.js';
import {pastDebug,pastMusicDebug} from './components/warland_bp/past.js';
import {PAST} from './components/warland_bp/past-policy.js';
import {lobbyConfig} from './components/warland_lobby_bp/lobby-config.js';

const checks=[],trace=[],players=[],forms=new WeakMap();
const check=(name,ok,detail)=>{checks.push({name,passed:!!ok,detail});if(!ok)throw Error(name)};
const wait=t=>new Promise(resolve=>system.runTimeout(resolve,t));
async function until(fn,limit=450){
 for(let t=0;t<limit;t+=4){if(fn())return;await wait(4)}
 throw Error('Timeout '+String(fn));
}
system.runTimeout(async()=>{
 const ap=ActionFormData.prototype,{title,body,button,show}=ap;
 const d=world.getDimension('overworld'),spawn=lobbyConfig.spawn;
 const key='warland:beta_fresh_start_v1',previous=world.getDynamicProperty(key);
 let release,preview=false,previewed=false,adminKey;
 const steps=['Administración','Ver aviso inicial'];
 try{
  world.setDynamicProperty(key,true);
  d.runCommand('tickingarea add circle '+spawn.x+' '+spawn.y+' '+spawn.z+' 2 welcome_local true');
  await wait(45);
  ap.title=function(text){forms.set(this,{text,options:[]});return title.call(this,text)};
  ap.body=function(text){
   const info=forms.get(this);
   if(info?.text==='WARLAND · Antes de empezar')info.review=String(text).startsWith('Revisa tus ajustes.');
   return body.call(this,text);
  };
  ap.button=function(...args){forms.get(this)?.options.push(args[0]);return button.apply(this,args)};
  ap.show=async function(p){
   const data=forms.get(this);
   if(preview){
    if(data?.text==='WARLAND · Antes de empezar'){
     previewed=!data.review&&steps.length===0&&data.options.join('|')==='Empezar|Ajustar primero';
     await wait(20);return {canceled:false,selection:0};
    }
    const index=data?.options.findIndex(text=>text.endsWith(steps[0]))??-1;
    if(index<0)return {canceled:true};
    steps.shift();return {canceled:false,selection:index};
   }
   if(data?.text!=='WARLAND · Antes de empezar')return {canceled:true};
   trace.push({player:p.name,tick:system.currentTick,...data});
   if(trace.length===1)return {canceled:true,cancelationReason:FormCancelationReason.UserBusy};
   if(trace.length===2){
    // Let the real soundtrack and input lock run for the entire 15 s UI.
    await wait(310);
    return {canceled:false,selection:1};
   }
   return new Promise(done=>{release=()=>done({canceled:false,selection:0})});
  };
  const create=name=>{const p=spawnSimulatedPlayer({dimension:d,...spawn},name,GameMode.Survival);players.push(p);return p};
  const q=create('WlReadyGuest');
  q.setDynamicProperty(WELCOME_ROUND,true);
  q.setDynamicProperty(FIRST_JOURNEY,'complete');
  q.setDynamicProperty('warland:lobby_arrived_v1',true);
  const p=create('WlReturningGuest');
  p.setDynamicProperty(FIRST_JOURNEY,'complete');
  p.setDynamicProperty('warland:lobby_arrived_v1',true);
  p.setDynamicProperty('warland:notice_fixture',123);
  const inv=p.getComponent('inventory').container;
  inv.setItem(21,new ItemStack('minecraft:emerald',7));
  await until(()=>trace.length>=1);
  check('old account rearmed on its first login',p.getDynamicProperty(WELCOME_ROUND)===true&&p.getDynamicProperty(FIRST_JOURNEY)===undefined&&p.getDynamicProperty('warland:notice_fixture')===123);
  check('first prompt in a dark cell',p.dimension.id==='warland:el_pasado'&&!pastDebug(p).film&&!pastMusicDebug(p));
  const stream=loadingDebug(p);
  check('spectator already in the Past at the notice',p.getGameMode()===GameMode.Spectator&&p.dimension.id===PAST.dimension);
  check('busy loading screen cannot consume first play',stream?.phase==='notice'&&stream.attempts===0&&!stream.soundId&&!loadingDebug(q),stream);
  check('room stable before the first request',trace[0].tick>=stream.settleTick,stream);
  const cell=p.location;
  for(const [x,y,z]of [[3,1,0],[-3,1,0],[0,1,3],[0,1,-3],[0,5,0],[0,-1,0]])
   check('opaque wall '+x+','+y+','+z,p.dimension.getBlock({x:cell.x+x,y:Math.floor(cell.y)+y,z:cell.z+z})?.typeId==='minecraft:black_concrete');
  check('start and settings are the only buttons',trace[0].options.join('|')==='Empezar|Ajustar primero');
  check('active request deduplicated',requestFirstJourney(p)===true);
  await until(()=>trace.length===2);
  check('busy client gets time to finish loading',trace[1].tick-trace[0].tick>=40);
  await wait(100);
  const audible=loadingDebug(p);
  check('one private stream on adjustment',audible?.phase==='notice'&&typeof audible.soundId==='string'&&audible.attempts===1&&!loadingDebug(q),audible);
  check('settings leave the movie paused',trace.length===2&&p.getDynamicProperty(FIRST_JOURNEY)===undefined&&!pastDebug(p).film);
  check('camera free for settings but spectator cannot fly out',!p.inputPermissions.isPermissionCategoryEnabled(InputPermissionCategory.Movement)&&p.inputPermissions.isPermissionCategoryEnabled(InputPermissionCategory.Camera));
  await wait(212);
  check('one loading handle during all fifteen seconds',loadingDebug(p)?.soundId===audible.soundId&&!pastDebug(p).film&&!loadingDebug(q));
  await until(()=>!!release);
  check('animation on first view, direct review after settings',trace[0].review===false&&trace[1].review===false&&trace[2].review===true);
  check('settings clock starts after the animated reading',trace[2].tick-trace[1].tick>=470);
  check('personal notice returns after grace period',trace[2].tick-trace[1].tick>=160&&trace.every(e=>e.player===p.name));
  await wait(46);
  check('no timeout while reading',trace.length===3&&!pastDebug(p).film&&!pastMusicDebug(p));
  check('no restarted music on busy or adjust',loadingDebug(p)?.soundId===audible.soundId);
  const pd=world.getDimension(PAST.dimension);
  let columns=0;
  for(let z=-864;z<=-721;z+=16)for(let x=208;x<=383;x+=16)if(pd.getBlock({x:x+8,y:320,z:z+8}))columns++;
  check('all 99 Past columns ready underneath notice',columns===99,columns);
  const pressed=system.currentTick,at=Date.now();
  release();
  await wait(3);
  const fade=loadingDebug(p);
  check('four second fade on original private track',fade?.phase==='fading'&&fade.soundId===audible.soundId&&fade.endTick>=pressed+80,fade);
  const route=[];
  let covered=0,clientTour=false,everLobby=false,early=false,miss=false;
  for(let i=0;i<450&&!pastDebug(p).film?.playing;i+=2){
   const now=loadingDebug(p);
   everLobby||=p.dimension.id!==PAST.dimension;
   early||=!!pastMusicDebug(p);
   miss||=p.getGameMode()!==GameMode.Spectator||!now||system.currentTick-now.lastCover>12;
   if(Math.abs(p.location.x-300)<100&&p.location.z<0)clientTour=true;
   if(clientTour)route.push({...p.location,yaw:p.getRotation().y});
   covered++;
   await wait(2);
  }
  const atGate=v=>v.x<232&&v.z< -777&&v.y>300;
  const passed=route.filter(v=>v.x<267&&v.x>229&&v.z> -785&&v.z< -779);
  const pond=route.filter(v=>Math.abs(v.x-259.5)<.2&&v.z< -830);
  const distinct=new Set(route.map(v=>Math.floor(v.x)+','+Math.floor(v.z))).size;
  check('spectator passes gate, fountain, pond, skyline, ruin, cave, then gate',distinct>=17&&passed.length>=7&&route.some(v=>v.z< -793&&v.x>267)&&pond.length>=3&&route.some(v=>v.x>350&&v.y>340)&&route.some(v=>v.x>350&&v.y<110&&v.y>80)&&route.some(v=>v.y<67)&&atGate(route.at(-1)),{distinct,route});
  check('private black cover until both clocks ready',covered>30&&!miss&&!early&&!everLobby&&clientTour,{covered,miss,early,everLobby,clientTour});
  check('intro after native fade only',system.currentTick-pressed>=80&&Date.now()-at>=4000&&pastDebug(p).film?.playing,{ticks:system.currentTick-pressed,ms:Date.now()-at});
  check('no loading handle or wait marker during film',!loadingDebug(p)&&p.getDynamicProperty('warland:first_journey_wait_v1')===undefined);
  await until(()=>pastDebug(p).film?.playing,900);
  const film=pastDebug(p).film;
  check('one cinematic only after confirmation',film.intro&&film.viewers.length===1&&film.viewers[0]===p.name&&p.dimension.id===PAST.dimension&&p.getDynamicProperty(FIRST_JOURNEY)==='film',film);
  check('cinema has a separate handle',!!pastMusicDebug(p)?.soundId&&pastMusicDebug(p).soundId!==audible.soundId);
  check('returning guest uninterrupted',q.dimension.id===d.id&&!pastDebug(q).film&&q.getDynamicProperty(FIRST_JOURNEY)==='complete');
  await until(()=>p.getDynamicProperty(FIRST_JOURNEY)==='guide'&&!pastDebug(p).film,1850);
  check('journey continues with the cave',p.getGameMode()===GameMode.Adventure&&p.dimension.id===PAST.dimension&&p.inputPermissions.isPermissionCategoryEnabled(InputPermissionCategory.Movement)&&p.inputPermissions.isPermissionCategoryEnabled(InputPermissionCategory.Camera));
  check('items preserved',p.getComponent('inventory').container.getItem(21)?.amount===7);
  check('walk resumes',requestFirstJourney(p));
  await wait(60);
  check('walk has no repeated setup',trace.length===3&&!pastDebug(p).film&&p.getDynamicProperty(FIRST_JOURNEY)==='guide');
  check('completed guest keeps progress on next login',!requestFirstJourney(q,true)&&q.getDynamicProperty(FIRST_JOURNEY)==='complete');
  let denied=false;
  try{await previewNotice(p)}catch(e){denied=String(e).includes('administradores')}
  check('ordinary player cannot preview',denied);
  preview=true;adminKey='warland:operator_'+q.id;
  world.setDynamicProperty(adminKey,q.name);
  const pos=q.location,mode=q.getGameMode();
  performAction('menu',q);
  await until(()=>previewed,120);await wait(32);
  check('admin opens the animated notice via the real journal',previewed);
  check('preview isolated from both stories',q.dimension.id===d.id&&Math.hypot(q.location.x-pos.x,q.location.z-pos.z)<1&&q.getGameMode()===mode&&
   q.getDynamicProperty(FIRST_JOURNEY)==='complete'&&!loadingDebug(q)&&!pastDebug(q).film&&!q.getDynamicProperty('warland:first_journey_wait_v1')&&p.getDynamicProperty(FIRST_JOURNEY)==='guide');
  console.warn('[MENU_RESULT] '+JSON.stringify({passed:true,checks,trace,simulatedForm:true,visualVerified:false}));
 }catch(e){console.warn('[MENU_RESULT] '+JSON.stringify({passed:false,error:String(e),stack:e.stack,trace,checks}));}
 finally{
  if(adminKey)world.setDynamicProperty(adminKey,undefined);
  ap.show=show;ap.title=title;ap.body=body;ap.button=button;
  for(const p of players)if(p.isValid)p.disconnect();
  world.setDynamicProperty(key,previous);
  try{d.runCommand('tickingarea remove welcome_local')}catch{}
 }
},25);
