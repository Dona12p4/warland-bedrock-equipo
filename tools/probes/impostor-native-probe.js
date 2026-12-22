// Disposable BDS, complete addon. Never writes to an official world.
import {system,world} from '@minecraft/server';
import {movementDebug,setPace} from './components/warland_impostor_bp/movement.js';
const checks=[],wait=t=>new Promise(resolve=>system.runTimeout(resolve,t));
function check(name,ok,detail){
 checks.push({name,passed:!!ok,detail});console.warn('[MENU_STEP] '+name+' '+!!ok);
 if(!ok)throw Error(name+' '+JSON.stringify(detail));
}
system.runTimeout(async()=>{
 const d=world.getDimension('overworld'),pos={x:10000.5,y:202,z:10000.5};
 let a;
 try{
  d.runCommand('tickingarea add circle 10000 202 10000 3 imp_test true');
  await wait(50);
  d.runCommand('fill 9970 201 9970 10030 201 10030 stone');
  d.runCommand('fill 9970 202 9970 10030 207 10030 air');
  d.runCommand('gamerule doMobSpawning false');
  a=d.spawnEntity('warland:impostor',pos);
  await wait(5);
  const speed=()=>a.getProperty('warland:stride_speed'),air=()=>a.getProperty('warland:airborne');
  check('spawn tracked by full addon',!!movementDebug(a)&&Number.isInteger(speed())&&typeof air()==='boolean',{mode:movementDebug(a),speed:speed(),air:air()});
  setPace(a,'walk',system.currentTick,()=>.99);
  let walk=0,maxSpeed=0,moving=0,stationary=0;
  for(let i=0;i<148;i++){
   const p=a.location;await wait(1);const q=a.location,dx=Math.hypot(q.x-p.x,q.z-p.z);
   walk+=dx;maxSpeed=Math.max(speed(),maxSpeed);
   if(dx>.03&&speed()>0&&!air())moving++;
   if(dx<.005&&speed()===0)stationary++;
   if(moving>=20)break;
  }
  check('native displacement drives ground stride',walk>1&&moving>4&&!a.getProperty('warland:running'),{walk,moving,maxSpeed,stationary});
  setPace(a,'rest');await wait(15);
  check('stride stops with feet stationary',speed()===0&&!air(),{speed:speed(),air:air()});
  a.teleport(pos);await wait(4);
  check('teleport does not create false motion',speed()===0,{speed:speed()});
  setPace(a,'run',system.currentTick,()=>0);
  let top=0,apex=0,free=0,running=0,landed=false;
  for(let i=0;i<195;i++){
   await wait(1);
   const y=a.location.y-pos.y;
   top=Math.max(top,speed());apex=Math.max(apex,y);
   if(a.getProperty('warland:running')&&speed()>0)running++;
   if(y>.15&&air()){free++;if(free===3)setPace(a,'walk');}
   if(free>2&&a.isOnGround&&!air()){landed=true;break;}
  }
  check('sprint and actual takeoff',running>0&&apex>.8&&free>=3,{running,top,apex,free});
  check('air flag clears on landing',landed&&!air(),{landed,air:air()});
  setPace(a,'inspect');await wait(12);
  check('inspection clears gait',a.getProperty('warland:inspecting')&&speed()===0&&!air(),{speed:speed()});
  const id=a.id;
  a.remove();await wait(6);
  check('unload releases sampling',!movementDebug({id}));
  console.warn('[MENU_RESULT] '+JSON.stringify({passed:true,checks,visualVerified:false}));
 }catch(e){console.warn('[MENU_RESULT] '+JSON.stringify({passed:false,error:String(e),stack:e.stack,checks}));}
 finally{try{if(a?.isValid)a.remove();d.runCommand('tickingarea remove imp_test');}catch{}}
},120);
