// Lector de TGA a RGBA (isomórfico, sin dependencias). Soporta color real sin compresión (tipo 2) y con RLE (tipo 10),
// de 24 o 32 bits, con o sin campo de ID y con cualquiera de los dos orígenes. Lo demás (paleta, grises, 15/16 bits)
// lanza `TgaNoAnalizable` con el motivo, antes de reservar búferes grandes.

export class TgaNoAnalizable extends Error {
  constructor(motivo) {
    super(motivo);
    this.name = 'TgaNoAnalizable';
  }
}

const TIPOS = {1: 'con paleta', 2: 'color real', 3: 'grises', 9: 'con paleta y RLE', 10: 'color real con RLE', 11: 'grises con RLE'};

function cabecera(b) {
  if (!(b instanceof Uint8Array) || b.length < 18) return undefined;
  const tipo = b[2];
  const bits = b[16];
  const ancho = b[12] | (b[13] << 8);
  const alto = b[14] | (b[15] << 8);
  if (!(tipo in TIPOS) || b[1] > 1 || ![8, 15, 16, 24, 32].includes(bits) || ancho < 1 || alto < 1) return undefined;
  return {tipo, bits, ancho, alto, idLen: b[0], tipoPaleta: b[1], entradasPaleta: b[5] | (b[6] << 8), bitsPaleta: b[7], arriba: (b[17] & 0x20) !== 0, derecha: (b[17] & 0x10) !== 0};
}

/** Tamaño sin decodificar, o `undefined` si la cabecera no es la de un TGA. */
export function medirTga(bytes) {
  const c = cabecera(bytes);
  return c ? {ancho: c.ancho, alto: c.alto} : undefined;
}

/**
 * @param {Uint8Array} bytes
 * @param {{maxLado?: number}} [opciones]
 * @returns {{ancho: number, alto: number, rgba: Uint8Array}}
 */
export function decodificarTga(bytes, {maxLado = 4096} = {}) {
  const c = cabecera(bytes);
  if (!c) throw new TgaNoAnalizable('no es un TGA (cabecera ausente o ilegible)');
  const {tipo, bits, ancho, alto} = c;
  if (tipo !== 2 && tipo !== 10) throw new TgaNoAnalizable(`tipo de TGA ${tipo} (${TIPOS[tipo]}) no soportado: solo color real de 24 o 32 bits`);
  if (bits !== 24 && bits !== 32) throw new TgaNoAnalizable(`TGA de ${bits} bits no soportado: solo 24 o 32`);
  if (ancho > maxLado || alto > maxLado || ancho * alto > maxLado * maxLado) throw new TgaNoAnalizable(`imagen de ${ancho}x${alto} supera el límite de ${maxLado} px por lado (4096 por defecto)`);

  const bpp = bits >> 3;
  const total = ancho * alto;
  let pos = 18 + c.idLen;
  if (c.tipoPaleta === 1) pos += c.entradasPaleta * ((c.bitsPaleta + 7) >> 3);
  const px = new Uint8Array(total * 4); // en orden de lectura del archivo, ya como RGBA

  const poner = (i, o) => {
    px[i * 4] = bytes[o + 2];
    px[i * 4 + 1] = bytes[o + 1];
    px[i * 4 + 2] = bytes[o];
    px[i * 4 + 3] = bpp === 4 ? bytes[o + 3] : 255;
  };
  if (tipo === 2) {
    if (pos + total * bpp > bytes.length) throw new TgaNoAnalizable('datos de imagen TGA cortos');
    for (let i = 0; i < total; i++) poner(i, pos + i * bpp);
  } else {
    let i = 0;
    while (i < total) {
      if (pos >= bytes.length) throw new TgaNoAnalizable('datos RLE de TGA truncados');
      const cab = bytes[pos++];
      const n = (cab & 127) + 1;
      if (cab & 128) {
        if (pos + bpp > bytes.length) throw new TgaNoAnalizable('datos RLE de TGA truncados');
        for (let k = 0; k < n && i < total; k++) {
          poner(i, pos);
          i++;
        }
        pos += bpp;
      } else {
        if (pos + n * bpp > bytes.length) throw new TgaNoAnalizable('datos RLE de TGA truncados');
        for (let k = 0; k < n && i < total; k++) {
          poner(i, pos + k * bpp);
          i++;
        }
        pos += n * bpp;
      }
    }
  }

  if (c.arriba && !c.derecha) return {ancho, alto, rgba: px};
  const rgba = new Uint8Array(total * 4);
  for (let y = 0; y < alto; y++) {
    const ys = c.arriba ? y : alto - 1 - y;
    for (let x = 0; x < ancho; x++) {
      const xs = c.derecha ? ancho - 1 - x : x;
      const d = (y * ancho + x) * 4;
      const s = (ys * ancho + xs) * 4;
      rgba[d] = px[s];
      rgba[d + 1] = px[s + 1];
      rgba[d + 2] = px[s + 2];
      rgba[d + 3] = px[s + 3];
    }
  }
  return {ancho, alto, rgba};
}
