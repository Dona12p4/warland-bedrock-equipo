import fs from 'node:fs';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import vm from 'node:vm';
const dir='packs/behavior_packs/WARLAND_Dark_BP/scripts/';
const src=f=>fs.readFileSync(dir+f+'.js','utf8').replaceAll('\r','').replace(/^import .*$/gm,'').replaceAll('export ','');
const t=src('terrain'),landing='wl_umbral_landing_script';
function rig(){
 let now=0,first=true,created=0,finalized=0,removes=0,writes=0;
 const state={command:false,ready:false,failRemove:false,refuse:false},held=new Set(['otra_reserva']),timers=[],commands=[];
 const clock={runTimeout(fn,n){if(n<=8&&n!==2)queueMicrotask(fn);else timers.push({at:now+n,fn})}};
 const manager={
  hasCapacity:()=>held.size<2&&!state.refuse,hasTickingArea:n=>held.has(n),
  removeTickingArea(n){if(state.failRemove)throw Error('remove blocked');assert.equal(n,landing);removes++;held.delete(n)},
  async createTickingArea(n){created++;if(first){first=false;throw Error('rejected')}assert(!held.has(n));held.add(n)}
 };
 const d={runCommand(c){commands.push(c);return {successCount:+state.command}},isChunkLoaded:()=>true};
 const c={world:{getDimension:()=>d,afterEvents:{worldLoad:{subscribe(){}}},tickingAreaManager:manager},DIM:'the_end',cfg:{arrival:{x:0,z:0}},system:clock,hasGeneratedRecord:()=>state.ready,shellPresent:()=>state.ready,ensureChunk:async()=>{writes++},terrainAt:()=>({floor:78})};
 const api=vm.runInNewContext(t.slice(t.indexOf('function removeTicket'),t.indexOf('const streaming='))+'\n;({prepareArrival,leaseTerrain})',c);
 const prepare=(finalize=b=>{finalized++;return b})=>api.prepareArrival(finalize);
 function advance(stamp){now=stamp;for(const timer of timers.filter(v=>v.at<=stamp)){timers.splice(timers.indexOf(timer),1);timer.fn()}}
 async function orphan(){
  await assert.rejects(prepare(),/reservar/);
  advance(240);assert.equal(timers.length,0);advance(241);held.add(landing);
 }
 return {prepare,orphan,held,advance,state,counts:()=>({created,removes,finalized,writes}),commands,
 preview:()=>api.leaseTerrain(d,'wl_ash_preview',0,0,2,async()=>true)};
}
test('DK-1b · reserva que se materializa al tick 241 con el último cupo ocupado',async()=>{
 const f=rig();await f.orphan();const to=await f.prepare();assert.equal(to.y,79);
 assert.deepEqual(f.counts(),{created:2,removes:2,finalized:1,writes:25});assert.deepEqual([...f.held],['otra_reserva']);
});
for(const mode of ['ready','command'])test('DK-1b · llegada por '+mode+' recupera el cupo de la petición rechazada',async()=>{
 const f=rig();await f.orphan();f.state[mode]=true;const start=f.commands.length;
 assert.equal((await f.prepare()).y,79);
 assert.deepEqual([...f.held],['otra_reserva']);assert.equal(f.counts().created,1);
 if(mode==='ready'){assert.equal(f.commands.length,start);assert.equal(f.counts().writes,0)}
});
test('DK-1b · las revisiones anteriores no quitan la reserva del nuevo viajero',async()=>{
 const f=rig();await assert.rejects(f.prepare(),/reservar/);
 const result=await f.prepare(async()=>{f.advance(500);assert(f.held.has(landing));return 'ok'});
 assert.equal(result,'ok');assert.equal(f.counts().removes,1);assert.deepEqual([...f.held],['otra_reserva']);
});
test('DK-1b · si no se pudo retirar, otro intento puede recuperarse sin duplicar el trabajo',async()=>{
 const f=rig();await f.orphan();f.state.failRemove=true;await assert.rejects(f.prepare());
 assert.equal(f.counts().writes,0);f.state.failRemove=false;await f.prepare();
 assert.equal(f.counts().writes,25);assert.equal(f.counts().finalized,1);assert.deepEqual([...f.held],['otra_reserva']);
});
test('DK-1b · no quitar reservas sin rechazo comprobado ni al abrir una vista previa',async()=>{
 const f=rig();f.held.add(landing);await assert.rejects(f.prepare(),/reservar/);assert.equal(f.counts().removes,0);
 f.held.delete(landing);await f.orphan();f.state.command=true;await f.preview();
 assert(f.held.has(landing));assert.equal(f.counts().removes,0);
});
test('DK-1b · una segunda llamada no puede arrancar durante una reserva de script activa',async()=>{
 const f=rig();await assert.rejects(f.prepare(),/reservar/);
 await f.prepare(async()=>{f.state.command=true;const n=f.commands.length;await assert.rejects(f.prepare());assert.equal(f.commands.length,n);assert(f.held.has(landing))});
 assert.equal(f.counts().writes,25);assert.equal(f.counts().removes,1);
});
test('DK-1b · una segunda operación no puede retirar el área de comando de una llegada en curso',async()=>{
 const f=rig();f.state.command=true;
 await f.prepare(async()=>{const n=f.commands.length;await assert.rejects(f.prepare(),/preparando/);assert.equal(f.commands.length,n)});
 assert.equal(f.counts().writes,25);assert.equal(f.commands.filter(x=>x.includes(' add ')).length,1);
});
test('DK-1b · fallo al soltar una reserva propia no repite la operación ni pierde su recuperación',async()=>{
 const f=rig();await assert.rejects(f.prepare(),/reservar/);
 await f.prepare(()=>{f.state.failRemove=true;return 1});assert(f.held.has(landing));
 f.state.failRemove=false;f.advance(100);assert(!f.held.has(landing));assert.equal(f.counts().writes,25);
});
