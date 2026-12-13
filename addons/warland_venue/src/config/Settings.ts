// La ruta 0.1.12 es oficial por decisión del usuario. Estos campos se conservan
// en el formato persistente para leer y retirar eventos anteriores sin cambiarlos.
export const OFFICIAL_METEOR_SETTINGS = Object.freeze({
  crater:true,presentationV2:true,impactV3:true,adaptiveTerrain:true,
  adaptiveCrater:true,formationV2:true,contactDestruction:true,fluidHandoff:true,knockback:true,
});
export const ADMIN_FLAGS = ['enabled','reduced','camera','diagnostics'] as const;
export type AdminFlag = typeof ADMIN_FLAGS[number];
export const isAdminFlag = (key:string):key is AdminFlag =>
  (ADMIN_FLAGS as readonly string[]).includes(key);
