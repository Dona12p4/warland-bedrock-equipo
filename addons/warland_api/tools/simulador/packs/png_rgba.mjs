// Decodificador PNG mínimo a RGBA de 8 bits (sin dependencias; solo `zlib`). Lo que no puede leer con certeza lanza
// `PngNoAnalizable` con el motivo, antes de reservar búferes grandes. No verifica CRC.
import zlib from 'node:zlib';

export class PngNoAnalizable extends Error {
  constructor(motivo) {
    super(motivo);
    this.name = 'PngNoAnalizable';
  }
}

const FIRMA = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const CANALES = {0: 1, 2: 3, 3: 1, 4: 2, 6: 4};
const PROFUNDIDADES = {0: [1, 2, 4, 8, 16], 2: [8, 16], 3: [1, 2, 4, 8], 4: [8, 16], 6: [8, 16]};

/** Recorre los trozos; un trozo que no cabe en el archivo es no analizable. */
function trozos(b) {
  if (b.length < 8 || FIRMA.some((v, k) => b[k] !== v)) throw new PngNoAnalizable('no es un PNG (firma ausente)');
  const vista = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const lista = [];
  let pos = 8;
  while (pos < b.length) {
    if (pos + 8 > b.length) throw new PngNoAnalizable('trozo PNG truncado');
    const largo = vista.getUint32(pos, false);
    const tipo = String.fromCharCode(b[pos + 4], b[pos + 5], b[pos + 6], b[pos + 7]);
    const ini = pos + 8;
    if (ini + largo + 4 > b.length) throw new PngNoAnalizable(`trozo ${tipo} truncado`);
    lista.push({tipo, datos: b.subarray(ini, ini + largo)});
    pos = ini + largo + 4;
    if (tipo === 'IEND') break;
  }
  return lista;
}

function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
}

/**
 * @param {Uint8Array} bytes
 * @param {{maxLado?: number}} [opciones]
 * @returns {{ancho: number, alto: number, rgba: Uint8Array}}
 */
export function decodificarPng(bytes, {maxLado = 4096} = {}) {
  const lista = trozos(bytes);
  const cab = lista[0];
  if (!cab || cab.tipo !== 'IHDR' || cab.datos.length < 13) throw new PngNoAnalizable('falta la cabecera IHDR');
  const h = new DataView(cab.datos.buffer, cab.datos.byteOffset, cab.datos.byteLength);
  const ancho = h.getUint32(0, false);
  const alto = h.getUint32(4, false);
  const prof = cab.datos[8];
  const tipo = cab.datos[9];
  if (cab.datos[10] !== 0 || cab.datos[11] !== 0) throw new PngNoAnalizable('método de compresión o de filtro desconocido');
  if (cab.datos[12] !== 0) throw new PngNoAnalizable('PNG entrelazado (Adam7) no soportado');
  if (!(tipo in CANALES) || !PROFUNDIDADES[tipo].includes(prof)) throw new PngNoAnalizable(`tipo de color ${tipo} con ${prof} bits no válido`);
  if (ancho < 1 || alto < 1) throw new PngNoAnalizable('dimensiones vacías');
  if (ancho > maxLado || alto > maxLado) throw new PngNoAnalizable(`imagen de ${ancho}x${alto} supera el límite de ${maxLado} px por lado (4096 por defecto)`);

  const bitsPx = CANALES[tipo] * prof;
  const bpp = Math.max(1, bitsPx >> 3);
  const fila = Math.ceil((ancho * bitsPx) / 8);
  const esperado = (fila + 1) * alto;
  const paleta = lista.find((t) => t.tipo === 'PLTE')?.datos;
  const trns = lista.find((t) => t.tipo === 'tRNS')?.datos;
  if (tipo === 3 && (!paleta || paleta.length < 3)) throw new PngNoAnalizable('PNG de paleta sin PLTE');

  const idat = lista.filter((t) => t.tipo === 'IDAT').map((t) => t.datos);
  if (idat.length === 0) throw new PngNoAnalizable('falta IDAT');
  let crudo;
  try {
    crudo = zlib.inflateSync(Buffer.concat(idat), {maxOutputLength: esperado});
  } catch (e) {
    throw new PngNoAnalizable(`datos de imagen no descomprimibles: ${e instanceof Error ? e.message : String(e)}`);
  }
  if (crudo.length < esperado) throw new PngNoAnalizable('datos de imagen cortos');

  // Quitar filtros fila a fila (en sitio sobre `crudo`).
  for (let y = 0; y < alto; y++) {
    const f = crudo[y * (fila + 1)];
    const ini = y * (fila + 1) + 1;
    const ant = ini - (fila + 1); // inicio de la fila anterior (válido si y > 0)
    if (f > 4) throw new PngNoAnalizable(`filtro ${f} desconocido`);
    for (let i = 0; i < fila; i++) {
      const a = i >= bpp ? crudo[ini + i - bpp] : 0;
      const arr = y > 0 ? crudo[ant + i] : 0;
      const c = y > 0 && i >= bpp ? crudo[ant + i - bpp] : 0;
      const v = crudo[ini + i];
      crudo[ini + i] = (f === 0 ? v : f === 1 ? v + a : f === 2 ? v + arr : f === 3 ? v + ((a + arr) >> 1) : v + paeth(a, arr, c)) & 255;
    }
  }

  const rgba = new Uint8Array(ancho * alto * 4);
  const maxV = (1 << Math.min(prof, 8)) - 1;
  // Color transparente de tRNS para tipos 0 y 2 (valores de 16 bits, comparados con la muestra completa).
  const clave = trns && (tipo === 0 || tipo === 2) ? Array.from({length: CANALES[tipo]}, (_, k) => (trns[2 * k] << 8) | trns[2 * k + 1]) : null;
  for (let y = 0; y < alto; y++) {
    const ini = y * (fila + 1) + 1;
    // Muestra k-ésima de la fila (valor completo) y su versión de 8 bits.
    const muestra = (k) => {
      if (prof === 8) return crudo[ini + k];
      if (prof === 16) return (crudo[ini + 2 * k] << 8) | crudo[ini + 2 * k + 1];
      const bit = k * prof;
      return (crudo[ini + (bit >> 3)] >> (8 - prof - (bit & 7))) & maxV;
    };
    const a8 = (v) => (prof === 16 ? v >> 8 : prof < 8 ? Math.round((v * 255) / maxV) : v);
    for (let x = 0; x < ancho; x++) {
      const o = (y * ancho + x) * 4;
      if (tipo === 3) {
        const i = muestra(x);
        if (i * 3 + 2 >= paleta.length) throw new PngNoAnalizable('índice de paleta fuera de PLTE');
        rgba[o] = paleta[i * 3];
        rgba[o + 1] = paleta[i * 3 + 1];
        rgba[o + 2] = paleta[i * 3 + 2];
        rgba[o + 3] = trns && i < trns.length ? trns[i] : 255;
      } else if (tipo === 0 || tipo === 4) {
        const n = tipo === 0 ? 1 : 2;
        const g = muestra(x * n);
        rgba[o] = rgba[o + 1] = rgba[o + 2] = a8(g);
        rgba[o + 3] = tipo === 4 ? a8(muestra(x * n + 1)) : clave && clave[0] === g ? 0 : 255;
      } else {
        const n = tipo === 2 ? 3 : 4;
        const r = muestra(x * n);
        const g = muestra(x * n + 1);
        const bl = muestra(x * n + 2);
        rgba[o] = a8(r);
        rgba[o + 1] = a8(g);
        rgba[o + 2] = a8(bl);
        rgba[o + 3] = tipo === 6 ? a8(muestra(x * n + 3)) : clave && clave[0] === r && clave[1] === g && clave[2] === bl ? 0 : 255;
      }
    }
  }
  return {ancho, alto, rgba};
}

/** Máscara (1 = dentro de la unión de `regiones`), recortada a la imagen; regiones vacías o fuera de ella no marcan nada. */
export function mascaraRegiones(ancho, alto, regiones) {
  const m = new Uint8Array(ancho * alto);
  for (const g of regiones) {
    const x0 = Math.max(0, Math.ceil(g.x));
    const y0 = Math.max(0, Math.ceil(g.y));
    const x1 = Math.min(ancho, Math.ceil(g.x + g.w));
    const y1 = Math.min(alto, Math.ceil(g.y + g.h));
    for (let y = y0; y < y1; y++) m.fill(1, y * ancho + x0, y * ancho + Math.max(x0, x1));
  }
  return m;
}

/**
 * Cuenta píxeles opacos (alfa 255), transparentes (0) y semitransparentes; con `regiones` solo los de su unión,
 * sin contar dos veces los solapados. Una pasada por la imagen sobre una máscara construida una vez.
 */
export function resumenAlfa(img, regiones) {
  const r = {opacos: 0, transparentes: 0, semitransparentes: 0};
  const mascara = regiones ? mascaraRegiones(img.ancho, img.alto, regiones) : null;
  const n = img.ancho * img.alto;
  for (let i = 0; i < n; i++) {
    if (mascara && !mascara[i]) continue;
    const a = img.rgba[i * 4 + 3];
    if (a === 255) r.opacos++;
    else if (a === 0) r.transparentes++;
    else r.semitransparentes++;
  }
  return r;
}
