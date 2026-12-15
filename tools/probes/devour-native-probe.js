// Standalone instrument for a brand new, disposable Bedrock test world only.
// No command or fixture is imported by the shipped addon.
import {world,system,GameMode,InputPermissionCategory} from '@minecraft/server';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {startCapture,captureSnapshot} from './components/warland_dark_bp/devour.js';
const wait=n=>new Promise(resolve=>system.runTimeout(resolve,n));
const checks=[];
function check(name,ok,detail){
 checks.push({name,passed:!!ok,detail});
 console.warn('[MENU_STEP] '+name+' '+!!ok);
 if(!ok)throw Error(name+' '+JSON.stringify(detail));
}
system.runTimeout(async()=>{
 const d=world.getDimension('overworld'),key='warland:devour_recovery',actors=[];
 const pos=(x,z=400)=>({x:x+.5,y:202,z:z+.5}),cap=()=>captureSnapshot().victims.length;
 let p,resolve,die,waiting=false,started=0,deathCount=0;
 try{
  if(d.getPlayers().length)throw Error('Disposable empty lab required');
  d.runCommand('tickingarea add circle 600 202 400 1 wl_dv_test true');await wait(50);
  d.runCommand('fill 591 201 391 609 201 409 stone');
  d.runCommand('fill 591 202 391 609 213 409 air');
  p=spawnSimulatedPlayer({dimension:d,...pos(600)},'PruebaCaptura',GameMode.Creative);
  p.setDynamicProperty('warland:welcome_hud_107',true);
  p.setDynamicProperty('warland:first_journey_v1','complete');
  p.setDynamicProperty('warland:lobby_arrived_v1',true);
  await wait(32);
  p.teleport(pos(600),{dimension:d});p.setSpawnPoint({dimension:d,...pos(607)});
  const actor=()=>{const a=d.spawnEntity('warland:shadow_boss_prototype',pos(596));actors.push(a);return a;};
  const perm=k=>p.inputPermissions.isPermissionCategoryEnabled(InputPermissionCategory[k]);
  const controls=()=>[perm('Movement'),perm('Camera')],before=controls();
  const restored=()=>controls().every((v,i)=>v===before[i]);
  check('test viewer starts in full control',before.every(Boolean),before);
  let a=actor();
  check('hold starts on both sides',await startCapture(a,p,()=>false)&&cap()===1,captureSnapshot());
  await wait(6);
  check('hold temporarily locks inputs',!perm('Movement')&&!perm('Camera')&&!!p.getDynamicProperty(key),controls());
  a.remove();await wait(4);
  check('rescue restores player and consumes recovery token',cap()===0&&restored()&&!p.getDynamicProperty(key)&&Math.abs(p.location.x-pos(600).x)<1,p.location);
  const nether=world.getDimension('nether');
  nether.runCommand('tickingarea add circle 600 99 400 1 wl_dv_nether true');
  await wait(35);
  nether.runCommand('fill 598 99 398 602 99 402 stone');
  nether.runCommand('fill 598 100 398 602 105 402 air');
  a=actor();
  check('a capture starts before another transfer',await startCapture(a,p,()=>false));
  await wait(3);
  p.teleport({x:600.5,y:100,z:400.5},{dimension:nether});
  await wait(10);
  check('another dimension keeps the new destination',p.dimension.id===nether.id&&restored()&&!p.getDynamicProperty(key)&&cap()===0,{at:p.location,dimension:p.dimension.id,controls:controls()});
  if(a.isValid)a.remove();
  p.teleport(pos(600),{dimension:d});
  await wait(16);
  a=actor();
  let pending;
  const travel=(_victim,_point,valid)=>{started++;pending=valid;waiting=true;return new Promise(r=>resolve=r);};
  check('second hold starts',await startCapture(a,p,travel));
  for(let i=0;i<110&&!waiting;i+=2)await wait(2);
  check('awaiting destination after swallow',waiting&&started===1&&pending(),{started,snapshot:captureSnapshot()});
  a.remove();await wait(3);
  check('late destination refused after rescue',!pending()&&cap()===0&&restored(),captureSnapshot());
  p.setGameMode(GameMode.Survival);
  await wait(3);
  a=actor();
  check('new hold owns the viewer',await startCapture(a,p,travel)&&cap()===1);
  resolve(false);resolve=undefined;await wait(3);
  check('stale callback cannot release the new hold',!pending()&&cap()===1&&!perm('Movement')&&!!p.getDynamicProperty(key),captureSnapshot());
  die=world.afterEvents.entityDie.subscribe(e=>{if(e.deadEntity.id===p.id)deathCount++;});
  p.getComponent('minecraft:health').setCurrentValue(0);
  await wait(6);
  check('engine delivered a real death',deathCount===1,{deathCount});
  check('death ends the hold promptly',cap()===0&&captureSnapshot().attackers.length===0,captureSnapshot());
  if(a.isValid)a.remove();
  // SimulatedPlayer has no client to acknowledge the death screen.
  if(p.getComponent('health').currentValue<=0)p.respawn();
  await wait(150);
  check('native respawn completes',p.getComponent('health').currentValue>0,{health:p.getComponent('health').currentValue,mode:p.getGameMode(),position:p.location});
  check('old capture never reenters the destination',started===1&&cap()===0&&p.dimension.id===d.id,{started,dimension:p.dimension.id});
  check('respawn releases capture input and recovery',restored()&&!p.getDynamicProperty(key),{controls:controls(),record:!!p.getDynamicProperty(key)});
  check('native respawn point retained',Math.abs(p.location.x-pos(607).x)<2&&Math.abs(p.location.z-pos(607).z)<2,p.location);
  console.warn('[MENU_RESULT] '+JSON.stringify({passed:true,checks,visualVerified:false}));
 }catch(e){console.warn('[MENU_RESULT] '+JSON.stringify({passed:false,error:String(e),stack:e.stack,checks}));}
 finally{
  if(resolve)resolve(false);
  if(die)world.afterEvents.entityDie.unsubscribe(die);
  for(const a of actors)try{if(a.isValid)a.remove()}catch{}
  try{if(p?.isValid)p.disconnect()}catch{}
  try{world.getDimension('nether').runCommand('tickingarea remove wl_dv_nether')}catch{}
  try{d.runCommand('tickingarea remove wl_dv_test')}catch{}
 }
},120);
