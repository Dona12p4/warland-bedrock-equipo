// Geometrías Bedrock hechas a mano para las pruebas del dibujo (nada de contenido de terceros).

function cuboBase({tam, uv, espejo, inflar}) {
  const cubo = {origin: [-tam[0] / 2, 0, -tam[2] / 2], size: [...tam]};
  cubo.uv = uv === 'caras'
    ? {north: {uv: [8, 8], uv_size: [4, 4]}, south: {uv: [16, 8], uv_size: [4, 4]}, up: {uv: [8, 0], uv_size: [4, 4]}}
    : [0, 0];
  if (espejo !== undefined) cubo.mirror = espejo;
  if (inflar !== undefined) cubo.inflate = inflar;
  return cubo;
}

/** Envuelve huesos en el formato nuevo (`minecraft:geometry`) o en el antiguo (`geometry.<id>` en la raíz). */
export function envolverGeometria(id, huesos, {formato = 'nuevo', ancho = 64, alto = 64} = {} /* ancho/alto null: sin tamaño */) {
  if (formato === 'antiguo') {
    const def = {bones: huesos};
    if (ancho !== null) def.texturewidth = ancho;
    if (alto !== null) def.textureheight = alto;
    return {format_version: '1.8.0', [id]: def};
  }
  const description = {identifier: id};
  if (ancho !== null) description.texture_width = ancho;
  if (alto !== null) description.texture_height = alto;
  return {format_version: '1.12.0', 'minecraft:geometry': [{description, bones: huesos}]};
}

/** Un hueso `cuerpo` con un cubo. `formato: 'antiguo'` da el mismo cubo en el formato de raíz. */
export function geoCubo(id, {tam = [4, 4, 4], uv = 'caja', espejo, inflar, formato = 'nuevo'} = {}) {
  return envolverGeometria(id, [{name: 'cuerpo', pivot: [0, 0, 0], cubes: [cuboBase({tam, uv, espejo, inflar})]}], {formato});
}

/** Dos huesos padre/hijo con rotación y pivotes. */
export function geoBrazo(id, {formato = 'nuevo'} = {}) {
  return envolverGeometria(id, [
    {name: 'Hombro', pivot: [4, 22, 0], rotation: [0, 0, 15], cubes: [{origin: [4, 12, -2], size: [4, 12, 4], uv: [40, 16]}]},
    {name: 'Antebrazo', parent: 'Hombro', pivot: [6, 12, 0], rotation: [-30, 0, 0], cubes: [{origin: [4, 6, -2], size: [4, 6, 4], uv: [40, 28], inflate: 0.25}]},
  ], {formato});
}
