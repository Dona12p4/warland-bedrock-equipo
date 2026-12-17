// Partículas (isomórfico, sin imports de Node): definiciones Bedrock, Molang de partícula, emisores en forma cerrada y sistema de cuadros.
// Cada partícula sale solo de la semilla, del instante `t` y de la definición: sin estado entre fotogramas.
import {compilarMolang, evaluar, crearAleatorio} from '../animacion/molang.js';

export const TOPE_EMISOR = 200;
export const TOPE_FOTOGRAMA = 2000;
export const VIDA_MAX_S = 60;

const RAD = Math.PI / 180;
const MATERIALES = ['particles_alpha', 'particles_blend', 'particles_add'];
const ORIENTACIONES = ['lookat_xyz', 'lookat_y', 'rotate_xyz'];
const SOPORTADOS = new Set([
  'emitter_rate_instant', 'emitter_rate_steady', 'emitter_lifetime_once', 'emitter_shape_point', 'emitter_shape_box',
  'emitter_shape_sphere', 'emitter_shape_disc', 'particle_initial_speed', 'particle_initial_spin', 'particle_lifetime_expression',
  'particle_motion_dynamic', 'particle_motion_parametric', 'particle_appearance_billboard', 'particle_appearance_tinting',
]);
const IGNORADOS = /^(particle_appearance_lighting|emitter_local_space|particle_expire_if_.*)$/;

const mezcla = (a, b) => { const h = Math.imul(a ^ Math.imul(b, 0x9E3779B1), 0x85EBCA6B); return (h ^ (h >>> 15)) >>> 0; };
const esObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const lee = (o, k) => (o instanceof Map ? o.get(k) : o?.[k]);
const acotar = (x, lo, hi) => Math.min(Math.max(x, lo), hi);

/** Adaptador de avisos por efecto: antepone `partícula <id>:` y deduplica. */
function adaptador(avisos, id) {
  const visto = new Set(); const vistoS = new Set();
  return {
    aviso(t) { if (visto.has(t)) return; visto.add(t); avisos?.aviso?.(`partícula ${id}: ${t}`); },
    supuesto(t) { if (vistoS.has(t)) return; vistoS.add(t); avisos?.supuesto?.(`partícula ${id}: ${t}`); },
  };
}

// ---- lectura de la definición ----
function leerColor(c) {
  if (typeof c === 'string') {
    const m = /^#?([0-9a-f]{6}|[0-9a-f]{8})$/i.exec(c.trim());
    if (!m) return null;
    const h = m[1]; const n = (i) => parseInt(h.slice(i, i + 2), 16) / 255;
    return h.length === 8 ? [n(2), n(4), n(6), n(0)] : [n(0), n(2), n(4), 1];
  }
  if (Array.isArray(c) && c.length >= 3 && c.every((x) => typeof x === 'number')) return [c[0], c[1], c[2], c[3] ?? 1];
  return null;
}

function leer(json, id, av) {
  const ef = esObj(json?.particle_effect) ? json.particle_effect : json;
  if (typeof ef?.description?.identifier !== 'string' || !esObj(ef.components)) { av.aviso('definición no válida'); return null; }
  if (ef.curves !== undefined) av.aviso('campo curves no soportado');
  if (ef.events !== undefined) av.aviso('campo events no soportado');
  // Un valor numérico queda como número; un texto, como expresión compilada una sola vez.
  const cmp = (v, d = 0) => {
    if (v === undefined || v === null) return d;
    if (typeof v === 'number') return Number.isFinite(v) ? v : d;
    if (typeof v === 'string') return compilarMolang(v, av);
    if (typeof v === 'boolean') return v ? 1 : 0;
    av.aviso('valor no válido'); return d;
  };
  const cmpN = (v, n, d = 0) => (Array.isArray(v) ? Array.from({length: n}, (_, i) => cmp(v[i], d)) : Array.from({length: n}, () => cmp(v, d)));

  const c = {};
  for (const [k, v] of Object.entries(ef.components)) {
    if (v === undefined) continue;
    const n = k.replace(/^minecraft:/, '');
    if (IGNORADOS.test(n)) continue;
    if (SOPORTADOS.has(n)) c[n] = v ?? {};
    else av.aviso(`campo ${n} no soportado`);
  }
  const otro = (n) => { const k = Object.keys(ef.components).find((x) => x.replace(/^minecraft:/, '') === n); return k ? ef.components[k] : undefined; };
  const bp = ef.description.basic_render_parameters ?? {};
  let material = bp.material ?? 'particles_alpha';
  if (!MATERIALES.includes(material)) { av.aviso(`campo description.basic_render_parameters.material=${material} no soportado`); material = 'particles_alpha'; }

  const vidaEm = c.emitter_lifetime_once ?? otro('emitter_lifetime_looping') ?? otro('emitter_lifetime_manual') ?? otro('emitter_lifetime_expression') ?? {};
  let emisor;
  if (c.emitter_rate_steady) emisor = {ritmo: 'steady', tasa: cmp(c.emitter_rate_steady.spawn_rate, 1), max: cmp(c.emitter_rate_steady.max_particles, 50)};
  else if (c.emitter_rate_instant) emisor = {ritmo: 'instant', n: cmp(c.emitter_rate_instant.num_particles, 10)};
  else { av.aviso('sin emitter_rate'); emisor = {ritmo: 'ninguno'}; }
  emisor.activo = cmp(esObj(vidaEm) ? vidaEm.active_time : undefined, 10);

  const tipoForma = ['point', 'box', 'sphere', 'disc'].find((t) => c[`emitter_shape_${t}`]) ?? 'point';
  const sf = c[`emitter_shape_${tipoForma}`] ?? {};
  const dirRaw = sf.direction ?? 'outwards';
  const forma = {
    tipo: tipoForma, offset: cmpN(sf.offset, 3), superficie: sf.surface_only === true,
    mitades: cmpN(sf.half_dimensions, 3), radio: cmp(sf.radius, 1),
    normal: Array.isArray(sf.plane_normal) ? cmpN(sf.plane_normal, 3) : (['x', 'y', 'z'].includes(sf.plane_normal) ? sf.plane_normal : 'y'),
    dir: Array.isArray(dirRaw) ? cmpN(dirRaw, 3) : (dirRaw === 'inwards' ? 'inwards' : 'outwards'),
  };
  const vel = c.particle_initial_speed;
  const dyn = c.particle_motion_dynamic; const par = c.particle_motion_parametric;
  if (dyn && dyn.rotation_drag_coefficient !== undefined && Number(dyn.rotation_drag_coefficient) !== 0) av.aviso('campo particle_motion_dynamic.rotation_drag_coefficient no soportado');
  const bb = c.particle_appearance_billboard ?? {};
  let orientacion = bb.facing_camera_mode ?? 'lookat_xyz';
  if (!ORIENTACIONES.includes(orientacion)) { av.aviso(`campo particle_appearance_billboard.facing_camera_mode=${orientacion} no soportado`); orientacion = 'lookat_xyz'; }
  const uvd = esObj(bb.uv) ? bb.uv : {};
  const fb = esObj(uvd.flipbook) ? uvd.flipbook : null;

  let tinte = null; const ti = c.particle_appearance_tinting?.color;
  if (ti !== undefined) {
    if (esObj(ti)) {
      const g = ti.gradient;
      const crudo = Array.isArray(g) ? g.map((x, i) => [g.length > 1 ? i / (g.length - 1) : 0, x]) : (esObj(g) ? Object.entries(g).map(([k, x]) => [Number(k), x]) : []);
      const paradas = crudo.map(([k, x]) => [k, leerColor(x)]).filter(([k, x]) => Number.isFinite(k) && x).sort((a, b) => a[0] - b[0]);
      if (paradas.length) tinte = {interpolante: cmp(ti.interpolant), paradas};
      else av.aviso('campo particle_appearance_tinting.color.gradient no válido');
    } else if (typeof ti === 'string') { const k = leerColor(ti); if (k) tinte = {fijo: k}; else av.aviso('campo particle_appearance_tinting.color no válido'); }
    else if (Array.isArray(ti)) tinte = {rgba: cmpN(ti, 4, 1)};
  }

  return {
    id, identifier: ef.description.identifier, material, textura: typeof bp.texture === 'string' ? bp.texture : null,
    emisor, forma, orientacion,
    velocidad: vel ? (Array.isArray(vel.speed ?? vel) ? cmpN(vel.speed ?? vel, 3) : cmp(vel.speed ?? vel)) : 0,
    vida: cmp(c.particle_lifetime_expression?.max_lifetime, 0),
    spin: {rot: cmp(c.particle_initial_spin?.rotation), tasa: cmp(c.particle_initial_spin?.rotation_rate)},
    dinamico: dyn ? {a: cmpN(dyn.linear_acceleration, 3), k: cmp(dyn.linear_drag_coefficient), ra: cmp(dyn.rotation_acceleration)} : null,
    parametrico: par ? {pos: cmpN(par.relative_position, 3), rot: par.rotation === undefined ? null : cmp(par.rotation)} : null,
    tamano: cmpN(bb.size, 2),
    tw: cmp(uvd.texture_width, 1), th: cmp(uvd.texture_height, 1),
    uv: cmpN(uvd.uv, 2), uvTam: cmpN(uvd.uv_size ?? [1, 1], 2, 1),
    flip: fb ? {
      base: cmpN(fb.base_UV, 2), tam: cmpN(fb.size_UV, 2), paso: cmpN(fb.step_UV, 2), fps: cmp(fb.frames_per_second),
      max: cmp(fb.max_frame, 1), estirar: fb.stretch_to_lifetime === true, bucle: fb.loop === true,
    } : null,
    tinte,
  };
}

/** Lee un `particle_effect` (o el archivo entero). Nada lanza: lo roto da `null` y un aviso. */
export function leerParticula(json, {id, avisos} = {}) {
  const av = adaptador(avisos, id);
  try { return leer(json, id, av); } catch (e) { av.aviso('definición no válida'); return null; }
}

// ---- emisores ----
export function crearEmisores({eventos, semilla}) {
  return (eventos ?? []).map((e, i) => ({indice: i, t_s: e.t_s, id: e.id, localizador: e.localizador, ubicacion: e.ubicacion, semilla: mezcla(semilla, i + 1)}));
}

function ev(e, ctx, ranura) {
  if (typeof e === 'number') return e;
  ctx.aleatorio = crearAleatorio(mezcla(ctx.semillaP, ranura));
  const r = evaluar(e, ctx);
  return typeof r === 'number' ? r : 0;
}
const ev3 = (arr, ctx, ranura) => arr.map((e, k) => ev(e, ctx, ranura * 8 + k));
const unitario = (v) => { const n = Math.hypot(...v); return n > 1e-9 ? v.map((x) => x / n) : [0, 0, 0]; };

function crearCtx(av, semillaP, semillaE, activo) {
  const mapa = new Map();
  const rE = crearAleatorio(semillaE);
  for (let k = 1; k <= 4; k++) mapa.set(`emitter_random_${k}`, rE());
  mapa.set('emitter_lifetime', activo);
  return {
    v: {get: (k) => { if (mapa.has(k)) return mapa.get(k); av.aviso(`variable ${k} no definida; se evalúa a 0`); return 0; }, set: (k, x) => mapa.set(k, x)},
    t: new Map(), avisos: av, aleatorio: () => 0, semillaP, mapa,
  };
}

function muestraForma(f, ctx, u) {
  if (f.tipo === 'box') {
    const h = ev3(f.mitades, ctx, 10);
    if (!f.superficie) return h.map((x, j) => (2 * u[j] - 1) * x);
    const eje = Math.min(2, Math.floor(u[0] * 3)); const libres = [0, 1, 2].filter((j) => j !== eje);
    const p = [0, 0, 0];
    p[eje] = (u[0] * 3 - eje < 0.5 ? -1 : 1) * h[eje];
    libres.forEach((j, n) => { p[j] = (2 * u[n + 1] - 1) * h[j]; });
    return p;
  }
  if (f.tipo === 'sphere') {
    const r = ev(f.radio, ctx, 11); const z = 2 * u[0] - 1; const s = Math.sqrt(1 - z * z); const fi = 2 * Math.PI * u[1];
    const rr = f.superficie ? r : r * Math.cbrt(u[2]);
    return [rr * s * Math.cos(fi), rr * z, rr * s * Math.sin(fi)];
  }
  if (f.tipo === 'disc') {
    const r = ev(f.radio, ctx, 11); const a = 2 * Math.PI * u[0]; const rr = f.superficie ? r : r * Math.sqrt(u[1]);
    let n = f.normal;
    if (Array.isArray(n)) n = unitario(ev3(n, ctx, 13)); else n = {x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1]}[n];
    if (Math.hypot(...n) === 0) return [0, 0, 0];
    const h = Math.abs(n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
    const cruz = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
    const e1 = unitario(cruz(n, h)); const e2 = cruz(n, e1);
    return e1.map((x, j) => rr * (Math.cos(a) * x + Math.sin(a) * e2[j]));
  }
  return [0, 0, 0];
}

const PRESUPUESTO_NACIMIENTOS = 20 * TOPE_EMISOR; // nacimientos que se recorren por emisor para saber cuáles se aceptaron

/** Vida de la partícula `i` (solo su expresión, con el mismo contexto que `particulaEn`). */
function vidaDe(def, em, ent, i, nacE, av) {
  const semillaP = mezcla(em.semilla, i + 1);
  const r = crearAleatorio(semillaP);
  const ctx = crearCtx(av, em.semilla, em.semilla, ent.activo);
  ctx.semillaP = semillaP;
  for (let k = 1; k <= 4; k++) ctx.mapa.set(`particle_random_${k}`, r());
  ctx.mapa.set('particle_age', 0); ctx.mapa.set('emitter_age', nacE); ctx.mapa.set('particle_lifetime', 0);
  return ev(def.vida, ctx, 1);
}

/** Estado de la partícula `i` en la edad `edad`, o null si no vive. Los valores salen en bloques con ejes de Bedrock. */
function particulaEn(def, em, ent, i, nacE, edad, edadE, av) {
  const semillaP = mezcla(em.semilla, i + 1);
  const r = crearAleatorio(semillaP);
  const ctx = crearCtx(av, em.semilla, em.semilla, ent.activo);
  ctx.semillaP = semillaP;
  for (let k = 1; k <= 4; k++) ctx.mapa.set(`particle_random_${k}`, r());
  const sh = [r(), r(), r()]; const dr = [r(), r(), r()];
  ctx.mapa.set('particle_age', 0); ctx.mapa.set('emitter_age', nacE); ctx.mapa.set('particle_lifetime', 0);
  const vida = ev(def.vida, ctx, 1);
  if (!(vida > 0 && vida <= VIDA_MAX_S) || !(edad >= 0 && edad < vida)) return null;
  ctx.mapa.set('particle_lifetime', vida);

  const p = muestraForma(def.forma, ctx, sh);
  const off = ev3(def.forma.offset, ctx, 9);
  const x0 = p.map((x, j) => x + off[j]);
  let v0;
  if (Array.isArray(def.velocidad)) v0 = ev3(def.velocidad, ctx, 2);
  else {
    let d;
    if (Array.isArray(def.forma.dir)) d = unitario(ev3(def.forma.dir, ctx, 12));
    else {
      d = unitario(p);
      if (Math.hypot(...p) <= 1e-9) { const z = 2 * dr[0] - 1; const s = Math.sqrt(1 - z * z); const fi = 2 * Math.PI * dr[1]; d = [s * Math.cos(fi), z, s * Math.sin(fi)]; }
      if (def.forma.dir === 'inwards') d = d.map((x) => -x);
    }
    const s = ev(def.velocidad, ctx, 2);
    v0 = d.map((x) => x * s);
  }
  const rot0 = ev(def.spin.rot, ctx, 3); const tasa = ev(def.spin.tasa, ctx, 4);
  let a = [0, 0, 0]; let k = 0; let ra = 0;
  if (def.dinamico && !def.parametrico) {
    a = ev3(def.dinamico.a, ctx, 5); k = ev(def.dinamico.k, ctx, 6); ra = ev(def.dinamico.ra, ctx, 7);
    if (def.dinamico.a.some((e) => typeof e !== 'number')) {
      ctx.mapa.set('particle_age', 1);
      const a1 = ev3(def.dinamico.a, ctx, 5);
      if (a1.some((x, j) => x !== a[j])) av.aviso('linear_acceleration depende de la edad; se evalúa en edad 0');
      ctx.mapa.set('particle_age', 0);
    }
  }
  // fase del instante t
  ctx.mapa.set('particle_age', edad); ctx.mapa.set('emitter_age', edadE);
  let pos; let giro = rot0 + tasa * edad + 0.5 * ra * edad * edad;
  if (def.parametrico) {
    const rel = ev3(def.parametrico.pos, ctx, 14);
    pos = x0.map((x, j) => x + rel[j]);
    if (def.parametrico.rot !== null) giro = ev(def.parametrico.rot, ctx, 15);
  } else if (!def.dinamico) {
    pos = x0; // sin motion_dynamic ni motion_parametric la partícula queda en su punto de nacimiento (Bedrock)
  } else {
    pos = x0.map((x, j) => (k > 1e-9
      ? x + a[j] * edad / k + (v0[j] - a[j] / k) * (1 - Math.exp(-k * edad)) / k
      : x + v0[j] * edad + 0.5 * a[j] * edad * edad));
  }
  const tam = ev3(def.tamano, ctx, 16);

  const dim = (e, n, campo) => { const x = ev(e, ctx, n); if (x > 0 && Number.isFinite(x)) return x; av.aviso(`campo particle_appearance_billboard.uv.${campo} no válido; se usa 1`); return 1; };
  const tw = dim(def.tw, 17, 'texture_width'); const th = dim(def.th, 18, 'texture_height');
  let u0; let v0u; let su; let sv;
  if (def.flip) {
    const f = def.flip; const max = Math.max(1, Math.floor(ev(f.max, ctx, 19)));
    let fr = Math.floor((f.estirar ? edad / vida * max : edad * ev(f.fps, ctx, 20)) + 1e-9);
    fr = f.bucle ? ((fr % max) + max) % max : acotar(fr, 0, max - 1);
    const b = ev3(f.base, ctx, 21); const s = ev3(f.paso, ctx, 22); const z = ev3(f.tam, ctx, 23);
    [u0, v0u, su, sv] = [b[0] + fr * s[0], b[1] + fr * s[1], z[0], z[1]];
  } else {
    const b = ev3(def.uv, ctx, 21); const z = ev3(def.uvTam, ctx, 23);
    [u0, v0u, su, sv] = [b[0], b[1], z[0], z[1]];
  }
  const uv = [u0 / tw, v0u / th, (u0 + su) / tw, (v0u + sv) / th];

  let color = [1, 1, 1, 1];
  const ti = def.tinte;
  if (ti?.fijo) color = ti.fijo;
  else if (ti?.rgba) color = ev3(ti.rgba, ctx, 24);
  else if (ti) {
    const x = ev(ti.interpolante, ctx, 24); const ps = ti.paradas;
    if (x <= ps[0][0]) color = ps[0][1];
    else if (x >= ps[ps.length - 1][0]) color = ps[ps.length - 1][1];
    else {
      let n = 1; while (ps[n][0] < x) n++;
      const [k0, c0] = ps[n - 1]; const [k1, c1] = ps[n]; const q = k1 > k0 ? (x - k0) / (k1 - k0) : 0;
      color = c0.map((y, j) => y + (c1[j] - y) * q);
    }
  }
  return {pos, mitad: [tam[0] * 16, tam[1] * 16], giro, color: color.map((x) => acotar(x, 0, 1)), uv};
}

function cuadrosDeEmisor(em, def, t, av, anclaDe, avisoTope) {
  const edadE = t - em.t_s;
  if (!(edadE >= 0)) return [];
  const ctx = crearCtx(av, em.semilla, em.semilla, 0);
  ctx.semillaP = mezcla(em.semilla, 0);
  ctx.mapa.set('particle_age', 0); ctx.mapa.set('emitter_age', 0); ctx.mapa.set('particle_lifetime', 0);
  const e = def.emisor;
  if (e.ritmo === 'ninguno') return [];
  const activo = Math.max(0, ev(e.activo, ctx, 30)); ctx.mapa.set('emitter_lifetime', activo);
  const ent = {activo};
  let N; let k; let max = Infinity; let tasa = 1; const nacE = (i) => (e.ritmo === 'steady' ? i / tasa : 0);
  if (e.ritmo === 'steady') {
    tasa = ev(e.tasa, ctx, 31); max = Math.floor(ev(e.max, ctx, 32));
    N = Number.isFinite(tasa) && tasa > 0 ? Math.min(Math.ceil(activo * tasa), 1e9 - 1) : 0;
    k = Math.min(N - 1, Math.floor(edadE * tasa));
    while (k + 1 < N && (k + 1) / tasa <= edadE) k++;
    while (k >= 0 && k / tasa > edadE) k--;
  } else {
    N = Math.min(Math.max(0, Math.floor(ev(e.n, ctx, 31))), 1e9 - 1); k = N - 1;
  }
  const cap = Math.min(TOPE_EMISOR, Math.max(0, max));
  const vivos = [];
  if (max <= TOPE_EMISOR) {
    // Como Bedrock: con el emisor lleno no nacen más hasta que mueran; se conservan las más antiguas. Se recorren los nacimientos en orden.
    const j0 = Math.max(0, k - PRESUPUESTO_NACIMIENTOS);
    const aceptadas = [];
    for (let j = j0; j <= k && max > 0; j++) {
      const ne = nacE(j);
      const vive = aceptadas.filter((x) => x.muerte > ne);
      aceptadas.length = 0; aceptadas.push(...vive);
      if (aceptadas.length >= max) continue;
      const vida = vidaDe(def, em, ent, j, ne, av);
      if (vida > 0 && vida <= VIDA_MAX_S) aceptadas.push({j, ne, muerte: ne + vida});
    }
    for (const {j, ne} of aceptadas) {
      const p = particulaEn(def, em, ent, j, ne, edadE - ne, edadE, av);
      if (p) vivos.push({p, i: j});
    }
    if (j0 > 0) avisoTope();
    else if (k >= max && max > 0) av.supuesto('max_particles se toma como partículas vivas a la vez; con el emisor lleno no nacen más hasta que mueran (se conservan las más antiguas)');
    vivos.reverse(); // el resto del código espera de la más reciente a la más antigua
  } else {
    let j = k; let it = 0;
    for (; j >= 0 && it < 4 * TOPE_EMISOR && vivos.length < cap; j--, it++) {
      const ne = nacE(j);
      const p = particulaEn(def, em, ent, j, ne, edadE - ne, edadE, av);
      if (p) vivos.push({p, i: j});
    }
    if ((j >= 0 && vivos.length >= cap) || (j >= 0 && it >= 4 * TOPE_EMISOR)) avisoTope();
  }
  if (!vivos.length) return [];
  const ancla = anclaDe(em);
  if (!ancla) return [];
  return vivos.reverse().map(({p, i}) => ({
    id: em.id, centro: [ancla[0] - p.pos[0] * 16, ancla[1] + p.pos[1] * 16, ancla[2] + p.pos[2] * 16], mitad: p.mitad, giro: p.giro,
    orientacion: def.orientacion, color: p.color, material: def.material, textura: def.textura, uv: p.uv, orden: em.indice * 1e9 + i,
  }));
}

/** Cuadros (sin textura resuelta) de todos los emisores en `t_s`. Pura; `anclaDe` solo se llama para emisores con partículas vivas. */
export function cuadrosEn(emisores, t_s, {definiciones, anclaDe, avisos}) {
  const visto = new Set();
  const salida = {
    aviso(t) { if (!visto.has(t)) { visto.add(t); avisos?.aviso?.(t); } },
    supuesto(t) { avisos?.supuesto?.(t); },
  };
  const porEfecto = new Map();
  const avDe = (id) => { if (!porEfecto.has(id)) porEfecto.set(id, adaptador(salida, id)); return porEfecto.get(id); };
  let todos = [];
  for (const em of emisores) {
    const def = lee(definiciones, em.id);
    if (!def || !Number.isFinite(em.t_s)) continue;
    const av = avDe(em.id);
    try {
      todos = todos.concat(cuadrosDeEmisor(em, def, t_s, av, anclaDe, () => av.aviso(`tope de ${TOPE_EMISOR} partículas por emisor alcanzado (emisor ${em.indice}); se dibujan las más recientes`)));
    } catch (e) { av.aviso(`error al calcular el emisor ${em.indice} (${e?.message ?? e})`); }
  }
  if (todos.length > TOPE_FOTOGRAMA) {
    todos = todos.slice(todos.length - TOPE_FOTOGRAMA);
    salida.aviso(`tope de ${TOPE_FOTOGRAMA} cuadros por fotograma; se omiten los de los emisores más antiguos`);
  }
  return todos;
}

/** Sistema de partículas de una animación: compila una vez y entrega los cuadros (con textura y UV en texels) de cada instante. */
export function crearSistemaParticulas({paquete, eventos, semilla, anclaDe, texturaDe}) {
  const compilacion = [];
  const avC = {aviso: (t) => compilacion.push(t), supuesto() {}};
  const definiciones = {};
  for (const id of new Set((eventos ?? []).map((e) => e.id))) {
    const json = lee(paquete?.particulas, lee(paquete?.efectosParticula, id) ?? id);
    if (!json) { compilacion.push(`partícula ${id}: sin definición`); continue; }
    const d = leerParticula(json, {id, avisos: avC});
    if (d) definiciones[id] = d;
  }
  const emisores = crearEmisores({eventos, semilla});
  return {
    cuadros(t_s, avisos) {
      const visto = new Set();
      const salida = {aviso(t) { if (!visto.has(t)) { visto.add(t); avisos?.aviso?.(t); } }, supuesto(t) { avisos?.supuesto?.(t); }};
      compilacion.forEach((t) => salida.aviso(t));
      const rutas = new Map();
      return cuadrosEn(emisores, t_s, {definiciones, anclaDe, avisos: salida}).map((b) => {
        if (b.textura != null && !rutas.has(b.textura)) rutas.set(b.textura, texturaDe?.(b.textura) ?? null);
        const tex = b.textura != null ? rutas.get(b.textura) : null;
        if (!tex) {
          salida.aviso(`partícula ${b.id}: sin textura ${b.textura ?? '(sin ruta)'}, color plano`);
          return {...b, textura: {ancho: 1, alto: 1, rgba: [255, 255, 255, 255]}, uv: [0, 0, 1, 1]};
        }
        return {...b, textura: tex, uv: [b.uv[0] * tex.ancho, b.uv[1] * tex.alto, b.uv[2] * tex.ancho, b.uv[3] * tex.alto]};
      });
    },
  };
}
