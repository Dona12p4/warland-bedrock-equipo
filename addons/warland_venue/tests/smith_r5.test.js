import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';import path from 'node:path';import {pathToFileURL} from 'node:url';
const parent=path.resolve(import.meta.dirname,'..'),root=path.basename(parent)==='.test'?path.dirname(parent):parent;
const source=path.resolve(root,'../models_src/herrero');
const read=p=>JSON.parse(fs.readFileSync(path.join(source,p),'utf8'));
const old=await import(pathToFileURL(path.join(source,'revision_04/integracion.mjs')));
const now=await import(pathToFileURL(path.join(source,'revision_05/integracion.mjs')));
test('Herrero R5: izquierda vista de frente + atrás; solo NPC/yunque cambian de posición',()=>{
 assert.deepEqual(now.SMITH_PREVIEW.npcOffset,{x:1,y:0,z:0});
 const a=old.campBlocks(),b=now.campBlocks();assert.equal(b.length,30);
 assert.deepEqual(b.find(c=>c.type==='minecraft:anvil'),{...a.find(c=>c.type==='minecraft:anvil'),x:1,z:-1});
 assert.deepEqual(b.filter(c=>c.type!=='minecraft:anvil'),a.filter(c=>c.type!=='minecraft:anvil'));
 assert.ok(!b.some(c=>c.x===1&&c.z===0&&c.y<2));assert.equal(new Set(b.map(c=>`${c.x},${c.y},${c.z}`)).size,30);
});
test('Herrero R5: mismas UV/cubos, martillo alineado 90° y textura runtime exacta de Blockbench',()=>{
 const a=read('revision_04/herrero.bbmodel'),b=read('revision_05/herrero.bbmodel');
 assert.deepEqual(b.elements.filter(e=>e.type==='cube'),a.elements);assert.equal(b.elements.filter(e=>e.type==='cube').length,33);
 for(const group of b.groups){const previous=a.groups.find(g=>g.uuid===group.uuid);assert.ok(previous);assert.deepEqual(group,group.name==='martillo_mano'?{...previous,rotation:[0,90,0]}:previous);}
 const png=fs.readFileSync(path.join(source,'revision_05/herrero_atlas.png'));
 assert.deepEqual(Buffer.from(b.textures[0].source.split(',')[1],'base64'),png);
 assert.deepEqual(fs.readFileSync(path.join(root,'resource_packs/textures/entity/warland_venue/herrero_atlas.png')),png);
 // Lower striking corner after local Y=90 and arm X=76: near the anvil top Y=16.
 const rad=76*Math.PI/180,tipY=23+(4-23)*Math.cos(rad)-2.5*Math.sin(rad);
 assert.ok(Math.abs(tipY-16)<.05);assert.ok(Math.abs(Math.cos(rad))<.25,'head long axis mostly vertical at contact');
});
test('Herrero R5: dos ráfagas del timeline, locator existente, 12 chispas finitas y sin reloj de script',()=>{
 const f=now.smithResources(),a=f['resource_packs/animations/smith_preview_npc.animation.json'].animations['animation.warland_venue.smith_preview_npc'];
 assert.deepEqual(a.bones,old.smithResources()['resource_packs/animations/smith_preview_npc.animation.json'].animations['animation.warland_venue.smith_preview_npc'].bones);
 assert.deepEqual(Object.keys(a.particle_effects),['0.9667']);const events=a.particle_effects['0.9667'];assert.equal(events.length,2);
 const map=f['resource_packs/entity/smith_preview_npc.entity.json']['minecraft:client_entity'].description.particle_effects;
 const bones=f['resource_packs/models/entity/smith_preview_npc.geo.json']['minecraft:geometry'][0].bones;
 let count=0;for(const e of events){assert.equal(e.bind_to_actor,false);assert.ok(bones.some(b=>b.locators?.[e.locator]));
  const id=map[e.effect],p=Object.values(f).find(v=>v.particle_effect?.description.identifier===id).particle_effect,c=p.components;
  count+=c['minecraft:emitter_rate_instant'].num_particles;assert.ok(c['minecraft:particle_lifetime_expression'].max_lifetime<.5);assert.ok(c['minecraft:emitter_lifetime_once']);assert.equal(c['minecraft:emitter_lifetime_looping'],undefined);
  assert.ok(fs.existsSync(path.join(root,'resource_packs',p.description.basic_render_parameters.texture+'.png')));
 }assert.equal(count,12);
});
