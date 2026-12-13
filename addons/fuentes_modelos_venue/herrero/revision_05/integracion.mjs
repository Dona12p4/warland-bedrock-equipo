import fs from 'node:fs';
import path from 'node:path';
import {smithResources as previousResources,SMITH_PREVIEW as previousConfig} from '../revision_04/integracion.mjs';
import {npcOffset} from './campamento.mjs';
export {campBlocks} from './campamento.mjs';
export const SOURCE=import.meta.dirname;
export const SMITH_PREVIEW={...previousConfig,npcOffset};
const read=name=>JSON.parse(fs.readFileSync(path.join(SOURCE,name),'utf8'));
export function smithResources(){
 const files=previousResources();
 files['resource_packs/models/entity/smith_preview_npc.geo.json']=read('herrero.geo.json');
 const name='animation.warland_venue.herrero.estudio_forja';
 const animation=read('herrero.animation.json').animations[name];
 // The headless codec exports bones but currently omits effect tracks. Preserve
 // the approved Blockbench timeline explicitly, rather than invent a script clock.
 const track=read('herrero.bbmodel').animations.find(a=>a.name===name).animators.effects;
 animation.particle_effects={};
 for(const key of track.keyframes.filter(k=>k.channel==='particle')){
  animation.particle_effects[Number(key.time.toFixed(4)).toString()]=key.data_points.map(p=>({effect:p.effect,locator:p.locator,bind_to_actor:p.bind_to_actor,...(p.script?{pre_effect_script:p.script}:{})}));
 }
 files['resource_packs/animations/smith_preview_npc.animation.json']={format_version:'1.8.0',animations:{'animation.warland_venue.smith_preview_npc':animation}};
 const description=files['resource_packs/entity/smith_preview_npc.entity.json']['minecraft:client_entity'].description;
 description.particle_effects={chispas_luz:'warland_venue:smith_sparks_luz',chispas_sombra:'warland_venue:smith_sparks_sombra'};
 for(const suffix of ['luz','sombra'])files[`resource_packs/particles/smith_sparks_${suffix}.json`]=read(`effects/particles/smith_sparks_${suffix}.json`);
 return files;
}
