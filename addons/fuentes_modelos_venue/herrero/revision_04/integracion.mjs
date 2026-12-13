/** Approved R4 Blockbench exports; same runtime IDs and recovery journal. */
import fs from 'node:fs';
import path from 'node:path';
import {smithResources as previousResources,SMITH_PREVIEW as previousConfig} from '../revision_03/integracion.mjs';
import {npcOffset} from './campamento.mjs';
export {campBlocks} from './campamento.mjs';
export const SOURCE=import.meta.dirname;
export const SMITH_PREVIEW={...previousConfig,npcOffset};
const read=name=>JSON.parse(fs.readFileSync(path.join(SOURCE,name),'utf8'));
export function smithResources(){
 const files=previousResources();
 files['resource_packs/models/entity/smith_preview_npc.geo.json']=read('herrero.geo.json');
 files['resource_packs/animations/smith_preview_npc.animation.json']={format_version:'1.8.0',animations:{'animation.warland_venue.smith_preview_npc':read('herrero.animation.json').animations['animation.warland_venue.herrero.estudio_forja']}};
 return files;
}
