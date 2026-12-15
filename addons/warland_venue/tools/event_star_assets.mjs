// Estrella de eventos y lluvia radiante (WARLAND 0.8.106, equipo). Los archivos
// de assets/event_star se copian sin cambios: entidad, cliente, modelo, animación,
// controlador, material, textura, partículas y créditos de la técnica de localización.
import fs from 'node:fs';
import path from 'node:path';
const root=path.resolve(import.meta.dirname,'..'),from=path.join(root,'assets/event_star');
const MAP={
  'entities/event_star.json':'behavior_packs/entities/event_star.json',
  'entity/event_star.entity.json':'resource_packs/entity/event_star.entity.json',
  'models/entity/event_star.geo.json':'resource_packs/models/entity/event_star.geo.json',
  'animations/event_star.animation.json':'resource_packs/animations/event_star.animation.json',
  'render_controllers/event_star.render.json':'resource_packs/render_controllers/event_star.render.json',
  'materials/entity.material':'resource_packs/materials/entity.material',
  'textures/warland_venue/event_star.png':'resource_packs/textures/warland_venue/event_star.png',
  'particles/radiante_cabeza.json':'resource_packs/particles/radiante_cabeza.json',
  'particles/radiante_cola.json':'resource_packs/particles/radiante_cola.json',
  'warland_event_star_credits.txt':'resource_packs/warland_event_star_credits.txt',
};
export const EVENT_STAR_FILES=Object.values(MAP);
export function writeEventStarAssets(){
  for(const [src,dst] of Object.entries(MAP)){
    const out=path.join(root,dst);fs.mkdirSync(path.dirname(out),{recursive:true});fs.copyFileSync(path.join(from,src),out);
  }
}
