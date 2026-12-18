// Escena mínima a mano para el inspector. cajas: [{nombre, tipo?, x, y, w, h, capa?, recorta?, props?, datos?, padre?}];
// `padre` = índice en `cajas` (por defecto la raíz). botones: índices en `cajas` (el índice del botón es su posición).
export function escenaSintetica(cajas, botones = [], extra = {}) {
  const mk = (o, i) => ({
    id: `c${i}`, nombre: o.nombre, tipo: o.tipo ?? 'panel', x: o.x, y: o.y, w: o.w, h: o.h, capa: o.capa ?? 0,
    recorta: !!o.recorta, visible: o.visible ?? true,
    nodo: {nombre: o.nombre, tipo: o.tipo ?? 'panel', props: o.props ?? {}, hijos: [], meta: {}}, hijos: [], datos: o.datos ?? {},
    ...(o.lineas ? {lineas: o.lineas} : {}),
  });
  const raiz = {...mk({nombre: 'raiz', x: 0, y: 0, w: 400, h: 300}, 'r')};
  const cs = cajas.map(mk);
  cajas.forEach((o, i) => (o.padre === undefined ? raiz : cs[o.padre]).hijos.push(cs[i]));
  return {raiz, botones: botones.map((i, n) => ({indice: n, caja: cs[i]})), avisos: [], ...extra};
}
