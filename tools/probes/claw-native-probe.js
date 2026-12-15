import {world,system,GameMode,ItemStack,InputPermissionCategory} from '@minecraft/server';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {interactMachine,hitMachine,closeSession,clawSession} from './components/warland_clawmachine_bp/index.js';
import {unwantedLobbyMob} from './components/warland_bp/lobby-protection.js';
import {configureSanctuary,sanctuaryConfig} from './components/warland_bp/sanctuary.js';
const wait=t=>new Promise(r=>system.runTimeout(r,t));
const checks=[];const check=(name,ok,detail)=>{checks.push({name,passed:!!ok,detail});if(!ok)throw Error(name+': '+JSON.stringify(detail));};
system.runTimeout(async()=>{
 let a,b,m;
 try {
  const d=world.getDimension('overworld');
  d.runCommand('tickingarea add circle 10000 100 10000 2 claw_probe true');await wait(30);
  d.runCommand('fill 9994 99 9994 10007 99 10007 stone');
  a=spawnSimulatedPlayer({dimension:d,x:10000.5,y:100,z:10004},'DanielGamerSC',GameMode.Survival);
  b=spawnSimulatedPlayer({dimension:d,x:10002,y:100,z:10004},'Claw guest',GameMode.Survival);
  for(const p of [a,b]){p.setDynamicProperty('warland:first_journey_v1','complete');p.setDynamicProperty('warland:lobby_arrived_v1',true);}
  await wait(35);
  m=d.spawnEntity('warland:claw_machine',{x:10000.5,y:100,z:10000.5});
  const sanctuary=sanctuaryConfig();configureSanctuary({dimension:d.id,x:10000.5,z:10000.5,radius:10});check('machine survives lobby protection',!unwantedLobbyMob(m));configureSanctuary(sanctuary);
  interactMachine(a,m);check('session starts with native entity',!!clawSession(a));
  check('camera input remains available to death and cinema',a.inputPermissions.isPermissionCategoryEnabled(InputPermissionCategory.Camera));
  interactMachine(b,m);check('second player cannot steal session',!clawSession(b));
  a.move(1,0,1);await wait(15);a.stopMoving();
  check('joystick or motion fallback moves claw',Math.abs(m.getProperty('warland:claw_x'))+Math.abs(m.getProperty('warland:claw_z'))>0);
  const inv=a.getComponent('minecraft:inventory').container;
  const prizeCount=()=>{let n=0;for(let i=0;i<inv.size;i++){const v=inv.getItem(i);if(v?.typeId.startsWith('warland:peluche_'))n+=v.amount;}return n;};
  const originalRandom=Math.random;
  try {
   Math.random=()=>0.1;const before=prizeCount();interactMachine(a,m);interactMachine(a,m);await wait(50);
   check('winning return animation selected',m.getProperty('warland:state')===2,m.getProperty('warland:state'));
   await wait(30);check('exactly one plush prize per completed drop',prizeCount()===before+1);await wait(10);check('no repeated reward on idle ticks',prizeCount()===before+1);
   Math.random=()=>0.99;const prior=prizeCount();interactMachine(a,m);await wait(50);
   check('losing return animation selected',m.getProperty('warland:state')===4);
   await wait(16);check('miss does not award item',prizeCount()===prior);
  } finally {Math.random=originalRandom;}
  closeSession(a.id);check('exit releases camera',a.inputPermissions.isPermissionCategoryEnabled(InputPermissionCategory.Camera));
  check('exit releases jump',a.inputPermissions.isPermissionCategoryEnabled(InputPermissionCategory.Jump));
  check('exit clears recovery state',a.getDynamicProperty('warland:claw_controls_v1')===undefined);
  hitMachine(b,m);check('guest cannot remove furniture',m.isValid);
  interactMachine(a,m);a.teleport({x:10006,y:100,z:10006});await wait(3);check('teleport away cancels without rubber band',!clawSession(a)&&a.location.x>10005);
  a.teleport({x:10000.5,y:100,z:10004});interactMachine(a,m);a.setGameMode(GameMode.Spectator);await wait(3);check('death or cinema releases machine',!clawSession(a));
  a.setGameMode(GameMode.Survival);for(const c of [InputPermissionCategory.Camera,InputPermissionCategory.Jump])a.inputPermissions.setPermissionCategory(c,true);
  interactMachine(a,m);m.remove();await wait(3);check('removed machine releases controls',!clawSession(a)&&a.inputPermissions.isPermissionCategoryEnabled(InputPermissionCategory.Camera));
  m=d.spawnEntity('warland:claw_machine',{x:10000.5,y:100,z:10000.5});hitMachine(a,m);check('admin can recover machine item',!m.isValid);
  const names=['conejo','gato','perro','hamster','caballo','rata'];
  for(let i=0;i<names.length;i++){const id='warland:peluche_'+names[i];inv.setItem(10+i,new ItemStack(id));d.setBlockType({x:9995+i,y:100,z:9996},id);check('plush item and block '+names[i],d.getBlock({x:9995+i,y:100,z:9996}).typeId===id);}
  a.playSound('warland.player.heart_break');check('heart cue can be requested',true);
  console.warn('[CLAW_RESULT] '+JSON.stringify({passed:true,checks}));
 }catch(e){console.warn('[CLAW_RESULT] '+JSON.stringify({passed:false,error:String(e),stack:e.stack,checks}));}
 finally{try{a?.disconnect();b?.disconnect();if(m?.isValid)m.remove();world.getDimension('overworld').runCommand('tickingarea remove claw_probe');}catch{}}
},180);
