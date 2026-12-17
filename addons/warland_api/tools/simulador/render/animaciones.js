// Animaciones JSON UI (isomorfo, sin DOM ni temporizadores): el estado es función del tiempo `ms` que se pasa.
import {parsearDimension} from './layout.js';

export const ANIMACIONES_SOPORTADAS = ['alpha', 'offset', 'size', 'uv', 'color', 'flip_book', 'aseprite_flip_book', 'wait', 'clip'];

// ---- Easings (Penner) ----
const rebote = (t) => {
  const n = 7.5625;
  const d = 2.75;
  if (t < 1 / d) return n * t * t;
  if (t < 2 / d) { t -= 1.5 / d; return n * t * t + 0.75; }
  if (t < 2.5 / d) { t -= 2.25 / d; return n * t * t + 0.9375; }
  t -= 2.625 / d;
  return n * t * t + 0.984375;
};
const C1 = 1.70158;
const C2 = C1 * 1.525;
const C4 = (2 * Math.PI) / 3;
const C5 = (2 * Math.PI) / 4.5;
// Forma "in" de cada familia; `out` e `in_out` se derivan.
const FAMILIAS = {
  quad: (t) => t * t,
  cubic: (t) => t ** 3,
  quart: (t) => t ** 4,
  quint: (t) => t ** 5,
  sine: (t) => 1 - Math.cos((t * Math.PI) / 2),
  expo: (t) => (t === 0 ? 0 : 2 ** (10 * t - 10)),
  circ: (t) => 1 - Math.sqrt(1 - t * t),
  back: (t) => (C1 + 1) * t ** 3 - C1 * t * t,
  bounce: (t) => 1 - rebote(1 - t),
  elastic: (t) => (t === 0 ? 0 : t === 1 ? 1 : -(2 ** (10 * t - 10)) * Math.sin((t * 10 - 10.75) * C4)),
};
// `in_out_back` y `in_out_elastic` tienen fórmula propia (la derivada genérica no coincide con Penner).
const IN_OUT_PROPIAS = {
  back: (t) => (t < 0.5 ? ((2 * t) ** 2 * ((C2 + 1) * 2 * t - C2)) / 2 : ((2 * t - 2) ** 2 * ((C2 + 1) * (t * 2 - 2) + C2) + 2) / 2),
  elastic: (t) => (t === 0 ? 0 : t === 1 ? 1 : t < 0.5
    ? -(2 ** (20 * t - 10) * Math.sin((20 * t - 11.125) * C5)) / 2
    : (2 ** (-20 * t + 10) * Math.sin((20 * t - 11.125) * C5)) / 2 + 1),
};

export const EASINGS = {linear: (t) => t, step: (t) => (t >= 1 ? 1 : 0)};
for (const [nombre, entra] of Object.entries(FAMILIAS)) {
  EASINGS[`in_${nombre}`] = entra;
  EASINGS[`out_${nombre}`] = (t) => 1 - entra(1 - t);
  EASINGS[`in_out_${nombre}`] = IN_OUT_PROPIAS[nombre] ?? ((t) => (t < 0.5 ? entra(2 * t) / 2 : 1 - entra(2 - 2 * t) / 2));
}
EASINGS.spring = EASINGS.out_elastic;

// ---- Recorte (clip) ----
export const DIRECCIONES_CLIP = ['left', 'right', 'up', 'down', 'center'];

/**
 * Semántica de `clipRatio` (la usa Task 9 para `clip-path`): fracción de la caja que queda OCULTA.
 * 0 = caja completa visible; 1 = caja totalmente oculta. El recorte se hace desde el lado que nombra
 * `clip_direction`: `left` oculta la parte izquierda (0.5 -> inset(0 0 0 50%)), `right` la derecha,
 * `up` la superior, `down` la inferior y `center` oculta a partes iguales ambos bordes horizontales.
 * Devuelve las fracciones de inset {top, right, bottom, left} en [0, 1].
 */
export function recorteInset(clipRatio, direccion = 'left') {
  const r = Math.min(1, Math.max(0, Number(clipRatio) || 0));
  const out = {top: 0, right: 0, bottom: 0, left: 0};
  if (direccion === 'right') out.right = r;
  else if (direccion === 'up') out.top = r;
  else if (direccion === 'down') out.bottom = r;
  else if (direccion === 'center') { out.left = r / 2; out.right = r / 2; }
  else out.left = r;
  return out;
}

// ---- Definiciones ----
const CAMPOS_COMUNES = ['anim_type', 'next', 'play_event', 'end_event', 'reset_on_end', 'easing', 'duration'];
const CAMPOS_POR_TIPO = {
  alpha: ['from', 'to'], offset: ['from', 'to'], size: ['from', 'to'], uv: ['from', 'to'], color: ['from', 'to'], clip: ['from', 'to'],
  wait: [], flip_book: ['initial_uv', 'frame_count', 'frame_step', 'fps', 'looping'], aseprite_flip_book: ['aseprite', 'looping', 'fps', 'initial_uv', 'frame_count', 'frame_step'],
};
const clavesNormales = (k) => k.startsWith('$') || k === 'namespace';
const normalizarRef = (r) => String(r).replace(/^@/, '');

function interpolar(a, b, p) { return a + (b - a) * p; }
const clamp01 = (x) => Math.min(1, Math.max(0, x));

/**
 * Reproductor de las animaciones de una caja. `refs`: referencias `@ns.nombre` de `anims`.
 * Opciones: `caja: {w, h}` (para dimensiones con %), `clipDireccion`, `aseprite(textura)`, `eventos: {nombre: ms}`
 * (disparos externos de `play_event`), `tamanoTextura` (reservado). `muestrear(ms, caja?)` es puro y determinista.
 */
export function crearReproductor(refs, catalogo, opciones = {}) {
  const avisos = [];
  const avisar = (t) => { if (!avisos.includes(t)) avisos.push(t); };
  const direccion = DIRECCIONES_CLIP.includes(opciones.clipDireccion) ? opciones.clipDireccion : 'left';
  if (opciones.clipDireccion !== undefined && direccion !== opciones.clipDireccion) {
    avisar(`clip_direction no soportada: ${opciones.clipDireccion}`);
  }

  const cacheSeg = new Map();
  function segmento(ref) {
    if (cacheSeg.has(ref)) return cacheSeg.get(ref);
    // `resolver` sustituye `$variables` (con sus valores por defecto `$x|valor`) con el ámbito del catálogo.
    const nodo = catalogo.definicion(ref) ? catalogo.resolver(ref) : undefined;
    const def = nodo && nodo.tipo !== 'no_soportado' ? nodo.props : undefined;
    for (const p of nodo?.problemas ?? []) avisar(`${ref}: ${p}`);
    let seg;
    if (!def) {
      avisar(`animación sin resolver: ${ref}`);
      seg = {ref, tipo: 'wait', dur: 0, roto: true, easing: EASINGS.linear};
    } else seg = construirSegmento(ref, def);
    cacheSeg.set(ref, seg);
    return seg;
  }

  function easingDe(ref, def) {
    if (def.easing === undefined) return EASINGS.linear;
    if (def.easing === 'spring') avisar(`${ref}: easing "spring" aproximado como out_elastic`);
    else if (!Object.hasOwn(EASINGS, def.easing)) { avisar(`${ref}: easing desconocido "${def.easing}"; se usa linear`); return EASINGS.linear; }
    return EASINGS[def.easing];
  }

  function construirSegmento(ref, def) {
    const tipo = def.anim_type;
    const seg = {ref, tipo, next: def.next === undefined ? undefined : normalizarRef(def.next), playEvent: def.play_event, endEvent: def.end_event, persiste: def.reset_on_end !== true, def};
    if (!ANIMACIONES_SOPORTADAS.includes(tipo)) {
      avisar(`${ref}: anim_type no soportado: ${tipo}`);
      seg.tipo = 'wait'; seg.dur = 0; seg.easing = EASINGS.linear;
      return seg;
    }
    const conocidos = new Set([...CAMPOS_COMUNES, ...CAMPOS_POR_TIPO[tipo]]);
    for (const k of Object.keys(def)) {
      if (!conocidos.has(k) && !clavesNormales(k)) avisar(`${ref}: campo de animación no soportado: ${k}`);
    }
    seg.easing = easingDe(ref, def);
    const dur = def.duration;
    if (dur !== undefined && !(typeof dur === 'number' && Number.isFinite(dur) && dur >= 0)) avisar(`${ref}: duration inválida: ${JSON.stringify(dur)}`);
    seg.dur = typeof dur === 'number' && dur >= 0 ? dur * 1000 : 0;
    if (tipo === 'flip_book') {
      const n = Number.isInteger(def.frame_count) && def.frame_count > 0 ? def.frame_count : 1;
      if (n !== def.frame_count) avisar(`${ref}: flip_book sin frame_count válido; un solo cuadro`);
      const fps = typeof def.fps === 'number' && def.fps > 0 ? def.fps : 1;
      if (fps !== def.fps) avisar(`${ref}: flip_book sin fps válido; se usa 1`);
      const uv0 = Array.isArray(def.initial_uv) && def.initial_uv.length === 2 ? def.initial_uv : [0, 0];
      seg.cuadros = Array.from({length: n}, (_, i) => ({ms: 1000 / fps, u: uv0[0] + i * (def.frame_step ?? 0), v: uv0[1]}));
    } else if (tipo === 'aseprite_flip_book') {
      let datos;
      try { datos = typeof def.aseprite === 'string' ? opciones.aseprite?.(def.aseprite) : undefined; } catch { datos = undefined; }
      const fr = Array.isArray(datos?.frames) ? datos.frames.filter((f) => f && typeof f.duracion === 'number') : [];
      if (fr.length === 0) {
        avisar(opciones.sinAseprite
          ? `${ref}: aseprite_flip_book: un solo cuadro en el simulador (no lee los datos de aseprite)`
          : `${ref}: sin datos de aseprite para ${JSON.stringify(def.aseprite)}; un solo cuadro`);
        seg.cuadros = [{ms: 1000, u: 0, v: 0}];
      } else seg.cuadros = fr.map((f) => ({ms: Math.max(1, f.duracion), u: f.x, v: f.y, w: f.w, h: f.h}));
    }
    if (seg.cuadros) {
      const total = seg.cuadros.reduce((s, c) => s + c.ms, 0);
      seg.ciclo = total;
      seg.bucle = def.looping !== false;
      seg.dur = seg.bucle ? Infinity : total;
    }
    return seg;
  }

  // Cadena de segmentos de una pista, con tiempos relativos al inicio; detecta el ciclo por `next`.
  function cadena(raiz) {
    const segs = [];
    const idx = new Map();
    let ref = normalizarRef(raiz);
    let inicioCiclo;
    while (ref !== undefined) {
      if (idx.has(ref)) { inicioCiclo = idx.get(ref); break; }
      const s = segmento(ref);
      idx.set(ref, segs.length);
      segs.push({...s, t0: 0});
      ref = s.roto ? undefined : s.next;
    }
    let t = 0;
    for (const s of segs) { s.t0 = t; t += s.dur; }
    let cicloDur;
    if (inicioCiclo !== undefined) {
      cicloDur = t - segs[inicioCiclo].t0;
      if (!(cicloDur > 0) || !Number.isFinite(cicloDur)) {
        if (cicloDur === 0) avisar(`${raiz}: cadena cíclica de duración cero; se detiene tras la primera vuelta`);
        inicioCiclo = undefined;
      }
    }
    return {segs, inicioCiclo, cicloDur, fin: t};
  }

  const pistas = (refs ?? []).filter((r) => {
    if (typeof r === 'string' && r !== '') return true;
    avisar(`anims: referencia no válida ${JSON.stringify(r)}`);
    return false;
  }).map((r) => ({raiz: normalizarRef(r), ...cadena(r)}));

  // Inicio de cada pista: 0, o el primer disparo de su `play_event` (externo o `end_event` de otro segmento).
  const inicios = pistas.map((p) => (p.segs[0]?.playEvent === undefined ? 0 : Infinity));
  const disparos = (nombre) => {
    let m = opciones.eventos?.[nombre] ?? Infinity;
    pistas.forEach((p, i) => {
      if (!Number.isFinite(inicios[i])) return;
      for (const s of p.segs) if (s.endEvent === nombre && Number.isFinite(s.dur)) m = Math.min(m, inicios[i] + s.t0 + s.dur);
    });
    return m;
  };
  for (let vuelta = 0; vuelta < pistas.length + 1; vuelta++) {
    let cambio = false;
    pistas.forEach((p, i) => {
      const ev = p.segs[0]?.playEvent;
      if (ev === undefined) return;
      const t = disparos(ev);
      if (t < inicios[i]) { inicios[i] = t; cambio = true; }
    });
    if (!cambio) break;
  }

  const dimension = (v, eje, caja, ref) => {
    if (typeof v === 'number') return v;
    let d;
    try { d = parsearDimension(v); } catch { avisar(`${ref}: dimensión de animación no soportada: ${JSON.stringify(v)}`); return 0; }
    if (d.especial) { avisar(`${ref}: dimensión de animación no soportada: ${JSON.stringify(v)}`); return 0; }
    if (d.pct !== 0 && !caja) { avisar(`${ref}: porcentaje sin tamaño de caja; se toma 0`); return d.px; }
    return (d.pct / 100) * (caja ? caja[eje] : 0) + d.px;
  };
  const lista = (v, n, ref, campo) => {
    if (Array.isArray(v) && v.length === n) return v;
    if (v !== undefined) avisar(`${ref}: ${campo} debe ser una lista de ${n} valores`);
    return undefined;
  };

  // Valor de un segmento con progreso p en [0,1] (con easing aplicado fuera).
  function aplicarSegmento(seg, lt, p, estado, caja) {
    const {def, ref} = seg;
    const e = seg.easing(p);
    const par = (campo, f) => {
      const a = lista(def.from, 2, ref, 'from');
      const b = lista(def.to, 2, ref, 'to');
      if (!a || !b) return undefined;
      return [0, 1].map((i) => interpolar(f(a[i], i), f(b[i], i), e));
    };
    switch (seg.tipo) {
      case 'alpha': case 'clip': {
        const a = typeof def.from === 'number' ? def.from : undefined;
        const b = typeof def.to === 'number' ? def.to : undefined;
        if (a === undefined || b === undefined) { avisar(`${ref}: from/to deben ser números`); break; }
        estado[seg.tipo === 'alpha' ? 'alpha' : 'clipRatio'] = interpolar(a, b, e);
        break;
      }
      case 'offset': case 'size': {
        const v = par('from', (x, i) => dimension(x, i === 0 ? 'w' : 'h', caja, ref));
        if (v) estado[seg.tipo] = v;
        break;
      }
      case 'uv': {
        const v = par('from', (x) => (typeof x === 'number' ? x : (avisar(`${ref}: uv debe ser numérico`), 0)));
        if (v) estado.uv = v;
        break;
      }
      case 'color': {
        const n = Array.isArray(def.from) ? def.from.length : 3;
        const a = lista(def.from, n === 4 ? 4 : 3, ref, 'from');
        const b = lista(def.to, n === 4 ? 4 : 3, ref, 'to');
        if (a && b) estado.color = a.map((x, i) => interpolar(x, b[i], e));
        break;
      }
      case 'flip_book': case 'aseprite_flip_book': {
        const total = seg.ciclo;
        let t = seg.bucle ? lt % total : Math.min(lt, total - 1e-9);
        let c = seg.cuadros[seg.cuadros.length - 1];
        for (const q of seg.cuadros) { if (t < q.ms) { c = q; break; } t -= q.ms; }
        const {u, v, w, h} = c;
        estado.cuadro = w === undefined ? {u, v} : {u, v, w, h};
        break;
      }
      default: break; // wait
    }
  }

  function muestrearPista(p, inicio, ms, estado, caja) {
    const out = {actual: p.segs[0]?.ref ?? p.raiz, terminado: true};
    if (p.segs.length === 0) return out;
    if (!(ms >= inicio)) return {...out, terminado: false, pendiente: true};
    let t = ms - inicio;
    if (p.inicioCiclo !== undefined) {
      const c0 = p.segs[p.inicioCiclo].t0;
      if (t >= c0) t = c0 + ((t - c0) % p.cicloDur);
    }
    out.terminado = false;
    for (let i = 0; i < p.segs.length; i++) {
      const s = p.segs[i];
      const fin = s.t0 + s.dur;
      const ultimo = i === p.segs.length - 1;
      if (t < fin || (ultimo && p.inicioCiclo === undefined)) {
        const lt = t - s.t0;
        if (ultimo && p.inicioCiclo === undefined && t >= fin && !s.persiste) { out.terminado = true; out.actual = s.ref; return out; }
        const prog = s.dur > 0 && Number.isFinite(s.dur) ? clamp01(lt / s.dur) : (Number.isFinite(s.dur) ? 1 : 0);
        aplicarSegmento(s, Math.max(0, lt), prog, estado, caja);
        out.actual = s.ref;
        out.terminado = ultimo && p.inicioCiclo === undefined && t >= fin;
        return out;
      }
      if (s.persiste) aplicarSegmento(s, s.dur, 1, estado, caja);
    }
    return out;
  }

  return {
    avisos,
    muestrear(ms, caja = opciones.caja) {
      const estado = {};
      let actual;
      let todas = true;
      let primeraActiva;
      pistas.forEach((p, i) => {
        const r = muestrearPista(p, inicios[i], ms, estado, caja);
        if (!r.terminado) todas = false;
        if (!r.pendiente && !r.terminado && primeraActiva === undefined) primeraActiva = r.actual;
        actual = r.actual;
      });
      if (estado.clipRatio !== undefined) estado.clipDireccion = direccion;
      return {...estado, actual: primeraActiva ?? actual ?? '', terminado: todas};
    },
  };
}
