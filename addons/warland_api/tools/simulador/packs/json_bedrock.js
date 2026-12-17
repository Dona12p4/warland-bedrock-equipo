// Lector de JSON de pack de Bedrock (isomorfo, sin dependencias): el juego acepta BOM, comentarios `//` y `/* */`
// y comas finales; `JSON.parse` no. Se limpia fuera de las cadenas y se parsea.

/**
 * Recorre `t` saltando las cadenas JSON tal cual. Fuera de ellas llama a `especial(t, i)`: si devuelve `[hasta, reemplazo]`
 * se sustituye `t[i..hasta)` por `reemplazo`; si no, el carácter se conserva. La salida se arma con tramos (`slice`), no carácter a carácter.
 */
function transformarFueraDeCadenas(t, especial) {
  const partes = [];
  let inicio = 0; // comienzo del tramo conservado pendiente
  let i = 0;
  while (i < t.length) {
    if (t[i] === '"') {
      let j = i + 1;
      while (j < t.length && t[j] !== '"') j += t[j] === '\\' ? 2 : 1;
      i = j + 1;
      continue;
    }
    const e = especial(t, i);
    if (e) {
      partes.push(t.slice(inicio, i), e[1]);
      i = e[0];
      inicio = i;
    } else {
      i++;
    }
  }
  if (inicio === 0) return t;
  partes.push(t.slice(inicio));
  return partes.join('');
}

/** Quita comentarios fuera de cadenas (un comentario de bloque equivale a un espacio). */
function quitarComentarios(t) {
  return transformarFueraDeCadenas(t, (txt, i) => {
    if (txt[i] !== '/') return undefined;
    if (txt[i + 1] === '/') {
      const fin = txt.indexOf('\n', i);
      return [fin < 0 ? txt.length : fin, ''];
    }
    if (txt[i + 1] === '*') {
      const fin = txt.indexOf('*/', i + 2);
      return [fin < 0 ? txt.length : fin + 2, ' '];
    }
    return undefined;
  });
}

/** Quita las comas que preceden (salvo espacios) a `}` o `]`, fuera de cadenas. */
function quitarComasFinales(t) {
  return transformarFueraDeCadenas(t, (txt, i) => {
    if (txt[i] !== ',') return undefined;
    let j = i + 1;
    while (j < txt.length && /\s/.test(txt[j])) j++;
    return txt[j] === '}' || txt[j] === ']' ? [i + 1, ''] : undefined;
  });
}

/** Parsea el texto de un JSON de Bedrock; si aún falla lanza `Error` con `origen` y el mensaje de `JSON.parse`. */
export function parsearJsonBedrock(texto, origen) {
  const sinBom = texto.charCodeAt(0) === 0xfeff ? texto.slice(1) : texto;
  try {
    return JSON.parse(quitarComasFinales(quitarComentarios(sinBom)));
  } catch (e) {
    throw new Error(`${origen}: ${e instanceof Error ? e.message : String(e)}`);
  }
}
