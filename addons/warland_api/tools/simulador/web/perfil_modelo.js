// Modelo del panel «Perfil»: una acción = ui.calculo + el primer cuadro tras ella (ui.lista + ui.dom).
import {crearPerfilador} from '../perfil/perfilador.js';

export const ROTULOS = {
  'ui.calculo': 'Cálculo del formulario',
  'ui.lista': 'Lista de dibujo',
  'ui.dom': 'Mutación del DOM (sin layout ni pintado del navegador)',
};

export function crearModeloPerfil(reloj = () => performance.now()) {
  let p = null;
  let estado = 'cerrada'; // cerrada | abierta (esperando ui.calculo) | midiendo
  const accion = () => { p = crearPerfilador(reloj); estado = 'abierta'; };
  const medir = (id, fn) => {
    if (estado === 'cerrada') return fn();
    if (estado === 'abierta') { p.iniciar(); estado = 'midiendo'; } // el total arranca en el primer tramo
    try { return p.medir(id, fn); } finally {
      if (id === 'ui.dom') { p.terminar(); estado = 'cerrada'; }
    }
  };
  const descartar = () => { p = null; estado = 'cerrada'; }; // el render lanzó: la acción abierta no se mide
  const tabla = () => {
    if (!p || estado === 'abierta') return {filas: [], total_ms: 0, sin_atribuir_ms: 0, pct_sin_atribuir: 0};
    const r = p.resultado();
    const pct = (ms) => (r.total_ms > 0 ? (ms / r.total_ms) * 100 : 0);
    const filas = Object.entries(r.tramos).map(([id, t]) => ({id, rotulo: ROTULOS[id] ?? id, n: t.n, total_ms: t.total_ms, max_ms: t.max_ms, pct: pct(t.total_ms)}));
    const sin = Math.max(0, r.sin_atribuir_ms);
    return {filas, total_ms: r.total_ms, sin_atribuir_ms: sin, pct_sin_atribuir: pct(sin)};
  };
  return {medir, accion, descartar, tabla};
}
