// Pareja visual: extrusión alfa nativa; ninguna escritura de inventario o BP.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
const root=import.meta.dirname;
const cfg=JSON.parse(fs.readFileSync(path.join(root,'presentacion.json'),'utf8'));
const id='warland_meteor:shadow_daggers',geometryId='geometry.warland_venue.shadow_daggers_pair';
const controllerId='controller.render.warland_venue.shadow_daggers';
const geometry={format_version:'1.16.0','minecraft:geometry':[{
  description:{identifier:geometryId,texture_width:16,texture_height:16,visible_bounds_width:4,visible_bounds_height:4,visible_bounds_offset:[0,1,0]},
  bones:['right','left_fp','left_tp'].map(side=>({
    name:'dagger_'+side,pivot:[0,0,0],
    // FP usa el anclaje animado principal para que la daga visual izquierda no
    // herede el descenso de una mano secundaria vacía. TP sigue cada brazo.
    binding:`q.item_slot_to_bone_name('${side==='left_tp'?'off_hand':'main_hand'}')`,
    texture_meshes:[{texture:'default',local_pivot:cfg.mesh.local_pivot,position:cfg.mesh.position,rotation:cfg.mesh[(side==='right'?'right':'left')+'_rotation'],use_pixel_depth:false}],
  })),
}]};
const animations={format_version:'1.10.0',animations:Object.fromEntries(['first_person','third_person'].map(view=>[
  'animation.warland_venue.shadow_daggers.'+view,{loop:true,bones:cfg[view]},
]))};
const attachable={format_version:'1.10.0','minecraft:attachable':{description:{
  identifier:id,
  materials:{default:'entity_alphatest',enchanted:'entity_alphatest_glint'},
  textures:{default:'textures/items/warland_meteor_shadow_daggers',enchanted:'textures/misc/enchanted_item_glint'},
  geometry:{default:geometryId},
  animations:{first_person:'animation.warland_venue.shadow_daggers.first_person',third_person:'animation.warland_venue.shadow_daggers.third_person'},
  scripts:{
    pre_animation:["v.venue_daggers_left = c.item_slot == 'main_hand' && c.owning_entity->q.is_item_name_any('slot.weapon.mainhand', 'warland_meteor:shadow_daggers') && !c.owning_entity->q.is_item_equipped('off_hand');"],
    animate:[{first_person:'c.is_first_person'},{third_person:'!c.is_first_person'}],
  },
  render_controllers:[controllerId],
}}};
const controller={format_version:'1.10.0',render_controllers:{[controllerId]:{
  geometry:'geometry.default',materials:[{'*':'v.is_enchanted ? material.enchanted : material.default'}],
  textures:['texture.default','texture.enchanted'],
  // Solo oculta nuestra segunda malla; no modifica ningún hueso del jugador.
  part_visibility:[
    {dagger_left_fp:'v.venue_daggers_left && c.is_first_person'},
    {dagger_left_tp:'v.venue_daggers_left && !c.is_first_person'},
  ],
}}};
const files={'shadow_daggers.geo.json':geometry,'shadow_daggers.animation.json':animations,'shadow_daggers.attachable.json':attachable,'shadow_daggers.render_controllers.json':controller};
for(const [name,data] of Object.entries(files))fs.writeFileSync(path.join(root,name),JSON.stringify(data,null,2)+'\n');
const sha=file=>createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex');
fs.writeFileSync(path.join(root,'exportacion.json'),JSON.stringify({
  source_texture:'../revision_01/shadow_daggers.png',texture_sha256:sha('../revision_01/shadow_daggers.png'),
  files:Object.fromEntries([...Object.keys(files),'presentacion.json'].map(name=>[name,sha(name)])),
  official_commit:'15701fa9c13923f12662984c32c124327e40e3d3',
  status:'Estructura y referencias comprobables automáticamente. Encuadre FP/TP y visibilidad en cliente: No probado.',
},null,2)+'\n');
