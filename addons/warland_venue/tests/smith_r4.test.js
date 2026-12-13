import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {cleanCampSlice,validateCamp} from '../src/core/SmithCamp.js';
const parent=path.resolve(import.meta.dirname,'..'),root=path.basename(parent)==='.test'?path.dirname(parent):parent;
const source=path.resolve(root,'../models_src/herrero');
const read=p=>JSON.parse(fs.readFileSync(path.join(source,p),'utf8'));
const r4=await import(pathToFileURL(path.join(source,'revision_04/integracion.mjs')));
const r3=await import(pathToFileURL(path.join(source,'revision_03/integracion.mjs')));

test('Herrero R4: exportación conserva 33 cubos, cada UV aprobada y PNG exacto de Blockbench',()=>{
 const model=read('revision_04/herrero.bbmodel'),resources=r4.smithResources(),geo=resources['resource_packs/models/entity/smith_preview_npc.geo.json'];
 const old=r3.smithResources()['resource_packs/models/entity/smith_preview_npc.geo.json'];
 const withoutUV=g=>{g=structuredClone(g);for(const bone of g['minecraft:geometry'][0].bones)for(const c of bone.cubes??[])delete c.uv;return g;};
 assert.deepEqual(withoutUV(geo),withoutUV(old));
 assert.equal(model.elements.length,33);let faces=0,cubes=0;
 const elements=new Map(model.elements.map(e=>[e.uuid,e]));
 const groups=new Map(model.groups.map(g=>[g.uuid,g]));
 function visit(nodes){for(const node of nodes){if(typeof node==='string')continue;
  const name=node.name??groups.get(node.uuid)?.name,bone=geo['minecraft:geometry'][0].bones.find(b=>b.name===name);
  assert.ok(bone,name);let i=0;
  for(const id of node.children??[])if(typeof id==='string'&&elements.has(id)){
   const e=elements.get(id),cube=bone.cubes[i++];assert.ok(cube);cubes++;
   for(const [f,{uv:[u,v,u1,v1]}] of Object.entries(e.faces)){
    const flipped=f==='up'||f==='down';
    assert.deepEqual(cube.uv[f],{uv:flipped?[u1,v1]:[u,v],uv_size:flipped?[u-u1,v-v1]:[u1-u,v1-v]},e.name+'/'+f);faces++;
   }
  }visit((node.children??[]).filter(n=>typeof n==='object'));
 }}visit(model.outliner);assert.equal(cubes,33);assert.equal(faces,198);
 const png=fs.readFileSync(path.join(source,'revision_04/herrero_atlas.png'));
 assert.deepEqual(Buffer.from(model.textures[0].source.split(',')[1],'base64'),png);
 // Historical R4 remains reproducible; the current runtime may use a later revision.
 assert.deepEqual(resources['resource_packs/animations/smith_preview_npc.animation.json'],r3.smithResources()['resource_packs/animations/smith_preview_npc.animation.json']);
});

test('Herrero R4: distribución aprobada, sin superposición NPC/yunque y carpa conservada',()=>{
 const old=r3.campBlocks(),plan=r4.campBlocks(),npc=r4.SMITH_PREVIEW.npcOffset;
 assert.equal(plan.length,30);assert.equal(new Set(plan.map(c=>JSON.stringify([c.x,c.y,c.z]))).size,30);
 assert.deepEqual(plan.filter(c=>c.type==='minecraft:barrel'),old.filter(c=>c.type==='minecraft:barrel'&&c.z===-3));
 assert.ok(!plan.some(c=>['minecraft:crafting_table','minecraft:spruce_slab'].includes(c.type)));
 for(const id of ['anvil','grindstone','blast_furnace','soul_campfire','chiseled_polished_blackstone']){
  const a=old.find(c=>c.type==='minecraft:'+id),b=plan.find(c=>c.type===a.type);
  assert.deepEqual(b,{...a,z:a.z+(['anvil','grindstone'].includes(id)?-1:1)});
 }
 const tent=p=>p.filter(c=>c.type.endsWith('_wool')||['minecraft:spruce_fence','minecraft:spruce_planks'].includes(c.type));
 assert.deepEqual(tent(plan),tent(old));assert.deepEqual(npc,{x:0,y:0,z:-1});
 assert.ok(!plan.some(c=>c.x===npc.x&&c.z===npc.z&&c.y<2));
 assert.ok(plan.every(c=>Math.abs(c.x)<=3&&Math.abs(c.z)<=3&&c.y>=0&&c.y<=2));
});

test('Herrero R4: diario de 0.1.67 retira sus 33 posiciones antiguas sin usar el plano nuevo',()=>{
 const air={type:'minecraft:air',states:{}},anchor={x:0,y:64,z:0},key=p=>JSON.stringify(p);
 const cells=r3.campBlocks().map(c=>({p:{x:c.x,y:c.y+64,z:c.z},before:air,after:{type:c.type,states:c.states}}));
 const blocks=new Map(cells.map(c=>[key(c.p),c.after]));
 const record={schema:1,phase:'cleaning',token:'legacy-R3',anchor,cells,next:cells.length,cleaned:[]};validateCamp(record);
 const port={read:p=>blocks.get(key(p))??air,write:(p,v)=>blocks.set(key(p),v),occupiedInventory:()=>false,save:r=>validateCamp(r)};
 for(let i=0;i<10&&record.phase!=='idle';i++)cleanCampSlice(record,port);
 assert.equal(record.phase,'idle');assert.equal(record.cleaned.length,33);assert.ok([...blocks.values()].every(v=>v.type==='minecraft:air'));
});
