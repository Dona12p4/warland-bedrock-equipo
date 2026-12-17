// Lector mínimo de .bbmodel: elements, resolution y la textura incrustada.
import fs from 'node:fs';
import { decodificarPng } from '../simulador/packs/png_rgba.mjs';

export function leerBbmodel(ruta, { quitar_cubos = [] } = {}) {
  if (!Array.isArray(quitar_cubos)) throw new Error('quitar_cubos debe ser una lista de prefijos');
  const m = JSON.parse(fs.readFileSync(ruta, 'utf8'));
  const avisos = [];
  const elements = (m.elements ?? [])
    .filter(e => !quitar_cubos.some(p => String(e.name ?? '').startsWith(p)))
    .filter(e => {
      if ((e.type === undefined || e.type === 'cube') && Array.isArray(e.from) && Array.isArray(e.to)) return true;
      avisos.push(`elemento omitido: ${e.name ?? '?'} (${e.type ?? 'sin from/to'}) no es un cubo`);
      return false;
    })
    .map(e => ({ ...e, faces: Object.fromEntries(Object.entries(e.faces ?? {}).filter(([, f]) => f && f.texture != null && f.texture !== false)) }));
  for (const e of elements) for (const [lado, f] of Object.entries(e.faces)) {
    if (f.texture !== 0) throw new Error(`varias texturas no soportadas en v1: la cara ${lado} de ${e.name ?? '?'} usa la textura ${f.texture}`);
  }
  const ancho = m.resolution?.width, alto = m.resolution?.height;
  const src = m.textures?.[0]?.source;
  let textura;
  if (typeof src === 'string' && src.startsWith('data:')) {
    if (!src.includes(',')) throw new Error('textura incrustada inválida: el data URI no tiene coma');
    const t = decodificarPng(Buffer.from(src.slice(src.indexOf(',') + 1), 'base64'));
    textura = { ancho: t.ancho, alto: t.alto, rgba: t.rgba };
  }
  return { elements, avisos, ancho, alto, ...(textura && { textura }) };
}
