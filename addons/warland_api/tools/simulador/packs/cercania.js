// Umbrales y predicado de "duración fija cercana" compartidos por el revisor (Node) y la línea de tiempo del motor de animación.
// Isomórfico: sin imports ni APIs de Node. Es una heurística por cercanía, no una certeza.

export const CERCANIA = Object.freeze({igualdad: 0.001, absoluta: 0.1, relativa: 0.1});
/** Las duraciones menores son del tamaño de un fotograma o un tick y no se comparan. */
export const DURACION_MINIMA = 0.2;

/** Cercana: difiere en más de la igualdad y como mucho en max(absoluta, relativa·l). */
export function cercana(n, l) {
  const d = Math.abs(n - l);
  return d > CERCANIA.igualdad && d <= Math.max(CERCANIA.absoluta, CERCANIA.relativa * l);
}
