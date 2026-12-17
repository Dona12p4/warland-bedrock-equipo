// Punto de entrada único para decodificar una textura a RGBA: PNG o TGA según la extensión del nombre
// (y por la firma PNG si la extensión miente).
import {decodificarPng, PngNoAnalizable} from './png_rgba.mjs';
import {decodificarTga} from './tga.js';

const FIRMA_PNG = [0x89, 0x50, 0x4e, 0x47];

/**
 * @param {Uint8Array} bytes
 * @param {string} nombre nombre o ruta del archivo (solo se usa su extensión)
 * @param {{maxLado?: number}} [opciones]
 * @returns {{ancho: number, alto: number, rgba: Uint8Array}}
 * @throws {PngNoAnalizable|TgaNoAnalizable}
 */
export function decodificarImagen(bytes, nombre, opciones = {}) {
  const esPng = bytes.length >= 4 && FIRMA_PNG.every((v, k) => bytes[k] === v);
  if (esPng || /\.png$/i.test(nombre)) return decodificarPng(bytes, opciones);
  if (/\.tga$/i.test(nombre)) return decodificarTga(bytes, opciones);
  throw new PngNoAnalizable(`formato de imagen no soportado: ${nombre}`);
}
