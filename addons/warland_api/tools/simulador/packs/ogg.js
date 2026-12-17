// Duración de un Ogg (Vorbis u Opus) leyendo solo las páginas `OggS` (isomorfo, sin dependencias).
// No verifica el CRC de las páginas.

export class OggNoAnalizable extends Error {
  constructor(motivo) {
    super(motivo);
    this.name = 'OggNoAnalizable';
  }
}

const ascii = (b, desde, texto) => texto.split('').every((c, k) => b[desde + k] === c.charCodeAt(0));

/** @returns {{segundos: number, tasa: number, codec: 'vorbis'|'opus'}} del primer flujo lógico del archivo. */
export function duracionOgg(bytes) {
  const b = bytes;
  const vista = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let pos = 0;
  let serie = null;
  let ident = null; // {codec, tasa, preskip}
  let granule = null;
  while (pos < b.length) {
    if (b.length - pos < 27 || !ascii(b, pos, 'OggS')) {
      if (serie === null) throw new OggNoAnalizable('no es un archivo Ogg (falta OggS)');
      throw new OggNoAnalizable('Ogg truncado o con datos ajenos tras una página');
    }
    const nseg = b[pos + 26];
    const cuerpo = pos + 27 + nseg;
    if (cuerpo > b.length) throw new OggNoAnalizable('Ogg truncado en una tabla de segmentos');
    let largo = 0;
    for (let k = 0; k < nseg; k++) largo += b[pos + 27 + k];
    if (cuerpo + largo > b.length) throw new OggNoAnalizable('Ogg truncado en el cuerpo de una página');
    const serieP = vista.getUint32(pos + 14, true);
    if (serie === null) serie = serieP;
    if (serieP === serie) {
      if (ident === null) {
        if (largo >= 16 && b[cuerpo] === 1 && ascii(b, cuerpo + 1, 'vorbis')) {
          ident = {codec: 'vorbis', tasa: vista.getUint32(cuerpo + 12, true), preskip: 0};
        } else if (largo >= 16 && ascii(b, cuerpo, 'OpusHead')) {
          ident = {codec: 'opus', tasa: 48000, preskip: vista.getUint16(cuerpo + 10, true)};
        } else {
          throw new OggNoAnalizable('el primer paquete no es una cabecera de Vorbis ni de Opus');
        }
      }
      const g = vista.getBigInt64(pos + 6, true);
      if (g >= 0n) granule = g;
    }
    pos = cuerpo + largo;
  }
  if (ident === null) throw new OggNoAnalizable('Ogg sin cabecera de identificación');
  if (granule === null) throw new OggNoAnalizable('Ogg sin posición de granule válida');
  if (!(ident.tasa > 0)) throw new OggNoAnalizable('Ogg con tasa de muestreo no válida');
  const segundos = Math.max(0, Number(granule) - ident.preskip) / ident.tasa;
  return {segundos, tasa: ident.tasa, codec: ident.codec};
}
