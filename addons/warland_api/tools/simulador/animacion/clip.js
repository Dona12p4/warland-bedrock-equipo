// Clip de animación Bedrock (isomórfico, sin imports de Node): muestreo de huesos, eventos y `anim_time_update`.
// Nada lanza: lo roto o desconocido se ignora o evalúa a 0 con un aviso.
import {compilarMolang, evaluar} from './molang.js';

const CANALES = [['rotation', 'rot'], ['position', 'pos'], ['scale', 'esc']];
const vistos = new WeakMap();
function avisar(avisos, texto) {
  if (!avisos || typeof avisos.aviso !== 'function') return;
  let s = vistos.get(avisos);
  if (!s) { s = new Set(); vistos.set(avisos, s); }
  if (s.has(texto)) return;
  s.add(texto);
  avisos.aviso(texto);
}
const esObjeto = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);

/** Un componente: número fijo o expresión Molang compilada → (ctx) => número. */
function compilarComponente(v, avisos) {
  if (typeof v === 'number') return () => (Number.isFinite(v) ? v : 0);
  if (typeof v === 'string') {
    const e = compilarMolang(v, avisos);
    return (ctx) => { const r = evaluar(e, ctx); return typeof r === 'number' ? r : 0; };
  }
  return () => 0;
}
/** Un vector (array de 3, o un escalar que se replica) → [f, f, f]. */
function compilarVector(v, avisos) {
  if (Array.isArray(v)) return [0, 1, 2].map((i) => compilarComponente(v[i] ?? 0, avisos));
  const f = compilarComponente(v, avisos);
  return [f, f, f];
}
const evalVector = (vec, ctx) => vec.map((f) => f(ctx));

function compilarClave(t, valor, avisos, id) {
  let pre, post, lerp = 'linear', relativoA;
  if (esObjeto(valor)) {
    const base = valor.post ?? valor.pre ?? 0;
    post = compilarVector(base, avisos);
    pre = compilarVector(valor.pre ?? base, avisos);
    if (valor.lerp_mode !== undefined) {
      if (valor.lerp_mode === 'linear' || valor.lerp_mode === 'step' || valor.lerp_mode === 'catmullrom') lerp = valor.lerp_mode;
      else avisar(avisos, `Animación ${id}: lerp_mode '${String(valor.lerp_mode).slice(0, 40)}' no está soportado; supuesto lineal`);
    }
    const rt = valor.relative_to;
    if (typeof rt === 'string') relativoA = rt;
    else if (esObjeto(rt)) relativoA = Object.values(rt).find((x) => typeof x === 'string');
    if (relativoA !== undefined && relativoA !== 'entity') avisar(avisos, `Animación ${id}: relative_to '${relativoA}' no está soportado`);
  } else {
    post = pre = compilarVector(valor, avisos);
  }
  return {t, pre, post, lerp, relativoA};
}

function compilarCanal(def, avisos, id) {
  if (def === undefined || def === null) return null;
  if (!esObjeto(def)) return {claves: [compilarClave(0, def, avisos, id)]};
  const porTiempo = new Map();
  for (const [k, valor] of Object.entries(def)) {
    const t = Number.parseFloat(k);
    if (!Number.isFinite(t)) { avisar(avisos, `Animación ${id}: clave de tiempo '${k}' no válida; ignorada`); continue; }
    porTiempo.set(t, compilarClave(t, valor, avisos, id));
  }
  const claves = [...porTiempo.values()].sort((a, b) => a.t - b.t);
  return claves.length ? {claves} : null;
}

function compilarEventos(def, campo, avisos, id) {
  const salida = [];
  if (!esObjeto(def)) return salida;
  for (const [k, valor] of Object.entries(def)) {
    const t = Number.parseFloat(k);
    if (!Number.isFinite(t)) { avisar(avisos, `Animación ${id}: tiempo '${k}' de ${campo} no válido; ignorado`); continue; }
    salida.push({t, valor});
  }
  return salida.sort((a, b) => a.t - b.t);
}
const lista = (v) => (Array.isArray(v) ? v : [v]);

/** Compila un clip una sola vez. */
export function crearClip(id, def, avisos) {
  const d = esObjeto(def) ? def : {};
  const huesos = new Map();
  for (const [nombre, h] of Object.entries(esObjeto(d.bones) ? d.bones : {})) {
    if (!esObjeto(h)) continue;
    const canales = {};
    for (const [src, dst] of CANALES) { const c = compilarCanal(h[src], avisos, id); if (c) canales[dst] = c; }
    if (Object.keys(canales).length) huesos.set(nombre.toLowerCase(), canales);
  }
  const sonidos = [], particulas = [], timeline = [];
  for (const {t, valor} of compilarEventos(d.sound_effects, 'sound_effects', avisos, id))
    for (const e of lista(valor)) sonidos.push({t, id: e?.effect});
  for (const {t, valor} of compilarEventos(d.particle_effects, 'particle_effects', avisos, id))
    for (const e of lista(valor)) particulas.push({t, id: e?.effect, localizador: e?.locator});
  for (const {t, valor} of compilarEventos(d.timeline, 'timeline', avisos, id))
    timeline.push({t, expresiones: lista(valor).filter((x) => typeof x === 'string')});
  let longitud = Number(d.animation_length);
  const valida = typeof d.animation_length === 'number' && Number.isFinite(longitud) && longitud >= 0;
  if (!valida) {
    if (d.animation_length !== undefined) avisar(avisos, `Animación ${id}: animation_length no válido; se recalcula con la última clave`);
    longitud = 0;
    for (const c of huesos.values()) for (const canal of Object.values(c)) longitud = Math.max(longitud, canal.claves[canal.claves.length - 1].t);
  }
  if (d.loop !== undefined && d.loop !== true && d.loop !== false && d.loop !== 'hold_on_last_frame') avisar(avisos, `Animación ${id}: loop '${String(d.loop).slice(0, 40)}' no válido; supuesto false`);
  const loop = d.loop === true ? true : d.loop === 'hold_on_last_frame' ? 'hold' : false;
  const retraso = (x) => (x === undefined ? () => 0 : compilarComponente(x, avisos));
  return {id, huesos, sonidos, particulas, timeline, longitud_s: longitud, loop, inicio: retraso(d.start_delay), pausaBucle: retraso(d.loop_delay)};
}

function catmull(p0, p1, p2, p3, s) {
  const s2 = s * s, s3 = s2 * s;
  return 0.5 * (2 * p1 + (-p0 + p2) * s + (2 * p0 - 5 * p1 + 4 * p2 - p3) * s2 + (-p0 + 3 * p1 - 3 * p2 + p3) * s3);
}

function muestrearCanal(canal, x, ctx) {
  const k = canal.claves;
  if (x < k[0].t) return evalVector(k[0].pre, ctx);
  let i = k.length - 1;
  while (i > 0 && k[i].t > x) i--;
  if (i === k.length - 1) return evalVector(k[i].post, ctx);
  const a = k[i], b = k[i + 1];
  const va = evalVector(a.post, ctx);
  if (a.lerp === 'step') return va;
  const vb = evalVector(b.pre, ctx);
  const s = (x - a.t) / (b.t - a.t);
  if (a.lerp === 'catmullrom' || b.lerp === 'catmullrom') {
    const v0 = i > 0 ? evalVector(k[i - 1].post, ctx) : va;
    const v3 = i + 2 < k.length ? evalVector(k[i + 2].pre, ctx) : vb;
    return va.map((_, c) => catmull(v0[c], va[c], vb[c], v3[c], s));
  }
  return va.map((p, c) => p + (vb[c] - p) * s);
}

/** Resuelve retardo, bucle y fin. Devuelve el tiempo dentro de la animación. */
function resolverTiempo(clip, tiempo_s, ctx) {
  const L = clip.longitud_s;
  let x = tiempo_s - Math.max(0, clip.inicio(ctx));
  let terminado = false;
  if (!(x > 0)) x = 0;
  if (clip.loop === true) {
    if (L > 0) {
      x %= L + Math.max(0, clip.pausaBucle(ctx));
      if (x > L) x = L;
    } else x = 0;
  } else if (x >= L) {
    x = L;
    terminado = clip.loop === false;
  }
  return {x, terminado};
}

/** Pose del clip en `tiempo_s` (reloj propio del clip, ya con `anim_time` resuelto). */
export function muestrearClip(clip, tiempo_s, ctx) {
  const {x, terminado} = resolverTiempo(clip, Number.isFinite(tiempo_s) ? tiempo_s : 0, ctx);
  const huesos = {};
  for (const [nombre, canales] of clip.huesos) {
    const h = {};
    const rel = {};
    for (const [c, canal] of Object.entries(canales)) {
      h[c] = muestrearCanal(canal, x, ctx);
      const r = canal.claves.find((cl) => cl.relativoA !== undefined)?.relativoA;
      if (r !== undefined) rel[c] = r;
    }
    if (Object.keys(rel).length) h.relativoA = rel;
    huesos[nombre] = h;
  }
  return {huesos, longitud_s: clip.longitud_s, terminado, tiempoLocal_s: x};
}

/** Eventos con instante en `(desde_s, hasta_s]`, repetidos por vuelta si el clip tiene bucle. */
export function eventosEntre(clip, desde_s, hasta_s, ctx) {
  if (!(hasta_s > desde_s)) return [];
  const inicio = Math.max(0, clip.inicio(ctx));
  const L = clip.longitud_s;
  const periodo = clip.loop === true && L > 0 ? L + Math.max(0, clip.pausaBucle(ctx)) : 0;
  const todos = [
    ...clip.sonidos.map((e) => ({tipo: 'sonido', ...e})),
    ...clip.particulas.map((e) => ({tipo: 'particula', ...e})),
    ...clip.timeline.map((e) => ({tipo: 'timeline', ...e})),
  ];
  const disparos = [];
  for (const ev of todos) {
    let n0 = 0, n1 = 0;
    if (periodo > 0) {
      n0 = Math.max(0, Math.floor((desde_s - inicio - ev.t) / periodo));
      const ideal = Math.ceil((hasta_s - inicio - ev.t) / periodo);
      n1 = Math.min(n0 + TOPE_VUELTAS, ideal);
      if (n1 < ideal) avisar(ctx.avisos, `Animación ${clip.id}: más de ${TOPE_VUELTAS} vueltas en un tramo; se recortan los eventos`);
    }
    for (let n = n0; n <= n1; n++) {
      const t_s = inicio + ev.t + n * periodo;
      if ((t_s > desde_s || (desde_s <= 0 && t_s >= desde_s)) && t_s <= hasta_s) disparos.push({ev, t_s});
    }
  }
  disparos.sort((a, b) => a.t_s - b.t_s);
  return disparos.map(({ev, t_s}) => {
    if (ev.tipo === 'timeline') {
      for (const x of ev.expresiones) evaluar(compilarMolang(x, ctx.avisos), ctx);
      return {tipo: 'timeline', t_s, expresiones: [...ev.expresiones]};
    }
    const o = {tipo: ev.tipo, t_s};
    if (ev.id !== undefined) o.id = ev.id;
    if (ev.localizador !== undefined) o.localizador = ev.localizador;
    return o;
  });
}

const TOPE_VUELTAS = 100000;

/** Nuevo tiempo del clip: `anim_time_update` (Molang) o avanzar `dt_s`. Inválido (NaN, infinito, negativo) → 0 con aviso. */
export function tiempoDeClip(def, animTimeUpdate, estado, ctx) {
  const dt = Number.isFinite(estado.dt_s) ? estado.dt_s : 0;
  const actual = Number.isFinite(estado.tiempo_s) ? estado.tiempo_s : 0;
  if (animTimeUpdate === undefined || animTimeUpdate === null || (typeof animTimeUpdate === 'string' && animTimeUpdate.trim() === '')) return actual + dt;
  if (typeof animTimeUpdate === 'number') animTimeUpdate = String(animTimeUpdate);
  if (typeof animTimeUpdate !== 'string') {
    avisar(ctx.avisos, 'anim_time_update de un tipo no soportado; el reloj avanza con dt');
    return actual + dt;
  }
  const propio = {...ctx, consulta: (n, a) => (n === 'anim_time' ? actual : n === 'delta_time' ? dt : ctx.consulta(n, a))};
  const r = evaluar(compilarMolang(animTimeUpdate, ctx.avisos), propio);
  if (typeof r !== 'number' || !Number.isFinite(r) || r < 0) {
    avisar(ctx.avisos, `anim_time_update '${animTimeUpdate.slice(0, 80)}' dio un valor no válido; supuesto 0`);
    return 0;
  }
  return r;
}
