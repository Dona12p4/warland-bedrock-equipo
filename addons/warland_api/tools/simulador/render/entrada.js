// Entrada isomorfa del desplazamiento: traduce rueda, arrastre y teclas a cambios de la tabla de scroll (px UI).
export const PX_POR_MUESCA = 16;
export const UMBRAL_ARRASTRE = 6;
export const SOLAPE_PAGINA = 8;

const METODOS = {
  get(id) { return Object.hasOwn(this, id) ? this[id] : 0; },
  set(id, y) { this[id] = y; },
  limpiar() { for (const k of Object.keys(this)) delete this[k]; },
};

/** Tabla id del scroll → y. Los datos son propiedades propias (la lee `aplicarDesplazamientos`); los métodos viven en el prototipo. */
export const crearDesplazamiento = () => Object.create(METODOS);

export const quitarMarca = (titulo) => String(titulo).replace(/^\[WLUI1\|[^\]]*\]/, '');

const dentro = (v, x, y) => x >= v.x && x < v.x + v.w && y >= v.y && y < v.y + v.h;
// El orden de `scrolls` es el del árbol: el último que contiene el punto es el más interno.
export const bajoPunto = (scrolls, x, y) => scrolls.filter((s) => dentro(s.vista, x, y)).at(-1);
/** Scroll al que van las teclas: el más interno bajo el puntero o, si no hay, el único con yMax > 0; si no, null. */
export function scrollParaTecla(scrolls, puntero) {
  const bajo = puntero ? bajoPunto(scrolls, puntero.x, puntero.y) : undefined;
  if (bajo) return bajo;
  const con = scrolls.filter((s) => s.yMax > 0);
  return con.length === 1 ? con[0] : null;
}
const recortar = (s, y) => Math.min(Math.max(y, 0), s.yMax);

function mover(tabla, s, nueva) {
  const y = recortar(s, nueva);
  tabla.set(s.id, y);
  return y;
}

/** Muescas positivas = hacia abajo. Devuelve {id, y} o null (sin scroll bajo el punto o en el tope). */
export function rueda(tabla, scrolls, {x, y, muescas}) {
  const s = bajoPunto(scrolls, x, y);
  if (!s) return null;
  const antes = tabla.get(s.id);
  const nueva = recortar(s, antes + muescas * PX_POR_MUESCA);
  if (nueva === antes) return null;
  tabla.set(s.id, nueva);
  return {id: s.id, y: nueva};
}

export function crearArrastre(tabla) {
  let s = null, x0 = 0, y0 = 0, inicio = 0, pasado = false;
  return {
    baja(x, y, scrolls) { s = bajoPunto(scrolls, x, y) ?? null; x0 = x; y0 = y; pasado = false; if (s) inicio = tabla.get(s.id); },
    mueve(x, y) {
      if (!pasado && Math.hypot(x - x0, y - y0) < UMBRAL_ARRASTRE) return null;
      pasado = true; // también sin scroll: un arrastre largo nunca es clic
      if (!s) return null;
      return mover(tabla, s, inicio + (y0 - y));
    },
    suelta() { const esClic = !pasado; s = null; pasado = false; return {esClic}; },
  };
}

/** `nombre` es `KeyboardEvent.key`. Devuelve la nueva y (ya guardada) o null si la tecla no es de scroll. */
export function tecla(tabla, scroll, nombre) {
  const y = tabla.get(scroll.id);
  const pagina = Math.max(1, scroll.vista.h - SOLAPE_PAGINA);
  const destino = {Home: 0, End: scroll.yMax, PageDown: y + pagina, PageUp: y - pagina, ArrowDown: y + PX_POR_MUESCA, ArrowUp: y - PX_POR_MUESCA}[nombre];
  return destino === undefined ? null : mover(tabla, scroll, destino);
}
