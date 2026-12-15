// Installed only into a disposable BDS verification run.
import {world,system,GameMode} from '@minecraft/server';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {PAST_GUIDE} from './components/warland_bp/past-environment.js';
import {arrivalDebug} from './components/warland_lobby_bp/arrival-runtime.js';
import {sector,LAND} from './components/warland_bp/past-passages-policy.js';
const wait=t=>new Promise(r=>system.runTimeout(r,t));
const checks=[],values={};
function check(label,ok){if(!ok)throw Error(label);checks.push(label)}
system.runTimeout(async()=>{
 let p;
 const d=world.getDimension('warland:el_pasado'),o=world.getDimension('overworld');
 async function near(x,y,z){
  const at={x,y,z};
  d.runCommand('tickingarea add circle '+x+' '+y+' '+z+' 1 wl_gate_test true');
  for(let i=0;i<90;i++){
   await wait(2);
   try{if(d.getBlock(at))break}catch{}
  }
  const id=d.getBlock(at)?.typeId;
  values[x+','+z]=id;
  return id;
 }
 async function unpin(){d.runCommand('tickingarea remove wl_gate_test');await wait(4)}
 async function go(x,y,z,to,dx=.5,dz=.5){
  const id=await near(x,y,z);
  check('panel '+x+' '+z,id?.startsWith('warland:paso_recuerdo_'));
  p.teleport({x:x+dx,y,z:z+dz},{dimension:d});
  const target=LAND[to];
  let found=false;
  for(let i=0;i<75;i++){
   await wait(2);
   if(p.dimension.id===d.id&&Math.hypot(p.location.x-target.x,p.location.z-target.z)<1&&Math.abs(p.location.y-target.y)<1){found=true;break}
  }
  values[to]=p.location;check('travel '+to,found);
  await wait(15);
  check('steady '+to,p.dimension.id===d.id&&Math.abs(p.location.x-target.x)<1);
  await unpin();
 }
 async function blocked(x,y,z){
  const id=await near(x,y,z);
  check('intro panel '+x+' '+z,id?.startsWith('warland:paso_recuerdo_'));
  p.teleport({x:x+.5,y,z:z+.5},{dimension:d});await wait(42);
  check('blocked in intro '+x+' '+z,p.dimension.id===d.id&&Math.hypot(p.location.x-x-.5,p.location.z-z-.5)<1);
  await unpin();
 }
 async function limit(x,y,z,dx,dz,area){
  await near(x,y,z);
  p.setGameMode(GameMode.Creative);
  p.teleport({x,y,z},{dimension:d});await wait(4);
  check('inside '+area,sector(p.location)===area);
  p.teleport({x:x+dx,y,z:z+dz},{dimension:d});await wait(4);
  values['limit'+area]=p.location;
  check('boundary '+area,sector(p.location)===area&&Math.abs(p.location.x-x)<4);
  await unpin();p.setGameMode(GameMode.Adventure);
 }
 try{
  o.runCommand('tickingarea add circle 1240 72 -1368 1 wl_test_start true');
  await wait(30);
  p=spawnSimulatedPlayer({dimension:o,x:1240.5,y:72,z:-1367.5},'WLTest',GameMode.Adventure);
  p.setDynamicProperty('warland:first_journey_v1','complete');
  p.setDynamicProperty('warland:lobby_arrived_v1',true);await wait(30);
  p.setDynamicProperty('warland:first_journey_v1','guide');
  await blocked(212,63,-782);
  await blocked(1236,63,-782);
  p.setDynamicProperty('warland:first_journey_v1','complete');
  await go(212,63,-782,'ice');
  p.setDynamicProperty('warland:first_journey_v1','guide');
  for(const [x,z]of [[-135,-222],[-260,-31],[-350,-31]])await blocked(x,115,z);
  await blocked(30,115,-96);
  p.setDynamicProperty('warland:first_journey_v1','complete');
  await go(30,115,-96,'ruins');
  await go(212,63,-782,'ice');
  for(const [x,z]of [[-112,-125],[-110,-123]]){
   check('illuminated '+x,(await near(x,115,z)).startsWith('warland:paso_recuerdo_'));
   p.teleport({x:x+.5,y:115,z:z+.5},{dimension:d});await wait(40);
   check('inert '+x,p.dimension.id===d.id&&Math.abs(p.location.x-x)<1);
   await unpin();
  }
  await go(-135,115,-222,'d');
  await limit(-1343,116,-1771,-6,0,'d');
  await go(-1054,-45,-1767,'backD',-2.5);
  await go(-260,115,-31,'b');
  await limit(-2832,150,-263,-6,0,'b');
  await go(-2007,65,-263,'backB');
  await go(-350,115,-31,'west');
  await go(-2805,63,-233,'backWest');
  await go(30,115,-96,'ruins');
  await go(1236,63,-782,'ice');
  await go(30,115,-96,'intact');
  p.setDynamicProperty('warland:first_journey_v1','guide');
  await near(245,63,-783);
  p.teleport({...PAST_GUIDE.at},{dimension:d});
  for(let i=0;i<90&&!arrivalDebug().active.some(s=>s.id===p.id);i++)await wait(2);
  check('light allows direct exit during introduction',p.dimension.id===o.id&&arrivalDebug().active.some(s=>s.id===p.id));
  await unpin();
  console.warn('[MENU_RESULT] '+JSON.stringify({passed:true,checks,values}));
 }catch(e){
  if(p?.isValid){values.position=p.location;values.dim=p.dimension.id}
  console.warn('[MENU_RESULT] '+JSON.stringify({passed:false,error:String(e)+' '+e.stack,checks,values}));
 }finally{try{p?.disconnect()}catch{}}
},100);
