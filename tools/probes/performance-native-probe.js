// BDS lab only. Count native calls from the added scripts, not elapsed time under instrumentation.
import {world,system,GameMode,Dimension,Player} from '@minecraft/server';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
const wait=t=>new Promise(r=>system.runTimeout(r,t));
const players=[],checks=[],undo=[],samples=[];
const check=(name,v)=>checks.push({name,passed:!!v});
let bucket;
function trace(target,name) {
 let owner=target;
 while(owner&&!Object.hasOwn(owner,name))owner=Object.getPrototypeOf(owner);
 const original=owner[name];
 owner[name]=function(...args){
  if(bucket) {
   const stack=new Error().stack||'';
   const group=stack.includes('warland_sports_bp')?'Sports':stack.includes('warland_venue_bp')?'Venue':null;
   if(group) {
    const key=group+'.'+name+(name==='getEntities'?'.'+(args[0]?.type||'any'):'');
    bucket[key]=(bucket[key]||0)+1;
   }
  }
  return original.apply(this,args);
 };
 undo.push(()=>{owner[name]=original});
}
system.runTimeout(async()=>{
 const dim=world.getDimension('overworld');
 let error;
 try{
  dim.runCommand('tickingarea add circle 11000 151 11000 2 wl_sample true');
  await wait(28);
  dim.runCommand('fill 10990 150 10990 11018 150 11018 stone');
  dim.runCommand('fill 10990 151 10990 11018 156 11018 air');
  trace(world,'getAllPlayers');
  trace(Dimension.prototype,'getEntities');
  trace(Dimension.prototype,'getBlock');
  trace(Player.prototype,'getComponent');
  for(const count of [1,6]){
   while(players.length<count){
    const n=players.length;
    const p=spawnSimulatedPlayer({dimension:dim,x:10996.5+n*3,y:151,z:11000.5},'Bench '+n,GameMode.Survival);
    players.push(p);
    p.setDynamicProperty('warland:first_journey_v1','complete');
    p.setDynamicProperty('warland:lobby_arrived_v1',true);
   }
   await wait(44);
   const start=system.currentTick;
   bucket={};
   await wait(100);
   const calls=bucket;bucket=undefined;
   samples.push({count,ticks:system.currentTick-start,calls});
   check(count+' players present',players.every(p=>p.isValid&&p.dimension.id===dim.id));
   check(count+' players for 100 ticks',system.currentTick-start===100);
   check('captured both modules '+count,!!calls['Sports.getAllPlayers']&&!!calls['Venue.getAllPlayers']);
  }
 }catch(e){error=String(e)+' '+e.stack}
 finally{
  bucket=undefined;
  for(const reset of undo)reset();
  for(const p of players)try{p.disconnect()}catch{}
  try{dim.runCommand('tickingarea remove wl_sample')}catch{}
  console.warn('[MENU_RESULT] '+JSON.stringify({passed:!error&&checks.length===6&&checks.every(x=>x.passed),checks,error,samples}));
 }
},100);
