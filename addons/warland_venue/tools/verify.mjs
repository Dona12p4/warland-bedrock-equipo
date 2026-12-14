import {alloyRecipes} from './colossus_alloys.mjs';
import {EQUIPMENT_CATALOG,EQUIPMENT_ITEMS,EQUIPMENT_RESOURCES,EQUIPMENT_TEXTURES,EQUIPMENT_REMOVED_RESOURCES} from './equipment_assets.mjs';
import {HORIZON_ID,HORIZON_RESOURCES,HORIZON_ATLAS} from './horizon_bow_assets.mjs';
import {DAGGERS_ID,DAGGERS_RESOURCES,DAGGERS_ATLAS,DAGGERS_TEXTS} from './daggers_assets.mjs';
import fs from 'node:fs';
import {smithResources,SMITH_PREVIEW} from './herrero_assets.mjs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {PRESENTATION} from '../behavior_packs/scripts/config/Constants.js';
import {LIGHT_ANCHOR_Y} from '../behavior_packs/scripts/config/PresentationV3.js';
import {FRACTURED_CELLS,FRACTURED_SOURCE_SHA256} from '../behavior_packs/scripts/events/meteor/FracturedBodyData.js';
import {CONTACT_PRISMS,CONTACT_POSES,CONTACT_PIVOT} from '../behavior_packs/scripts/events/meteor/ContactGeometryData.js';
import {renderAnchorBounds,containsRenderBounds} from './render_anchor_bounds.mjs';
import {ASTRAL_CATALOG,ASTRAL_ITEMS,ASTRAL_RECIPES} from './astral_progression.mjs';
const root=path.resolve(import.meta.dirname,'..');
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const pkg=read('package.json'),bp=read('behavior_packs/manifest.json'),rp=read('resource_packs/manifest.json');
for(const [file,value] of Object.entries(smithResources()))assert.deepEqual(read(file),value,file);
for(const kind of ['npc']){
 const b=read(`behavior_packs/entities/smith_preview_${kind}.json`)['minecraft:entity'];
 const r=read(`resource_packs/entity/smith_preview_${kind}.entity.json`)['minecraft:client_entity'].description;
 const g=read(`resource_packs/models/entity/smith_preview_${kind}.geo.json`)['minecraft:geometry'][0];
 const a=read(`resource_packs/animations/smith_preview_${kind}.animation.json`).animations;
 assert.equal(b.description.identifier,SMITH_PREVIEW[kind]);assert.equal(r.identifier,b.description.identifier);assert.equal(r.geometry.default,g.description.identifier);
 for(const id of Object.values(r.animations)){assert.ok(a[id]);for(const name of Object.keys(a[id].bones))assert.ok(g.bones.some(b=>b.name===name),name);}
 assert.ok(fs.existsSync(path.join(root,'resource_packs',r.textures.default+'.png')));
}
for(const [file,value] of Object.entries(DAGGERS_RESOURCES))assert.deepEqual(read(file),value,file);
assert.equal(read('behavior_packs/items/shadow_daggers.json')['minecraft:item'].description.identifier,DAGGERS_ID);
for(const [key,entry] of Object.entries(DAGGERS_ATLAS)){
 assert.deepEqual(read('resource_packs/textures/item_texture.json').texture_data[key],entry);
 assert.ok(fs.existsSync(path.join(root,'resource_packs',entry.textures+'.png')));
}
for(const [lang,text] of Object.entries(DAGGERS_TEXTS))assert.ok(fs.readFileSync(path.join(root,`resource_packs/texts/${lang}.lang`),'utf8').includes(text));
const daggersSource=read('../models_src/items/weapons/shadow_daggers/revision_01/procedencia.json');
for(const [name,hash] of Object.entries(daggersSource.textures))assert.equal(createHash('sha256').update(fs.readFileSync(path.join(root,'resource_packs/textures/items/warland_meteor_'+name))).digest('hex'),hash);
assert.ok(fs.existsSync(path.join(root,'resource_packs',read('resource_packs/particles/shadow_step.json').particle_effect.description.basic_render_parameters.texture+'.png')));
const daggersAttach=read('resource_packs/attachables/shadow_daggers.json')['minecraft:attachable'].description;
const daggersGeometry=read('resource_packs/models/entity/shadow_daggers.geo.json')['minecraft:geometry'][0];
const daggersAnimations=read('resource_packs/animations/shadow_daggers.animation.json').animations;
const daggersControllers=read('resource_packs/render_controllers/shadow_daggers.render_controllers.json').render_controllers;
assert.equal(daggersAttach.identifier,DAGGERS_ID);
assert.equal(daggersAttach.geometry.default,daggersGeometry.description.identifier);
for(const id of Object.values(daggersAttach.animations))assert.ok(daggersAnimations[id],id);
for(const id of daggersAttach.render_controllers)assert.ok(daggersControllers[id],id);
const daggerBones=new Set(daggersGeometry.bones.map(b=>b.name));
for(const animation of Object.values(daggersAnimations))for(const bone of Object.keys(animation.bones))assert.ok(daggerBones.has(bone),bone);
for(const [file,value] of Object.entries(HORIZON_RESOURCES))assert.deepEqual(read(file),value,file);
const bowAttach=read('resource_packs/attachables/horizon_bow.json')['minecraft:attachable'].description;
assert.equal(bowAttach.identifier,HORIZON_ID);
const bowRender=read('resource_packs/render_controllers/horizon_bow.render_controllers.json').render_controllers[bowAttach.render_controllers[0]];
for(const ref of bowRender.arrays.geometries['array.bow_geo_frames'])assert.ok(bowAttach.geometry[ref.replace('geometry.','')],ref);
for(const ref of bowRender.arrays.textures['array.bow_texture_frames'])assert.ok(bowAttach.textures[ref.replace('texture.','')],ref);
for(const [key,entry] of Object.entries(HORIZON_ATLAS))assert.deepEqual(read('resource_packs/textures/item_texture.json').texture_data[key],entry);
for(const [alias,texture] of Object.entries(bowAttach.textures))if(alias!=='enchanted')assert.ok(fs.existsSync(path.join(root,'resource_packs',texture+'.png')),texture);
assert.equal(FRACTURED_CELLS.length,281);assert.equal(FRACTURED_CELLS.filter(c=>c.core).length,24);
assert.equal(FRACTURED_SOURCE_SHA256,createHash('sha256').update(fs.readFileSync(path.resolve(root,'../models_src/meteorito/revisiones/revision_08/estudio.json'))).digest('hex'));
assert.equal(bp.header.version.join('.'),pkg.version);assert.deepEqual(bp.header.version,rp.header.version);
assert.equal(bp.dependencies[0].uuid,rp.header.uuid);assert.deepEqual(bp.dependencies[0].version,rp.header.version);
const ids=[bp.header.uuid,rp.header.uuid,...bp.modules.map(m=>m.uuid),...rp.modules.map(m=>m.uuid)];assert.equal(new Set(ids).size,ids.length);
function files(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(path.join(dir,e.name)):[path.join(dir,e.name)]);}
let jsonCount=0;const hashes={};
for(const pack of ['behavior_packs','resource_packs'])for(const p of files(path.join(root,pack))){
 if(p.endsWith('.json')){JSON.parse(fs.readFileSync(p,'utf8'));jsonCount++;}
 hashes[path.relative(root,p)]=createHash('sha256').update(fs.readFileSync(p)).digest('hex');
}
assert.ok(fs.existsSync(path.join(root,'behavior_packs/scripts/main.js')));
// El build debe enlazar los datos y preservar exactamente el arte aprobado.
const itemAtlas=read('resource_packs/textures/item_texture.json').texture_data;
assert.equal(itemAtlas.warland_meteor_fragment.textures,'textures/items/warland_meteor_fragment');
const approved=read('../models_src/items/astral/aprobacion.json').assets;
for(const item of ASTRAL_CATALOG){
 assert.deepEqual(read(`behavior_packs/items/${item.filename}`),ASTRAL_ITEMS[item.filename]);
 assert.equal(itemAtlas[item.icon].textures,item.texture);
 const png=fs.readFileSync(path.join(root,`resource_packs/${item.texture}.png`));
 assert.equal(png.subarray(1,4).toString(),'PNG');
 assert.equal(png.readUInt32BE(16),16);assert.equal(png.readUInt32BE(20),16);
 assert.equal(createHash('sha256').update(png).digest('hex'),approved[item.name].sha256);
 for(const [lang,name] of Object.entries(item.names)){
  const lines=fs.readFileSync(path.join(root,`resource_packs/texts/${lang}.lang`),'utf8').split('\n');
  assert.deepEqual(lines.filter(line=>line.startsWith(item.displayName+'=')),[item.displayName+'='+name]);
 }
}

for(const item of EQUIPMENT_CATALOG){
 assert.deepEqual(read(`behavior_packs/items/${item.filename}`),EQUIPMENT_ITEMS[item.filename]);
 assert.equal(itemAtlas[item.icon].textures,item.texture);

 for(const [lang,name] of Object.entries(item.names))assert.ok(fs.readFileSync(path.join(root,`resource_packs/texts/${lang}.lang`),'utf8').includes(item.displayName+'='+name+'\n'));
}
for(const texture of EQUIPMENT_TEXTURES){
 const png=fs.readFileSync(path.join(root,`resource_packs/${texture.texture}.png`));
 assert.equal(png.subarray(1,4).toString(),'PNG');
 assert.equal(png.readUInt32BE(16),texture.size);assert.equal(png.readUInt32BE(20),texture.size);
 assert.equal(createHash('sha256').update(png).digest('hex'),texture.sha256);
}
for(const file of EQUIPMENT_REMOVED_RESOURCES)assert.equal(fs.existsSync(path.join(root,file)),false,file);
for(const [file,data] of Object.entries(EQUIPMENT_RESOURCES))assert.deepEqual(read(file),data);
assert.deepEqual(fs.readdirSync(path.join(root,'behavior_packs/recipes')).sort(),[...Object.keys(ASTRAL_RECIPES),...alloyRecipes,'bestiario.json','event_journal.json','molt_hook.json','zephyr_panel.json','zephyr_cloak.json'].sort());
for(const [name,recipe] of Object.entries(ASTRAL_RECIPES))assert.deepEqual(read(`behavior_packs/recipes/${name}`),recipe);
// The coastal delivery uses the approved Blockbench texture bytes and exact mesh cube counts.
for(const [name,revision,model] of [['coastal_crab','03','crustaceo'],['molt_hook','04','gancho']]){
 const bb=read('../models_src/colosos/crustaceo_costero/revision_'+revision+'/'+model+'.bbmodel');
 const g=read('resource_packs/models/entity/'+name+'.geo.json')['minecraft:geometry'][0];
 const desc=read(name==='coastal_crab'?'resource_packs/entity/coastal_crab.entity.json':'resource_packs/attachables/molt_hook.json')[name==='coastal_crab'?'minecraft:client_entity':'minecraft:attachable'].description;
 assert.equal(g.description.identifier,desc.geometry.default);
 assert.equal(g.bones.reduce((sum,bone)=>sum+(bone.cubes?.length??0),0),bb.elements.length);
 assert.deepEqual(fs.readFileSync(path.join(root,'resource_packs',desc.textures.default+'.png')),Buffer.from(bb.textures[0].source.split(',')[1],'base64'));
}
const coastClips={...read('resource_packs/animations/coastal_crab.animation.json').animations,
 ...read('resource_packs/animations/coastal_crab_frenzy.animation.json').animations};
const coastDesc=read('resource_packs/entity/coastal_crab.entity.json')['minecraft:client_entity'].description;
const coastStates=read('resource_packs/animation_controllers/coastal_crab.json').animation_controllers[coastDesc.animations.motion].states;
assert.equal(Object.keys(coastStates).length,15);
for(const [pose,state] of Object.entries(coastStates)){
 assert.ok(coastClips[coastDesc.animations[pose]]);
 assert.deepEqual(state.animations,pose==='duel_tension'?['reposo',pose]:[pose]);
 assert.equal(state.transitions.length,14);
}
const client=read('resource_packs/entity/falling_meteor.entity.json')['minecraft:client_entity'].description;
const geo=read('resource_packs/models/entity/meteorito_astral.geo.json')['minecraft:geometry'][0];
assert.equal(client.geometry.default,geo.description.identifier);
const anim=read('resource_packs/animations/meteorito_astral.animation.json').animations;
assert.ok(anim[client.animations.fall]);assert.equal(anim[client.animations.fall].animation_length,4);
assert.equal(geo.bones.reduce((n,b)=>n+(b.cubes?.length??0),0),106);
const clientV2=read('resource_packs/entity/falling_meteor_v2.entity.json')['minecraft:client_entity'].description;
const body=read('resource_packs/animations/meteorito_v2.animation.json').animations[clientV2.animations.fall];
assert.equal(clientV2.geometry.default,geo.description.identifier);
assert.deepEqual(body.bones.raiz.position,[0,"-16.0 * q.property('warland_venue:light_anchor_y')",0]);assert.equal(body.particle_effects,undefined);
// La raíz no hereda el giro/escala de cuerpo. El padre compensa antes del mundo.
assert.equal(body.bones.raiz.rotation,undefined);assert.equal(body.bones.raiz.scale,undefined);
for(const anchor of [0,LIGHT_ANCHOR_Y])assert.ok(containsRenderBounds(geo.description,renderAnchorBounds(CONTACT_PRISMS,CONTACT_POSES,CONTACT_PIVOT,anchor)),`Bounds insuficientes para anclaje ${anchor}`);
assert.equal(body.anim_time_update,"q.property('warland_venue:visual_frame') / 20.0");
const properties=read('behavior_packs/entities/falling_meteor_v2.json')['minecraft:entity'].description.properties;
assert.deepEqual(properties['warland_venue:visual_frame'],{type:'int',range:[0,80],default:0,client_sync:true});
assert.deepEqual(properties['warland_venue:handoff'],{type:'int',range:[0,10],default:0,client_sync:true});
assert.deepEqual(properties['warland_venue:light_anchor_y'],{type:'int',range:[0,LIGHT_ANCHOR_Y],default:0,client_sync:true});
assert.equal(properties['warland_venue:handoff'].range[1],PRESENTATION.handoffTicks);
const render=read('resource_packs/render_controllers/meteorito_v2.render_controllers.json').render_controllers[clientV2.render_controllers[0]];
assert.equal(render.geometry,'Geometry.default');assert.equal(clientV2.materials.fade,'entity_alphablend');
const fading="((q.property('warland_venue:handoff') / 10.0) > 0.0 && (q.property('warland_venue:handoff') / 10.0) < 1.0)";
assert.deepEqual(render.materials,[{'*':`${fading} ? Material.fade : Material.default`},{nucleo:`${fading} ? Material.fade : Material.glow`},{'pulso_*':`${fading} ? Material.fade : Material.glow`}]);
assert.equal(render.color.a,"1.0 - (q.property('warland_venue:handoff') / 10.0)");
for(const [name,count] of [['estela_humo_v2',7],['estela_chispas_v2',5],['cobertura_relevo',48],['polvo_fractura',104],['escombros_impacto',80],['onda_astral',112],['chispas_aterrizaje',48]]){
 const effect=read(`resource_packs/particles/${name}.json`).particle_effect;
 assert.equal(effect.description.identifier,'warland_meteor:'+name);
 assert.equal(effect.components['minecraft:emitter_rate_instant'].num_particles,count);
 assert.ok(!effect.components['minecraft:emitter_rate_steady']);
 assert.ok(fs.existsSync(path.join(root,'resource_packs',effect.description.basic_render_parameters.texture+'.png')));
}
const sounds=read('resource_packs/sounds/sound_definitions.json').sound_definitions;
const camera=read('behavior_packs/cameras/presets/venue_cinematic.json')['minecraft:camera_preset'];
assert.equal(camera.identifier,'warland_venue:cinematic');assert.equal(camera.inherit_from,'minecraft:free');
for(const name of ['fall','impact','fall_v3']){
 const sound=sounds['warland_meteor.'+name].sounds[0];assert.equal(sound.is3D,false);
 assert.ok(fs.existsSync(path.join(root,'resource_packs',sound.name+'.ogg')));
}
for(const [alias,id] of Object.entries(client.particle_effects)){
 const effect=read(`resource_packs/particles/${alias}.json`).particle_effect;
 assert.equal(effect.description.identifier,id);assert.ok(fs.existsSync(path.join(root,'resource_packs',effect.description.basic_render_parameters.texture+'.png')));
}
for(const script of files(path.join(root,'behavior_packs/scripts')).filter(p=>p.endsWith('.js'))){
 const text=fs.readFileSync(script,'utf8');assert.ok(!text.includes('warland3-addon'));
 for(const [,relative] of text.matchAll(/from\s+['"](\.[^'"]+)['"]/g))assert.ok(fs.existsSync(path.resolve(path.dirname(script),relative)),relative);
}
for(const name of ['rock','core']){
 const block=read(`behavior_packs/blocks/${name}.json`)['minecraft:block'];
 assert.equal(block.description.identifier,'warland_meteor:'+name);assert.equal(block.components['minecraft:destructible_by_explosion'],false);
 const loot=read(`behavior_packs/loot_tables/${name}.json`);assert.equal(loot.pools.length,1);assert.equal(loot.pools[0].rolls,1);
}
fs.writeFileSync(path.join(root,'release_manifest.json'),JSON.stringify({version:pkg.version,json_files:jsonCount,files:hashes},null,2)+'\n');
console.log(`Recursos: ${jsonCount} JSON, ${Object.keys(hashes).length} archivos; enlaces/UUID/exportaciones comprobados. No valida Bedrock.`);
