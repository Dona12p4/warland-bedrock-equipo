import test from 'node:test';
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const dir='packs/behavior_packs/WARLAND_Dark_BP/scripts/';
const code=f=>fs.readFileSync(dir+f+'.js','utf8').replaceAll('\r','').replace(/^import .*$/gm,'').replaceAll('export ','');
const g=code('umbral-rift-config').replace('const riftConfig=','const cfg=');
const src=code('umbral-rift-policy')+'\n'+g+'\n'+code('umbral-rift-return')+'\n'+code('umbral-rift-route').replace(/^const wait=.*$/m,'')+'\n'+code('umbral-rift')+
 '\n;({installRift,prepareRiftArrival,returnToSpawn,openRiftArea,closeRiftArea})';
function scene(){
 const props=new Map(),commands=[],tickets=new Set(),timers=[],callbacks={},stats={peak:0,attempts:0,returnPeak:0};
 const cfg={failAdd:0,failRemove:0},n=()=>[...tickets].filter(x=>x.startsWith('wl_rift_search_')).length;
 const system={currentTick:1,runInterval(fn){callbacks.interval=fn},runTimeout(fn,n){timers.push({at:system.currentTick+n,fn})}};
 const events=new Proxy({},{get:(_,key)=>({subscribe(fn){const before=callbacks[key];callbacks[key]=(...args)=>{before?.(...args);fn(...args)}}})});
 function dim(id){
  return {id,runCommand(text){
   const key=text.match(/wl_rift_(?:search|return)_\d+/)?.[0];
   if(!key)throw Error('foreign area '+text);
   commands.push(text);
   if(text.includes(' add ')){
    stats.attempts++;
    if(cfg.failAdd){cfg.failAdd--;return {successCount:0}}
    assert(!tickets.has(key));tickets.add(key);
    stats.peak=Math.max(stats.peak,n());stats.returnPeak=Math.max(stats.returnPeak,tickets.size-n());
    return {successCount:1};
   }
   if(cfg.zero){cfg.zero--;return {successCount:0}}
   if(cfg.failRemove){cfg.failRemove--;throw Error('busy')}
   return {successCount:+tickets.delete(key)};
  },getBlock:p=>({typeId:p.y>70?'minecraft:air':'minecraft:stone',isAir:p.y>70,isLiquid:false,location:p}),getBlockFromRay:()=>({block:{location:{y:70}}})};
 }
 const d=dim('minecraft:the_end'),ow=dim('minecraft:overworld');
 const players=Array.from({length:8},(_,i)=>({id:'p'+i,isValid:true,location:{x:0,y:71,z:i},dimension:d,getComponent:()=>({currentValue:20}),getSpawnPoint:()=>undefined,
  teleport(to){this.preview=to},tryTeleport(to){this.returned=to;return true},sendMessage(){}}));
 const world={afterEvents:events,getDynamicProperty:k=>props.get(k),setDynamicProperty:(k,v)=>props.set(k,v),getAllPlayers:()=>players,
  getDimension:id=>id.includes('the_end')?d:ow,getDefaultSpawnLocation:()=>({x:20,y:71,z:20})};
 const scope={system,world,structuredClone,console:{warn(){}},surfaceAt:()=>({floor:70,solid:false}),naturalGround:s=>s==='minecraft:stone',
  isGenerated:()=>true,arrivalReady:()=>false,ensureChunk:async()=>{},routeNotice(){},breakRiftChestplate(){},Math:Object.assign(Object.create(Math),{random:()=>.25})};
 const api=vm.runInNewContext(src,scope);
 const r=api.installRift({leave:async()=>false});callbacks.worldLoad();
 async function step(ticks=1){
  for(let i=0;i<ticks;i++){
   system.currentTick++;
   for(const o of timers.filter(o=>o.at<=system.currentTick)){timers.splice(timers.indexOf(o),1);o.fn()}
   await new Promise(resolve=>setImmediate(resolve));
  }
 }
 return {api,r,d,ow,players,props,stats,cfg,step,commands,tickets,system,callbacks,saved:()=>JSON.parse(props.get('warland:rift_temporary_areas_v1')??'[]')};
}
test('DK-3 · una sola búsqueda sirve a ocho jugadores y varias previsualizaciones, sin gastar ocho reservas',async()=>{
 const f=scene();f.r.tick();const previews=f.players.map(p=>f.r.preview(p));
 for(let i=0;i<120;i++)f.r.tick();
 assert.equal(f.r.state().members.length,8);assert.equal(f.stats.attempts,1);
 assert.equal(f.tickets.size,1);assert.equal(f.saved().length,1);
 await f.step(60);await Promise.all(previews);assert.equal(f.r.state().phase,'active');
 assert.equal(f.stats.peak,1);assert.equal(f.stats.attempts,1);assert.equal(f.tickets.size,0);
 assert.equal(f.saved().length,0);assert(f.players.every(p=>p.preview));
 assert.equal((code('main').match(/installRift\(/g)??[]).length,1);
});
test('DK-3 · un rechazo se reintenta una sola vez antes de preparar la salida común',async()=>{
 const f=scene();f.cfg.failAdd=1;f.r.tick();for(let n=0;n<20;n++)f.r.tick();
 await f.step(70);assert.equal(f.r.state().phase,'active');assert.equal(f.stats.attempts,2);
 assert.equal(f.stats.peak,1);assert.equal(f.saved().length,0);
});
test('DK-3 · cancelar el grupo anterior no borra la generación que espera turno',async()=>{
 const f=scene();f.r.tick();for(const p of f.players)f.r.remove(p.id);f.r.tick();
 assert.equal(f.r.state().serial,2);await f.step(70);assert.equal(f.r.state().phase,'preparing');
 assert.equal(f.tickets.size,0);f.r.tick();assert.equal(f.stats.attempts,1);
 await f.step(205);f.r.tick();await f.step(65);assert.equal(f.r.state().phase,'active');
 assert.equal(f.stats.peak,1);assert.equal(f.r.state().serial,2);
});
test('DK-3 · llegada y regreso tienen reservas propias, los ocho regresos están serializados',async()=>{
 const f=scene();f.r.tick();const arrival=f.api.prepareRiftArrival({x:16,y:71,z:16});
 const returns=f.players.map(p=>f.api.returnToSpawn(p));
 await f.step(270);assert.equal((await arrival).x,48.5);assert((await Promise.all(returns)).every(Boolean));
 assert.equal(f.stats.peak,2);assert.equal(f.stats.returnPeak,1);assert.equal(f.r.state().phase,'active');
 assert.equal(f.tickets.size,0);assert.equal(f.saved().length,0);
});
test('DK-3 · un fallo al retirar el área no puede dejar un área viva olvidada por su registro',async()=>{
 const f=scene();f.cfg.failRemove=1;f.r.tick();await f.step(70);
 assert.equal(f.r.state().phase,'active');
 for(const id of f.tickets)assert(f.saved().some(v=>v.name===id),'sin registrar '+id);
 await f.step(250);assert.equal(f.tickets.size,0);assert.equal(f.saved().length,0);
});

const key='warland:rift_temporary_areas_v1';
const name='wl_rift_search_12';
function open(f,k=name,d=f.d){f.api.openRiftArea(d,'tickingarea add circle 0 80 0 2 '+k+' true',k)}
test('DK-3 · cero transitorio requiere otra lectura y una nueva alta no roba una reserva en retirada',async()=>{
 const f=scene();open(f);f.cfg.zero=1;f.api.closeRiftArea(f.d,name);
 assert.equal(f.saved().length,1);assert.throws(()=>open(f));assert(f.tickets.has(name));
 await f.step(25);assert(!f.tickets.has(name));open(f);
 await f.step(270);assert(f.tickets.has(name));assert.equal(f.saved().length,1);
 f.api.closeRiftArea(f.d,name);assert.equal(f.saved().length,0);
});
test('DK-3 · no tocar nombres externos, entradas inválidas o peticiones ajenas en otra dimensión',()=>{
 const f=scene(),alien={name:'external',dimension:f.d.id};f.props.set(key,JSON.stringify([alien]));
 f.tickets.add('external');open(f);
 f.api.closeRiftArea(f.ow,name);f.api.closeRiftArea(f.d,'external');
 assert.equal(f.commands.length,1);assert.equal(f.saved().length,2);assert(f.tickets.has(name));
 f.api.closeRiftArea(f.d,name);assert.deepEqual(f.saved(),[alien]);assert(f.tickets.has('external'));
});
test('DK-3 · al recargar distingue entrada propia, nombre obsoleto y datos externos, con fallo transitorio',async()=>{
 const f=scene(),alien={name:'wl_rift_search_X',dimension:f.d.id};
 f.props.set(key,JSON.stringify([alien,{name,dimension:f.d.id},{name:'wl_rift_search_55',dimension:f.d.id}]));
 f.tickets.add(name);f.cfg.failRemove=1;f.callbacks.worldLoad();
 assert(f.tickets.has(name));assert(f.saved().find(a=>a.name===name));
 await f.step(270);assert.equal(f.tickets.size,0);assert.deepEqual(f.saved(),[alien]);
 assert(!f.commands.some(c=>c.includes(alien.name)));
});
test('DK-3 · recuperación de error persistente acotada, sin bucle ni reserva ilimitada',async()=>{
 const f=scene();open(f);f.cfg.failRemove=100;f.api.closeRiftArea(f.d,name);
 await f.step(500);const n=f.commands.length;assert(n>=3&&n<=7);
 await f.step(1500);assert.equal(f.commands.length,n);assert(f.tickets.has(name));
 assert.deepEqual(f.saved(),[{name,dimension:f.d.id}]);
 f.cfg.failRemove=0;open(f,'wl_rift_search_22');assert(!f.tickets.has(name));
 f.api.closeRiftArea(f.d,'wl_rift_search_22');assert.equal(f.tickets.size,0);assert.equal(f.saved().length,0);
});
test('DK-3 · datos ilegibles no se reemplazan al iniciar o reservar',()=>{
 const f=scene();f.props.set(key,'[');f.callbacks.worldLoad();
 assert.throws(()=>open(f));assert.equal(f.props.get(key),'[');assert.equal(f.commands.length,0);
});
test('DK-3 · dos búsquedas como máximo y un regreso, incluso con solicitudes directas imprevistas',()=>{
 const f=scene();open(f);open(f,'wl_rift_search_13');
 assert.throws(()=>open(f,'wl_rift_search_14'));open(f,'wl_rift_return_1',f.ow);
 assert.throws(()=>open(f,'wl_rift_return_2',f.ow));
 assert.equal(f.stats.attempts,3);assert.equal(f.saved().length,3);
});

test('DK-3 · si se rechaza la escritura tras liberar, el siguiente intento solo corrige el registro',async()=>{
 const f=scene();open(f);
 const set=f.props.set.bind(f.props);let broken=true;
 f.props.set=(k,v)=>{if(k===key&&broken){broken=false;throw Error('busy')}return set(k,v)};
 f.api.closeRiftArea(f.d,name);
 assert.equal(f.tickets.size,0);assert.equal(f.saved().length,1);
 f.tickets.add(name);
 await f.step(270);assert(f.tickets.has(name));assert.equal(f.saved().length,0);
 assert.equal(f.commands.length,2);
});
