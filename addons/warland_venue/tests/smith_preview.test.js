import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {previewAnchor,clearPreviewSite,manualSmithSites,smithSurface,smithOutsideExclusions,campReplaceable} from '../src/core/SmithPreviewPlacement.js';
const parent=path.resolve(import.meta.dirname,'..'),root=path.basename(parent)==='.test'?path.dirname(parent):parent;
// Historical R2 artifact stays readable; current R3 has its own transaction tests.
const {smithResources,SMITH_PREVIEW:C}=await import(pathToFileURL(path.resolve(root,'../models_src/herrero/revision_02/integracion.mjs')).href);
const files=smithResources(),read=n=>JSON.parse(fs.readFileSync(path.resolve(root,'../models_src/herrero/revision_01',n),'utf8'));
const stone={typeId:'minecraft:stone',isAir:false,isLiquid:false},air={typeId:'minecraft:air',isAir:true,isLiquid:false};
test('Herrero preview: lectura acotada, plantas sin destruir y rechazo sin escribir ante hueco/agua/cofre',()=>{
 const center={x:.5,y:64,z:.5};let reads=0;
 const flat=p=>{reads++;return p.y===63?stone:air;};
 assert.equal(clearPreviewSite(center,flat),true);assert.equal(reads,196);
 assert.equal(clearPreviewSite(center,p=>p.y===63?stone:{typeId:'minecraft:short_grass',isAir:false,isLiquid:false}),true);
 for(const obstacle of [undefined,{...stone,typeId:'minecraft:chest'},{...air,typeId:'minecraft:water',isAir:false,isLiquid:true}]){
  assert.equal(clearPreviewSite(center,p=>p.x===0&&p.z===0&&p.y===64?obstacle:flat(p)),false);
 }
 assert.equal(clearPreviewSite(center,p=>p.x===2&&p.y===63?air:flat(p)),false);
 assert.equal(clearPreviewSite(center,()=>{throw Error('unloaded');}),false);
});
test('Herrero preview: anclaje horizontal a siete bloques incluso mirando arriba',()=>{
 assert.deepEqual(previewAnchor({x:0,y:64,z:0},{x:0,y:1,z:0}),{x:.5,y:64,z:7.5});
 assert.deepEqual(previewAnchor({x:0,y:64,z:0},{x:1,y:.9,z:0}),{x:7.5,y:64,z:.5});
});
test('Herrero: nueve centros delante, suelo real bajo flores, alternativa elevada y exclusiones',()=>{
 const sites=manualSmithSites({x:0,y:64,z:0},{x:0,y:-1,z:0});
 assert.equal(new Set(sites.map(p=>p.x+','+p.z)).size,9);
 assert.deepEqual(sites[0],{x:0,y:64,z:7});
 const b=id=>({...stone,typeId:'minecraft:'+id});
 const read=p=>p.y<=65?stone:p.y===66?(p.x===0&&p.z===7?b('chest'):b('poppy')):air;
 const available=sites.map(s=>smithSurface(s,read)).filter(a=>a&&clearPreviewSite(a,read));
 assert.deepEqual(available[0],{x:4,y:66,z:7});
 assert.equal(smithSurface({x:0,y:90,z:0},read),undefined);
 assert.equal(smithSurface(sites[0],()=>{throw Error('chunk');}),undefined);
 assert.equal(smithOutsideExclusions(4,7,[{dimension:'minecraft:overworld',min:{x:20,z:0},max:{x:21,z:7}}]),false);
 assert.equal(smithOutsideExclusions(4,7,[{dimension:'minecraft:nether',min:{x:20,z:0},max:{x:21,z:7}}]),true);
});
test('Herrero: helechos altos admisibles solo fuera de las columnas de obra',()=>{
 const center={x:0,y:64,z:0};
 const withFern=(x,z)=>p=>p.y===63?stone:(p.x===x&&p.z===z&&p.y<66?{...stone,typeId:'minecraft:large_fern'}:air);
 assert.equal(clearPreviewSite(center,withFern(-3,-3)),false);
 const unused=Array.from({length:49},(_,i)=>[i%7-3,Math.floor(i/7)-3]).filter(([x,z])=>clearPreviewSite(center,withFern(x,z)));
 assert.ok(unused.length>0);
 assert.equal(campReplaceable('minecraft:large_fern'),false);
});
test('Herrero preview: partición conserva cada cubo aprobado, excluye solo el suelo de estudio y no duplica al NPC',()=>{
 const source=read('campamento.geo.json')['minecraft:geometry'][0];
 const camp=files['resource_packs/models/entity/smith_preview_camp.geo.json']['minecraft:geometry'][0];
 const npc=files['resource_packs/models/entity/smith_preview_npc.geo.json']['minecraft:geometry'][0];
 const combined=[...camp.bones,...npc.bones];assert.equal(new Set(combined.map(b=>b.name)).size,combined.length);
 const expected=source.bones.filter(b=>b.name!=='suelo_estudio');assert.equal(combined.length,expected.length);
 for(const b of expected){const actual=combined.find(c=>c.name===b.name);assert.ok(actual,b.name);assert.deepEqual(actual.cubes,b.cubes);assert.deepEqual(actual.pivot,b.pivot);assert.deepEqual(actual.rotation,b.rotation);}
 assert.ok(!camp.bones.some(b=>b.name.startsWith('npc_')));assert.deepEqual(C.npcOffset,{x:0,y:0,z:0});
});
test('Herrero preview: martillado y chispas en el mismo reloj nativo, sin propiedades por tick ni cambios de curvas',()=>{
 const work=read('campamento.animation.json').animations['animation.warland_venue.herrero.estudio_forja'];
 const npc=Object.values(files['resource_packs/animations/smith_preview_npc.animation.json'].animations)[0];
 assert.deepEqual(npc.bones.npc_brazo_derecho,work.bones.npc_brazo_derecho);assert.deepEqual(npc.bones.chispas_estudio,work.bones.chispas_estudio);
 assert.equal(npc.animation_length,1.6);assert.equal(npc.loop,true);assert.equal(npc.anim_time_update,undefined);
 for(const kind of ['camp','npc']){
  const bp=files[`behavior_packs/entities/smith_preview_${kind}.json`]['minecraft:entity'];
  assert.equal(bp.description.identifier,C[kind]);assert.equal(bp.description.properties,undefined);
  assert.equal(bp.components['minecraft:physics'].has_collision,false);assert.equal(bp.components['minecraft:damage_sensor'].triggers[0].deals_damage,false);
  const geo=files[`resource_packs/models/entity/smith_preview_${kind}.geo.json`]['minecraft:geometry'][0];
  const bones=new Set(geo.bones.map(b=>b.name));for(const b of geo.bones)if(b.parent)assert.ok(bones.has(b.parent),b.parent);
  const a=Object.values(files[`resource_packs/animations/smith_preview_${kind}.animation.json`].animations)[0];
  for(const b of Object.keys(a.bones))assert.ok(bones.has(b),b);
 }
});

test('Previsualizar: recorte y relleno de un bloque con restauración de la flor en orden inverso',async()=>{
 const {surveySmithCamp}=await import('../src/core/SmithPreviewPlacement.js');
 const center={x:0,y:64,z:0};
 const p=(x,y,z)=>({x,y,z});
 const material=(x,y,z)=>{
  if(x===1&&z===0&&y===65)return 'poppy';
  if(x===1&&z===0&&y===64)return 'grass_block';
  if(x===2&&z===0&&y===63)return 'air';
  return y<64?'deepslate':'air';
 };
 const result=surveySmithCamp(center,({x,y,z})=>{
  const id=material(x,y,z);return {typeId:'minecraft:'+id,isAir:id==='air',isLiquid:false};
 });
 assert.deepEqual(result,[
  {p:p(1,65,0),type:'minecraft:air'}, {p:p(1,64,0),type:'minecraft:air'}, {p:p(2,63,0),type:'minecraft:dirt'},
 ]);
});

test('Previsualizar: los materiales del vídeo admiten estructura; inventarios y soportes inseguros permanecen protegidos',async()=>{
 const {structureGround,firmStructureGround}=await import('../src/core/StructureTerrain.js');
 for(const id of ['iron_ore','deepslate','cracked_deepslate_bricks','deepslate_bricks'])assert.ok(firmStructureGround('minecraft:'+id));
 for(const id of ['brewing_stand','lectern','shulker_box','chest','command_block','unknown'])assert.ok(!structureGround.has('minecraft:'+id));
 assert.equal(firmStructureGround('minecraft:powder_snow'),false);
});
