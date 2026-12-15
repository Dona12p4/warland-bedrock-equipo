import {equipmentMenu} from './menu_category.mjs';
import {astralCoreRepair} from './astral_core_repair.mjs';
import fs from 'node:fs';
import {ASTRAL_MELEE_DAMAGE} from '../src/config/Equipment.ts';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {makeDaggersScripts} from '../../models_src/items/weapons/shadow_daggers/revision_10/reloj.mjs';
import {EQUIPMENT_EFFECT_RESOURCES} from './equipment_effect_assets.mjs';

const source=path.resolve(import.meta.dirname,'../../models_src/items/weapons/shadow_daggers/revision_01');
const presentation=path.resolve(source,'../revision_10');
// Pose de sujeción ajustada por el equipo (WARLAND 0.8.104); el resto de la animación es del estudio.
const teamHold=JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname,'../assets/shadow_daggers_hold_equipo.json'),'utf8'));
const teamHoldAnimation=animation=>({...animation,animations:{...animation.animations,'animation.warland_venue.shadow_daggers.hold':teamHold}});
const readPresentation=file=>JSON.parse(fs.readFileSync(path.join(presentation,file),'utf8'));
export const DAGGERS_PRESENTATION=readPresentation('presentacion.json');
export const DAGGERS_ID='warland_meteor:shadow_daggers';
// Única duración del ataque: el adaptador lee los ticks del componente nativo.
export const DAGGERS_ATTACK_SECONDS=0.35;
export const DAGGERS_ATLAS={warland_meteor_shadow_daggers:{textures:'textures/items/warland_meteor_shadow_daggers'}};
export const DAGGERS_TEXTS=Object.fromEntries(['es_ES','es_MX','en_US'].map(locale=>[locale,`item.${DAGGERS_ID}.name=${locale==='en_US'?'Shadow Daggers':'Dagas de Sombra'}\n`]));
export const DAGGERS_ITEM={format_version:'1.26.20','minecraft:item':{
  description:{identifier:DAGGERS_ID,menu_category:equipmentMenu(DAGGERS_ID)},components:{
    'minecraft:icon':{textures:{default:'warland_meteor_shadow_daggers'}},
    'minecraft:display_name':{value:`item.${DAGGERS_ID}.name`},
    'minecraft:max_stack_size':1,
    'minecraft:hand_equipped':{value:true},
    'minecraft:interact_button':false,
    'minecraft:damage':{value:ASTRAL_MELEE_DAMAGE.daggers-1},
    'minecraft:durability':{max_durability:1561},
    'minecraft:enchantable':{slot:'sword',value:10},
    'minecraft:tags':{tags:['minecraft:is_sword','minecraft:diamond_tier']},
    'minecraft:can_destroy_in_creative':{value:false},
    'minecraft:use_modifiers':{use_duration:72000,movement_modifier:1,emit_vibrations:false},
    'warland_venue:shadow_daggers':{},
    'minecraft:cooldown':{category:'warland_venue:shadow_daggers_attack',duration:DAGGERS_ATTACK_SECONDS,type:'attack'},
    'minecraft:swing_duration':{value:DAGGERS_ATTACK_SECONDS},
    'minecraft:repairable':{repair_items:[{items:[DAGGERS_ID],repair_amount:'context.other->query.remaining_durability'},astralCoreRepair]},
  },
}};
const step=structuredClone(EQUIPMENT_EFFECT_RESOURCES['resource_packs/particles/void_ready.json']);
step.particle_effect.description.identifier='warland_venue:shadow_step';
const components=step.particle_effect.components;
components['minecraft:emitter_rate_instant'].num_particles=8;
components['minecraft:particle_lifetime_expression'].max_lifetime=.3;
components['minecraft:emitter_shape_sphere']={radius:.22,direction:'outwards'};
components['minecraft:particle_initial_speed']=.35;
const daggersAttachable=readPresentation('shadow_daggers.attachable.json');
daggersAttachable['minecraft:attachable'].description.scripts=makeDaggersScripts(DAGGERS_ATTACK_SECONDS);
export const DAGGERS_RESOURCES={
  'behavior_packs/items/shadow_daggers.json':DAGGERS_ITEM,
  'resource_packs/particles/shadow_step.json':step,
  'resource_packs/attachables/shadow_daggers.json':daggersAttachable,
  'resource_packs/models/entity/shadow_daggers.geo.json':readPresentation('shadow_daggers.geo.json'),
  'resource_packs/animations/shadow_daggers.animation.json':teamHoldAnimation(readPresentation('shadow_daggers.animation.json')),
  'resource_packs/render_controllers/shadow_daggers.render_controllers.json':readPresentation('shadow_daggers.render_controllers.json'),
};
export function writeDaggersAssets({write,copy}){
  const exported=readPresentation('exportacion.json');
  for(const [file,hash] of Object.entries(exported.files)){
    if(createHash('sha256').update(fs.readFileSync(path.join(presentation,file))).digest('hex')!==hash)throw Error('Dagas: presentación divergente '+file);
  }
  if(createHash('sha256').update(fs.readFileSync(path.join(presentation,exported.source_texture))).digest('hex')!==exported.texture_sha256)throw Error('Dagas: textura R1 alterada');
  const provenance=JSON.parse(fs.readFileSync(path.join(source,'procedencia.json'),'utf8'));
  for(const [file,hash] of Object.entries(provenance.textures)){
    if(createHash('sha256').update(fs.readFileSync(path.join(source,file))).digest('hex')!==hash)throw Error('Dagas: textura divergente '+file);
    copy('../items/weapons/shadow_daggers/revision_01/'+file,'resource_packs/textures/items/warland_meteor_'+file);
  }
  for(const [file,data] of Object.entries(DAGGERS_RESOURCES))write(file,data);
}
export const exportDaggersAssets=writeDaggersAssets;
