// Instrucciones de dibujo (CSS) a partir de una Escena. Puro: sin DOM, sin red. Lo pinta la página (Task 10).
import {segmentosFormato, medirTexto, metricasDeFuente} from '../render/fuente.js';
import {recorteInset} from '../render/animaciones.js';
import {parsearDimension} from '../render/layout.js';
import {crearReproductor} from '../render/animaciones.js';

const num = (x) => String(Number(x.toFixed(4)));
const px = (u, e) => `${num(u * e)}px`;
const pct = (x) => `${num(x)}%`;
const rgb = (c) => `rgb(${[0, 1, 2].map((i) => Math.round(Math.min(1, Math.max(0, Number(c[i]) || 0)) * 255)).join(', ')})`;
const lista = (v, n) => Array.isArray(v) && v.length >= n && v.slice(0, n).every((x) => typeof x === 'number');

/** Aviso visible si la fuente es la sustituta; undefined si es la real. */
export const avisoFuente = (metricas) => (metricas?.sustituta ? 'fuente sustituta' : undefined);

/** Los avisos de la Escena, para que la página los muestre. */
export const avisosDeEscena = (escena) => [...(escena.avisos ?? [])];

function nineslice(v) {
  if (typeof v === 'number') return [v, v, v, v];
  if (lista(v, 4)) return v.slice(0, 4);   // [izquierda, arriba, derecha, abajo]
  if (lista(v, 2)) return [v[0], v[1], v[0], v[1]];
  return undefined;
}

// Primera imagen con textura de la rama de un estado del botón (la caja misma o un descendiente).
function imagenDeRama(caja, urlTextura) {
  const t = caja.nodo?.props?.texture;
  if (typeof t === 'string' && t && urlTextura(t)) return caja;
  for (const h of caja.hijos ?? []) {
    const r = imagenDeRama(h, urlTextura);
    if (r) return r;
  }
  return undefined;
}

// Fragmento de estilo (textura, nineslice, uv, tinte) que la página aplica al botón al pasar el ratón o pulsarlo.
function estadosBoton(caja, o) {
  const out = {};
  for (const h of caja.hijos ?? []) {
    const e = h.datos?.estado;
    if ((e !== 'hover' && e !== 'pressed') || out[e] !== undefined) continue;
    const img = imagenDeRama(h, o.urlTextura);
    if (!img) continue;
    const p = img.nodo.props;
    const frag = {};
    estiloImagen(frag, p, {}, o.urlTextura(p.texture), o.tamanoTextura, o.escala);
    out[e] = frag;
  }
  if (out.hover === undefined && out.pressed === undefined) return undefined;
  return {hover: out.hover ?? {}, pressed: out.pressed ?? {}};
}

function estiloImagen(estilo, props, anim, url, tamanoTextura, escala) {
  const tex = tamanoTextura?.(props.texture);
  const uv = lista(anim.uv, 2) ? anim.uv : (lista(props.uv, 2) ? props.uv : undefined);
  const uvSize = lista(props.uv_size, 2) ? props.uv_size : undefined;
  const color = lista(anim.color, 3) ? anim.color : (lista(props.color, 3) ? props.color : undefined);
  const ns = nineslice(props.nineslice_size);
  const u = `url("${String(url).replace(/["\\\n\r]/g, (c) => encodeURIComponent(c))}")`;
  if (ns) {
    estilo['box-sizing'] = 'border-box';
    estilo['border-style'] = 'solid';
    const [l, t, r, b] = ns.map((v) => px(v, escala));
    const ancho = l === t && t === r && r === b ? l : `${t} ${r} ${b} ${l}`;
    estilo['border-width'] = ancho;
    const corte = `${ns[1]} ${ns[2]} ${ns[3]} ${ns[0]} fill`;
    if (color) {  // el tinte enmascara la caja entera con la misma rejilla de nueve cortes
      estilo['border-color'] = 'transparent';
      estilo['background-color'] = rgb(color);
      estilo['mask-border'] = `${u} ${corte} / ${ancho}`;
      estilo['-webkit-mask-box-image'] = `${u} ${corte} / ${ancho}`;
    } else {
      estilo['border-image'] = `${u} ${corte}`;
    }
    const entera = !uv || (tex && uv[0] === 0 && uv[1] === 0 && (!uvSize || (uvSize[0] === tex.w && uvSize[1] === tex.h)));
    if (!entera) estilo['--aviso'] = 'uv con nineslice_size no se puede recortar en CSS; se usa la textura completa';
    return;
  }
  const capa = color ? {'mask-image': u} : {'background-image': u};
  let tamano = 'background-size';
  let posicion = 'background-position';
  const destino = color ? {...capa, 'background-color': rgb(color)} : capa;
  Object.assign(estilo, destino);
  if (color) { tamano = 'mask-size'; posicion = 'mask-position'; estilo['mask-repeat'] = 'no-repeat'; }
  else estilo['background-repeat'] = 'no-repeat';
  if (uv && tex && tex.w > 0 && tex.h > 0) {
    const [uw, uh] = uvSize ?? [tex.w, tex.h];
    estilo[tamano] = `${pct(tex.w / uw * 100)} ${pct(tex.h / uh * 100)}`;
    const ax = tex.w === uw ? 0 : uv[0] / (tex.w - uw) * 100;
    const ay = tex.h === uh ? 0 : uv[1] / (tex.h - uh) * 100;
    estilo[posicion] = `${pct(ax)} ${pct(ay)}`;
  } else if (props.keep_ratio !== false) {
    estilo[tamano] = 'contain';
    estilo[posicion] = 'center';
  } else {
    estilo[tamano] = '100% 100%';
  }
  if (props.bilinear !== true) estilo['image-rendering'] = 'pixelated';
}

/** Reparte los segmentos con formato entre las líneas ya partidas por el layout (que descartan el espacio o `\n` del corte). */
export function lineasConSegmentos(segmentos, lineas) {
  const chars = [];
  segmentos.forEach((s, i) => { for (const ch of s.texto) chars.push({ch, i}); });
  let p = 0;
  return lineas.map((linea) => {
    const partes = [];
    for (const ch of linea) {
      const c = chars[p];
      if (!c) break;
      const ult = partes[partes.length - 1];
      if (ult && ult.i === c.i) ult.texto += ch; else partes.push({i: c.i, texto: ch});
      p++;
    }
    if (chars[p] && (chars[p].ch === ' ' || chars[p].ch === '\n')) p++;
    return partes.map(({i, texto}) => ({...segmentos[i], texto}));
  });
}

const ancho = (c) => Math.max(0, c.right - c.left);

function interseccion(a, b) {
  if (!a) return b;
  return {left: Math.max(a.left, b.left), top: Math.max(a.top, b.top), right: Math.min(a.right, b.right), bottom: Math.min(a.bottom, b.bottom)};
}

// Offset base de la caja (el que el layout ya sumó a x/y) para poder sustituirlo por el de la animación.
function offsetBase(props, padre, caja) {
  if (Array.isArray(caja?.datos?.offsetBase)) return caja.datos.offsetBase; // lo que el layout sumó (incluye `@animación`)
  const [ox, oy] = Array.isArray(props.offset) ? props.offset : [];
  const ev = (v, largo) => {
    if (v === undefined) return 0;
    try {
      const d = parsearDimension(v);
      return d.especial ? 0 : (d.pct / 100) * largo + d.px;
    } catch { return 0; }
  };
  return [ev(ox, padre?.w ?? 0), ev(oy, padre?.h ?? 0)];
}

// El alpha de un ancestro solo llega a sus hijos si declara `propagate_alpha: true` (opt-in; el vanilla local solo lo usa a `true`).
// Alpha propio (animado o base) y desplazamiento propio respecto al layout (offset animado - offset base).
function propios(caja, padre, estados) {
  const props = caja.nodo?.props ?? {};
  const anim = estados?.[caja.id] ?? {};
  const alfa = typeof anim.alpha === 'number' ? anim.alpha : (typeof props.alpha === 'number' ? props.alpha : 1);
  let dx = 0;
  let dy = 0;
  if (lista(anim.offset, 2)) {
    const b = offsetBase(props, padre, caja);
    dx = anim.offset[0] - b[0];
    dy = anim.offset[1] - b[1];
  }
  return {alfa, dx, dy};
}

function instruccion(caja, padre, clip, o, indices, heredado) {
  const {escala, urlTextura, tamanoTextura, estados, metricas} = o;
  const props = caja.nodo?.props ?? {};
  const anim = estados?.[caja.id] ?? {};
  // Las animaciones SUSTITUYEN el valor base de la propia caja; alpha y desplazamiento de los ancestros se acumulan.
  const mio = propios(caja, padre, estados);
  const x = caja.x + heredado.dx + mio.dx;
  const y = caja.y + heredado.dy + mio.dy;
  const dim = lista(anim.size, 2) ? anim.size : [caja.w, caja.h];
  const estilo = {
    position: 'absolute',
    left: px(x, escala), top: px(y, escala),
    width: px(dim[0], escala), height: px(dim[1], escala),
    'z-index': String(caja.capa),
  };
  const alfa = heredado.alfa * mio.alfa;
  if (alfa !== 1) estilo.opacity = num(alfa);
  // Recorte: fracción oculta por la animación `clip` y/o caja de los ancestros que recortan; gana el mayor por lado.
  const lados = {top: undefined, right: undefined, bottom: undefined, left: undefined};
  const poner = (k, pxv, texto) => { if (pxv > 0 && (lados[k] === undefined || pxv > lados[k].px)) lados[k] = {px: pxv, texto}; };
  let recorte;
  if (clip) {
    const bw = dim[0] * escala;
    const bh = dim[1] * escala;
    const bl = x * escala;
    const bt = y * escala;
    if (clip.right <= clip.left || clip.bottom <= clip.top || clip.right <= bl || clip.left >= bl + bw || clip.bottom <= bt || clip.top >= bt + bh || bw <= 0 || bh <= 0) return undefined;
    recorte = {left: clip.left, top: clip.top, width: ancho({left: clip.left, right: clip.right}), height: ancho({left: clip.top, right: clip.bottom})};
    const dist = {left: clip.left - bl, top: clip.top - bt, right: bl + bw - clip.right, bottom: bt + bh - clip.bottom};
    for (const k of Object.keys(dist)) poner(k, dist[k], `${num(dist[k])}px`);
  }
  if (typeof anim.clipRatio === 'number' && anim.clipRatio > 0) {
    const i = recorteInset(anim.clipRatio, anim.clipDireccion ?? props.clip_direction);
    for (const k of Object.keys(i)) poner(k, i[k] * (k === 'left' || k === 'right' ? dim[0] : dim[1]) * escala, pct(i[k] * 100));
  }
  if (Object.values(lados).some(Boolean)) {
    const v = (k) => lados[k]?.texto ?? '0';
    estilo['clip-path'] = `inset(${v('top')} ${v('right')} ${v('bottom')} ${v('left')})`;
  }
  const ins = {id: caja.id, nombre: caja.nombre, tipo: caja.tipo, estilo};
  if (recorte) ins.recorte = recorte;
  const boton = indices.get(caja.id);
  if (boton !== undefined) {
    ins.boton = {indice: boton};
    const sonido = o.sonidos?.[caja.id];
    if (sonido) ins.boton.sonido = sonido;
    const e = estadosBoton(caja, o);
    if (e) {
      ins.estados = e;
      // La imagen del estado por defecto es otra instrucción: es ella la que cambia al pasar el ratón.
      const def = (caja.hijos ?? []).find((h) => h.datos?.estado === 'default');
      const img = def && imagenDeRama(def, o.urlTextura);
      if (img) ins.destinoEstados = img.id;
    }
  }
  if (caja.datos?.noSoportado) {
    ins.aviso = String(caja.datos.noSoportado);
    estilo.border = `${px(0.5, escala)} dashed #FF8800`;
  } else if (caja.tipo === 'label') {
    const f = (typeof props.font_scale_factor === 'number' && props.font_scale_factor) || 1;
    const t = `${num(metricas.altoLinea * f * escala)}px`;
    estilo['font-family'] = `"${metricas.familia}", monospace`;
    estilo['font-size'] = t;
    estilo['line-height'] = t;
    estilo['text-align'] = ['left', 'center', 'right'].includes(props.text_alignment) ? props.text_alignment : 'left';
    // Cada línea ya viene partida por el layout con los anchos del juego; la caja recorta lo que no quepa.
    estilo['white-space'] = 'pre';
    estilo.overflow = 'hidden';
    estilo.display = 'flex';
    estilo['flex-direction'] = 'column';
    const al = estilo['text-align'];
    estilo['align-items'] = al === 'center' ? 'center' : (al === 'right' ? 'flex-end' : 'flex-start');
    if (lista(props.color, 3)) estilo.color = rgb(props.color);
    if (props.shadow === true) estilo['text-shadow'] = `${num(escala)}px ${num(escala)}px 0 rgba(0, 0, 0, 0.6)`;
    ins.segmentos = segmentosFormato(props.text);
    if (Array.isArray(caja.lineas)) {
      // Línea a línea: la fuente de dibujo (Monocraft) se estira en horizontal hasta el ancho que mide el layout.
      const dom = metricas.avanceDom ?? metricas.avance.defecto;
      const medidas = {...metricas, avance: {defecto: dom, porCaracter: {}}};
      ins.lineas = lineasConSegmentos(ins.segmentos, caja.lineas).map((segmentos, i) => {
        const texto = caja.lineas[i];
        const juego = medirTexto(texto, 1, metricasDeFuente(metricas, props.font_type)).w;
        const real = medirTexto(texto, 1, medidas).w;
        const k = real > 0 && juego > 0 ? Math.min(3, Math.max(0.2, juego / real)) : 1;
        return {segmentos, escalaX: Number(k.toFixed(4))};
      });
    }
  } else if (caja.tipo === 'image' && typeof props.texture === 'string' && props.texture) {
    const url = caja.datos?.sustituto ? undefined : urlTextura(props.texture);
    if (url) {
      estiloImagen(estilo, props, anim, url, tamanoTextura, escala);
      if (estilo['--aviso']) { ins.aviso = estilo['--aviso']; delete estilo['--aviso']; }
    } else {
      ins.aviso = `textura no disponible: ${props.texture}`;
      estilo['background-color'] = '#808080';
      estilo.border = `${px(0.5, escala)} solid #404040`;
    }
  }
  return ins;
}

// Las cajas que no dibujan nada (paneles, también los que recortan) no generan instrucción.
function dibuja(caja, indices) {
  return caja.tipo === 'label' || caja.tipo === 'image' || indices.has(caja.id) || Boolean(caja.datos?.noSoportado);
}

/**
 * Cada instrucción lleva `recorte` ({left, top, width, height} en px de pantalla) cuando algún ancestro recorta
 * (`recorta`, scroll_view): es la intersección de esas cajas, y `clip-path: inset(...)` ya lo aplica a su propia caja.
 * Las cajas totalmente recortadas se omiten. `estados` de un botón: fragmentos de estilo de su textura hover/pressed.
 * @param {object} escena Escena del motor
 * @param {{escala: number, urlTextura: (ruta: string) => string|undefined, tamanoTextura?: (ruta: string) => {w: number, h: number}|undefined,
 *   estados?: Record<string, object>, sonidos?: Record<string, string>, metricas: object}} o
 */
export function instruccionesDibujo(escena, o) {
  const indices = new Map((escena.botones ?? []).map((b) => [b.caja.id, b.indice]));
  const lista_ = [];
  const rec = (caja, padre, clip, heredado) => {
    if (!caja.visible) return;
    if (dibuja(caja, indices)) {
      const ins = instruccion(caja, padre, clip, o, indices, heredado);
      if (ins) lista_.push({orden: lista_.length, capa: caja.capa, ins});
    }
    const e = o.escala;
    const mio = propios(caja, padre, o.estados);
    const dx = heredado.dx + mio.dx;
    const dy = heredado.dy + mio.dy;
    const mia = caja.recorta ? interseccion(clip, {left: (caja.x + dx) * e, top: (caja.y + dy) * e, right: (caja.x + dx + caja.w) * e, bottom: (caja.y + dy + caja.h) * e}) : clip;
    for (const h of caja.hijos) rec(h, caja, mia, {alfa: caja.nodo?.props?.propagate_alpha === true ? heredado.alfa * mio.alfa : 1, dx, dy});
  };
  rec(escena.raiz, undefined, undefined, {alfa: 1, dx: 0, dy: 0});
  return lista_.sort((a, b) => a.capa - b.capa || a.orden - b.orden).map((x) => x.ins);
}

/**
 * Reproductores de las animaciones de la Escena (una vez por Escena). `estadosEn(ms)` da el estado animado de cada
 * caja con animaciones (Caja.id -> EstadoAnim), listo para el parámetro `estados` de `instruccionesDibujo`.
 * Sin `aseprite` los flip books de aseprite quedan en un solo cuadro (sin aviso: ya lo da el motor).
 */
export function crearAnimador(escena, catalogo, {aseprite} = {}) {
  const lista_ = [];
  const rec = (c) => {
    if (!c.visible) return;
    const refs = [...(c.datos?.anims ?? []), ...Object.values(c.datos?.animProps ?? {})];
    if (refs.length) {
      const op = {caja: {w: c.w, h: c.h}, clipDireccion: c.nodo?.props?.clip_direction, ...(aseprite ? {aseprite} : {sinAseprite: true})};
      lista_.push({id: c.id, rep: crearReproductor(refs, catalogo, op)});
    }
    c.hijos.forEach(rec);
  };
  rec(escena.raiz);
  return {
    hayAnimaciones: lista_.length > 0,
    estadosEn(ms) {
      const out = {};
      for (const {id, rep} of lista_) out[id] = rep.muestrear(ms);
      return out;
    },
  };
}

/** Avisos (uno por tipo) de los `font_type` de etiquetas visibles que el simulador no mide: se usan los anchos por defecto. */
export function avisosFuentes(escena) {
  const tipos = new Set();
  const rec = (c) => {
    if (!c.visible) return;
    const t = c.tipo === 'label' ? c.nodo?.props?.font_type : undefined;
    if (typeof t === 'string' && !['', 'default', 'minecraftten'].includes(t.toLowerCase())) tipos.add(t);
    c.hijos.forEach(rec);
  };
  rec(escena.raiz);
  return [...tipos].map((t) => `tipo de letra no medido: ${t}`);
}
