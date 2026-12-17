// Marcos de cámara por vista: modo 'estable' (cilindro común) y 'hogar' (caja proyectada, solo compatibilidad).
import { caras, DEFECTOS } from './render.mjs';

export function calcularMarcos(elements, o) {
  const { vistas = DEFECTOS.vistas, azimutInicial = -2.54, inclinacion = DEFECTOS.inclinacion,
    margen = DEFECTOS.margen, lado, modo = 'estable', pivote } = o;
  const esquinas = caras({ elements }, DEFECTOS.pesos).flatMap(f => f.esquinas);
  if (!esquinas.length) {
    return { marcos: Array.from({ length: vistas }, () => ({ cx: 0, cy: 0, escala: 0 })), escalaEstable: null, escalaHogar: null, vacio: true };
  }
  const azimuts = Array.from({ length: vistas }, (_, i) => azimutInicial + i * 2 * Math.PI / vistas);
  // Hogar: centro y extensión de la caja proyectada de cada vista.
  const cajas = azimuts.map(a => {
    const sin = Math.sin(a), cos = Math.cos(a);
    const xs = [], ys = [];
    for (const [x, y, z] of esquinas) { xs.push(x * cos + z * sin); ys.push(-y + (-x * sin + z * cos) * inclinacion); }
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, ext: Math.max(x1 - x0, y1 - y0) };
  });
  // Estable: radio XZ desde el pivote y rango vertical, comunes a todas las vistas.
  const xs = esquinas.map(p => p[0]), zs = esquinas.map(p => p[2]), ys = esquinas.map(p => p[1]);
  const [px, pz] = pivote ?? [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2];
  const r = Math.max(...esquinas.map(p => Math.hypot(p[0] - px, p[2] - pz)));
  const [ymin, ymax] = [Math.min(...ys), Math.max(...ys)];
  const extEstable = Math.max(2 * r, (ymax - ymin) + 2 * r * inclinacion);
  const extHogar = Math.max(...cajas.map(c => c.ext));
  if (!(extEstable > 0) || !(extHogar > 0)) throw new Error('extensión cero: el modelo no tiene tamaño visible');
  const escalaEstable = lado * margen / extEstable, escalaHogar = lado * margen / extHogar;
  const marcos = modo === 'hogar'
    ? cajas.map(c => ({ cx: c.cx, cy: c.cy, escala: escalaHogar }))
    : azimuts.map(a => ({
      cx: px * Math.cos(a) + pz * Math.sin(a),
      cy: -(ymin + ymax) / 2 + (-px * Math.sin(a) + pz * Math.cos(a)) * inclinacion,
      escala: escalaEstable,
    }));
  return { marcos, escalaEstable, escalaHogar, vacio: false };
}
