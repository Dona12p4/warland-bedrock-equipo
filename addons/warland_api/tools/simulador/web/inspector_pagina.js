// Modo inspector de la página: solo clic. Con el modo activo frena click/pointerover/pointerout en captura (no pointerdown/up,
// para que el arrastre siga desplazando) y muestra lo que `inspeccionar` dice del punto. Sin modo activo no registra nada.
import {inspeccionar} from '../render/inspector.js';
import {formatearInspeccion, CAUSAS} from '../render/inspeccion_texto.js';

const FRENADOS = ['click', 'pointerover', 'pointerout'];

export function enlazarInspector({lienzo, marco, ventana, boton, panel, anuncio, escena, escalaGui, factor, pantalla, activo, alCambiar}) {
  const doc = lienzo.ownerDocument ?? globalThis.document;
  const crear = (clase) => {
    const d = doc.createElement('div');
    d.className = clase; d.hidden = true;
    d.style.position = 'absolute'; d.style.pointerEvents = 'none';
    marco.appendChild(d);
    return d;
  };
  const cajaDiv = crear('wl-inspector-caja');
  const recorteDiv = crear('wl-inspector-recorte');
  let encendido = false, ultima, punto, escenaInsp; // ultima = {caja, recorte} en px UI; punto = último clic en px UI

  const colocar = (div, r) => {
    div.hidden = !r;
    if (!r) return;
    const k = escalaGui() * factor();
    div.style.left = `${r.x * k}px`; div.style.top = `${r.y * k}px`;
    div.style.width = `${r.w * k}px`; div.style.height = `${r.h * k}px`;
  };
  const inspeccionarPunto = (s, anunciar) => {
    escenaInsp = s;
    const ins = inspeccionar(s, punto.x, punto.y, pantalla());
    panel.hidden = false;
    panel.textContent = formatearInspeccion(ins);
    if (anunciar) anuncio.textContent = ins.objetivo ? `Pulsable: sí → botón ${ins.objetivo.indice}` : `Pulsable: no (${CAUSAS[ins.causa] ?? ins.causa})`;
    const d = ins.pila.find((p) => ins.objetivo && p.id === ins.objetivo.id) ?? ins.pila[0];
    ultima = d && {caja: d.caja, recorte: d.recorte ?? undefined};
  };
  const recolocar = () => {
    const s = punto && escena();
    if (s && s !== escenaInsp) inspeccionarPunto(s, false); // la escena cambió (rueda, formulario, preset)
    else if (punto && !s) ultima = undefined;
    colocar(cajaDiv, ultima?.caja); colocar(recorteDiv, ultima?.recorte);
  };

  const frenar = (e) => e.stopPropagation();
  const alClic = (e) => {
    if (e.defaultPrevented) return; // el clic que termina un arrastre
    e.stopPropagation();
    const r = lienzo.getBoundingClientRect();
    const k = escalaGui() * factor();
    const x = (e.clientX - r.left) / k, y = (e.clientY - r.top) / k;
    const s = escena();
    if (!s) return;
    punto = {x, y};
    inspeccionarPunto(s, true);
    recolocar();
  };
  const alEscape = (e) => {
    if (!activo()) { apagar(); return; }
    if (e.key !== 'Escape') return;
    e.preventDefault();
    apagar();
  };

  function encender() {
    if (encendido) return;
    encendido = true;
    alCambiar?.(true);
    lienzo.addEventListener('click', alClic, true);
    lienzo.addEventListener('pointerover', frenar, true);
    lienzo.addEventListener('pointerout', frenar, true);
    ventana.addEventListener('keydown', alEscape, true);
    boton.setAttribute('aria-pressed', 'true');
  }
  function apagar() {
    if (!encendido) return;
    encendido = false;
    alCambiar?.(false);
    for (const t of FRENADOS) lienzo.removeEventListener(t, t === 'click' ? alClic : frenar, true);
    ventana.removeEventListener('keydown', alEscape, true);
    boton.setAttribute('aria-pressed', 'false');
    ultima = undefined; punto = undefined; escenaInsp = undefined; recolocar();
    panel.hidden = true; panel.textContent = ''; anuncio.textContent = '';
    // El hover se quedaría pegado: pointerout estaba frenado.
    const Evento = globalThis.PointerEvent ?? globalThis.Event;
    for (const b of lienzo.querySelectorAll?.('[data-indice]') ?? []) b.dispatchEvent(new Evento('pointerout', {bubbles: true}));
  }
  const conmutar = () => (encendido ? apagar() : encender());
  boton.addEventListener('click', conmutar);
  return {
    conmutar, apagar, recolocar, encendido: () => encendido,
    desenlazar() { apagar(); boton.removeEventListener('click', conmutar); cajaDiv.remove?.(); recorteDiv.remove?.(); },
  };
}
