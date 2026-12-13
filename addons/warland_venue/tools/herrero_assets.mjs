import fs from 'node:fs';
import path from 'node:path';
import {SOURCE,SMITH_PREVIEW,smithResources as visualResources,campBlocks} from '../../models_src/herrero/revision_05/integracion.mjs';
import {withForgeInteraction} from '../../models_src/herrero/forja_01/interaccion.mjs';
export {SMITH_PREVIEW};
export const smithResources=()=>withForgeInteraction(visualResources());
export function writeSmithPreviewAssets({write}){
 for(const [file,value] of Object.entries(smithResources()))write(file,value);
 write('src/config/SmithPreview.ts',`// Generado desde models_src/herrero/revision_05/integracion.mjs.\nexport const SMITH_PREVIEW = ${JSON.stringify(SMITH_PREVIEW,null,2)} as const;\n`);
 write('src/config/SmithCampPlan.ts',`// Generado desde models_src/herrero/revision_05/campamento.mjs.\nexport const SMITH_CAMP_BLOCKS = ${JSON.stringify(campBlocks(),null,2)} as const;\n`);
 for(const p of ['resource_packs/models/entity/smith_preview_camp.geo.json','resource_packs/animations/smith_preview_camp.animation.json','resource_packs/entity/smith_preview_camp.entity.json'])fs.rmSync(path.resolve(import.meta.dirname,'..',p),{force:true});
 const file=path.resolve(import.meta.dirname,'../resource_packs/textures/entity/warland_venue/herrero_atlas.png');
 fs.mkdirSync(path.dirname(file),{recursive:true});fs.copyFileSync(path.join(SOURCE,'herrero_atlas.png'),file);
}
