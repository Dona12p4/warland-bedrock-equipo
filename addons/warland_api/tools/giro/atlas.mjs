// Reducción BOX con alfa premultiplicado (como Pillow) y composición del atlas.
export function reducirBox(rgba, ancho, alto, f) {
  if (ancho % f || alto % f) throw new Error(`reducirBox: ${ancho}x${alto} no es divisible por el factor ${f}`);
  const w = Math.floor(ancho / f), h = Math.floor(alto / f), n = f * f;
  const salida = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let a = 0; const c = [0, 0, 0];
      for (let j = 0; j < f; j++) {
        for (let i = 0; i < f; i++) {
          const o = ((y * f + j) * ancho + x * f + i) * 4, al = rgba[o + 3];
          a += al;
          for (let k = 0; k < 3; k++) c[k] += rgba[o + k] * al;
        }
      }
      const d = (y * w + x) * 4;
      salida[d + 3] = Math.round(a / n);
      if (a) for (let k = 0; k < 3; k++) salida[d + k] = Math.round(c[k] / a);
    }
  }
  return salida;
}

export function armarAtlas(cuadros, columnas, fotograma) {
  const filas = Math.ceil(cuadros.length / columnas), ancho = columnas * fotograma, alto = filas * fotograma;
  const rgba = new Uint8Array(ancho * alto * 4);
  cuadros.forEach((cuadro, i) => {
    const x0 = (i % columnas) * fotograma, y0 = Math.floor(i / columnas) * fotograma;
    for (let y = 0; y < fotograma; y++) {
      rgba.set(cuadro.subarray(y * fotograma * 4, (y + 1) * fotograma * 4), ((y0 + y) * ancho + x0) * 4);
    }
  });
  return { ancho, alto, rgba };
}
