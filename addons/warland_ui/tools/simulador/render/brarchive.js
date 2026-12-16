// Lector del formato brarchive (isomorfo: sin Buffer ni fs). Solo lee; el contenido llega sin comprimir.
export const MAGIA_BRARCHIVE = 0x267052A0B125277Dn;
const CABECERA = 16;
const ENTRADA = 256;
const MAX_NOMBRE = 247;

export class BrarchiveError extends Error {
  constructor(mensaje) {
    super(mensaje);
    this.name = 'BrarchiveError';
  }
}

/** @param {Uint8Array} bytes @returns {Map<string, Uint8Array>} */
export function leerBrarchive(bytes) {
  if (!(bytes instanceof Uint8Array)) throw new BrarchiveError('brarchive: se esperaba un Uint8Array');
  if (bytes.length < CABECERA) throw new BrarchiveError(`brarchive truncado: ${bytes.length} bytes, la cabecera necesita ${CABECERA}`);
  const vista = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (vista.getBigUint64(0, true) !== MAGIA_BRARCHIVE) throw new BrarchiveError('brarchive: magia distinta de la esperada');
  const cuenta = vista.getUint32(8, true);
  const version = vista.getUint32(12, true);
  if (version !== 1) throw new BrarchiveError(`versión de brarchive no soportada: ${version}`);
  const inicioDatos = CABECERA + ENTRADA * cuenta;
  if (inicioDatos > bytes.length) throw new BrarchiveError(`brarchive: la tabla de ${cuenta} entradas queda fuera del archivo (${bytes.length} bytes)`);
  const decodificador = new TextDecoder('utf-8');
  const salida = new Map();
  for (let i = 0; i < cuenta; i++) {
    const base = CABECERA + ENTRADA * i;
    const largoNombre = vista.getUint8(base);
    if (largoNombre > MAX_NOMBRE) throw new BrarchiveError(`brarchive: longitud de nombre ${largoNombre} en la entrada ${i} supera ${MAX_NOMBRE}`);
    const nombre = decodificador.decode(bytes.subarray(base + 1, base + 1 + largoNombre));
    const desplazamiento = vista.getUint32(base + 248, true);
    const largo = vista.getUint32(base + 252, true);
    const desde = inicioDatos + desplazamiento;
    if (desde + largo > bytes.length) throw new BrarchiveError(`brarchive: la entrada '${nombre}' queda fuera del archivo`);
    if (salida.has(nombre)) throw new BrarchiveError(`brarchive: nombre repetido '${nombre}'`);
    salida.set(nombre, bytes.subarray(desde, desde + largo));
  }
  return salida;
}
