// PNG RGBA de 8 bits generado en memoria (sin dependencias): texturas propias del menú de muestra y de `--nuevo`.
import zlib from 'node:zlib';

const FIRMA = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function trozo(tipo, datos) {
  const cabecera = Buffer.alloc(8);
  cabecera.writeUInt32BE(datos.length, 0);
  cabecera.write(tipo, 4, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(zlib.crc32(Buffer.concat([cabecera.subarray(4), datos])) >>> 0, 0);
  return Buffer.concat([cabecera, datos, crc]);
}

const valido = (rgba) => Array.isArray(rgba) && rgba.length === 4 && rgba.every((v) => Number.isInteger(v) && v >= 0 && v <= 255);

/**
 * PNG de `ancho`×`alto` de un solo color `rgba` ([r,g,b,a], 0-255); con `borde` ({grosor, rgba}) el marco exterior
 * de `grosor` píxeles lleva otro color (para que el nineslice se vea).
 */
export function pngSolido(ancho, alto, rgba, borde) {
  if (!Number.isInteger(ancho) || !Number.isInteger(alto) || ancho < 1 || alto < 1) throw new Error('pngSolido: ancho y alto deben ser enteros positivos');
  if (!valido(rgba)) throw new Error('pngSolido: rgba debe ser [r,g,b,a] con enteros de 0 a 255');
  if (borde !== undefined && !(Number.isInteger(borde.grosor) && borde.grosor >= 0 && valido(borde.rgba))) {
    throw new Error('pngSolido: borde debe ser {grosor, rgba}');
  }
  const fila = ancho * 4 + 1;
  const crudo = Buffer.alloc(fila * alto);
  for (let y = 0; y < alto; y++) {
    crudo[y * fila] = 0; // filtro ninguno
    for (let x = 0; x < ancho; x++) {
      const g = borde ? borde.grosor : 0;
      const enBorde = x < g || y < g || x >= ancho - g || y >= alto - g;
      const c = enBorde ? borde.rgba : rgba;
      for (let k = 0; k < 4; k++) crudo[y * fila + 1 + x * 4 + k] = c[k];
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(ancho, 0);
  ihdr.writeUInt32BE(alto, 4);
  ihdr[8] = 8; // bits por canal
  ihdr[9] = 6; // RGBA
  return Buffer.concat([FIRMA, trozo('IHDR', ihdr), trozo('IDAT', zlib.deflateSync(crudo)), trozo('IEND', Buffer.alloc(0))]);
}
