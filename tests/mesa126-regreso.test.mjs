import {test} from 'node:test';
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const src=n=>fs.readFileSync('packs/behavior_packs/WARLAND_BP/scripts/'+n+'.js','utf8').replace(/\r/g,'').replace(/^export /gm,'');
const past=src('past');
const segment=past.slice(past.indexOf('function recoverFirstOrigin('),past.indexOf('function rememberCave('));
const script=src('past-travel')+'\n'+segment+'\n;({returnToOrigin, recoverFirstOrigin,originJobs,originLocks,originLoads,autoOriginRescue})';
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
  alive:p=>p.isValid,ownDeath:()=>false,read:(p,k)=>JSON.parse(p.getDynamicProperty(k)),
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
    await Promise.resolve();
  }
  assert.ok(done,'bounded completion');return job;
 }
 function released(){
  assert.equal(busy.size+areas.size+marks.size+api.originJobs.size+api.originLocks.size+api.originLoads.size,0);
  assert.ok(!logs.includes('first_origin_error'),logs.join(','));
 }
 return {api,actor,calls,events,marks,areas,pauses,opts,logs,run,pending,released,schedule,system,messages};
}
for(const auto of [false,true]) {
 const mode=auto?'CS-3':'EX-1';
 for(const [name,point,change] of [
    ['borde con lava',home,(x,y)=>x===11&&y===65?lava:undefined],
    ['esquina negativa', {x:-.05,y:65,z:-.05},(x,y,z)=>x===0&&z===0&&y===66?stone:undefined],
    ['cabeza fraccionaria',{x:5.5,y:65.6,z:20.5},(x,y)=>y===67?stone:undefined],
    ['suelo vecino de magma',home,(x,y)=>x===11&&y===64?{...stone,typeId:'minecraft:magma'}:undefined],
    ['agua en el bloque vecino',home,(x,y)=>x===11&&y===66?{...air,isWaterlogged:true}:undefined],
    ['centro obstruido',home,(x,y)=>x===10&&y===65?stone:undefined]
 ]){
  test(mode+' · '+name+' conserva el origen sin mover al jugador',async()=>{
    const l=lab(point),p=l.actor(),raw=p.getDynamicProperty('key');
    l.opts.locked=change;
    assert.equal(await l.run(l.api.returnToOrigin(p,auto)),false);
    assert.equal(p.getDynamicProperty('key'),raw);assert.deepEqual(p.trips,[]);assert.equal(p.mode,'adventure');
    assert.deepEqual(l.pauses,[]);l.released();
  });
 }
 test(mode+' · borde exacto y suelo válido, sin expulsar por un vecino sin contacto',async()=>{
  const pos={x:10.7,y:65,z:20.5},l=lab(pos),p=l.actor();
  l.opts.locked=(x,y)=>x===11&&y===65?lava:undefined;
  assert.ok(await l.run(l.api.returnToOrigin(p,auto)));assert.deepEqual(p.trips,[pos]);
  assert.equal(p.mode,'survival');assert.deepEqual(l.pauses,[['a','returned']]);l.released();
 });
 test(mode+' · solo el vecino está descargado y se protege el cruce de cuatro chunks',async()=>{
   const pos={x:15.95,y:65,z:-.05},l=lab(pos),p=l.actor();
   l.opts.cold=true;l.opts.loaded=(x,z)=>x<16&&z<0;
   assert.ok(await l.run(l.api.returnToOrigin(p,auto)));assert.deepEqual(p.trips,[pos]);
   assert.equal(l.calls.length,2);assert.match(l.calls[0],/^tickingarea add 15 65 -1 16 65 0 /);l.released();
 });
}
test('EX-1 · tras el fundido se vuelve a comprobar el bloque lateral',async()=>{
 const l=lab(),p=l.actor(),raw=p.getDynamicProperty('key');l.opts.visit=()=>{l.opts.locked=(x,y)=>x===11&&y===66?lava:undefined};
 assert.equal(await l.run(l.api.returnToOrigin(p,false)),false);assert.equal(p.getDynamicProperty('key'),raw);
 assert.equal(p.trips.length,0);l.released();
});
test('EX-1 y FJ-3 · desconexión en el tick 2, ocupación lateral y reconexión antes de terminar la espera anterior',async()=>{
 const l=lab(),p=l.actor(),raw=p.getDynamicProperty('key');
 const trip=l.api.returnToOrigin(p,false);assert.equal(l.schedule[0].t,4);
 l.system.currentTick+=2;p.isValid=false;l.events.playerLeave({playerId:p.id});
 const next=l.actor();l.events.playerSpawn({player:next});
 l.opts.locked=(x,y)=>x===11&&y===65?stone:undefined;
 const resumed=l.api.returnToOrigin(next,false);
 assert.deepEqual(await l.run(Promise.all([trip,resumed])),[false,false]);
 assert.equal(next.getDynamicProperty('key'),raw);assert.equal(p.trips.length+next.trips.length,0);assert.deepEqual(l.pauses,[]);l.released();
 l.opts.locked=null;assert.equal(await l.run(l.api.returnToOrigin(next,false)),true);assert.deepEqual(next.trips,[home]);
 assert.deepEqual(l.pauses,[['a','returned']]);assert.equal(l.pending.size,0);l.released();
});
test('CS-3 · comparte carga de esquina y decide el aterrizaje de cada jugador por separado',async()=>{
 const pos={x:15.95,y:65,z:-.05},l=lab(pos),a=l.actor(),b=l.actor('b',{...pos,y:65.45});l.opts.cold=true;
 l.opts.locked=(x,y,z)=>x===16&&z===0&&y===67?stone:undefined;
 const jobs=[a,b].map(p=>l.api.recoverFirstOrigin(p));
 assert.deepEqual(await l.run(Promise.all(jobs)),[true,false]);assert.equal(l.calls.length,2);
 assert.equal(a.getDynamicProperty('key'),undefined);assert.ok(b.getDynamicProperty('key'));l.released();
});
test('CS-3 · liberar una carga parcial no deja sin suelo a quien cruza el límite',async()=>{
 const l=lab(),a=l.actor('a',{x:15.5,y:65,z:10.5}),b=l.actor('b',{x:15.9,y:65,z:10.5});
 l.opts.cold=true;
 const one=l.api.recoverFirstOrigin(a),two=l.api.returnToOrigin(b,false);
 assert.equal(l.areas.size,2);assert.equal(l.marks.size,2);
 let during=-1;l.opts.visit=()=>{during=l.areas.size};
 assert.deepEqual(await l.run(Promise.all([one,two])),[true,true]);
 assert.equal(during,1);assert.deepEqual(l.calls.filter(c=>c.startsWith('tickingarea remove ')).length,2);
 assert.deepEqual(l.pauses,[['a','returned'],['b','returned']]);l.released();
});
test('EX-1 · el último viajero conserva la carga común hasta después del fundido',async()=>{
 const l=lab(),a=l.actor('a'),b=l.actor('b');l.opts.cold=true;
 const one=l.api.recoverFirstOrigin(a),two=l.api.returnToOrigin(b,false);
 let during=0;l.opts.visit=()=>{during=l.areas.size};
 assert.deepEqual(await l.run(Promise.all([one,two])),[true,true]);assert.equal(during,1);
 assert.equal(l.calls.length,2);l.released();
});
test('EX-1 · saturación de las tres reservas conserva la salida fallida y deja reintentar',async()=>{
 const l=lab();l.opts.cold=true;
 const arrivals=[1,2,3,4].map(i=>l.actor(String(i),{x:i*100+.5,y:65,z:8.5}));
 const jobs=arrivals.map(p=>l.api.returnToOrigin(p,false));
 assert.deepEqual(await l.run(Promise.all(jobs)),[true,true,true,false]);
 assert.ok(arrivals[3].getDynamicProperty('key'));l.released();
 assert.equal(await l.run(l.api.returnToOrigin(arrivals[3],false)),true);l.released();
});
test('CS-3 · una columna inaccesible de la esquina no da paso y libera la reserva',async()=>{
 const l=lab({x:15.95,y:65,z:-.05}),p=l.actor();l.opts.cold=true;
 l.opts.locked=(x,y,z)=>{if(x===16&&z===0)throw Error('loading')};
 assert.equal(await l.run(l.api.recoverFirstOrigin(p)),false);
 assert.ok(p.getDynamicProperty('key'));assert.equal(p.trips.length,0);l.released();
});
