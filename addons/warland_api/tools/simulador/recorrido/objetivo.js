// Resolución por objetivo (scroll, punto de clic y arrastre) para reproducir un recorrido en otra pantalla. Isomorfo.
import {cajasVisibles} from '../render/motor.js';
import {recorteDeAncestros} from '../render/inspector.js';
import {UMBRAL_ARRASTRE} from '../render/entrada.js';

const normalizar = (id) => id.replace(/(^|\/)\d+:/g, '$1').replace(/scroll_(mouse|touch)/g, 'scroll_*');

/** Scroll de la pantalla actual que corresponde al id grabado, o `undefined` si no hay uno inequívoco. */
export function resolverScroll(idGrabado, scrolls) {
  const exacto = scrolls.find((s) => s.id === idGrabado);
  if (exacto) return exacto;
  const unico = (l) => (l.length === 1 ? l[0] : undefined);
  const n = normalizar(idGrabado);
  return unico(scrolls.filter((s) => normalizar(s.id) === n)) ?? unico(scrolls.filter((s) => s.yMax > 0));
}

export const centroDeVista = (scroll) => [scroll.vista.x + scroll.vista.w / 2, scroll.vista.y + scroll.vista.h / 2];

const cruce = (a, b) => {
  const x = Math.max(a.x, b.x), y = Math.max(a.y, b.y);
  const x2 = Math.min(a.x + a.w, b.x + b.w), y2 = Math.min(a.y + a.h, b.y + b.h);
  return x2 > x && y2 > y ? {x, y, w: x2 - x, h: y2 - y} : null;
};

/** Centro de la parte visible del botón `indice`, o el motivo por el que no hay punto. */
export function puntoDeBoton(escena, indice, {w, h}) {
  const visibles = new Set(cajasVisibles(escena));
  const cajas = escena.botones.filter((b) => b.indice === indice && visibles.has(b.caja)).map((b) => b.caja);
  if (!cajas.length) return {motivo: 'boton_ausente'};
  const conArea = cajas.filter((c) => c.w > 0 && c.h > 0);
  if (!conArea.length) return {motivo: 'sin_area'};
  const recortes = recorteDeAncestros(escena);
  for (const c of conArea) {
    const clip = recortes.get(c);
    const r = clip === null ? null : cruce(clip === undefined ? c : cruce(c, clip) ?? {x: 0, y: 0, w: 0, h: 0}, {x: 0, y: 0, w, h});
    if (r) return {x: r.x + r.w / 2, y: r.y + r.h / 2};
  }
  return {motivo: 'recortado'};
}

/** Arrastre equivalente dentro de la vista del scroll, con el mismo desplazamiento vertical; `undefined` si es 0. */
export function planArrastre(scroll, desde, hasta) {
  const dy = hasta[1] - desde[1];
  if (dy === 0) return undefined;
  const [cx, cy] = centroDeVista(scroll);
  return {desde: [cx, cy], hasta: [cx + (hasta[0] - desde[0]), cy + dy], via: [cx, cy + Math.sign(dy) * (UMBRAL_ARRASTRE + 1)]};
}
