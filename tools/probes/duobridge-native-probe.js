// Disposable BDS only. Deliberately stagger both the film and bridge.
import {world,system,GameMode,InputPermissionCategory} from '@minecraft/server';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {pastDebug} from './components/warland_bp/past.js';
import {BRIDGE} from './components/warland_bp/past-encounter.js';
import {FIRST_JOURNEY} from './components/warland_bp/first-journey.js';
import {PAST} from './components/warland_bp/past-policy.js';
const people=[],checks=[],wait=n=>new Promise(r=>system.runTimeout(r,n));
function check(name,ok,detail){checks.push({name,passed:!!ok,detail});if(!ok)throw Error(name)}
async function until(f,t=500){for(let i=0;i<t;i+=2){if(f())return;await wait(2)}throw Error('timeout '+f)}
const film=p=>pastDebug(p).film;
const walk=p=>p.isValid&&p.inputPermissions.isPermissionCategoryEnabled(InputPermissionCategory.Movement);
system.runTimeout(async()=>{
 const d=world.getDimension('overworld'),pd=world.getDimension(PAST.dimension);
 const create=n=>{const p=spawnSimulatedPlayer({dimension:d,x:1240.5,y:72,z:-1367.5},n,GameMode.Survival);people.push(p);return p};
 try{
  d.runCommand('tickingarea add circle 1240 72 -1368 2 wl_duo true');
  await wait(36);
  const a=create('DuoAlpha');
  await until(()=>film(a)?.playing&&film(a).elapsed>2);
  const b=create('DuoBravo');
  await until(()=>film(b)?.playing);
  check('late join starts at frame zero',film(b).elapsed<.5&&film(a).elapsed>2,[film(a),film(b)]);
  check('both hidden on film',people.every(p=>p.nameTag.trim().replace(/§r/g,'')===''&&p.getEffect('invisibility')?.duration>0),people.map(p=>[p.nameTag,p.getEffect('invisibility')?.duration]));
  check('two film clocks',pastDebug().sceneCount===2&&film(a).viewers.length===1&&film(b).viewers.length===1);
  await until(()=>a.getDynamicProperty(FIRST_JOURNEY)==='guide',900);
  check('guide walker masked during second movie',a.getEffect('invisibility')?.duration>0&&a.nameTag.replace(/§r/g,'')==='');
  check('first visitor regains control independently',walk(a)&&!walk(b)&&film(b)?.playing);
  await until(()=>b.getDynamicProperty(FIRST_JOURNEY)==='guide');
  await wait(26);
  const left=pastDebug(a).actorId,right=pastDebug(b).actorId;
  const all=()=>pd.getEntities({type:PAST.actor});
  check('distinct private actors',left&&right&&left!==right&&all().length===2,[left,right,all().map(e=>e.id)]);
  check('both invisible to bystanders',all().every(e=>e.getProperty('warland:visible')===false));
  check('both kneel',all().every(e=>e.getProperty('warland:rest_state')===1));
  const approach=p=>p.teleport({x:297.5,y:63,z:-770.5},{rotation:{x:-6,y:117}});
  approach(a);await wait(70);
  check('only first rises',pastDebug(a).bridgeRest.state===2&&pastDebug(b).bridgeRest.state===1);
  await until(()=>film(a)?.bridge&&film(a).playing);
  check('only first camera locked',!walk(a)&&walk(b)&&!film(b));
  approach(b);
  await until(()=>film(b)?.bridge&&film(b).playing);
  check('overlapping hand scenes',film(a)?.elapsed>6&&film(b).elapsed<1&&film(a).viewers.length===1&&film(b).viewers.length===1);
  await until(()=>a.getDynamicProperty(BRIDGE.key));
  check('private completion',walk(a)&&!walk(b)&&!b.getDynamicProperty(BRIDGE.key)&&!pastDebug(a).actorId);
  await until(()=>b.getDynamicProperty(BRIDGE.key));
  await wait(45);
  check('no new actor for either',all().length===0&&pastDebug().sceneCount===0&&walk(a)&&walk(b));
  check('guide remains private',people.every(p=>p.getEffect('invisibility')?.duration>0&&p.nameTag.replace(/§r/g,'')===''));
  check('positions restored',people.every(p=>Math.abs(p.location.x-297.5)<1&&p.dimension.id===pd.id));
  console.warn('[MENU_RESULT] '+JSON.stringify({checks,passed:true}));
 }catch(e){console.warn('[MENU_RESULT] '+JSON.stringify({checks,passed:false,error:String(e)+' '+e.stack,states:people.filter(p=>p.isValid).map(p=>pastDebug(p))}))}
 finally{for(const p of people)try{p.disconnect()}catch{}}
},30);