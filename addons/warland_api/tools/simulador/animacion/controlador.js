// Controlador de animación Bedrock (isomórfico, sin imports de Node): máquina de estados con fundido lineal.
// Nada lanza: lo roto o desconocido se ignora con un aviso. Semántica de mezcla en DIFERENCIAS.md.
import {compilarMolang, evaluar} from './molang.js';

const MAX_TRANSICIONES = 8;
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
const lista = (v) => (v === undefined || v === null ? [] : Array.isArray(v) ? v : [v]);
const numero = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const sinPrefijo = (n) => n.replace(/^(variable|v)\./i, '').toLowerCase();

/** Interpolación lineal por tramos de un mapa ordenado [[x, y]...], plana fuera de los extremos. */
function curva(puntos, x) {
  if (x <= puntos[0][0]) return puntos[0][1];
  for (let i = 1; i < puntos.length; i++) {
    const [x1, y1] = puntos[i];
    if (x <= x1) {
      const [x0, y0] = puntos[i - 1];
      return x1 === x0 ? y1 : y0 + (y1 - y0) * ((x - x0) / (x1 - x0));
    }
  }
  return puntos[puntos.length - 1][1];
}
function puntosDe(mapa, avisos, ctxTexto) {
  const p = [];
  for (const [k, v] of Object.entries(esObjeto(mapa) ? mapa : {})) {
    const x = Number.parseFloat(k);
    if (!Number.isFinite(x) || typeof v !== 'number' || !Number.isFinite(v)) { avisar(avisos, `${ctxTexto}: punto '${k}' no válido; ignorado`); continue; }
    p.push([x, v]);
  }
  return p.sort((a, b) => a[0] - b[0]);
}
const expr = (texto, avisos) => compilarMolang(typeof texto === 'number' ? String(texto) : texto, avisos);

function compilarEstado(id, nombre, def, avisos) {
  const d = esObjeto(def) ? def : {};
  const donde = `controlador ${id}, estado ${nombre}`;
  const animaciones = [];
  for (const a of lista(d.animations)) {
    if (typeof a === 'string') animaciones.push({nombre: a, peso: null});
    else if (esObjeto(a)) for (const [n, e] of Object.entries(a)) animaciones.push({nombre: n, peso: typeof e === 'string' || typeof e === 'number' ? expr(e, avisos) : null});
  }
  const transiciones = [];
  for (const t of lista(d.transitions)) {
    if (!esObjeto(t)) continue;
    for (const [destino, e] of Object.entries(t)) {
      if (typeof e === 'string' || typeof e === 'number') transiciones.push({destino, cond: expr(e, avisos)});
    }
  }
  let fundido = null;
  const bt = d.blend_transition;
  if (typeof bt === 'number' && Number.isFinite(bt) && bt > 0) fundido = {duracion: bt, puntos: [[0, 1], [bt, 0]]};
  else if (esObjeto(bt)) {
    const p = puntosDe(bt, avisos, donde + ', blend_transition');
    const dur = p.length ? p[p.length - 1][0] : 0;
    if (p.length && dur > 0) fundido = {duracion: dur, puntos: p};
    if (fundido && p[p.length - 1][1] !== 0) avisar(avisos, `${donde}: blend_transition termina con peso ${p[p.length - 1][1]} (no 0); el estado anterior se corta de golpe al acabar el fundido`);
  } else if (bt !== undefined && bt !== 0) avisar(avisos, `${donde}: blend_transition no válido; sin fundido`);
  if (d.blend_via_shortest_path) avisar(avisos, `${donde}: blend_via_shortest_path no soportado; el fundido interpola por el camino lineal`);
  const efectos = [];
  for (const [campo, tipo] of [['sound_effects', 'sonido'], ['particle_effects', 'particula']]) {
    for (const e of lista(d[campo])) {
      if (!esObjeto(e) || typeof e.effect !== 'string') { avisar(avisos, `${donde}: ${campo} sin 'effect'; ignorado`); continue; }
      const ef = {tipo, id: e.effect};
      if (tipo === 'particula' && typeof e.locator === 'string') ef.localizador = e.locator;
      efectos.push(ef);
    }
  }
  const variables = [];
  for (const [vn, vd] of Object.entries(esObjeto(d.variables) ? d.variables : {})) {
    if (!esObjeto(vd) || vd.input === undefined) continue;
    const curvaRemap = esObjeto(vd.remap_curve) ? puntosDe(vd.remap_curve, avisos, `${donde}, variable ${vn}`) : [];
    variables.push({nombre: sinPrefijo(vn), input: expr(vd.input, avisos), curva: curvaRemap.length ? curvaRemap : null});
  }
  return {nombre, animaciones, transiciones, fundido, variables, efectos, onEntry: lista(d.on_entry).filter((x) => typeof x === 'string').map((x) => expr(x, avisos)), onExit: lista(d.on_exit).filter((x) => typeof x === 'string').map((x) => expr(x, avisos))};
}

/** Compila un controlador una sola vez. */
export function crearControlador(id, def, avisos) {
  const d = esObjeto(def) ? def : {};
  const estados = new Map();
  for (const [n, e] of Object.entries(esObjeto(d.states) ? d.states : {})) estados.set(n, compilarEstado(id, n, e, avisos));
  let inicial = typeof d.initial_state === 'string' ? d.initial_state : 'default';
  if (!estados.has(inicial)) {
    const primero = estados.keys().next().value;
    avisar(avisos, `controlador ${id}: estado inicial '${inicial}' no existe${primero !== undefined ? `; supuesto '${primero}'` : ''}`);
    inicial = primero;
  }
  return {id, estados, inicial, avisos, actual: null, tiempoEnEstado_s: 0, total_s: 0, previo: null, iniciado: false};
}

export function reiniciarControlador(c) {
  c.actual = null; c.tiempoEnEstado_s = 0; c.total_s = 0; c.previo = null; c.iniciado = false; c.pendiente = null;
}

const ESTADO_TEMPORAL = '__playAnimation';

/**
 * `playAnimation` con controlador: en el siguiente avance el controlador pasa a un estado temporal con esa animación
 * (con las transiciones, eventos y fundido normales) y, al terminar el clip, a `nextState` (por defecto `default`; si no existe,
 * aviso y el estado inicial). Una nueva llamada reemplaza al estado temporal.
 */
export function reproducirTemporal(c, animacion, nextState) {
  c.pendiente = {animacion, nextState};
}

const verdadero = (r) => (typeof r === 'string' ? r !== '' : typeof r === 'number' && Number.isFinite(r) && r !== 0);
const lee = (x) => (typeof x === 'function' ? x() : x);

/** Avanza `dt_s` y resuelve transiciones. Ver el contrato en el plan (Task 7). */
export function avanzarControlador(c, dt_s, ctx, supuestos) {
  const dt = Number.isFinite(dt_s) && dt_s > 0 ? dt_s : 0;
  const reinicia = supuestos?.reinicio_anim_time_en_estado !== false;
  const eventos = [];
  const todas = lee(ctx.todasAnimacionesTerminadas) ? 1 : 0;
  const alguna = lee(ctx.algunaAnimacionTerminada) ? 1 : 0;
  // Contexto propio: anim_time del estado y las consultas que resuelve el controlador.
  const propio = {...ctx, consulta: (n, a) => {
    if (n === 'anim_time') return reinicia ? c.tiempoEnEstado_s : c.total_s;
    if (n === 'all_animations_finished' && ctx.todasAnimacionesTerminadas !== undefined) return todas;
    if (n === 'any_animation_finished' && ctx.algunaAnimacionTerminada !== undefined) return alguna;
    return ctx.consulta(n, a);
  }};
  const correr = (lista_) => { for (const e of lista_) evaluar(e, propio); };
  const entrar = (est) => {
    for (const ef of est.efectos) eventos.push({...ef, estado: est.nombre, t_s: c.total_s});
    correr(est.onEntry);
  };

  if (c.estados.size === 0) {
    avisar(c.avisos, `controlador ${c.id}: sin estados`);
    return {estado: '', tiempoEnEstado_s: 0, animaciones: [], variables: {}, eventos, todasTerminadas: !!todas};
  }
  if (!c.iniciado) {
    c.iniciado = true; c.actual = c.inicial; c.tiempoEnEstado_s = 0;
    eventos.push({tipo: 'entrada', estado: c.actual, t_s: c.total_s});
    entrar(c.estados.get(c.actual));
  }
  if (c.pendiente) {
    const {animacion, nextState} = c.pendiente;
    c.pendiente = null;
    let destino = nextState === undefined ? 'default' : nextState;
    if (!c.estados.has(destino)) {
      const alterno = c.estados.has('default') ? 'default' : c.inicial;
      avisar(c.avisos, `controlador ${c.id}: playAnimation con nextState '${String(destino).slice(0, 60)}' que no existe; se usa '${alterno}'`);
      destino = alterno;
    }
    const base = c.estados.get(c.actual);
    c.estados.set(ESTADO_TEMPORAL, {nombre: ESTADO_TEMPORAL, animaciones: [{nombre: animacion, peso: null}], transiciones: [], fundido: null, variables: [], efectos: [], onEntry: [], onExit: [], temporal: {destino}});
    c.temporalVisto = 0;
    eventos.push({tipo: 'salida', estado: base.nombre, t_s: c.total_s});
    correr(base.onExit);
    c.previo = base.fundido && base.nombre !== ESTADO_TEMPORAL ? {estado: base, tiempo_s: c.tiempoEnEstado_s, desdeFundido_s: 0, fundido: base.fundido} : null;
    c.actual = ESTADO_TEMPORAL; c.tiempoEnEstado_s = 0;
    eventos.push({tipo: 'transicion', estado: ESTADO_TEMPORAL, desde: base.nombre, t_s: c.total_s});
    eventos.push({tipo: 'entrada', estado: ESTADO_TEMPORAL, desde: base.nombre, t_s: c.total_s});
  }
  c.tiempoEnEstado_s += dt; c.total_s += dt;
  if (c.previo) {
    c.previo.tiempo_s += dt; c.previo.desdeFundido_s += dt;
    if (c.previo.desdeFundido_s >= c.previo.fundido.duracion) c.previo = null;
  }

  let n = 0;
  for (;;) {
    const est = c.estados.get(c.actual);
    let destino = null;
    // El estado temporal de playAnimation acaba cuando su clip terminó (un fotograma después: la consulta usa el muestreo anterior).
    if (est.temporal && c.temporalVisto >= 1 && todas) destino = est.temporal.destino;
    for (const t of est.transiciones) {
      if (destino !== null) break;
      if (!c.estados.has(t.destino)) { avisar(c.avisos, `controlador ${c.id}: la transición de '${est.nombre}' a '${t.destino}' apunta a un estado que no existe; ignorada`); continue; }
      if (t.destino === c.actual) continue;
      if (verdadero(evaluar(t.cond, propio))) { destino = t.destino; break; }
    }
    if (destino === null) break;
    if (n >= MAX_TRANSICIONES) { avisar(c.avisos, `controlador ${c.id}: ciclo de transiciones inmediatas`); break; }
    n++;
    eventos.push({tipo: 'salida', estado: est.nombre, t_s: c.total_s});
    correr(est.onExit);
    c.previo = est.fundido ? {estado: est, tiempo_s: c.tiempoEnEstado_s, desdeFundido_s: 0, fundido: est.fundido} : null;
    c.actual = destino; c.tiempoEnEstado_s = 0;
    eventos.push({tipo: 'transicion', estado: destino, desde: est.nombre, t_s: c.total_s});
    eventos.push({tipo: 'entrada', estado: destino, desde: est.nombre, t_s: c.total_s});
    entrar(c.estados.get(destino));
  }

  const est = c.estados.get(c.actual);
  if (est.temporal) c.temporalVisto++;
  const variables = {};
  for (const v of est.variables) {
    const r = evaluar(v.input, propio);
    const x = typeof r === 'number' ? (v.curva ? curva(v.curva, r) : r) : 0;
    variables[v.nombre] = x;
    ctx.v.set(v.nombre, x);
  }
  // Peso del fundido: la salida pesa lo que da el mapa y la entrada su complemento.
  const salida = c.previo ? Math.min(1, Math.max(0, curva(c.previo.fundido.puntos, c.previo.desdeFundido_s))) : 0;
  const animaciones = [];
  const agregar = (e, tiempo, factor) => {
    const saved = c.tiempoEnEstado_s;
    c.tiempoEnEstado_s = tiempo;
    let peso = 1;
    if (e.peso) { const r = evaluar(e.peso, propio); peso = Math.max(0, numero(r)); }
    c.tiempoEnEstado_s = saved;
    const tiempo_s = reinicia ? tiempo : c.total_s;
    const previa = animaciones.find((a) => a.nombre === e.nombre);
    if (previa) { previa.peso += peso * factor; previa.tiempo_s = tiempo_s; } else animaciones.push({nombre: e.nombre, peso: peso * factor, tiempo_s});
  };
  if (c.previo) for (const e of c.previo.estado.animaciones) agregar(e, c.previo.tiempo_s, salida);
  for (const e of est.animaciones) agregar(e, c.tiempoEnEstado_s, c.previo ? 1 - salida : 1);
  return {estado: est.nombre, tiempoEnEstado_s: c.tiempoEnEstado_s, animaciones, variables, eventos, todasTerminadas: !!todas};
}
