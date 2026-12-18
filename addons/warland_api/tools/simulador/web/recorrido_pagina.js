// Grabadora de recorridos de la página: acumula las acciones de entrada, aplica los límites y ofrece la descarga.
import {serializarRecorrido, validarRecorrido, bytesRecorrido, MAX_PASOS, MAX_BYTES, MAX_TICK} from '../recorrido/formato.js';

const AVISOS = {
  scriptevent: 'Grabación detenida: se disparó un scriptevent (no se graba en v1).',
  propiedades: 'Grabación detenida: se aplicaron propiedades de jugador o mundo.',
  vista: 'Grabación detenida: cambió la vista.',
  pantalla: 'Grabación detenida: cambió la pantalla o la escala GUI.',
  reinicio: 'Grabación detenida: reiniciar borraría la grabación; descárgala y pulsa Reiniciar de nuevo.',
  limite_pasos: `Grabación detenida: se alcanzó el límite de ${MAX_PASOS} pasos.`,
  limite_bytes: 'Grabación detenida: se alcanzó el límite de 1 MiB.',
  limite_ticks: `Grabación detenida: se alcanzó el límite de ${MAX_TICK} ticks.`,
};
const AVISOS_ARRASTRE = {
  arrastre_cancelado: 'Arrastre cancelado: no se graba.',
  arrastre_huerfano: 'Arrastre sin soltar: no se graba.',
};

export function crearGrabadora({tick, escenario, pantalla, reloj}) {
  let activa = false, pasos = [], t0 = 0, bytes = 0, base = 0;
  const cab = (ps) => ({version: 1, escenario: escenario(), pantalla: pantalla(), pasos: ps});
  return {
    activa: () => activa,
    cantidad: () => pasos.length,
    iniciar() {
      activa = true; pasos = []; t0 = reloj();
      base = bytes = bytesRecorrido(cab([]));
    },
    registrar(accion) {
      if (!activa) return {ok: false, motivo: 'inactiva'};
      if (accion.tipo === 'aviso') return {ok: true, aviso: accion.motivo};
      const t = tick();
      if (t > MAX_TICK) return {ok: false, motivo: 'limite_ticks'};
      if (pasos.length >= MAX_PASOS) return {ok: false, motivo: 'limite_pasos'};
      const {tipo, ...resto} = accion;
      const paso = {tipo, tick: t, ...resto, ms: Math.round(reloj() - t0)};
      // Cota del coste del paso: bytes del recorrido con un solo paso menos los del vacío, más la coma que lo separa del anterior.
      const coste = bytesRecorrido(cab([paso])) - base + 1;
      if (bytes + coste > MAX_BYTES) return {ok: false, motivo: 'limite_bytes'};
      bytes += coste; pasos.push(paso);
      return {ok: true};
    },
    parar(motivo) {
      activa = false;
      const recorrido = cab(pasos);
      return {recorrido, texto: serializarRecorrido(recorrido), pasos: pasos.length, motivo};
    },
  };
}

export function enlazarGrabacion({boton, anuncio, descarga, doc, storage, escenario, recargar, grabadora, alCambiar, antesDeArmar}) {
  const CLAVE = 'wl_grabar';
  let url, enlace;
  const estado = (g) => { boton.setAttribute('aria-pressed', g ? 'true' : 'false'); if (g) boton.disabled = false; alCambiar?.(g); }; // grabando siempre se puede parar
  const quitarEnlace = () => {
    if (enlace) { try { enlace.remove ? enlace.remove() : descarga.removeChild?.(enlace); } catch { /* ya fuera */ } enlace = undefined; }
  };

  function parar(motivo) {
    if (!grabadora.activa()) return;
    const r = grabadora.parar(motivo);
    estado(false);
    anuncio.textContent = motivo === 'manual' ? `Grabación detenida: ${r.pasos} pasos.` : (AVISOS[motivo] ?? `Grabación detenida: ${motivo}.`);
    const v = validarRecorrido(r.recorrido);
    if (!v.ok || new TextEncoder().encode(r.texto).length > MAX_BYTES) {
      anuncio.textContent = `No se puede descargar el recorrido: ${v.ok ? 'el archivo supera 1 MiB' : v.error}.`;
      return;
    }
    quitarEnlace();
    url = URL.createObjectURL(new Blob([r.texto], {type: 'application/json'}));
    enlace = doc.createElement('a');
    enlace.href = url;
    enlace.download = `recorrido-${r.recorrido.escenario}.json`;
    enlace.textContent = `Descargar recorrido (${r.pasos} pasos)`;
    descarga.appendChild(enlace);
  }
  function iniciar() {
    if (url) { URL.revokeObjectURL(url); url = undefined; }
    quitarEnlace();
    grabadora.iniciar();
    estado(true);
  }
  const alClic = () => {
    if (grabadora.activa()) parar('manual');
    else if (escenario()) { antesDeArmar?.(); armar(); } // sin escenario cargado aún no hay qué grabar
  };
  function armar() {
    try { storage.setItem(CLAVE, escenario()); } catch { anuncio.textContent = 'El navegador bloquea sessionStorage: no se puede grabar tras recargar.'; return; }
    recargar();
  }
  /** Lee y borra la marca de reanudación; se llama al empezar la carga para que un arranque fallido no la deje puesta. */
  function consumir() {
    try { const v = storage.getItem(CLAVE); storage.removeItem(CLAVE); return v; } catch { return null; } // almacén bloqueado: no se reanuda
  }
  function reanudar(v = consumir()) {
    if (v !== null && v !== undefined && v === escenario()) iniciar();
  }
  function registrar(accion) {
    const r = grabadora.registrar(accion);
    if (r.aviso && AVISOS_ARRASTRE[r.aviso]) anuncio.textContent = AVISOS_ARRASTRE[r.aviso];
    else if (!r.ok && r.motivo !== 'inactiva') parar(r.motivo);
    return r;
  }
  boton.addEventListener('click', alClic);
  return {armar, consumir, reanudar, registrar, parar, grabando: () => grabadora.activa(), desenlazar: () => boton.removeEventListener('click', alClic)};
}

/** Manejadores que app.js llama en cada punto que corta o alimenta la grabación; sin grabación activa no hacen nada. */
export function cablearGrabacion({grabacion, inspector, nombreEscenario}) {
  const parar = (motivo) => () => grabacion.parar(motivo);
  return {
    alResponder: (indice) => { grabacion.registrar({tipo: 'pulsar', indice}); }, // solo modo texto: el clic del lienzo ya se graba como clic
    alCerrar: () => { grabacion.registrar({tipo: 'cerrar'}); },
    alScriptevent: parar('scriptevent'),
    alPropiedades: parar('propiedades'),
    alVista: parar('vista'),
    alPantalla: parar('pantalla'),
    alReiniciar() { // true = continuar con la recarga
      if (!grabacion.grabando()) return true;
      grabacion.parar('reinicio');
      return false;
    },
    alInspector(encendido) { if (encendido) grabacion.parar('manual'); },
    antesDeArmar: () => { if (nombreEscenario()) inspector.apagar(); },
  };
}
