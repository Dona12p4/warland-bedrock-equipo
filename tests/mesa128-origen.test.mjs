import {test} from 'node:test';
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const src=n=>fs.readFileSync('packs/behavior_packs/WARLAND_BP/scripts/'+n+'.js','utf8').replace(/\r/g,'').replace(/^export /gm,'');
const past=src('past');
const segment=past.slice(past.indexOf('function recoverFirstOrigin('),past.indexOf('function rememberCave('));
const script=src('past-travel')+'\n'+segment+'\n'+past.slice(past.indexOf('function unstuckPast('),past.indexOf('async function menu(p)'))+'\n;({unstuckPast,returnToOrigin, recoverFirstOrigin,originJobs,originLocks,originLoads,autoOriginRescue})';
const noop=()=>{};
const home={x:10.95,y:65,z:20.5};
const air={isAir:true,isSolid:false,typeId:'minecraft:air'},stone={isSolid:true,typeId:'minecraft:stone'};
const lava={isLiquid:true,typeId:'minecraft:lava'};
function lab(point=home) {
 const events={},schedule=[],calls=[],areas=new Map(),marks=new Map(),pauses=[],logs=[],saved=new Map();
 const pending=new Set(),busy=new Set(), messages=[];
 const opts={cold:false,visit:null,locked:null,deny:false,cost:0,loaded:null};
 const dimension={id:'minecraft:overworld',
  runCommand(command){
    calls.push(command);
    const a=command.split(' ');
    if(a[1]==='remove'){areas.delete(a[2]);return {successCount:1}}
    if(opts.deny)throw Error('no more leases');
    areas.set(a[8],a.slice(2,8).map(Number));return {successCount:1};
  },
  getBlock({x,y,z}){
   opts.cost++;
   const pinned=[...areas.values()].some(([l,,t,r,,b])=>(l>>4)<=(x>>4)&&(x>>4)<=(r>>4)&&(t>>4)<=(z>>4)&&(z>>4)<=(b>>4));
   if(opts.cold&&!pinned&&!opts.loaded?.(x,z))return undefined;
   const custom=opts.locked?.(x,y,z);
   if(custom!==undefined)return custom;
   return y<65?stone:air;
  }};
 const world={afterEvents:new Proxy({},{get:(_,key)=>({subscribe(fn){events[key]=fn}})}),
  getDimension:()=>dimension,getDynamicProperty:k=>marks.get(k),setDynamicProperty:(k,v)=>v===undefined?marks.delete(k):marks.set(k,v)};
 const system={currentTick:1,runTimeout:(fn,t)=>schedule.push({fn,t})};
 const ctx=vm.createContext({world,system,firstKey:'stage',PAST:{returnKey:'key'},busy,filmMember:()=>false,
  inPast:p=>p.dimension.id==='past',waitingInPast:()=>false,validReturn:()=>true,canStart:()=>true,
  pastArrivalActive:()=>false,heart:()=>false,escapeLanding:()=>undefined,alive:p=>p.isValid,ownDeath:p=>p.death===true,read:(p,k)=>JSON.parse(p.getDynamicProperty(k)),
  audit:t=>logs.push(t),notice:(p,text)=>messages.push(text),lastSafe:new Map(),dryGround:new Map(),dryPersistAt:new Map(),travel:new Map(),
  clearLightHint:noop,dryKey:'dry',guide:{forget:noop},wind:{stop:noop},music:{stop:noop},fog:noop,releaseRegions:noop,
  resumeFirstMovie:(p,r)=>{pauses.push([p.id,r]);pending.delete(p.id)},
  wait:t=>new Promise(resolve=>system.runTimeout(resolve,t))});
 const api=vm.runInContext(script,ctx);
 function actor(id='a',loc=point){
  if(!saved.has(id))saved.set(id,new Map([['stage','film'],['key',JSON.stringify({dimension:dimension.id,location:loc,mode:'survival'})]]));
  const store=saved.get(id);
  pending.add(id);
  return {id,location:{x:350,y:65,z:-741},dimension:{id:'past'},isValid:true,mode:'adventure',trips:[],
   getDynamicProperty:k=>store.get(k),setDynamicProperty:(k,v)=>store.set(k,v),hasTag:()=>false,
   camera:{fade:()=>opts.visit?.()},tryTeleport(at,o){assert.equal(o.checkForBlocks,true);this.trips.push({...at});this.dimension=o.dimension;this.location={...at};return true},
   setGameMode(mode){this.mode=mode},clearVelocity:noop};
 }
 async function run(job){
  let done=false;job.then(()=>done=true,()=>done=true);
  for(let i=0;!done&&i<210;i++){
    const waiting=schedule.splice(0);
    for(const {fn,t} of waiting){system.currentTick+=t;fn()}
    await advance();
  }
  assert.ok(done,'bounded completion');return job;
 }
 function released(){
  assert.equal(busy.size+areas.size+marks.size+api.originJobs.size+api.originLocks.size+api.originLoads.size,0);
  assert.ok(!logs.includes('first_origin_error'),logs.join(','));
 }
 return {api,actor,calls,events,marks,areas,pauses,opts,logs,run,pending,released,schedule,system,messages};
}
const advance=()=>new Promise(resolve=>setImmediate(resolve));
test('OR-4b · primer socorro inmediato y límite de 3 intentos',async()=>{
 const l=lab(),p=l.actor();
 l.opts.cold=true;l.opts.deny=true;
 for(const [t,count] of [[0,1],[20,1],[179,1],[180,2],[539,2],[540,3],[1260,3],[6000,3]]){
  l.system.currentTick=t;
  assert.equal(l.api.unstuckPast(p,true),false);
  await advance();
  assert.equal(l.calls.filter(c=>c.startsWith('tickingarea add')).length,count*3);
 }
 assert.deepEqual(l.logs,['origin_retry_limit']);assert.equal(l.messages.length,1);
 assert.equal(p.trips.length,0);l.released();
});
test('OR-4b · al recuperar el origen no se reintenta aunque pase el plazo',async()=>{
 const l=lab(),p=l.actor();l.opts.cold=true;l.opts.deny=true;
 l.system.currentTick=0;l.api.unstuckPast(p,true);await advance();l.opts.deny=false;
 l.system.currentTick=180;l.api.unstuckPast(p,true);l.api.unstuckPast(p,true);
 assert.equal(l.areas.size,1);assert.equal(l.schedule.length,1);
 l.schedule.shift().fn();await advance();l.released();
 l.system.currentTick=9999;assert.equal(l.api.unstuckPast(p,true),false);
 assert.equal(p.trips.length,1);assert.deepEqual(l.pauses,[['a','returned']]);l.released();
});
test('OR-4b · desconexión y sesión nueva con el mismo identificador',async()=>{
 const l=lab(),p=l.actor();l.opts.cold=true;
 l.api.unstuckPast(p,true);assert.equal(l.areas.size,1);
 p.isValid=false;l.events.playerLeave({playerId:p.id});
 const q=l.actor();l.api.unstuckPast(q,true);assert.equal(l.schedule.length,2);
 for(const task of l.schedule.splice(0))task.fn();
 await advance();assert.equal(p.trips.length,0);assert.equal(q.trips.length,1);l.released();
});
test('OR-4b · fuera de El Pasado no solicita una sola zona',async()=>{
 const l=lab(),p=l.actor();p.dimension={id:'minecraft:overworld'};l.opts.cold=true;
 assert.equal(l.api.unstuckPast(p,true),false);await advance();l.released();
 assert.equal(l.calls.length,0);assert.equal(p.trips.length,0);
});

for(const delay of [40,119,120,121,122,200,201,500]){
 test('OR-1b · acuse simulado a los '+delay+' ticks',async()=>{
  const l=lab(),p=l.actor();let at,start;
  const raw=p.getDynamicProperty('key');l.opts.cold=true;
  p.tryTeleport=(loc,options)=>{start=l.system.currentTick;at=options.dimension;p.trips.push(loc);return true};
  const job=l.api.returnToOrigin(p,false);
  for(let i=0;i<216;i++){
   for(const {fn,t} of l.schedule.splice(0)){
    l.system.currentTick+=t;
    if(at&&l.system.currentTick-start>=delay){p.dimension=at;p.location=home}
    if(at){assert.equal(l.areas.size,1);assert.equal(p.getDynamicProperty('key'),raw)}
    fn();
   }
   await advance();
  }
  assert.equal(l.schedule.length,0);const ok=await job;
  assert.equal(p.trips.length,1);l.released();
  if(delay<=200){
   assert(ok);assert.deepEqual(l.pauses,[['a','returned']]);assert.equal(l.messages.length,0);
   assert.equal(p.getDynamicProperty('key'),undefined);assert.equal(p.mode,'survival');
  }else{
   assert.equal(ok,false);assert.equal(p.getDynamicProperty('key'),raw);
   assert.equal(p.mode,'adventure');assert.equal(l.messages.length,1);assert.match(l.messages[0],/confirm/);
   assert(!l.messages.some(x=>x.includes('cancelado')));assert.equal(l.pauses.length,1);
   l.system.currentTick=12000;l.api.autoOriginRescue(p);await advance();assert.equal(p.trips.length,1);l.released();
  }
 });
}
test('OR-1b · rechazo definitivo no espera ni reenvía',async()=>{
 const l=lab(),p=l.actor();let hits=0;
 p.tryTeleport=()=>{hits++;return false};
 assert.equal(await l.run(l.api.returnToOrigin(p,false)),false);assert.equal(hits,1);
 assert.equal(l.messages.length,1);assert.equal(l.pauses.length,0);assert(l.system.currentTick<10);l.released();
});
test('OR-1b · caduca socorro automático una vez, no se duplica ni consume el origen',async()=>{
 const l=lab(),p=l.actor();p.tryTeleport=loc=>{p.trips.push(loc);return true};
 l.api.autoOriginRescue(p);
 for(let i=0;i<700;i++){
  for(const {fn}of l.schedule.splice(0))fn();
  ++l.system.currentTick;if(i%20===0)l.api.autoOriginRescue(p);await advance();
 }
 assert.equal(p.trips.length,1);assert.equal(l.messages.length,1);assert.match(l.messages[0],/confirm/);
 assert(p.getDynamicProperty('key'));assert.equal(l.pauses.length,1);l.released();
});
for(const mode of ['stage','key','death','foreign','wrong-zone','respawn','rejoin']){
 test('OR-1b · una confirmación ya no pertenece al viaje · '+mode,async()=>{
  const l=lab(),p=l.actor();let dest;
  p.tryTeleport=(loc,o)=>{dest=o.dimension;return true};
  const trip=l.api.returnToOrigin(p,false);l.schedule.shift().fn();await advance();
  assert(dest);const prev=p.getDynamicProperty('key');
  if(mode==='stage')p.setDynamicProperty('stage','complete');
  if(mode==='key')p.setDynamicProperty('key',prev+' ');
  if(mode==='death')p.death=true;
  if(mode==='foreign')p.dimension={id:'another'};
  if(mode==='wrong-zone')p.dimension=dest;
  if(mode==='respawn')l.events.playerSpawn({player:p});
  if(mode==='rejoin'){l.events.playerLeave({playerId:p.id});p.isValid=false;l.actor(p.id)}
  assert.equal(await l.run(trip),false);
  assert.equal(p.getDynamicProperty('key'),mode==='key'?prev+' ':prev);assert.equal(p.mode,'adventure');
  assert.equal(l.messages.length,0);assert.equal(l.pauses.length,0);l.released();
 });
}
test('OR-1b · una respuesta caducada no finaliza el segundo regreso',async()=>{
 const l=lab(),a=l.actor();let dest;
 a.tryTeleport=(pos,o)=>{dest=o.dimension;return true};
 assert.equal(await l.run(l.api.returnToOrigin(a,false)),false);
 const other={x:122.5,y:65,z:144.5},raw=JSON.stringify({dimension:dest.id,location:other,mode:'creative'});
 a.setDynamicProperty('key',raw);
 const trip=l.api.returnToOrigin(a,false);l.schedule.shift().fn();await advance();
 a.dimension=dest;a.location=home;
 assert.equal(await l.run(trip),false);assert.equal(a.getDynamicProperty('key'),raw);
 assert.equal(a.mode,'adventure');assert.equal(l.messages.length,1);assert.equal(l.pauses.length,1);l.released();
});
test('OR-1b · sustitución del jugador con la misma identidad entre dos viajes',async()=>{
 const l=lab(),a=l.actor();let dest;
 a.tryTeleport=(pos,o)=>{dest=o.dimension;return true};
 assert.equal(await l.run(l.api.returnToOrigin(a,false)),false);a.isValid=false;l.events.playerLeave({playerId:a.id});
 const b=l.actor(a.id);b.tryTeleport=()=>true;const op=l.api.returnToOrigin(b,false);l.schedule.shift().fn();await advance();
 a.dimension=dest;a.location=home;l.schedule.shift().fn();await advance();
 assert(b.getDynamicProperty('key'));assert(l.api.originJobs.has(b.id));assert.equal(l.pauses.length,1);
 b.location=home;b.dimension=dest;assert.equal(await l.run(op),true);
 assert.equal(l.pauses.length,2);assert.equal(l.messages.length,1);l.released();
});
