// Datos hechos a mano para las pruebas del motor de animación (ningún contenido de Mojang ni de addons reales).

/** PaqueteCriatura mínimo: una entidad con un hueso `cuerpo`, sin animaciones. `extra` se mezcla superficialmente. */
export function paqueteMinimo(extra = {}) {
  return {
    id: 'prueba:criatura', tipo: 'entidad', addon: 'prueba', pack: 'prueba',
    descripcion: {
      geometria: {default: 'geometry.prueba'},
      texturas: {default: 'textures/prueba'},
      materiales: {default: 'entity_alphatest'},
      animaciones: {},
      render_controllers: [{id: 'controller.render.prueba'}],
      scripts: {initialize: [], pre_animation: [], animate: []},
      propiedades: {},
    },
    geometrias: {
      'geometry.prueba': {
        description: {identifier: 'geometry.prueba', texture_width: 16, texture_height: 16},
        bones: [{name: 'cuerpo', pivot: [0, 0, 0], cubes: [{origin: [-4, 0, -4], size: [8, 8, 8], uv: [0, 0]}]}],
      },
    },
    animaciones: {}, controladores: {},
    renderControllers: {
      'controller.render.prueba': {geometry: 'Geometry.default', materials: [{'*': 'Material.default'}], textures: ['Texture.default']},
    },
    sonidos: {}, texturas: {'textures/prueba': {ancho: 16, alto: 16}}, duracionesFijas: [],
    rig: null, avisos: [],
    ...extra,
  };
}

/** Animación que gira el hueso `cuerpo` en Y de 0 a `grados` durante `longitud_s` segundos. */
export function clipGirar(id, longitud_s, grados) {
  return {
    animation_length: longitud_s,
    bones: {cuerpo: {rotation: {'0.0': [0, 0, 0], [String(longitud_s)]: [0, grados, 0]}}},
  };
}
