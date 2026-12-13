import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCampSlice,cleanCampSlice,validateCamp,sameOwnedCamp} from '../src/core/SmithCamp.js';
import {Journal} from '../src/core/Persistence.js';
import fs from 'node:fs';import path from 'node:path';import {pathToFileURL} from 'node:url';
const parent=path.resolve(import.meta.dirname,'..'),root=path.basename(parent)==='.test'?path.dirname(parent):parent;
const {campBlocks,smithResources}=await import(pathToFileURL(path.resolve(root,'../models_src/herrero/revision_03/integracion.mjs')).href);
const air={type:'minecraft:air',states:{}},stone={type:'minecraft:stone',states:{}},barrel={type:'minecraft:barrel',states:{}};
test('Campamento: conexiones de valla recalculadas por Bedrock no bloquean colocación/retirada; otros estados siguen protegidos',()=>{
 const fence={type:'minecraft:spruce_fence',states:{wood_type:'spruce','minecraft:connection_west':false}};
 const connected={type:fence.type,states:{...fence.states,'minecraft:connection_west':true}};
 assert.ok(sameOwnedCamp(fence,connected));
 assert.equal(sameOwnedCamp(fence,{...connected,states:{...connected.states,wood_type:'oak'}}),false);
 assert.equal(sameOwnedCamp(fence,{...connected,type:'minecraft:oak_fence'}),false);
 assert.equal(sameOwnedCamp({type:'minecraft:barrel',states:{facing_direction:1}},{type:'minecraft:barrel',states:{facing_direction:2}}),false);
 const f=fixture();f.r.cells[0].after=fence;const write=f.port.write;
 f.port.write=(p,v)=>write(p,v.type===fence.type?connected:v);
 buildCampSlice(f.r,f.port);f.r.phase='cleaning';cleanCampSlice(f.r,f.port);
 assert.deepEqual(f.blocks,[air,air]);
});
function fixture(){
 const data=new Map(),store={getDynamicProperty:k=>data.get(k),setDynamicProperty:(k,v)=>data.set(k,v)},journal=new Journal(store,validateCamp,'test');
 const r={schema:1,phase:'building',token:'A',anchor:{x:0,y:64,z:0},cells:[stone,barrel].map((after,x)=>({p:{x,y:64,z:0},before:air,after})),next:0,cleaned:[]};
 const blocks=[structuredClone(air),structuredClone(air)];let hasItems=false;
 const port={read:p=>blocks[p.x],write:(p,v)=>{blocks[p.x]=structuredClone(v);},save:r=>journal.write(r),occupiedInventory:p=>p.x===1&&hasItems};
 journal.write(r);return {r,blocks,port,journal,items:v=>hasItems=v};
}
test('Campamento: solo bloques vanilla, 7×7×3, posiciones únicas y colocación desde abajo',()=>{
 const plan=campBlocks();assert.equal(new Set(plan.map(c=>`${c.x},${c.y},${c.z}`)).size,plan.length);
 assert.ok(plan.every(c=>c.type.startsWith('minecraft:')&&Math.abs(c.x)<=3&&Math.abs(c.z)<=3&&c.y>=0&&c.y<3));
 assert.ok(plan.every((c,i)=>!i||c.y>=plan[i-1].y));
 for(const id of ['grindstone','anvil','barrel','blast_furnace','white_wool'])assert.ok(plan.some(c=>c.type==='minecraft:'+id));
 const files=smithResources();assert.equal(files['resource_packs/entity/smith_preview_camp.entity.json'],undefined);
 assert.deepEqual(files['behavior_packs/entities/smith_preview_camp.json']['minecraft:entity'].components,{'minecraft:instant_despawn':{}});
});
test('Campamento: corte antes/después de cada escritura recupera sin duplicar ni perder el original',()=>{
 for(const crashAfter of [false,true])for(const cut of [0,1]){
  const f=fixture(),write=f.port.write;let calls=0;
  f.port.write=(p,v)=>{if(calls++===cut){if(crashAfter)write(p,v);throw Error('power cut');}write(p,v);};
  assert.throws(()=>buildCampSlice(f.r,f.port));const recovered=f.journal.read();recovered.phase='cleaning';f.port.write=write;
  while(!cleanCampSlice(recovered,f.port,1).done){}
  assert.deepEqual(f.blocks,[air,air]);assert.equal(f.journal.read().phase,'idle');
 }
});
test('Campamento: un contenedor con objetos espera y se conserva; retirada posterior al vaciar',()=>{
 const f=fixture();buildCampSlice(f.r,f.port);f.r.phase='cleaning';f.items(true);
 assert.equal(cleanCampSlice(f.r,f.port).waiting,true);assert.deepEqual(f.blocks,[air,barrel]);
 assert.equal(f.r.phase,'cleaning');f.items(false);assert.equal(cleanCampSlice(f.r,f.port).done,true);assert.deepEqual(f.blocks,[air,air]);
});
test('Campamento: entrada de un jugador entre tandas impide encerrarlo y recupera lo colocado',()=>{
 const f=fixture();buildCampSlice(f.r,f.port,1);f.port.blockedByPlayer=()=>true;
 assert.throws(()=>buildCampSlice(f.r,f.port),/jugador/);assert.equal(f.r.next,1);
 assert.deepEqual(f.blocks[1],air);f.r.phase='cleaning';cleanCampSlice(f.r,f.port);
 assert.deepEqual(f.blocks,[air,air]);
});
test('Campamento: cambios ajenos sobreviven y una retirada interrumpida se reconcilia sin reponer bloques',()=>{
 const f=fixture();buildCampSlice(f.r,f.port);f.blocks[0]={type:'minecraft:diamond_block',states:{}};f.r.phase='cleaning';
 const save=f.port.save;let first=true;f.port.save=r=>{if(first){first=false;throw Error('save failed');}save(r);};
 assert.throws(()=>cleanCampSlice(f.r,f.port));const r=f.journal.read();r.phase='cleaning';f.port.save=save;
 cleanCampSlice(r,f.port);assert.equal(f.blocks[0].type,'minecraft:diamond_block');assert.deepEqual(f.blocks[1],air);
});
test('Campamento: datos corruptos, posiciones ajenas y presupuesto de trabajo limitado',()=>{
 const f=fixture();buildCampSlice(f.r,f.port,1);assert.equal(f.r.next,1);assert.equal(f.r.phase,'building');
 for(const change of [r=>r.cells[0].p.x=200,r=>r.cells[0].before.type='minecraft:chest',r=>r.next=9,r=>r.cleaned=[0,0]]){const r=structuredClone(f.r);change(r);assert.throws(()=>validateCamp(r));}
});

test('Campamento: la flor reemplazada conserva su registro y vuelve al retirar tras recarga',()=>{
 const f=fixture(),flower={type:'minecraft:poppy',states:{}};
 f.r.cells[0].before=flower;f.blocks[0]=flower;
 buildCampSlice(f.r,f.port);const resumed=f.journal.read();resumed.phase='cleaning';
 assert.ok(cleanCampSlice(resumed,f.port).done);assert.deepEqual(f.blocks[0],flower);
 for(const id of ['minecraft:large_fern','minecraft:hopper','custom:flower']){
  f.r.cells[0].before={type:id,states:{}};assert.throws(()=>validateCamp(f.r));
 }
});
