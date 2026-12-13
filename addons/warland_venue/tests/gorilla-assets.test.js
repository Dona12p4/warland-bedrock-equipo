import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {TOTEM} from '../src/config/PrimordialTotem.js';
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const rp='resource_packs/';

test('gorilla source textures and vertices are carried into the runtime resource pack',()=>{
 const source=read('../models_src/colosos/gorila/revision_02/gorila.bbmodel');
 const geo=read(rp+'models/entity/gorilla.geo.json')['minecraft:geometry'][0];
 assert.equal(geo.bones.reduce((n,b)=>n+(b.cubes?.length??0),0),source.elements.length);
 assert.deepEqual(fs.readFileSync(rp+'textures/entity/warland_venue/gorilla.png'),
  Buffer.from(source.textures[0].source.split(',')[1],'base64'));
 const animations=read(rp+'animations/gorilla.animation.json').animations;
 for(const [name,clip] of Object.entries(animations)){
  for(const [time,[x,y,z]] of Object.entries(clip.bones.raiz?.position??{})){
   assert.equal(x,0);assert.equal(z,0);
   if(name.endsWith('.salto')&&Number(time)>1.1&&Number(time)<1.3)assert.ok(y<4,'server owns the jump parabola');
  }
 }
});

test('totem cooldown and identifier match runtime and approved clip remains curved',()=>{
 const item=read('behavior_packs/items/primordial_totem.json')['minecraft:item'];
 const attach=read(rp+'attachables/primordial_totem.json')['minecraft:attachable'].description;
 assert.equal(item.description.identifier,TOTEM.item);assert.equal(attach.identifier,TOTEM.item);
 assert.equal(item.components['minecraft:cooldown'].duration,TOTEM.cooldownMs/1000);
 assert.equal(item.components['minecraft:cooldown'].category,TOTEM.cooldown);
 assert.equal(item.components['minecraft:allow_off_hand'],true);
 const animations=read(rp+'animations/primordial_totem.animation.json').animations;
 const roar=animations['animation.warland_venue.totem_rugido_primordial.rugido'];
 assert.equal(roar.animation_length,2.4);
 const keys=roar.bones.agarre.rotation;
 assert.deepEqual(keys['0'].post,[0,0,0]);
 assert.deepEqual(keys['2.4'].post,[0,0,0]);
 assert.equal(keys['0.76'].lerp_mode,'catmullrom');
});
