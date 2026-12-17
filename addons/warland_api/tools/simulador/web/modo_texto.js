// Modo texto de F1: modelo de un formulario sin DOM (testable con node --test).
// `parseMark` se inyecta (en el navegador viene de /wlui/sdk/protocol.js); sin él no se detecta marca.

/** Quita solo los códigos `§.` (y un `§` suelto al final); conserva `[` y `]`. */
export function quitarCodigos(texto) {
  return String(texto ?? '').replace(/§[\s\S]?/g, '');
}

function quitarMarca(titulo, marca) {
  const re = /\[WLUI1\|([^|\]]*)\|([^|\]]*)\]/g;
  for (let m = re.exec(titulo); m; m = re.exec(titulo)) {
    if (m[1] === marca.addonId && m[2] === marca.interfaceId) return titulo.slice(0, m.index) + titulo.slice(m.index + m[0].length);
  }
  return titulo;
}

export function modeloFormulario(form, parseMark) {
  const f = form || {};
  const tituloCrudo = typeof f.titulo === 'string' ? f.titulo : String(f.titulo ?? '');
  let marca = null;
  let titulo = tituloCrudo;
  if (typeof parseMark === 'function') {
    try {
      const m = parseMark(tituloCrudo);
      if (m && typeof m === 'object') {
        marca = {addonId: m.addonId, interfaceId: m.interfaceId};
        titulo = quitarMarca(tituloCrudo, marca);
      }
    } catch { marca = null; }
  }
  const botones = (Array.isArray(f.botones) ? f.botones : []).map((b, indice) => {
    const salida = {indice, texto: quitarCodigos(b && b.texto)};
    if (b && b.icono !== undefined && b.icono !== null && b.icono !== '') salida.icono = String(b.icono);
    return salida;
  });
  return {marca, titulo: quitarCodigos(titulo), cuerpo: quitarCodigos(f.cuerpo), botones};
}

export function textoPlano(modelo) {
  const l = [];
  if (modelo.marca) l.push(`Marca: ${modelo.marca.addonId} / ${modelo.marca.interfaceId}`);
  l.push(`Título: ${modelo.titulo}`);
  if (modelo.cuerpo) l.push(modelo.cuerpo);
  if (modelo.botones.length === 0) l.push('(sin botones)');
  for (const b of modelo.botones) l.push(`[${b.indice}] ${b.texto}${b.icono ? ` (icono: ${b.icono})` : ''}`);
  return l.join('\n');
}
