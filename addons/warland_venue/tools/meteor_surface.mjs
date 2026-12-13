// Proyección del atlas R10 aprobado; UV y estados históricos conservados.
import {createHash} from 'node:crypto';

export const SURFACE_STATES = {
  'warland_meteor:surface_a': Array.from({length:16},(_,i)=>i),
  'warland_meteor:surface_b': Array.from({length:7},(_,i)=>i),
  'warland_meteor:surface_c': Array.from({length:3},(_,i)=>i),
};
export const SURFACE_MAP_HASH='e805e520086a289a6e0b731cbf4eba8fe0124d8432c5a175176af72302560eb4';
export const APPROVED_ATLAS_HASH='ff02903f4c615ba6bff50614dbfb1cb987d36b3b03d4f3a76787679cb4af06ed';
export const READABLE_STATE='warland_meteor:readable';
export const READABLE_ATLAS_HASH='9492cb0f1bc30391794adfc2981c980e3cd5efc1d248f8ba4be6d4bf68ea6e00';
const FACES=['north','east','south','west','up','down'];
const OFF={north:[0,0],east:[144,0],south:[288,0],west:[0,144],up:[144,144],down:[288,144]};
const clamp=n=>Math.max(0,Math.min(144,n));
const encode=index=>({'warland_meteor:surface_a':index%16,'warland_meteor:surface_b':Math.floor(index/16)%7,'warland_meteor:surface_c':Math.floor(index/112)});
const condition=index=>Object.entries(encode(index)).map(([k,v])=>`q.block_state('${k}') == ${v}`).join(' && ');

/** Coordenadas Bedrock de la celda; X reflejada y tapas invertidas como el export R3.
 * Dos celdas del saliente posterior exceden el campo144px: se estiran sus últimos8px
 * sin leer píxeles transparentes ni repintar el atlas aprobado. */
export function surfaceUV(p) {
  return projectedBounds([p.x*16,p.y*16,p.z*16],[(p.x+1)*16,(p.y+1)*16,(p.z+1)*16]);
}
export function projectedBounds([x1,y1,z1],[x2,y2,z2]) {
  const rects={north:[72-x2,144-y2,72-x1,144-y1],east:[z1+72,144-y2,z2+72,144-y1],
    south:[72-x1,144-y2,72-x2,144-y1],west:[z2+72,144-y2,z1+72,144-y1],
    up:[72-x1,z2+72,72-x2,z1+72],down:[72-x1,z1+72,72-x2,z2+72]};
  return Object.fromEntries(FACES.map(face=>{
    const r=rects[face].map(clamp),[u,v]=OFF[face];
    return [face,{uv:[u+r[0],v+r[1]],uv_size:[r[2]-r[0],r[3]-r[1]],material_instance:'surface'}];
  }));
}

// Muestras16px de las ventanas north/east del MISMO atlas, no del tile rechazado.
// Ocho repartos de seis caras evitan un sello idéntico en los24núcleos del plan.
const CORE_PATCHES=[[52,54],[70,54],[52,70],[70,70],[196,54],[214,54],[196,70],[214,70]];
// Cada recorte legible contiene al menos37 píxeles violetas vivos (de256), frente
// a5–10 en varias muestras anteriores. UV históricas; R10 mantiene señal mineral en los ocho recortes.
export const READABLE_CORE_PATCHES=[[58,58],[66,48],[48,70],[80,52],[202,58],[210,48],[192,66],[224,52]];
export function coreVariant(p){return ((p.x*3+p.y*5+p.z*7)%8+8)%8;}
export function coreUV(variant,readable=false){
  const patches=readable?READABLE_CORE_PATCHES:CORE_PATCHES;
  return Object.fromEntries(FACES.map((face,i)=>{
    const [u,v]=patches[(variant+i*3)%patches.length];
    const flip=face==='up'||face==='down';
    return[face,{uv:flip?[u+16,v+16]:[u,v],uv_size:flip?[-16,-16]:[16,16],material_instance:'surface'}];
  }));
}
function geometry(identifier,uv){return{description:{identifier,texture_width:512,texture_height:512},bones:[{name:'surface',pivot:[0,0,0],cubes:[{origin:[-8,0,-8],size:[16,16,16],uv}]}]};}
const geometryId=index=>`geometry.warland_meteor.surface_${String(index).padStart(3,'0')}`;
const coreGeometryId=variant=>`geometry.warland_meteor.core_surface_${variant}`;
const readableCoreGeometryId=variant=>`geometry.warland_meteor.core_readable_${variant}`;
const readableCondition=`q.block_state('${READABLE_STATE}') && (q.block_state('warland_meteor:surface_a') > 0 || q.block_state('warland_meteor:surface_b') > 0 || q.block_state('warland_meteor:surface_c') > 0)`;
export const BLOCK_MATERIAL_LIGHTING={ambient_occlusion:1,face_dimming:true};
const material=texture=>({'*':{texture,render_method:'opaque',...BLOCK_MATERIAL_LIGHTING},surface:{texture,render_method:'opaque',...BLOCK_MATERIAL_LIGHTING}});
const component=id=>({'minecraft:geometry':{identifier:id,culling:'warland_meteor:surface_cull'},
  'minecraft:material_instances':material('warland_meteor_surface')});

export function generateSurfaceAssets(voxels,atlasBytes,readableAtlasBytes){
  const cells=voxels.map(p=>({...p,y:p.y+6}));
  // El índice es persistente: una forma distinta exige migración, no renumeración silenciosa.
  if(cells.length!==335||createHash('sha256').update(JSON.stringify(cells)).digest('hex')!==SURFACE_MAP_HASH)
    throw Error('Cambió la correspondencia persistente de superficie R3; diseñar migración antes de regenerar.');
  if(createHash('sha256').update(atlasBytes).digest('hex')!==APPROVED_ATLAS_HASH)
    throw Error('El atlas R10 difiere de la textura de entidad aprobada.');
  if(readableAtlasBytes&&createHash('sha256').update(readableAtlasBytes).digest('hex')!==READABLE_ATLAS_HASH)
    throw Error('La corteza legible no coincide con su candidato reproducible.');
  const geometries=cells.map((p,i)=>geometry(geometryId(i+1),surfaceUV(p)));
  for(let i=0;i<8;i++)geometries.push(geometry(coreGeometryId(i),coreUV(i)));
  const permutations=Object.fromEntries(['rock','core'].map(name=>[name,cells.map((p,i)=>({condition:condition(i+1),components:component(name==='core'?coreGeometryId(coreVariant(p)):geometryId(i+1))}))]));
  if(readableAtlasBytes){
    // Estas variantes van DESPUÉS de las legacy; no cambian IDs ni índices guardados.
    permutations.rock.push({condition:readableCondition,components:{'minecraft:material_instances':material('warland_meteor_readable_rock')}});
    for(let i=0;i<8;i++){
      geometries.push(geometry(readableCoreGeometryId(i),coreUV(i,true)));
      // Índice%8 equivale a surface_a%8. Dos comparaciones evitan una tabla de335 condiciones.
      permutations.core.push({condition:`${readableCondition} && (q.block_state('warland_meteor:surface_a') == ${i} || q.block_state('warland_meteor:surface_a') == ${i+8})`,components:component(readableCoreGeometryId(i))});
    }
  }
  return{cells,permutations,
    geometry:{format_version:'1.12.0','minecraft:geometry':geometries},
    culling:{format_version:'1.20.60','minecraft:block_culling_rules':{description:{identifier:'warland_meteor:surface_cull'},rules:FACES.map(face=>({direction:face,geometry_part:{bone:'surface',cube:0,face}}))}},
    data:'// Generado por tools/meteor_surface.mjs. Índice persistente1..335; no renumerar.\n'+
      `export const SURFACE_MAP_SHA256 = ${JSON.stringify(SURFACE_MAP_HASH)};\n`+
      `export const SURFACE_STATE_IDS = ${JSON.stringify(Object.keys(SURFACE_STATES))} as const;\n`+
      `export const SURFACE_CELLS = ${JSON.stringify(cells)} as const;\n`,
    metadata:{atlas_sha256:APPROVED_ATLAS_HASH,map_sha256:SURFACE_MAP_HASH,positions:cells.length,geometries:geometries.length,
      appearance_combinations:336,block_state_combinations:readableAtlasBytes?4032:2016,default:'surface_a=b=c=0 usa tile R10; readable=false conserva UV y estados históricos',
      states:{...SURFACE_STATES,...(readableAtlasBytes?{[READABLE_STATE]:[false,true]}:{})},core_patches:CORE_PATCHES,core_variants:8,
      ...(readableAtlasBytes?{readable_rock_sha256:createHash('sha256').update(readableAtlasBytes).digest('hex'),readable_core_patches:READABLE_CORE_PATCHES,readable_core_variant:'surface_a % 8'}:{}),
      notes:'Geometría de entidad intacta; materiales R10. Readable reserva vetas lilas en bloques core; roca usa tile16 R10 sin señales minerales. La distribución de24núcleos depende del plan y no cambia. El relevo revela vetas reales; no hay coincidencia exacta con ventanas decorativas de caída. Culling antiguo sin culling_shape1.26.30; comprobar cliente.'}}
}
