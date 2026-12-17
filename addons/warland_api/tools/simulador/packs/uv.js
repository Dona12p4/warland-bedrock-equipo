// Regiones UV de una geometría Bedrock (isomorfo): rectángulos de textura que usan los cubos, en píxeles de la textura.

const esNum = (v) => typeof v === 'number' && Number.isFinite(v);
const esPar = (v) => Array.isArray(v) && esNum(v[0]) && esNum(v[1]);

/** Rectángulo escalado y redondeado hacia fuera. */
function rect(x, y, w, h, ex, ey) {
  const x0 = Math.floor(x * ex);
  const y0 = Math.floor(y * ey);
  return {x: x0, y: y0, w: Math.ceil((x + w) * ex) - x0, h: Math.ceil((y + h) * ey) - y0};
}

/**
 * @param {object} geometria  `{bones: […]}` o un documento con `minecraft:geometry`.
 * @returns {{x: number, y: number, w: number, h: number}[]}
 */
export function regionesUv(geometria, {escalaX = 1, escalaY = 1} = {}) {
  const salida = [];
  const huesos = [];
  if (Array.isArray(geometria?.bones)) huesos.push(...geometria.bones);
  if (Array.isArray(geometria?.['minecraft:geometry'])) {
    for (const g of geometria['minecraft:geometry']) if (Array.isArray(g?.bones)) huesos.push(...g.bones);
  }
  for (const hueso of huesos) {
    if (!Array.isArray(hueso?.cubes)) continue;
    for (const cubo of hueso.cubes) {
      const uv = cubo?.uv;
      if (Array.isArray(uv)) {
        const s = cubo.size;
        if (!esPar(uv) || !Array.isArray(s) || !esNum(s[0]) || !esNum(s[1]) || !esNum(s[2])) continue;
        const [u, v] = uv;
        const [w, h, d] = s;
        salida.push(rect(u + d, v, 2 * w, d, escalaX, escalaY));
        salida.push(rect(u, v + d, 2 * d + 2 * w, h, escalaX, escalaY));
      } else if (uv !== null && typeof uv === 'object') {
        for (const cara of Object.values(uv)) {
          if (!esPar(cara?.uv) || !esPar(cara.uv_size)) continue;
          const [u, v] = cara.uv;
          const [w, h] = cara.uv_size;
          salida.push(rect(Math.min(u, u + w), Math.min(v, v + h), Math.abs(w), Math.abs(h), escalaX, escalaY));
        }
      }
    }
  }
  return salida;
}
