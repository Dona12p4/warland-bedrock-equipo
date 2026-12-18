// Panel «Perfil» del estudio: botón, tabla de la última acción y refresco ≤ 4/s.
import {SIN_PERFIL} from '../perfil/perfilador.js';
import {crearModeloPerfil} from './perfil_modelo.js';

const REFRESCO_MS = 250;
const AVISO = 'El reloj del navegador puede tener resolución gruesa; los tiempos incluyen pausas del GC.';

export function enlazarPerfil({boton, panel, doc, ventana, activo, alEncender, reloj}) {
  const modelo = crearModeloPerfil(reloj);
  let encendido = false;
  let parar = null;
  const el = (tag, texto) => { const n = doc.createElement(tag); if (texto !== undefined) n.textContent = texto; return n; };
  const fila = (id, celdas) => {
    const tr = el('tr');
    tr.setAttribute('data-id', id);
    for (const c of celdas) tr.appendChild(el('td', c));
    return tr;
  };
  const f = (x) => x.toFixed(2);
  const pintar = () => {
    const t = modelo.tabla();
    panel.textContent = '';
    panel.appendChild(el('p', AVISO));
    if (!t.filas.length) { panel.appendChild(el('p', 'Sin datos: cambia el formulario para medir una acción.')); return; }
    const tabla = el('table');
    const cuerpo = el('tbody');
    for (const r of t.filas) cuerpo.appendChild(fila(r.id, [r.rotulo, String(r.n), f(r.total_ms), f(r.max_ms), `${f(r.pct)} %`]));
    cuerpo.appendChild(fila('sin_atribuir', ['Sin atribuir', '', f(t.sin_atribuir_ms), '', `${f(t.pct_sin_atribuir)} %`]));
    cuerpo.appendChild(fila('total', ['Total de la acción', '', f(t.total_ms), '', '100 %']));
    tabla.appendChild(cuerpo);
    panel.appendChild(tabla);
  };
  const poner = (v) => {
    encendido = v;
    boton.setAttribute('aria-pressed', String(v));
    panel.hidden = !v;
    if (v) { pintar(); parar = ventana.setInterval(pintar, REFRESCO_MS); alEncender?.(); }
    else if (parar !== null) { ventana.clearInterval(parar); parar = null; }
  };
  boton.addEventListener('click', () => poner(!encendido));
  const vivo = () => encendido && activo();
  return {
    medir: (id, fn) => (vivo() ? modelo.medir(id, fn) : SIN_PERFIL.medir(id, fn)),
    accion: () => { if (vivo()) modelo.accion(); },
    descartar: () => modelo.descartar(),
  };
}
