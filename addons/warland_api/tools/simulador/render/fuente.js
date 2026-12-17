// Métricas, medición de texto y códigos de formato `§` (isomorfo, sin DOM).
export const METRICAS_PRUEBA = {familia: 'prueba', sustituta: true, avance: {defecto: 6}, altoLinea: 10};

const PALETA = {
  0: '#000000', 1: '#0000AA', 2: '#00AA00', 3: '#00AAAA', 4: '#AA0000', 5: '#AA00AA', 6: '#FFAA00', 7: '#AAAAAA',
  8: '#555555', 9: '#5555FF', a: '#55FF55', b: '#55FFFF', c: '#FF5555', d: '#FF55FF', e: '#FFFF55', f: '#FFFFFF',
};

export function cargarMetricas(obj) {
  const avance = obj && obj.avance;
  if (!obj || typeof obj.familia !== 'string' || !avance || typeof avance.defecto !== 'number' || typeof obj.altoLinea !== 'number') {
    throw new Error('métricas de fuente no válidas');
  }
  return {
    familia: obj.familia,
    archivo: obj.archivo,
    sustituta: Boolean(obj.sustituta),
    avance: {defecto: avance.defecto, porCaracter: {...(avance.porCaracter || {})}},
    altoLinea: obj.altoLinea,
  };
}

/** Parte el texto en tramos con estilo; los códigos `§` no dejan rastro. */
export function segmentosFormato(texto) {
  const res = [];
  let color;
  let negrita = false;
  let buf = '';
  const volcar = () => {
    if (buf === '') return;
    const s = {texto: buf};
    if (color) s.color = color;
    if (negrita) s.negrita = true;
    const ult = res[res.length - 1];
    if (ult && ult.color === s.color && ult.negrita === s.negrita) ult.texto += buf;
    else res.push(s);
    buf = '';
  };
  const t = String(texto ?? '');
  for (let i = 0; i < t.length; i++) {
    if (t[i] !== '§') { buf += t[i]; continue; }
    const c = (t[++i] ?? '').toLowerCase();
    if (c === '') break;
    if (c === 'r') { volcar(); color = undefined; negrita = false; }
    else if (c === 'l') { volcar(); negrita = true; }
    else if (Object.hasOwn(PALETA, c)) { volcar(); color = PALETA[c]; }
    // cualquier otro código se elimina
  }
  volcar();
  return res;
}

const sinCodigos = (texto) => segmentosFormato(texto).map((s) => s.texto).join('');

function anchoCadena(s, escala, m) {
  let w = 0;
  for (const ch of s) w += (m.avance.porCaracter?.[ch] ?? m.avance.defecto) * escala;
  return w;
}

function partirParrafo(p, escala, m, anchoMax) {
  if (anchoMax === undefined) return [p];
  const lineas = [];
  let linea = '';
  const cierra = () => { lineas.push(linea); linea = ''; };
  for (const palabra of p.split(' ')) {
    const prueba = linea === '' ? palabra : `${linea} ${palabra}`;
    if (anchoCadena(prueba, escala, m) <= anchoMax) { linea = prueba; continue; }
    if (linea !== '') cierra();
    if (anchoCadena(palabra, escala, m) <= anchoMax) { linea = palabra; continue; }
    for (const ch of palabra) {  // palabra más ancha que la caja: parte por carácter
      if (linea !== '' && anchoCadena(linea + ch, escala, m) > anchoMax) cierra();
      linea += ch;
    }
  }
  lineas.push(linea);
  return lineas;
}

/** Mide el texto (ignorando códigos `§`); parte por palabras (y por carácter si hace falta) si hay `anchoMax`. */
export function medirTexto(texto, escala, metricas, anchoMax) {
  const lineas = sinCodigos(texto).split('\n').flatMap((p) => partirParrafo(p, escala, metricas, anchoMax));
  const w = Math.max(0, ...lineas.map((l) => anchoCadena(l, escala, metricas)));
  return {w, h: lineas.length * metricas.altoLinea * escala, lineas};
}

/** Métricas para un `font_type`: MinecraftTen si hay tabla propia; en otro caso las por defecto. */
export function metricasDeFuente(metricas, tipo) {
  const t = typeof tipo === 'string' ? tipo.toLowerCase() : '';
  return (t === 'minecraftten' && metricas.fuentes && metricas.fuentes.minecraftten) || metricas;
}

/** Métricas de la página con los anchos de letra del juego (`anchosFuente` del cliente) cuando existen; las mismas en la página y en headless. */
export function metricasConAnchos(metricas, anchosFuente) {
  if (!anchosFuente || !anchosFuente.avance) return metricas;
  const tabla = (t) => ({...metricas, avance: {defecto: t.avance.defecto, porCaracter: t.avance.porCaracter}});
  const m = {...tabla(anchosFuente), avanceDom: metricas.avance.defecto};
  if (anchosFuente.minecraftTen) m.fuentes = {minecraftten: tabla(anchosFuente.minecraftTen)};
  return m;
}
