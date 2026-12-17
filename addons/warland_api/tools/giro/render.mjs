// Renderizador oblicuo de modelos de cubos; porta el método de hogar_render.cjs sin E/S.
export const DEFECTOS = Object.freeze({
  vistas: 32, columnas: 8, fotograma: 192, supermuestreo: 2,
  inclinacion: .43, margen: .84, duracion: .16,
  pesos: Object.freeze({ up: 1.07, north: 1, west: .93, south: .89, east: .83, down: .69 }),
});

// Índices de vértices y normal de cada cara.
const LADOS = {
  north: [[5, 4, 0, 1], [0, 0, -1]],
  south: [[7, 6, 2, 3], [0, 0, 1]],
  east: [[6, 5, 1, 2], [1, 0, 0]],
  west: [[4, 7, 3, 0], [-1, 0, 0]],
  up: [[4, 5, 6, 7], [0, 1, 0]],
  down: [[3, 2, 1, 0], [0, -1, 0]],
};

function girar(punto, angulos, origen) {
  let [x, y, z] = punto.map((v, i) => v - origen[i]);
  const [a, b, c] = angulos.map(v => v * Math.PI / 180);
  [x, y] = [x * Math.cos(c) - y * Math.sin(c), x * Math.sin(c) + y * Math.cos(c)];
  [x, z] = [x * Math.cos(b) + z * Math.sin(b), z * Math.cos(b) - x * Math.sin(b)];
  [y, z] = [y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
  return [x + origen[0], y + origen[1], z + origen[2]];
}

export function caras({ elements }, pesos) {
  return elements.flatMap(cubo => {
    const { origin = [0, 0, 0], rotation = [0, 0, 0], inflate = 0 } = cubo;
    const [x, y, z] = cubo.from.map(v => v - inflate);
    const [a, b, c] = cubo.to.map(v => v + inflate);
    const esquinas = [
      [x, y, z], [a, y, z], [a, y, c], [x, y, c],
      [x, b, z], [a, b, z], [a, b, c], [x, b, c],
    ].map(p => girar(p, rotation, origin));
    return Object.entries(cubo.faces ?? {})
      .filter(([dir, cara]) => LADOS[dir] && cara.texture !== null && cara.texture !== false)
      .map(([dir, cara]) => ({
        esquinas: LADOS[dir][0].map(i => esquinas[i]), cara,
        luz: pesos[dir], normal: girar(LADOS[dir][1], rotation, [0, 0, 0]),
      }));
  });
}

function rasterizar({ esquinas, cara, luz }, pantalla, tex, salida, prof, lado) {
  const pts = esquinas.map(pantalla);
  const [[ox, oy, oz], [rx, ry, rz], , [dx, dy, dz]] = pts;
  const xu = rx - ox, yu = ry - oy, zu = rz - oz;
  const xv = dx - ox, yv = dy - oy, zv = dz - oz;
  const det = xu * yv - yu * xv;
  if (Math.abs(det) < 1e-8) return;
  const xs = pts.map(([x]) => x), ys = pts.map(([, y]) => y);
  const izq = Math.max(0, Math.floor(Math.min(...xs))), der = Math.min(lado, Math.ceil(Math.max(...xs)));
  const arr = Math.max(0, Math.floor(Math.min(...ys))), aba = Math.min(lado, Math.ceil(Math.max(...ys)));
  const [u0, v0, u1, v1] = cara.uv;
  for (let y = arr; y < aba; y++) {
    for (let x = izq; x < der; x++) {
      const px = x + .5 - ox, py = y + .5 - oy;
      const u = (px * yv - py * xv) / det;
      const v = (py * xu - px * yu) / det;
      if (u < 0 || v < 0 || u >= 1 || v >= 1) continue;
      const pixel = y * lado + x;
      const d = oz + u * zu + v * zv;
      if (d < prof[pixel]) continue;
      let tu = u, tv = v;
      for (let giro = 0; giro < (cara.rotation ?? 0) / 90; giro++) [tu, tv] = [tv, 1 - tu];
      const tx = Math.floor(u0 + (u1 - u0) * Math.min(tu, .999999));
      const ty = Math.floor(v0 + (v1 - v0) * Math.min(tv, .999999));
      if (tx < 0 || ty < 0 || tx >= tex.ancho || ty >= tex.alto) continue; // fuera de la textura: descartado
      const origenTex = (ty * tex.ancho + tx) * 4;
      if (tex.rgba[origenTex + 3] < 128) continue;
      prof[pixel] = d;
      const dest = pixel * 4;
      for (let c = 0; c < 3; c++) salida[dest + c] = Math.min(255, Math.round(tex.rgba[origenTex + c] * luz));
      salida[dest + 3] = 255;
    }
  }
}

export function renderizarVista(modelo, azimut, marco, opc) {
  const { lado, inclinacion = DEFECTOS.inclinacion, pesos = DEFECTOS.pesos } = opc;
  const { ancho, alto, rgba } = modelo;
  if (rgba.length !== ancho * alto * 4) {
    throw new Error(`rgba mide ${rgba.length} y debería medir ${ancho * alto * 4} (${ancho}x${alto}x4)`);
  }
  const sin = Math.sin(azimut), cos = Math.cos(azimut);
  const pantalla = ([x, y, z]) => [
    lado / 2 + (x * cos + z * sin - marco.cx) * marco.escala,
    lado / 2 + (-y + (-x * sin + z * cos) * inclinacion - marco.cy) * marco.escala,
    -x * sin + y * inclinacion + z * cos,
  ];
  const salida = new Uint8Array(lado * lado * 4);
  const prof = new Float64Array(lado * lado).fill(-Infinity);
  for (const cara of caras(modelo, pesos)) {
    const [nx, ny, nz] = cara.normal;
    if (-nx * sin + ny * inclinacion + nz * cos > 0) {
      rasterizar(cara, pantalla, { ancho, alto, rgba }, salida, prof, lado);
    }
  }
  return salida;
}
