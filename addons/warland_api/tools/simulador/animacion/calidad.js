// Validadores de `calidad`, `luz` y `fondo` (isomórficos: los importan la CLI y la página, así que sin `node:*`).
import {PERFIL_JUEGO} from '../dibujo/perfil_juego.js';

/** Mensaje de error de `calidad` (o undefined si es válida). */
export const errorCalidad = (c) => (c === 'basica' || c === 'juego' ? undefined : "se esperaba 'basica' o 'juego'");
/** Mensaje de error de `luz`: 'dia', 'noche', 'cueva' o un entero 0..15 (o undefined si es válida). */
export const errorLuz = (l) => ((typeof l === 'string' && Object.hasOwn(PERFIL_JUEGO.NIVELES, l)) || (Number.isInteger(l) && l >= 0 && l <= 15)
  ? undefined : "se esperaba 'dia', 'noche', 'cueva' o un entero entre 0 y 15");
/** Mensaje de error de `fondo`: 'cielo', 'transparente' o [r,g,b,a] con cada valor entre 0 y 255 (o undefined si es válido). */
export const errorFondo = (f) => (f === 'cielo' || f === 'transparente'
  || (Array.isArray(f) && f.length === 4 && f.every((n) => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 255))
  ? undefined : "se esperaba 'cielo', 'transparente' o [r, g, b, a] con valores entre 0 y 255");
