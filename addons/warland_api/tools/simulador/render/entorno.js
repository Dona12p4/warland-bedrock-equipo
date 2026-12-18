// Entorno de render: catálogo + medición de texto + tamaños de textura (isomorfo, sin DOM).
import {crearCatalogo} from './catalogo.js';
import {variablesPlataforma} from './pantalla.js';
import {medirTexto, metricasDeFuente} from './fuente.js';

const EXTENSION = /\.(png|jpe?g|tga)$/i;
const clave = (ruta) => String(ruta).replace(EXTENSION, '').toLowerCase();

/**
 * `texturas`: Record<ruta sin extensión, {url, ancho, alto, nineslice?: {nineslice_size, base_size}}>.
 * Las rutas se comparan sin extensión y sin distinguir mayúsculas (como las entradas de los brarchive).
 */
export function crearEntornoRender({documentos, origenes, variablesGlobales = {}, texturas = {}}, metricas) {
  const catalogo = crearCatalogo(documentos, {variablesGlobales, origenes});
  const mapa = new Map();
  const agregarTextura = (ruta, t) => { mapa.set(clave(ruta), t); };
  for (const [ruta, t] of Object.entries(texturas)) agregarTextura(ruta, t);
  return {
    catalogo,
    medirTexto: (texto, escala, anchoMax, fuente) => medirTexto(texto, escala, metricasDeFuente(metricas, fuente), anchoMax),
    tamanoTextura(ruta) {
      const t = mapa.get(clave(ruta));
      if (!t) return undefined;
      return t.nineslice ? {w: t.ancho, h: t.alto, nineslice: t.nineslice} : {w: t.ancho, h: t.alto};
    },
    urlTextura: (ruta) => mapa.get(clave(ruta))?.url,
    agregarTextura,
  };
}

/** Entorno de la página para un preset: las variables de plataforma del preset mandan sobre las del payload. */
export function entornoDePayload(payload, preset, metricas) {
  return crearEntornoRender({...payload, variablesGlobales: {...payload.variablesGlobales, ...variablesPlataforma(preset)}}, metricas);
}
