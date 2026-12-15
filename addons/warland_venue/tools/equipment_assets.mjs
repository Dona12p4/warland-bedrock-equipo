import {equipmentMenu} from './menu_category.mjs';
import {astralCoreRepair} from './astral_core_repair.mjs';
import {TP_COMPENSATION} from '../../models_src/items/weapons/revision_20/compensacion_tp.mjs';
import {scytheRenderClock} from '../../models_src/items/weapons/revision_20/reloj.mjs';
import {EQUIPMENT_EFFECT_RESOURCES} from './equipment_effect_assets.mjs';
// Primera pareja. Importar el catálogo no escribe packs ni publica entregas.
// Fuente vanilla fijada en models_src/items/weapons/referencias_oficiales/.
import fs from 'node:fs';
import {ASTRAL_MELEE_DAMAGE} from '../src/config/Equipment.ts';
import path from 'node:path';
import {createHash} from 'node:crypto';

const source=path.resolve(import.meta.dirname,'../../models_src/items/weapons');
const freeze=value=>{
  if(value&&typeof value==='object'){
    for(const child of Object.values(value))freeze(child);
    Object.freeze(value);
  }
  return value;
};
const load=name=>JSON.parse(fs.readFileSync(path.join(source,'referencias_oficiales',name),'utf8').replace(/\/\/[^\n\r]*/g,''));
export const EQUIPMENT_FORMAT='1.26.20';
export const EQUIPMENT_CATALOG=freeze([
  {name:'astral_spear',id:'warland_meteor:astral_spear',base:'minecraft:netherite_spear',durability:2030,damageComponent:ASTRAL_MELEE_DAMAGE.spear-1,es:'Lanza Astral',en:'Astral Spear'},
  {name:'void_scythe',id:'warland_meteor:void_scythe',base:'minecraft:netherite_axe',durability:2031,damageComponent:ASTRAL_MELEE_DAMAGE.scythe-1,es:'Guadaña del Vacío',en:'Void Scythe'},
].map(item=>({...item,filename:`${item.name}.json`,icon:`warland_meteor_${item.name}`,texture:`textures/items/warland_meteor_${item.name}`,displayName:`item.${item.id}.name`,heldTexture:item.name==='astral_spear'?'textures/entity/warland_venue/astral_spear':undefined,names:{es_ES:item.es,es_MX:item.es,en_US:item.en}})));
const spearReference=load('netherite_spear.jsonc')['minecraft:item'].components;
// Única fuente de duración: enfriamiento de ataque y swing nativos.
export const SCYTHE_ATTACK_SECONDS=0.70;
export const SCYTHE_SWING_SETTINGS=freeze(JSON.parse(fs.readFileSync(path.join(source,'revision_20/barrido.config.json'),'utf8')));
if(!(SCYTHE_ATTACK_SECONDS>0)||Math.abs(Object.values(SCYTHE_SWING_SETTINGS.phases).reduce((a,b)=>a+b,0)-1)>1e-9)throw Error('Configuración de barrido inválida');
const common=item=>({
  'minecraft:icon':{textures:{default:item.icon}},
  'minecraft:display_name':{value:item.displayName},
  'minecraft:max_stack_size':1,
  'minecraft:hand_equipped':{value:true},
  'minecraft:interact_button':false,
  'minecraft:fire_resistant':{value:true},
  'minecraft:durability':{max_durability:item.durability},
  'minecraft:damage':{value:item.damageComponent},
});
export const EQUIPMENT_ITEMS=freeze(Object.fromEntries(EQUIPMENT_CATALOG.map(item=>{
  let components;
  if(item.name==='astral_spear'){
    components={...structuredClone(spearReference),...common(item)};
    components['minecraft:durability']=structuredClone(spearReference['minecraft:durability']);
    // Reparación de la pieza custom con otra copia; conserva material vanilla.
    components['minecraft:repairable'].repair_items[0].items=[item.id];
    for(const key of ['minecraft:piercing_weapon','minecraft:kinetic_weapon']){
      components[key].reach.max+=1.5;
      components[key].creative_reach.max+=1.5;
    }
  }else{
    components={...common(item),
      'minecraft:tags':{tags:['minecraft:netherite_tier','minecraft:is_axe']},
      'minecraft:enchantable':{slot:'axe',value:15},
      'minecraft:can_destroy_in_creative':{value:false},
      'minecraft:use_modifiers':{use_duration:72000,movement_modifier:1,emit_vibrations:false},
      'warland_venue:scythe_use':{},
      'minecraft:cooldown':{category:SCYTHE_SWING_SETTINGS.cooldown_category,duration:SCYTHE_ATTACK_SECONDS,type:'attack'},
      'minecraft:swing_duration':{value:SCYTHE_ATTACK_SECONDS},
      'minecraft:repairable':{repair_items:[
        {items:[item.id],repair_amount:'context.other->query.remaining_durability'},
        {items:['minecraft:netherite_ingot'],repair_amount:'query.max_durability * 0.25'},
      ]},
    };
    // Sin digger ni hitbox nueva. Cadencia de ataque nativa, como la lanza,
    // con categoría propia y duración única compartida con su animación.
  }
  components['minecraft:repairable'].repair_items.push(astralCoreRepair);
  return [item.filename,{format_version:EQUIPMENT_FORMAT,'minecraft:item':{description:{identifier:item.id,menu_category:equipmentMenu(item.id)},components}}];
})));

export const EQUIPMENT_ATLAS_ENTRIES=freeze(Object.fromEntries(EQUIPMENT_CATALOG.map(item=>[item.icon,{textures:item.texture}])));
export const EQUIPMENT_TEXTS=freeze(Object.fromEntries(['es_ES','es_MX','en_US'].map(locale=>[locale,EQUIPMENT_CATALOG.map(item=>`${item.displayName}=${item.names[locale]}`).join('\n')+'\n'])));

// La entidad y el icono de spear vanilla NO tienen la misma orientación.
// Spear conserva animación nativa; scythe usa geometría de herramienta ligada al swing del brazo.
const previousArt=JSON.parse(fs.readFileSync(path.join(source,'procedencia.json'),'utf8'));
const spearArt=JSON.parse(fs.readFileSync(path.join(source,'revision_04/procedencia.json'),'utf8'));
export const EQUIPMENT_TEXTURES=freeze([
  ...spearArt.items.map(entry=>({file:'revision_04/'+entry.file,texture:entry.kind==='item'?'textures/items/warland_meteor_astral_spear':'textures/entity/warland_venue/astral_spear',size:entry.size,sha256:entry.sha256})),
  {file:'void_scythe.png',texture:'textures/items/warland_meteor_void_scythe',size:32,sha256:previousArt.items.void_scythe.sha256},
]);
export const EQUIPMENT_REMOVED_RESOURCES=freeze([
  'resource_packs/animation_controllers/void_scythe.animation_controllers.json',
]);

const spearAnimations=JSON.parse(JSON.stringify(load('spear.animation.json')).replaceAll('animation.spear.','animation.warland_venue.astral_spear.'));
const spearControllers=JSON.parse(JSON.stringify(load('spear.animation_controllers.json')).replaceAll('controller.animation.spear.','controller.animation.warland_venue.astral_spear.'));
const spearAttachable={format_version:'1.10.0','minecraft:attachable':{description:{
  identifier:'warland_meteor:astral_spear',
  materials:{default:'entity_alphatest',enchanted:'entity_alphatest_glint'},
  textures:{default:'textures/entity/warland_venue/astral_spear',enchanted:'textures/misc/enchanted_item_glint'},
  geometry:{default:'geometry.warland_venue.astral_spear'},
  animations:{
    held:'controller.animation.warland_venue.astral_spear.held',
    held_first_person:'animation.warland_venue.astral_spear.held_first_person',
    held_third_person:'animation.warland_venue.astral_spear.held_third_person',
    kinetic_hit:'controller.animation.warland_venue.astral_spear.hit',
    hit:'animation.warland_venue.astral_spear.hit',
  },
  scripts:{animate:['held','kinetic_hit']},
  sound_effects:{hit:'item.spear.hit'},
  render_controllers:['controller.render.item_default'],
}}};
// Canonical editable Blockbench model and its explicit exports must stay together.
for(const revision of ['revision_06','revision_20']){
  const exported=JSON.parse(fs.readFileSync(path.join(source,revision,'exportacion.json'),'utf8'));
  for(const [file,hash] of Object.entries(exported.files)){
    if(createHash('sha256').update(fs.readFileSync(path.join(source,revision,file))).digest('hex')!==hash)throw Error(`Armas: exportación desincronizada ${revision}/${file}`);
  }
}
// Lanza: extrusión explícita exportada de Blockbench; conserva root spear y
// el arte aprobado. Los clips reales siguen siendo los nativos completos.
const spearGeometry=JSON.parse(fs.readFileSync(path.join(source,'revision_06/astral_spear.geo.json'),'utf8'));
const spearModel=JSON.parse(fs.readFileSync(path.join(source,'revision_06/lanza.bbmodel'),'utf8'));
const [spearWidth,spearHeight,spearCenterY]=spearModel.visible_box;
Object.assign(spearGeometry['minecraft:geometry'][0].description,{visible_bounds_width:spearWidth,visible_bounds_height:spearHeight,visible_bounds_offset:[0,spearCenterY,0]});
const scytheGeometry=JSON.parse(fs.readFileSync(path.join(source,'revision_20/void_scythe.geo.json'),'utf8'));
// The MCP exporter fits rest bounds; the editable model supplies a box that
// also contains the first-person pose. Keep the source contract explicit.
const scytheModel=JSON.parse(fs.readFileSync(path.join(source,'revision_20/guadana.bbmodel'),'utf8'));
const [scytheWidth,scytheHeight,scytheCenterY]=scytheModel.visible_box;
Object.assign(scytheGeometry['minecraft:geometry'][0].description,{visible_bounds_width:scytheWidth,visible_bounds_height:scytheHeight,visible_bounds_offset:[0,scytheCenterY,0]});
const scytheAnimations=JSON.parse(fs.readFileSync(path.join(source,'revision_20/void_scythe.animation.json'),'utf8'));
// La fase nativa inicia/cancela; el reloj visual avanza por fotograma.
const scytheClock=scytheRenderClock(SCYTHE_ATTACK_SECONDS);
for(const name of ['first','third']){
  scytheAnimations.animations[`animation.warland_venue.scythe.attack_${name}_person`].anim_time_update=scytheClock.anim_time_update;
}
const scytheAttachable={format_version:'1.10.0','minecraft:attachable':{description:{
  identifier:'warland_meteor:void_scythe',
  materials:{default:'entity_alphatest',enchanted:'entity_alphatest_glint'},
  textures:{default:'textures/items/warland_meteor_void_scythe',enchanted:'textures/misc/enchanted_item_glint'},
  geometry:{default:'geometry.warland_venue.void_scythe_tool'},
  animations:{held_first:'animation.warland_venue.scythe.held_first_person',held_third:'animation.warland_venue.scythe.held_third_person',attack_first:'animation.warland_venue.scythe.attack_first_person',attack_third:'animation.warland_venue.scythe.attack_third_person'},
  scripts:{initialize:scytheClock.initialize,pre_animation:[...scytheClock.pre_animation,TP_COMPENSATION.pre_animation],animate:[{held_first:'context.is_first_person'},{held_third:'!context.is_first_person'},{attack_first:'context.is_first_person'},{attack_third:'!context.is_first_person'}]},
  render_controllers:['controller.render.item_default'],
}}};
export const EQUIPMENT_RESOURCES=freeze(Object.fromEntries([
  ['resource_packs/attachables/void_scythe.json',scytheAttachable],
  ['resource_packs/models/entity/void_scythe.geo.json',scytheGeometry],
  ['resource_packs/animations/void_scythe.animation.json',scytheAnimations],
  ['resource_packs/attachables/astral_spear.json',spearAttachable],
  ['resource_packs/models/entity/astral_spear.geo.json',spearGeometry],
  ['resource_packs/animations/astral_spear.animation.json',spearAnimations],
  ['resource_packs/animation_controllers/astral_spear.animation_controllers.json',spearControllers],
  ['resource_packs/animations/sacrifice_reaction.animation.json',JSON.parse(fs.readFileSync(path.join(source,'revision_21/sacrifice_reaction.animation.json'),'utf8'))],
  ...Object.entries(EQUIPMENT_EFFECT_RESOURCES),
]));

/** write(path, json), copy(path relative to models_src/meteorito, pack path).
 * Atlas y textos se fusionan en assets.mjs usando las exportaciones anteriores.
 * No genera recetas ni escribe manifest/version; no registra habilidades.
 */
export function writeEquipmentAssets({write,copy,remove}){
  if(typeof remove!=='function')throw Error('writeEquipmentAssets requiere remove para retirar animaciones antiguas de Guadaña');
  // Verificar todo antes de mutar salidas. Ninguna revisión artística vieja se
  // sobrescribe: las nuevas texturas de lanza viven bajo revision_04/.
  for(const texture of EQUIPMENT_TEXTURES){
    const actual=createHash('sha256').update(fs.readFileSync(path.join(source,texture.file))).digest('hex');
    if(actual!==texture.sha256)throw Error(`Textura de arma cambió sin registrar: ${texture.file}`);
  }
  for(const file of EQUIPMENT_REMOVED_RESOURCES)remove(file);
  for(const texture of EQUIPMENT_TEXTURES)copy(`../items/weapons/${texture.file}`,`resource_packs/${texture.texture}.png`);
  for(const item of EQUIPMENT_CATALOG)write(`behavior_packs/items/${item.filename}`,EQUIPMENT_ITEMS[item.filename]);
  for(const [file,data] of Object.entries(EQUIPMENT_RESOURCES))write(file,data);
}
