// R3: presentación de herramienta, no reutiliza la pose de lanza.
// Binding/pivote/base125°: ejemplo oficial de wrench en
// https://learn.microsoft.com/minecraft/creator/documents/attachables
// Las escalas y coordenadas de agarre son propuesta de calibración, NO una
// transformación de hacha exportada ni una validación en cliente.
import {execFileSync} from 'node:child_process';

export const SCYTHE_PRESENTATION=Object.freeze({
  width:32,height:32,scale:1.45,basePixelSize:0.5,
  gripPixel:Object.freeze([8.5,22.5]),
  pivot:Object.freeze([0.1,19,-6]),
  toolPitch:125,diagonalAlignment:-45,
  thickness:0.5,
});
const round=n=>Math.round(n*1e6)/1e6;

/** Modelo de orientación en el plano YZ, antes de la cámara.
 * u/v son centros de píxel (el centro de 8,22 es 8.5,22.5).
 * armPitch=-18 es una hipótesis de brazo en reposo tomado de holding vanilla;
 * first person, caminata, golpe y skins transforman después esta base.
 */
export function scytheModelPoint(u,v,armPitch=0){
  const c=SCYTHE_PRESENTATION,size=c.basePixelSize*c.scale;
  const y=(c.gripPixel[1]-v)*size,z=(u-c.gripPixel[0])*size;
  const angle=(c.toolPitch+c.diagonalAlignment+armPitch)*Math.PI/180;
  return {x:c.pivot[0],y:round(c.pivot[1]+Math.cos(angle)*y-Math.sin(angle)*z),z:round(c.pivot[2]+Math.sin(angle)*y+Math.cos(angle)*z)};
}

/** Lee alfa; no cambia el PNG ni sus colores. ImageMagick ya forma parte del
 * pipeline artístico. El coordinador conserva la comprobación SHA del PNG.
 */
export function readScytheAlpha(pngPath){
  const pixels=execFileSync('magick',[pngPath,'-depth','8','rgba:-']);
  if(pixels.length!==32*32*4)throw Error('Guadaña necesita fuente RGBA32 exacta');
  return Uint8Array.from({length:32*32},(_,i)=>pixels[i*4+3]);
}

/** Emite cubos finos por texel opaco. Es una conversión geométrica del sprite
 * aprobado; sus UV apuntan al mismo PNG original, que permanece intacto.
 * Reflejar el gancho no requiere repintar: plano YZ, alineación diagonal -45°
 * y pitch de herramienta 125° colocan la punta por debajo de su engaste.
 */
export function makeScythePresentation(alpha,{texture='textures/items/warland_meteor_void_scythe'}={}){
  const c=SCYTHE_PRESENTATION;
  if(alpha.length!==c.width*c.height)throw Error('Máscara de Guadaña inválida');
  const cubes=[],size=c.basePixelSize*c.scale;
  for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){
    if(alpha[y*c.width+x]<128)continue;
    const uv=Object.fromEntries(['north','south','east','west','up','down'].map(face=>[face,{uv:[x,y],uv_size:[1,1]}]));
    cubes.push({
      origin:[round(c.pivot[0]-c.thickness/2),round(c.pivot[1]+(c.gripPixel[1]-y-1)*size),round(c.pivot[2]+(x-c.gripPixel[0])*size)],
      size:[c.thickness,size,size],uv,
    });
  }
  if(!cubes.length)throw Error('Guadaña sin píxeles opacos');
  const geometry={format_version:'1.16.0','minecraft:geometry':[{
    description:{identifier:'geometry.warland_venue.void_scythe_tool',texture_width:32,texture_height:32,visible_bounds_width:3,visible_bounds_height:4,visible_bounds_offset:[0,1,0]},
    bones:[
      {name:'scythe_grip',pivot:[...c.pivot],rotation:[c.toolPitch,0,0],binding:'q.item_slot_to_bone_name(c.item_slot)'},
      {name:'scythe_art',parent:'scythe_grip',pivot:[...c.pivot],rotation:[c.diagonalAlignment,0,0],cubes},
    ],
  }]};
  const attachable={format_version:'1.10.0','minecraft:attachable':{description:{
    identifier:'warland_meteor:void_scythe',
    materials:{default:'entity_alphatest',enchanted:'entity_alphatest_glint'},
    textures:{default:texture,enchanted:'textures/misc/enchanted_item_glint'},
    geometry:{default:'geometry.warland_venue.void_scythe_tool'},
    // Hereda el swing del hueso de mano/ brazo vanilla. No reanima rightArm,
    // no suma attack_time ni transforma player.entity para otras armas.
    render_controllers:['controller.render.item_default'],
  }}};
  return {
    'resource_packs/attachables/void_scythe.json':attachable,
    'resource_packs/models/entity/void_scythe.geo.json':geometry,
  };
}
