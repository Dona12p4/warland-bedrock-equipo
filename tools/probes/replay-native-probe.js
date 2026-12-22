// WARLAND_REPLAY_PROBE=1 --menu-probe. Only a disposable closed copy.
import {world,system,GameMode,ItemStack,InputPermissionCategory} from '@minecraft/server';
import {ActionFormData} from '@minecraft/server-ui';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {performAction} from './components/warland_bp/actions.js';
import {FIRST_JOURNEY,restartFirstJourney} from './components/warland_bp/first-journey.js';
import {pastDebug,pastMusicDebug} from './components/warland_bp/past.js';
import {PAST} from './components/warland_bp/past-policy.js';
import {BRIDGE} from './components/warland_bp/past-encounter.js';
import {operator} from './components/warland_bp/operators.js';
import {umbralMusic} from './components/warland_dark_bp/umbral-music.js';
const players=[],checks=[],trace=[];
const wait=n=>new Promise(resolve=>system.runTimeout(resolve,n));
const check=(name,ok,detail)=>{checks.push({name,passed:!!ok,detail});if(!ok)throw Error(name);};
async function until(predicate,ticks){
 for(let n=0;n<ticks;n+=4){if(predicate())return;await wait(4)}
 throw Error('Timeout '+predicate);
}
const state=p=>umbralMusic.debug(p.id),sound=p=>state(p).soundId;
system.runTimeout(async()=>{
 const d=world.getDimension('overworld'),end=world.getDimension('the_end');
 const ap=ActionFormData.prototype,{button,show}=ap,buttons=new WeakMap();
 let answers=[],restoreLens;
 try{
  d.runCommand('tickingarea add circle 10008 151 10008 2 wl_replay true');
  end.runCommand('tickingarea add circle 8 53 8 2 wl_audio true');
  await wait(50);
  d.runCommand('fill 10000 150 10000 10015 150 10015 stone');
  d.runCommand('fill 10000 151 10000 10015 156 10015 air');
  for(const [i,name] of ['ReplayOwner','ReplayGuest'].entries()){
   const p=spawnSimulatedPlayer({dimension:d,x:10004.5+i*3,y:151,z:10008.5},name,GameMode.Survival);
   players.push(p);
   p.setDynamicProperty('warland:welcome_hud_107',true);p.setDynamicProperty(FIRST_JOURNEY,'complete');
   p.setDynamicProperty('warland:lobby_arrived_v1',true);
   p.setDynamicProperty(BRIDGE.key,true);
  }
  await wait(40);
  const [a,b]=players;
  world.setDynamicProperty('warland:operator_'+a.id,a.name);
  const inv=p=>p.getComponent('minecraft:inventory').container;
  inv(b).setItem(21,new ItemStack('minecraft:emerald',7));
  check('only host has WARLAND access',operator(a)&&!operator(b));
  let denied=false;
  try{await restartFirstJourney(b,a.id,a.name)}catch(e){denied=String(e).includes('administradores')}
  check('guest cannot force an intro',denied&&a.getDynamicProperty(FIRST_JOURNEY)==='complete');
  ap.button=function(...args){if(!buttons.has(this))buttons.set(this,[]);buttons.get(this).push(args[0]);return button.apply(this,args)};
  ap.show=async function(p){
   const pick=answers.shift(),names=buttons.get(this)||[],i=names.indexOf(pick);
   trace.push([p.name,pick,i,i<0?names:undefined]);
   return i<0?{canceled:true}:{canceled:false,selection:i};
  };
  for(const p of players)p.teleport({x:8.5,y:53,z:8.5},{dimension:end});
  await wait(16);
  check('both wait during dimension loading',players.every(p=>p.dimension.id===end.id&&state(p).pending&&!sound(p)),players.map(state));
  await until(()=>players.every(p=>sound(p)),460);
  const initial=sound(a),other=sound(b);
  check('two native ambient handles',typeof initial==='string'&&typeof other==='string'&&initial!==other,players.map(state));
  await wait(35);
  check('stable playback through polling',sound(a)===initial&&sound(b)===other);
  answers=['Reanudar música'];
  b.runCommand('warland:umbral');
  await wait(16);
  check('nonadmin can restart own stream from menu',!answers.length&&sound(b)&&sound(b)!==other&&sound(a)===initial,trace.slice());
  b.teleport({x:10007.5,y:151,z:10008.5},{dimension:d});
  await wait(12);
  check('exit only stops guest',sound(a)===initial&&!sound(b)&&!state(b).pending);
  b.teleport({x:8.5,y:53,z:8.5},{dimension:end});
  await until(()=>sound(b),320);
  check('guest can join while host listens',sound(a)===initial&&sound(b)!==other);
  const route=['Administración','Dimensiones','El Pasado y llegadas','Reiniciar ciclo',b.name];
  answers=[...route,'Cancelar'];
  performAction('menu',a);await wait(22);
  check('cancel keeps both in Umbral',!answers.length&&!pastDebug().film&&b.getDynamicProperty(FIRST_JOURNEY)==='complete'&&sound(b),trace.slice());
  // Observe calls on the real camera API in this disposable copy. One
  // visitor in the film, the other remains in the Umbral throughout.
  const lens=Object.getPrototypeOf(b.camera),set=lens.setCamera,clear=lens.clear,events=[];
  lens.setCamera=function(...args){const r=set.apply(this,args);events.push([args[0],system.currentTick]);return r};
  lens.clear=function(...args){const r=clear.apply(this,args);events.push(['clear',system.currentTick]);return r};
  restoreLens=()=>Object.assign(lens,{setCamera:set,clear});
  answers=[...route,'Confirmar'];
  performAction('menu',a);
  await until(()=>pastDebug().film?.playing||trace.some(t=>t[2]===-1),600);
  const f=pastDebug().film;
  check('menu selected one guest from start',!answers.length&&f?.playing&&f.intro&&f.elapsed<1&&f.viewers.length===1&&f.viewers[0]===b.name,{f,trace});
  check('guest switches soundtrack',b.dimension.id===PAST.dimension&&b.getDynamicProperty(FIRST_JOURNEY)==='film'&&!sound(b)&&!!pastMusicDebug(b)?.soundId);
  check('admin still playing undisturbed',a.dimension.id===end.id&&sound(a)===initial&&a.getDynamicProperty(FIRST_JOURNEY)==='complete');
  let busy=false;
  try{await restartFirstJourney(a,a.id,a.name)}catch(e){busy=String(e).includes('en curso')}
  check('active intro cannot be overwritten',busy&&a.getDynamicProperty(FIRST_JOURNEY)==='complete');
  b.runCommand('warland:camara');await wait(5);
  check('personal recovery cannot interrupt film',pastDebug().film?.playing&&!events.some(([e])=>e==='clear'));
  await until(()=>!pastDebug().film,1200);
  const eye=events.findIndex(([e])=>e==='minecraft:first_person');
  check('hand back to physical eyes before release',eye>0&&events[eye-1][0]==='warland:past_film'&&events.at(-1)[0]==='clear',events.slice(-4));
  const turned={x:9,y:39};
  b.setRotation(turned);
  await wait(43);
  const ends=events.slice(eye+1);
  check('no fixed shots after reveal, with delayed clears',ends.length===4&&ends.every(([e])=>e==='clear'),ends);
  check('turn persists across late releases',Math.abs(b.getRotation().y-turned.y)<2,b.getRotation());
  const at={...b.location},before=events.length;
  b.camera.setCamera('minecraft:free',{location:{...at,y:at.y+3},facingLocation:at});
  b.runCommand('warland:camara');await wait(6);
  check('nonoperator can release a stale camera without moving',events.length>=before+2&&events.at(-1)[0]==='clear'&&Math.hypot(b.location.x-at.x,b.location.z-at.z)<.1,events.slice(before));
  check('full intro to light and bridge',b.getDynamicProperty(FIRST_JOURNEY)==='guide'&&!b.getDynamicProperty(BRIDGE.key)&&a.getDynamicProperty(BRIDGE.key)===true);
  check('control restored',!b.hasTag(PAST.filmTag)&&b.inputPermissions.isPermissionCategoryEnabled(InputPermissionCategory.Camera)&&b.inputPermissions.isPermissionCategoryEnabled(InputPermissionCategory.Movement));
  check('guest items and access intact',!operator(b)&&inv(b).getItem(21)?.typeId==='minecraft:emerald'&&inv(b).getItem(21)?.amount===7);
  check('single uninterrupted host handle',sound(a)===initial);
  a.teleport({x:10004.5,y:151,z:10008.5},{dimension:d});
  await wait(12);
  check('no ambient stream left',players.every(p=>!sound(p)&&!state(p).pending));
  console.warn('[MENU_RESULT] '+JSON.stringify({passed:true,checks,visualVerified:false,audibleOnDeviceVerified:false}));
 }catch(e){console.warn('[MENU_RESULT] '+JSON.stringify({passed:false,error:String(e),stack:e.stack,checks,trace,players:players.filter(p=>p.isValid).map(p=>[p.name,p.dimension.id,p.location,state(p)])}));}
 finally{
  restoreLens?.();Object.assign(ap,{button,show});
  for(const p of players)try{p.disconnect()}catch{}
  try{d.runCommand('tickingarea remove wl_replay')}catch{}
  try{end.runCommand('tickingarea remove wl_audio')}catch{}
 }
},120);
