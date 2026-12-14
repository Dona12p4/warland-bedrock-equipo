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

test('El tótem conserva el icono propio y usa el render nativo de ítem en ambas manos',()=>{
 const item=read('behavior_packs/items/primordial_totem.json')['minecraft:item'];
 assert.equal(item.description.identifier,TOTEM.item);
 assert.equal(item.components['minecraft:cooldown'].duration,TOTEM.cooldownMs/1000);
 assert.equal(item.components['minecraft:cooldown'].category,TOTEM.cooldown);
 assert.equal(item.components['minecraft:allow_off_hand'],true);
 assert.equal(item.components['minecraft:hand_equipped'],false);
 assert.deepEqual(item.components[TOTEM.component],{});
 assert.equal(item.components['minecraft:interact_button'],'action.interact.warland_venue.totem_roar');
 const atlas=read(rp+'textures/item_texture.json').texture_data;
 const icon=atlas[item.components['minecraft:icon'].textures.default].textures;
 assert.equal(icon,'textures/items/warland_venue_primordial_totem');
 const png=fs.readFileSync(rp+icon+'.png');
 assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20),png[25]],[32,32,6]);
 for(const file of fs.readdirSync(rp+'attachables').filter(name=>name.endsWith('.json'))){
  const {description}=read(rp+'attachables/'+file)['minecraft:attachable'];
  assert.notEqual(description.identifier,TOTEM.item);
  assert.equal(Object.hasOwn(description.item??{},TOTEM.item),false);
 }
 assert.equal(fs.existsSync(rp+'models/entity/primordial_totem.geo.json'),false);
});

test('El rugido conserva ambos gestos del jugador y el estudio conserva su animación de talla',()=>{
 const animations=read(rp+'animations/primordial_totem.animation.json').animations;
 for(const arm of ['leftArm','rightArm']){
  const animation=animations['animation.warland_venue.totem_arm_'+arm];
  assert.equal(animation.animation_length,2.4);
  assert.deepEqual(Object.keys(animation.bones),[arm]);
  assert.deepEqual(animation.bones[arm].rotation['2.4'],[0,0,0]);
 }
 const studio=read('../models_src/items/totem_rugido_primordial/revision_01/totem.bbmodel');
 const roar=studio.animations.find(clip=>clip.name.endsWith('.rugido'));
 assert.equal(roar.length,2.4);
 assert.ok(Object.values(roar.animators).some(track=>track.keyframes.some(key=>key.interpolation==='catmullrom'&&key.time===.76)));
});
