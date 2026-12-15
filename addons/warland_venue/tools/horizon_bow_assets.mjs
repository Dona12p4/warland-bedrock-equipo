import {equipmentMenu} from './menu_category.mjs';
import {astralCoreRepair} from './astral_core_repair.mjs';
import {BOW} from '../src/config/HorizonBow.ts';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {EQUIPMENT_EFFECT_RESOURCES} from './equipment_effect_assets.mjs';
const source=path.resolve(import.meta.dirname,'../../models_src/items/weapons/horizon_bow/revision_02');
const read=name=>JSON.parse(fs.readFileSync(path.join(source,name),'utf8'));
const reference=path.resolve(source,'../revision_01');
const official=name=>JSON.parse(fs.readFileSync(path.join(reference,'referencias_oficiales',name),'utf8'));
export const HORIZON_PRESENTATION=read('presentacion.json');
const rename=value=>JSON.parse(JSON.stringify(value).replaceAll('animation.bow.','animation.warland_venue.horizon_bow.').replaceAll('controller.render.bow','controller.render.warland_venue.horizon_bow').replaceAll('geometry.bow_','geometry.warland_venue.horizon_bow_'));
export const HORIZON_ID='warland_meteor:horizon_bow';
export const HORIZON_ATLAS={warland_meteor_horizon_bow:{textures:'textures/items/warland_meteor_horizon_bow_standby'}};
export const HORIZON_TEXTS=Object.fromEntries(['es_ES','es_MX','en_US'].map(lang=>[lang,`item.${HORIZON_ID}.name=${lang==='en_US'?'Horizon Bow':'Arco de Horizonte'}\n`]));
const drawTicks=16;
export const HORIZON_ITEM={format_version:'1.26.20','minecraft:item':{
  description:{identifier:HORIZON_ID,menu_category:equipmentMenu(HORIZON_ID)},components:{
    'minecraft:icon':{textures:{default:'warland_meteor_horizon_bow'}},
    'minecraft:display_name':{value:`item.${HORIZON_ID}.name`},
    'minecraft:max_stack_size':1,'minecraft:hand_equipped':{value:true},'minecraft:interact_button':false,
    'minecraft:use_animation':'bow',
    'minecraft:use_modifiers':{use_duration:72000,movement_modifier:.35},
    'minecraft:shooter':{ammunition:[{item:'minecraft:arrow',search_inventory:true,use_offhand:true,use_in_creative:true}],max_draw_duration:drawTicks/20,scale_power_by_draw_duration:true,charge_on_draw:false},
    'minecraft:durability':{max_durability:384},'minecraft:enchantable':{slot:'bow',value:1},
    'minecraft:tags':{tags:['minecraft:is_bow']},
    'minecraft:repairable':{repair_items:[{items:[HORIZON_ID],repair_amount:'context.other->query.remaining_durability'},astralCoreRepair]},
  },
}};
const attachable=rename(official('bow.json')),description=attachable['minecraft:attachable'].description;
description.identifier=HORIZON_ID;
for(const key of Object.keys(description.textures))if(key!=='enchanted')description.textures[key]='textures/items/warland_meteor_horizon_bow_'+(key==='default'?'standby':key.replace('bow_',''));
// Los arcos custom no dependen de get_animation_frame del ítem vanilla.
description.scripts.pre_animation=[
  `v.charge_amount = math.clamp((q.main_hand_item_max_duration - (q.main_hand_item_use_duration - q.frame_alpha + 1.0)) / ${drawTicks}.0, 0.0, 1.0);`,
  'v.bow_tex_idx = q.main_hand_item_use_duration > 0.0 ? math.min(3, 1 + math.floor(v.charge_amount * 3.0)) : 0;',
];
const render=rename(official('bow.render_controllers.json'));
const controller=render.render_controllers['controller.render.warland_venue.horizon_bow'];
controller.geometry='array.bow_geo_frames[v.bow_tex_idx]';controller.textures[0]='array.bow_texture_frames[v.bow_tex_idx]';
controller.arrays.geometries['array.bow_geo_frames']=['geometry.default','geometry.bow_pulling_0','geometry.bow_pulling_1','geometry.bow_pulling_2'];
const geometry=rename(official('bow.geo.json'));
// UV 16 unidades del modelo vanilla, PNG 32: resolución doble, tamaño físico conservado.
for(const g of geometry['minecraft:geometry']){
  Object.assign(g.description,{visible_bounds_width:4,visible_bounds_height:4,visible_bounds_offset:[0,1,0]});
  for(const b of g.bones)for(const mesh of b.texture_meshes??[])mesh.use_pixel_depth=false;
}
const trail=structuredClone(EQUIPMENT_EFFECT_RESOURCES['resource_packs/particles/astral_lift.json']);
trail.particle_effect.description.identifier='warland_venue:horizon_trail';
trail.particle_effect.components['minecraft:emitter_rate_instant'].num_particles=3;
trail.particle_effect.components['minecraft:particle_lifetime_expression'].max_lifetime=.25;
trail.particle_effect.components['minecraft:emitter_shape_disc'].radius=.08;
const field=structuredClone(EQUIPMENT_EFFECT_RESOURCES['resource_packs/particles/astral_lift.json']);
field.particle_effect.description.identifier='warland_venue:horizon_anchor';
field.particle_effect.components['minecraft:emitter_rate_instant'].num_particles=28;
field.particle_effect.components['minecraft:emitter_shape_disc']={radius:BOW.fieldRadius,plane_normal:[0,1,0],surface_only:true,offset:[0,.08,0],direction:[0,1,0]};
field.particle_effect.components['minecraft:particle_initial_speed']=[0,.18,0];
field.particle_effect.components['minecraft:particle_lifetime_expression'].max_lifetime=.5;
const animations=rename(official('bow.animation.json'));
animations.animations['animation.warland_venue.horizon_bow.wield'].bones.rightitem.scale=HORIZON_PRESENTATION.scale;
export const HORIZON_RESOURCES={
  'behavior_packs/items/horizon_bow.json':HORIZON_ITEM,
  'resource_packs/attachables/horizon_bow.json':attachable,
  'resource_packs/models/entity/horizon_bow.geo.json':geometry,
  'resource_packs/animations/horizon_bow.animation.json':animations,
  'resource_packs/render_controllers/horizon_bow.render_controllers.json':render,
  'resource_packs/particles/horizon_trail.json':trail,
  'resource_packs/particles/horizon_anchor.json':field,
};
export function writeHorizonBowAssets({write,copy}){
  const provenance=read('procedencia.json');
  const sources=JSON.parse(fs.readFileSync(path.join(reference,'fuentes.json'),'utf8'));
  for(const [file,hash] of Object.entries(provenance.textures)){
    if(createHash('sha256').update(fs.readFileSync(path.join(source,file))).digest('hex')!==hash)throw Error('Arco: textura divergente '+file);
  }
  for(const [file,hash] of Object.entries(sources.files)){
    if(createHash('sha256').update(fs.readFileSync(path.join(reference,'referencias_oficiales',file))).digest('hex')!==hash)throw Error('Arco: referencia divergente '+file);
  }
  for(const file of Object.keys(provenance.textures))copy('../items/weapons/horizon_bow/revision_02/'+file,'resource_packs/textures/items/warland_meteor_'+file);
  for(const [file,data] of Object.entries(HORIZON_RESOURCES))write(file,data);
}
