// Entrada de la página: rueda, puntero (ratón y táctil) y teclas sobre el lienzo → tabla de desplazamiento.
// El clic lo sigue decidiendo el DOM; aquí solo se suprime el `click` que sigue a un arrastre.
import {rueda, crearArrastre, tecla, quitarMarca, scrollParaTecla, PX_POR_MUESCA} from '../render/entrada.js';

const CAMPOS = new Set(['INPUT', 'TEXTAREA', 'SELECT']);

/** Regla única de persistencia: vacía la tabla si cambia el título (sin marca); sin formulario no hace nada. */
export function conservarTabla(tabla) {
  let anterior;
  return (form) => {
    if (!form) return;
    const t = quitarMarca(form.titulo);
    if (anterior !== undefined && t !== anterior) tabla.limpiar();
    anterior = t;
  };
}

// deltaMode 0: 100 px = una muesca; 1 (líneas): una línea = una muesca; 2 (páginas): el alto de la vista por página.
const muescasDe = (e, vista) => (e.deltaMode === 1 ? e.deltaY : e.deltaMode === 2 ? (e.deltaY * (vista?.h ?? 100)) / PX_POR_MUESCA : e.deltaY / 100);

export function enlazarEntrada({lienzo, escena, tabla, escalaGui, factor, activo, alCambiar}) {
  const doc = lienzo.ownerDocument ?? globalThis.document;
  const arrastre = crearArrastre(tabla);
  const scrolls = () => escena()?.scrolls ?? [];
  let ultimaFoto, suprimir = false, capturado = false, puntero, sobre = false, ultimo = {x: -1, y: -1};
  const aUi = (e) => {
    const r = lienzo.getBoundingClientRect();
    const k = escalaGui() * factor();
    return {x: (e.clientX - r.left) / k, y: (e.clientY - r.top) / k};
  };

  const alRueda = (e) => {
    if (!activo()) return;
    const {x, y} = aUi(e);
    if (!rueda(tabla, scrolls(), {x, y, muescas: muescasDe(e, scrolls().filter((c) => c.vista.x <= x && x < c.vista.x + c.vista.w && c.vista.y <= y && y < c.vista.y + c.vista.h).at(-1)?.vista)})) return;
    e.preventDefault();
    alCambiar();
  };
  const terminar = () => { if (puntero !== undefined) suprimir = !arrastre.suelta().esClic; puntero = undefined; capturado = false; };
  const alBajar = (e) => {
    suprimir = false;
    if (!activo() || (e.button ?? 0) !== 0) return;
    const p = aUi(e);
    arrastre.baja(p.x, p.y, scrolls());
    puntero = e.pointerId; capturado = false; ultimaFoto = JSON.stringify(tabla);
  };
  const alMover = (e) => {
    sobre = true;
    ultimo = aUi(e);
    if (puntero === undefined) return;
    if (e.pointerId !== puntero) return;
    if (e.buttons === 0) { terminar(); suprimir = false; return; } // se soltó fuera del lienzo: el arrastre queda huérfano
    if (arrastre.mueve(ultimo.x, ultimo.y) === null) return;
    // Solo al pasar el umbral: capturar antes redirigiría pointerup y click al lienzo y un toque simple no pulsaría.
    if (!capturado) { capturado = true; try { lienzo.setPointerCapture?.(puntero); } catch { /* puntero ya inactivo */ } }
    const foto = JSON.stringify(tabla);
    if (foto === ultimaFoto) return; // el tope absorbió el movimiento: nada que repintar
    ultimaFoto = foto;
    alCambiar();
  };
  const alSoltar = (e) => { if (e?.pointerId === undefined || e.pointerId === puntero) terminar(); };
  const alCancelar = (e) => { alSoltar(e); suprimir = false; };
  const alClic = (e) => { if (suprimir) { suprimir = false; e.stopPropagation(); e.preventDefault(); } };
  const alEntrar = () => { sobre = true; };
  const alSalir = () => { sobre = false; };
  const alTeclado = (e) => {
    if (!activo() || !sobre || CAMPOS.has(doc?.activeElement?.tagName)) return;
    const s = scrollParaTecla(scrolls(), ultimo);
    if (!s) return;
    const antes = tabla.get(s.id);
    if (tecla(tabla, s, e.key) === null) return;
    e.preventDefault();
    if (tabla.get(s.id) !== antes) alCambiar();
  };

  lienzo.addEventListener('click', alClic, true);
  lienzo.addEventListener('wheel', alRueda, {passive: false});
  lienzo.addEventListener('pointerdown', alBajar);
  lienzo.addEventListener('pointermove', alMover);
  lienzo.addEventListener('pointerup', alSoltar);
  lienzo.addEventListener('pointercancel', alCancelar);
  lienzo.addEventListener('lostpointercapture', alSoltar);
  lienzo.addEventListener('pointerenter', alEntrar);
  lienzo.addEventListener('pointerleave', alSalir);
  doc?.addEventListener('keydown', alTeclado);
  return {
    desenlazar() {
      lienzo.removeEventListener('click', alClic, true);
      lienzo.removeEventListener('wheel', alRueda, {passive: false});
      for (const [t, f] of [['pointerdown', alBajar], ['pointermove', alMover], ['pointerup', alSoltar], ['pointercancel', alCancelar], ['lostpointercapture', alSoltar], ['pointerenter', alEntrar], ['pointerleave', alSalir]]) lienzo.removeEventListener(t, f);
      doc?.removeEventListener('keydown', alTeclado);
    },
  };
}
