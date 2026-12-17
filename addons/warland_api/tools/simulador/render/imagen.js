// Medición de imágenes en memoria (isomorfo). PNG por IHDR, JPEG por SOF0/SOF2.
const FIRMA_PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** @param {Uint8Array} bytes @returns {{ancho: number, alto: number} | undefined} */
export function medirImagen(bytes) {
  if (!(bytes instanceof Uint8Array)) return undefined;
  if (bytes.length >= 24 && FIRMA_PNG.every((b, i) => bytes[i] === b)) {
    const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (v.getUint32(12) !== 0x49484452) return undefined;
    const ancho = v.getUint32(16);
    const alto = v.getUint32(20);
    return ancho > 0 && alto > 0 ? {ancho, alto} : undefined;
  }
  if (bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8) {
    let i = 2;
    while (i + 4 <= bytes.length) {
      if (bytes[i] !== 0xff) return undefined;
      const marca = bytes[i + 1];
      if (marca === 0xff) { i++; continue; }
      if (marca === 0xd8 || marca === 0x01 || (marca >= 0xd0 && marca <= 0xd7)) { i += 2; continue; }
      const largo = (bytes[i + 2] << 8) | bytes[i + 3];
      if (marca === 0xc0 || marca === 0xc2) {
        if (i + 9 > bytes.length) return undefined;
        const alto = (bytes[i + 5] << 8) | bytes[i + 6];
        const ancho = (bytes[i + 7] << 8) | bytes[i + 8];
        return ancho > 0 && alto > 0 ? {ancho, alto} : undefined;
      }
      if (largo < 2) return undefined;
      i += 2 + largo;
    }
  }
  return undefined;
}
