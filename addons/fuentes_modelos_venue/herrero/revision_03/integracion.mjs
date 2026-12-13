import fs from 'node:fs';
import path from 'node:path';
import {smithResources as oldResources,SMITH_PREVIEW as oldConfig} from '../revision_02/integracion.mjs';
export {campBlocks} from './campamento.mjs';
export const SOURCE=import.meta.dirname;
export const SMITH_PREVIEW={...oldConfig,journalKey:'warland_venue:smith_blocks_journal',area:'warland_venue_smith_blocks',npcOffset:{x:0,y:0,z:0}};
const read=name=>JSON.parse(fs.readFileSync(path.resolve(SOURCE,'../revision_01',name),'utf8'));
export function smithResources(){
 const old=oldResources(),files={};
 for(const [file,value] of Object.entries(old))if(!file.includes('smith_preview_camp'))files[file]=value;
 files['behavior_packs/entities/smith_preview_camp.json']={format_version:'1.21.0','minecraft:entity':{description:{identifier:SMITH_PREVIEW.camp,is_spawnable:false,is_summonable:false},components:{'minecraft:instant_despawn':{}}}};
 const geo=read('herrero.geo.json');geo['minecraft:geometry'][0].description.identifier='geometry.warland_venue.nomad_blacksmith';
 files['resource_packs/models/entity/smith_preview_npc.geo.json']=geo;
 const anim=read('herrero.animation.json').animations['animation.warland_venue.herrero.estudio_forja'];
 // Native anvil is 16 units high rather than the study's 13.
 for(const key of Object.values(anim.bones.brazo_derecho.rotation))if(key.post){const a=Number(key.post[0]);key.post[0]=String(a+(Math.abs(a)<100?-9:0));}
 files['resource_packs/animations/smith_preview_npc.animation.json']={format_version:'1.8.0',animations:{'animation.warland_venue.smith_preview_npc':anim}};
 return files;
}
