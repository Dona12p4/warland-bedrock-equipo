// Texto plano de una Inspeccion: lo usan headless y el panel de la página (isomorfo, sin node:*).
export const CAUSAS = {
  ok: 'sí', fuera_del_recorte: 'No: fuera del recorte', sin_boton: 'No: sin botón', fuera_de_pantalla: 'No: fuera de pantalla',
};
const ESTADOS = {
  gana: 'gana', tapado: 'tapado', recortado: 'recortado', fuera_de_vista: 'fuera de vista',
  no_recibe_clic: 'no recibe clic', boton_sin_indice: 'botón sin índice',
};
const SEP = '─'.repeat(48);
const j = (v) => JSON.stringify(v);
const r = (c) => `${c.x},${c.y} ${c.w}x${c.h}`;

export function formatearInspeccion(i) {
  const L = [`punto ${i.punto.x},${i.punto.y}`, SEP];
  const d = i.pila.find((e) => i.objetivo && e.id === i.objetivo.id) ?? i.pila[0];
  if (d) {
    L.push(d.nombre + (d.ref ? `   ${d.ref}` : ''));
    L.push(`  archivo  ${d.archivo ?? '(desconocido)'}`);
    L.push(`  cadena   ${d.cadena.length ? d.cadena.join(' < ') : '(ninguna)'}`);
    L.push(`  caja ${r(d.caja)} · capa ${d.capa} · recorte ${'recorte' in d ? (d.recorte ? r(d.recorte) : 'vacío') : 'ninguno'}`);
    L.push(`  offset ${d.offset === undefined ? '-' : j(d.offset)} · size ${d.size === undefined ? '-' : j(d.size)}`);
    L.push(`  bindings ${d.bindings.join(', ') || '(ninguno)'}   ignoradas: ${d.ignoradas.join(', ') || '(ninguna)'}`);
    const texto = d.texto === undefined ? '' : `   texto ${j(d.texto)}${d.lineas === undefined ? '' : ` · ${d.lineas} ${d.lineas === 1 ? 'línea' : 'líneas'}`}`;
    L.push(`  problemas ${d.problemas.join('; ') || '(ninguno)'}${texto}`);
  }
  L.push(SEP);
  L.push(i.objetivo ? `Pulsable: sí → botón ${i.objetivo.indice} (${i.objetivo.nombre})` : `Pulsable: ${CAUSAS[i.causa]}`);
  if (i.pila.length) {
    L.push('Pila (arriba → abajo)');
    const ancho = Math.max(...i.pila.map((e) => e.nombre.length));
    const capa = Math.max(...i.pila.map((e) => String(e.capa).length));
    i.pila.forEach((e, n) => {
      let s = ESTADOS[e.estado];
      if (e.tapadoPor !== undefined) s += ` por ${e.tapadoPor}`;
      if (e.y_necesario !== undefined) s += ` (y ${e.y_necesario})`;
      L.push(`  ${n + 1} ${e.nombre.padEnd(ancho)}  capa ${String(e.capa).padStart(capa)}  ${s}`);
    });
  }
  for (const a of i.avisos) L.push(a);
  return L.join('\n');
}
