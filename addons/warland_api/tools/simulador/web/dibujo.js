// Pinta las instrucciones de dibujo en DOM/CSS (modo JSON UI). Solo importa rutas /sim/ y /wlui/ (import map).
// El DOM se reutiliza entre pasadas (animación a 60 fps) mientras la estructura no cambie, para no perder hover/clics.

function crearNodo(ins, i) {
  const el = document.createElement('div');
  el.className = `wl-caja wl-${ins.tipo}`;
  el.dataset.i = String(i);
  if (ins.id !== undefined) el.dataset.id = String(ins.id);
  if (ins.boton) {
    el.dataset.indice = String(ins.boton.indice);
    if (ins.boton.sonido) el.dataset.sonido = ins.boton.sonido;
  }
  return el;
}

function agregarSegmentos(destino, segmentos) {
  for (const s of segmentos ?? []) {
    const span = document.createElement('span');
    span.textContent = s.texto;
    if (s.color) span.style.color = s.color;
    if (s.negrita) span.style.fontWeight = 'bold';
    destino.appendChild(span);
  }
}

function rellenarSegmentos(el, ins) {
  while (el.firstChild) el.removeChild(el.firstChild);
  if (!ins.lineas) { agregarSegmentos(el, ins.segmentos); return; }
  const al = ins.estilo['text-align'];
  const origen = al === 'center' ? 'center' : (al === 'right' ? 'right' : 'left');
  for (const l of ins.lineas) {
    const d = document.createElement('div');
    d.style.whiteSpace = 'pre';
    d.style.minHeight = '1em';
    d.style.transformOrigin = `${origen} center`;
    d.style.transform = `scaleX(${l.escalaX})`;
    agregarSegmentos(d, l.segmentos);
    el.appendChild(d);
  }
}

function rellenarAviso(el, aviso) {
  const prev = el.querySelector(':scope > .wl-aviso');
  if (prev) prev.remove();
  if (!aviso) return;
  const a = document.createElement('span');
  a.className = 'wl-aviso';
  a.textContent = aviso;
  a.style.position = 'absolute';
  a.style.left = '0';
  a.style.top = '0';
  a.style.font = '10px monospace';
  a.style.color = '#FF8800';
  a.style.background = 'rgba(0,0,0,.6)';
  a.style.whiteSpace = 'pre-wrap';
  a.style.pointerEvents = 'none';
  el.appendChild(a);
}

// Estado de ratón de un botón: 'default' | 'hover' | 'pressed'. El fragmento se aplica a su imagen por defecto.
function aplicarBase(el, ins) {
  el.removeAttribute('style');
  for (const [k, v] of Object.entries(ins.estilo)) el.style.setProperty(k, v);
  // Solo los botones reciben el ratón. El resto deja pasar el clic a la caja del botón que queda debajo.
  el.style.setProperty('pointer-events', ins.boton ? 'auto' : 'none');
}

function sincronizarEstado(estado, i) {
  const ins = estado.ins[i];
  if (!ins || !ins.estados) return;
  const destino = (ins.destinoEstados !== undefined && estado.porId.get(String(ins.destinoEstados))) || estado.nodos[i];
  const j = Number(destino.dataset.i);
  aplicarBase(destino, estado.ins[j]);
  const frag = ins.estados[estado.mouse.get(i) ?? 'default'];
  if (frag) for (const [k, v] of Object.entries(frag)) destino.style.setProperty(k, v);
}

const clave = (ins) => `${ins.tipo}|${ins.nombre}|${ins.id}|${ins.boton ? ins.boton.indice : ''}|${JSON.stringify(ins.lineas ?? ins.segmentos ?? null)}|${ins.aviso ?? ''}`;

/**
 * @param {object[]} instrucciones salida de `instruccionesDibujo`
 * @param {HTMLElement} contenedor
 * @param {{alPulsar?: (indice: number) => void, alSonido?: (nombre: string) => void}} cb
 */
export function pintar(instrucciones, contenedor, {alPulsar, alSonido} = {}) {
  let estado = contenedor._wl;
  if (!estado) {
    estado = {ins: [], nodos: [], claves: [], estilos: [], porId: new Map(), mouse: new Map(), cb: {}};
    contenedor._wl = estado;
    const botonDe = (e) => e.target.closest?.('[data-indice]');
    const poner = (e, v) => {
      const b = botonDe(e);
      if (!b) return;
      const i = Number(b.dataset.i);
      if ((estado.mouse.get(i) ?? 'default') === v) return;
      estado.mouse.set(i, v);
      sincronizarEstado(estado, i);
    };
    contenedor.addEventListener('pointerover', (e) => poner(e, 'hover'));
    contenedor.addEventListener('pointerout', (e) => { if (!e.relatedTarget || !botonDe({target: e.relatedTarget}) || botonDe(e) !== botonDe({target: e.relatedTarget})) poner(e, 'default'); });
    contenedor.addEventListener('pointerdown', (e) => poner(e, 'pressed'));
    contenedor.addEventListener('pointerup', (e) => poner(e, 'hover'));
    contenedor.addEventListener('click', (e) => {
      const b = botonDe(e);
      if (!b) return;
      if (b.dataset.sonido) estado.cb.alSonido?.(b.dataset.sonido);
      estado.cb.alPulsar?.(Number(b.dataset.indice));
    });
  }
  estado.cb = {alPulsar, alSonido};
  const claves = instrucciones.map(clave);
  const igual = claves.length === estado.claves.length && claves.every((k, i) => k === estado.claves[i]);
  if (!igual) {
    while (contenedor.firstChild) contenedor.removeChild(contenedor.firstChild);
    estado.nodos = instrucciones.map((ins, i) => {
      const el = crearNodo(ins, i);
      if (ins.segmentos) rellenarSegmentos(el, ins);
      rellenarAviso(el, ins.aviso);
      contenedor.appendChild(el);
      return el;
    });
    estado.claves = claves;
    estado.estilos = [];
    estado.mouse = new Map();
    estado.porId = new Map(estado.nodos.map((el) => [el.dataset.id, el]));
  }
  estado.ins = instrucciones;
  instrucciones.forEach((ins, i) => {
    const texto = JSON.stringify([ins.estilo, ins.estados ?? null, estado.mouse.get(i) ?? 'default']);
    if (estado.estilos[i] === texto) return;
    estado.estilos[i] = texto;
    aplicarBase(estado.nodos[i], ins);
  });
  // Los fragmentos de estado se reaplican después de repintar los estilos base.
  instrucciones.forEach((ins, i) => { if (ins.estados && (estado.mouse.get(i) ?? 'default') !== 'default') sincronizarEstado(estado, i); });
}
