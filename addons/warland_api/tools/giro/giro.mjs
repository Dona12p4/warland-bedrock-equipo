// Orquesta render, encuadre, atlas y PNG de un giro.
import { performance } from 'node:perf_hooks';
import { pngDesdeRgba } from '../simulador/muestras/png.mjs';
import { DEFECTOS, renderizarVista } from './render.mjs';
import { calcularMarcos } from './encuadre.mjs';
import { armarAtlas, reducirBox } from './atlas.mjs';
import { crearFragmento, compararFragmento } from './fragmento.mjs';

const TOPE_RENDER = 1024, TOPE_ATLAS = 4096;

export function generarGiro(entrada) {
  const { elements, textura, vistas = DEFECTOS.vistas, columnas = DEFECTOS.columnas, fotograma = DEFECTOS.fotograma,
    supermuestreo = DEFECTOS.supermuestreo, inclinacion = DEFECTOS.inclinacion, margen = DEFECTOS.margen,
    pesos = DEFECTOS.pesos, azimutInicial = -2.54, encuadre = 'estable', pivote, fija = false, espacio, prefijo, duracion = DEFECTOS.duracion } = entrada;
  if ((espacio === undefined) !== (prefijo === undefined)) throw new Error('espacio y prefijo van juntos: falta uno de los dos (espacio/prefijo)');
  for (const [n, v] of Object.entries({ vistas, columnas, fotograma, supermuestreo })) {
    if (!Number.isInteger(v) || v < 1) throw new Error(`${n} debe ser un entero ≥ 1 (recibido ${v})`);
  }
  if (!['estable', 'hogar'].includes(encuadre)) throw new Error(`encuadre debe ser "estable" o "hogar" (recibido ${JSON.stringify(encuadre)})`);
  if (!(typeof margen === 'number' && margen > 0 && margen <= 1)) throw new Error(`margen debe estar en (0, 1] (recibido ${margen})`);
  if (pivote !== undefined && !(Array.isArray(pivote) && pivote.length === 2 && pivote.every(Number.isFinite))) throw new Error('pivote debe ser [x, z] con números finitos');
  if (vistas % columnas !== 0) throw new Error(`vistas (${vistas}) debe ser múltiplo de columnas (${columnas})`);
  const { ancho, alto, rgba } = textura;
  if (rgba.length !== ancho * alto * 4) {
    throw new Error(`rgba mide ${rgba.length} y debería medir ${ancho * alto * 4} (${ancho}x${alto}x4)`);
  }
  const lado = fotograma * supermuestreo;
  if (lado > TOPE_RENDER) throw new Error(`render de ${lado} px por lado supera el límite de ${TOPE_RENDER}`);
  const anchoAtlas = columnas * fotograma, altoAtlas = (vistas / columnas) * fotograma;
  for (const v of [anchoAtlas, altoAtlas]) {
    if (v > TOPE_ATLAS) throw new Error(`atlas de ${v} px por lado supera el límite de ${TOPE_ATLAS}`);
  }
  const t0 = performance.now();
  const m = calcularMarcos(elements, { vistas, azimutInicial, inclinacion, margen, lado, modo: encuadre, pivote });
  const modelo = { elements, ancho, alto, rgba };
  const cuadros = m.marcos.map((marco, i) => m.vacio ? new Uint8Array(lado * lado * 4)
    : renderizarVista(modelo, azimutInicial + i * 2 * Math.PI / vistas, marco, { lado, inclinacion, pesos }));
  const t1 = performance.now();
  const reducidos = cuadros.map(c => reducirBox(c, lado, lado, supermuestreo));
  const atlas = armarAtlas(reducidos, columnas, fotograma);
  const atlasPng = pngDesdeRgba(atlas.ancho, atlas.alto, atlas.rgba);
  const fijaPng = fija ? pngDesdeRgba(fotograma, fotograma, reducidos[0]) : null;
  const ms = performance.now() - t0;
  const fragmento = espacio === undefined ? undefined : crearFragmento({ espacio, prefijo, vistas, columnas, fotograma, duracion });
  const comparacion = fragmento && compararFragmento(fragmento, atlas, cuadros, { fotograma, supermuestreo });
  return {
    vistas: cuadros, atlas, atlasPng, fijaPng, ...(fragmento && { fragmento, comparacion }),
    informe: {
      resolucion_render: lado, vistas, bytes_atlas: atlasPng.length,
      ms_por_vista: (t1 - t0) / vistas, ms_total: ms,
      escala_estable: m.escalaEstable, escala_hogar: m.escalaHogar,
      factor_escala: m.vacio ? null : m.escalaEstable / m.escalaHogar,
      vacio: m.vacio,
      limitaciones: ['aproximado; no valida el cliente', ...(m.vacio ? ['modelo sin caras con textura: atlas transparente'] : [])],
    },
  };
}
