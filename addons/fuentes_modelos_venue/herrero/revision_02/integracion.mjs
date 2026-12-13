// Integración visual de R1 aprobada. No cambia la autoría ni activa el evento público.
import fs from 'node:fs';
import path from 'node:path';
export const SOURCE=path.resolve(import.meta.dirname,'../revision_01');
export const SMITH_PREVIEW={npc:'warland_venue:smith_preview_npc',camp:'warland_venue:smith_preview_camp',sessionKey:'warland_venue:smith_preview_session',tokenKey:'warland_venue:smith_preview_token',radius:3,clearHeight:3,distance:7,npcOffset:{x:0,y:0,z:0}};
const read=n=>JSON.parse(fs.readFileSync(path.join(SOURCE,n),'utf8'));
const clone=x=>structuredClone(x);
const work='animation.warland_venue.herrero.estudio_forja';
export function smithResources(){
 const files={};
 const full=read('campamento.geo.json'),camp=clone(full),npc=clone(full);
 // Camp has no NPC or study floor. It overlays the existing world without any block writes.
 camp['minecraft:geometry'][0].bones=camp['minecraft:geometry'][0].bones.filter(b=>!b.name.startsWith('npc_')&&!['suelo_estudio','chispas_estudio'].includes(b.name));
 camp['minecraft:geometry'][0].description.identifier='geometry.warland_venue.smith_preview_camp';
 // Both prototypes share the scene origin: no assumptions about client yaw/axis
 // conversion of a world-space spawn offset. The accepted relative layout is exact.
 npc['minecraft:geometry'][0].bones=npc['minecraft:geometry'][0].bones.filter(b=>b.name.startsWith('npc_')||b.name==='chispas_estudio');
 npc['minecraft:geometry'][0].bones.find(b=>b.name==='chispas_estudio').parent='npc_herrero';
 npc['minecraft:geometry'][0].description.identifier='geometry.warland_venue.nomad_blacksmith';
 // Conservative culling bounds include roofs and hammer preparation, measured in blocks.
 Object.assign(camp['minecraft:geometry'][0].description,{visible_bounds_width:9,visible_bounds_height:5,visible_bounds_offset:[0,1.5,0]});
 Object.assign(npc['minecraft:geometry'][0].description,{visible_bounds_width:4,visible_bounds_height:4,visible_bounds_offset:[0,1.1,0]});
 const campAnim=clone(read('campamento.animation.json').animations[work]);
 campAnim.bones=Object.fromEntries(Object.entries(campAnim.bones).filter(([b])=>!b.startsWith('npc_')));
 // Sparks belong to the NPC clock, so native render-frame interpolation stays smooth.
 const npcAnim=clone(read('campamento.animation.json').animations[work]);
 npcAnim.bones=Object.fromEntries(Object.entries(npcAnim.bones).filter(([b])=>b.startsWith('npc_')));
 npcAnim.bones.chispas_estudio=campAnim.bones.chispas_estudio;delete campAnim.bones.chispas_estudio;
 for(const [kind,geo,anim] of [['npc',npc,npcAnim],['camp',camp,campAnim]]){
  const identifier=SMITH_PREVIEW[kind],animation=`animation.warland_venue.smith_preview_${kind}`;
  files[`resource_packs/models/entity/smith_preview_${kind}.geo.json`]=geo;
  files[`resource_packs/animations/smith_preview_${kind}.animation.json`]={format_version:'1.8.0',animations:{[animation]:anim}};
  files[`behavior_packs/entities/smith_preview_${kind}.json`]={format_version:'1.21.0','minecraft:entity':{
   description:{identifier,is_spawnable:false,is_summonable:true,is_experimental:false},
   components:{'minecraft:type_family':{family:['warland_venue_smith_preview']},'minecraft:physics':{has_gravity:false,has_collision:false},'minecraft:collision_box':{width:0,height:0},'minecraft:pushable':{is_pushable:false,is_pushable_by_piston:false},'minecraft:knockback_resistance':{value:1},'minecraft:health':{value:20,max:20},'minecraft:damage_sensor':{triggers:[{cause:'all',deals_damage:false}]},'minecraft:persistent':{}}}};
  files[`resource_packs/entity/smith_preview_${kind}.entity.json`]={format_version:'1.10.0','minecraft:client_entity':{description:{identifier,
   materials:{default:'entity_alphatest'},textures:{default:'textures/entity/warland_venue/herrero_atlas'},geometry:{default:geo['minecraft:geometry'][0].description.identifier},
   animations:{forge:animation},scripts:{animate:['forge'],should_update_bones_and_effects_offscreen:'1.0'},render_controllers:['controller.render.warland_venue.smith_preview']}}};
 }
 files['resource_packs/render_controllers/smith_preview.render_controllers.json']={format_version:'1.8.0',render_controllers:{'controller.render.warland_venue.smith_preview':{geometry:'Geometry.default',materials:[{'*':'Material.default'}],textures:['Texture.default']}}};
 return files;
}
