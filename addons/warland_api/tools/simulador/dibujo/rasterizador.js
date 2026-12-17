// Cámara y rasterizador por software (búfer de profundidad, UV con corrección de perspectiva, vecino más próximo).
// Isomórfico: sin imports de Node ni DOM.
import {construirMalla, punto, lineal} from './malla.js';
import {PERFIL_JUEGO, luzDeEntidad, resolverNivel, describirPerfil, describirGlint, factorDeNivelRGB} from './perfil_juego.js';
import {carasDeSuelo, carasDeMancha, alturaDeMancha, rellenarCielo} from './escena_juego.js';

const RAD = Math.PI / 180;
const NEAR = 0.05;
const MAX_LADO = 4096;
const ALFA_GLINT = 0.35; // brillo de encantamiento: mezcla constante, sin la animación del juego
const SOMBRA = {arriba: 1.0, lateralNS: 0.8, lateralEO: 0.6, abajo: 0.5};
const MATERIALES_CONOCIDOS = /^(entity|armor|allay|charged_creeper|fireworks_rocket)|alphatest|alphablend|emissive|opaque/;

const fin = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

const vec3 = (v) => (Array.isArray(v) && v.length >= 3 && v.slice(0, 3).every((n) => Number.isFinite(n)) ? v.slice(0, 3) : null);

/** Vista 'mano': `ojo`, `adelante` y `arriba` (ya calculados por `camaraDeMano`, escena.js) fijan la cámara; sin ellos mira hacia -Z desde el origen. */
export function crearCamara({vista = 'tercera', yaw, pitch, zoom, objetivo, campoDeVision, ojo, adelante, arriba} = {}) {
  const primera = vista === 'primera';
  const mano = vista === 'mano';
  return {
    vista: primera ? 'primera' : mano ? 'mano' : 'tercera',
    ...(mano ? {ojo: vec3(ojo), adelante: vec3(adelante), arriba: vec3(arriba)} : {}),
    yaw: fin(yaw, primera ? 0 : 30),
    pitch: fin(pitch, primera ? 0 : -15),
    zoom: fin(zoom, 1) > 0 ? fin(zoom, 1) : 1,
    objetivo: Array.isArray(objetivo) && objetivo.length >= 3 && objetivo.every((n) => Number.isFinite(n)) ? objetivo.slice(0, 3) : null,
    campoDeVision: fin(campoDeVision, primera ? 70 : mano ? 70 : 40),
  };
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

/** Ojo, base (derecha R, arriba U, adelante F; diestra: R = F × Y) y distancia focal en píxeles. */
function prepararVista(malla, camara, ancho, alto) {
  const cam = camara ?? crearCamara();
  const fov = Math.min(Math.max(fin(cam.campoDeVision, 40), 5), 150) * RAD;
  let ojo; let F; let arriba = [0, 1, 0];
  if (cam.vista === 'primera') {
    const h = malla.huesos?.head;
    if (h) {
      ojo = punto(h.matriz, h.pivote);
      F = norm(lineal(h.matriz, [0, 0, -1]));
      arriba = norm(lineal(h.matriz, [0, 1, 0]));
    } else { ojo = [0, 0, 0]; F = [0, 0, -1]; }
    const yaw = fin(cam.yaw, 0) * RAD;
    const pit = fin(cam.pitch, 0) * RAD;
    if (yaw || pit) { // desvío manual respecto del frente de la cabeza
      const R0 = norm(cruz(F, arriba));
      F = norm([F[0] * Math.cos(yaw) + R0[0] * Math.sin(yaw), F[1] * Math.cos(yaw) + R0[1] * Math.sin(yaw), F[2] * Math.cos(yaw) + R0[2] * Math.sin(yaw)]);
      F = norm([F[0] + arriba[0] * Math.tan(pit), F[1] + arriba[1] * Math.tan(pit), F[2] + arriba[2] * Math.tan(pit)]);
    }
  } else if (cam.vista === 'mano') {
    ojo = cam.ojo ?? [0, 0, 0];
    F = cam.adelante ? norm(cam.adelante) : [0, 0, -1];
    if (cam.arriba) arriba = norm(cam.arriba);
  } else {
    let objetivo = cam.objetivo;
    let r = 16;
    const pts = [];
    for (const c of malla.caras) for (const v of c.vertices) pts.push(v);
    if (pts.length) {
      const mn = [Infinity, Infinity, Infinity]; const mx = [-Infinity, -Infinity, -Infinity];
      for (const p of pts) for (let i = 0; i < 3; i++) { mn[i] = Math.min(mn[i], p[i]); mx[i] = Math.max(mx[i], p[i]); }
      if (!objetivo) objetivo = [(mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, (mn[2] + mx[2]) / 2];
      r = Math.max(Math.hypot(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]) / 2, 1e-3);
    }
    objetivo ??= [0, 8, 0];
    const dist = (r / Math.sin(fov / 2)) / cam.zoom;
    const yaw = fin(cam.yaw, 30) * RAD;
    const el = -fin(cam.pitch, -15) * RAD;
    const d = [Math.sin(yaw) * Math.cos(el), Math.sin(el), -Math.cos(yaw) * Math.cos(el)];
    ojo = [objetivo[0] + d[0] * dist, objetivo[1] + d[1] * dist, objetivo[2] + d[2] * dist];
    F = [-d[0], -d[1], -d[2]];
  }
  let R = cruz(F, arriba);
  if (Math.hypot(R[0], R[1], R[2]) < 1e-9) R = cruz(F, [0, 0, 1]);
  R = norm(R);
  const U = cruz(R, F);
  return {ojo, R, U, F, foco: (Math.min(ancho, alto) / 2) / Math.tan(fov / 2), cx: ancho / 2, cy: alto / 2, primera: cam.vista === 'primera'};
}

const texturaGlintValida = (t) => !!t && t.ancho >= 1 && t.alto >= 1 && !!t.rgba && t.rgba.length >= t.ancho * t.alto * 4;

function claseMaterial(nombre) {
  const n = String(nombre ?? '');
  return {
    glint: /enchanted/.test(n) && !n.includes('emissive'),
    mezcla: n.includes('alphablend') || (/enchanted/.test(n) && !n.includes('emissive')),
    // `entity_emissive` (sin _alpha) no recorta: su alfa es máscara de brillo y se dibuja opaco
    prueba: n.includes('alphatest') || n.includes('emissive_alpha'),
    emisivo: n.includes('emissive'),
    conocido: MATERIALES_CONOCIDOS.test(n),
  };
}

const SUPUESTO_PARTICULAS = 'partículas: cuadros orientados a la cámara, semilado en bloques (1 bloque = 16 unidades), particles_alpha como recorte con el umbral_alfa, anclas fijas (sin el giro de la entidad) y luz uniforme del nivel de luz';

const finitos = (v, n) => Array.isArray(v) && v.length >= n && v.slice(0, n).every((x) => Number.isFinite(x));

/** Cuadro: `giro` en grados (alrededor de la normal), `color` 0..1 (se acota), `uv` en texels. Ejes `{r, u}` (derecha y arriba, unitarios, ya girados) de un cuadro, o `null` si no se debe dibujar (tamaño, alfa, textura o números no válidos). */
function ejesDeCuadro(q, vista) {
  if (!q || !finitos(q.centro, 3) || !finitos(q.mitad, 2) || !finitos(q.color, 4) || !finitos(q.uv, 4) || !texturaGlintValida(q.textura)) return null;
  if (!(q.mitad[0] > 0) || !(q.mitad[1] > 0) || !(q.color[3] > 0)) return null;
  let r = vista.R; let u = vista.U;
  if (q.orientacion !== 'rotate_xyz') {
    const y = q.orientacion === 'lookat_y';
    let d = sub(vista.ojo, q.centro);
    if (y) d = [d[0], 0, d[2]];
    if (Math.hypot(d[0], d[1], d[2]) > 1e-9) {
      d = norm(d);
      const r0 = cruz([0, 1, 0], d);
      if (Math.hypot(r0[0], r0[1], r0[2]) > 1e-6) { r = norm(r0); u = y ? [0, 1, 0] : cruz(d, r); }
    }
  }
  const g = Number.isFinite(q.giro) ? q.giro * RAD : 0;
  if (g) {
    const cs = Math.cos(g); const sn = Math.sin(g);
    [r, u] = [[0, 1, 2].map((i) => r[i] * cs + u[i] * sn), [0, 1, 2].map((i) => -r[i] * sn + u[i] * cs)];
  }
  return {r, u};
}

function sombreado(normal) {
  const [nx, ny, nz] = normal;
  return nx * nx * SOMBRA.lateralEO + nz * nz * SOMBRA.lateralNS + ny * ny * (ny >= 0 ? SOMBRA.arriba : SOMBRA.abajo);
}

/** Recorta un polígono {x,y,z,u,v} contra z >= NEAR (Sutherland-Hodgman). */
function recortarCerca(poly) {
  const salida = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]; const b = poly[(i + 1) % poly.length];
    const ain = a.z >= NEAR; const bin = b.z >= NEAR;
    if (ain) salida.push(a);
    if (ain !== bin) {
      const t = (NEAR - a.z) / (b.z - a.z);
      salida.push({x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: NEAR, u: a.u + (b.u - a.u) * t, v: a.v + (b.v - a.v) * t});
    }
  }
  return salida;
}

/**
 * Dibuja la malla, o varias mallas = capas de textura de un mismo modelo, en orden (cada una con la regla de alfa de su
 * material; las capas posteriores pueden coincidir en profundidad con las anteriores). `opciones`: `{ancho, alto, fondo = [0,0,0,0], umbralAlfa = 0.5, escena?}` (`escena`: perfil 'juego', ver perfil_juego.js; sin ella el dibujo es el de 'basica'). Devuelve `{ancho, alto, rgba}`.
 */
export function rasterizar(entrada, camara, opciones, avisos) {
  const mallas = (Array.isArray(entrada) ? entrada : [entrada]).filter((m) => m && Array.isArray(m.caras));
  const malla = mallas.length <= 1 ? (mallas[0] ?? null) : {...mallas[0], caras: mallas.flatMap((m) => m.caras)};
  const av = avisos ?? {aviso() {}, supuesto() {}};
  const op = opciones ?? {};
  let ancho = Math.floor(fin(op.ancho, 256));
  let alto = Math.floor(fin(op.alto, 256));
  if (ancho < 1 || alto < 1 || ancho > MAX_LADO || alto > MAX_LADO) {
    av.aviso(`rasterizador: tamaño ${op.ancho}x${op.alto} fuera de rango (se limita a 1..${MAX_LADO})`);
    ancho = Math.min(Math.max(ancho || 1, 1), MAX_LADO);
    alto = Math.min(Math.max(alto || 1, 1), MAX_LADO);
  }
  const fondo = Array.isArray(op.fondo) && op.fondo.length === 4 ? op.fondo : [0, 0, 0, 0];
  const umbral = fin(op.umbralAlfa, 0.5);
  const conParticulas = Array.isArray(op.escena?.particulas) && op.escena.particulas.length > 0;
  const rgba = new Uint8ClampedArray(ancho * alto * 4);
  for (let i = 0; i < ancho * alto; i++) rgba.set(fondo, i * 4);
  const supuestosEscena = () => {
    const e = op.escena;
    for (const s of describirPerfil({cielo: !!e.cielo, suelo: !!e.suelo, niebla: !!(e.niebla && e.cielo), mancha: !!e.mancha, particulas: conParticulas})) av.supuesto(s);
  };
  if (!malla || !malla.caras || malla.caras.length === 0) {
    if (op.escena) supuestosEscena();
    if (conParticulas) av.aviso('partículas: sin entidad que encuadrar, no se dibujan');
    if (op.escena?.cielo) rellenarCielo({rgba, ancho, alto, vista: null, cielo: op.escena.cielo});
    return {ancho, alto, rgba};
  }

  let nivelBrillo = null; // perfil 'juego': brillo del nivel de luz por canal [R, G, B]; null = sombreado fijo de 'basica'
  if (op.escena) {
    nivelBrillo = factorDeNivelRGB(resolverNivel(op.escena.luz, av));
    supuestosEscena();
    if (conParticulas) av.supuesto(SUPUESTO_PARTICULAS);
  } else {
    av.supuesto(`sombreado fijo por cara (arriba ${SOMBRA.arriba}, norte/sur ${SOMBRA.lateralNS}, este/oeste ${SOMBRA.lateralEO}, abajo ${SOMBRA.abajo}); sin luz ni sombras del juego`);
  }
  av.supuesto('muestreo de textura por vecino más próximo, sin filtrado');
  av.supuesto(`los materiales con recorte descartan un píxel con alfa menor que ${umbral} (umbral_alfa)`);
  if (mallas.some((m) => m.envolver === true)) av.supuesto('uv_anim: el desplazamiento y la escala se aplican a UV normalizadas y la textura se repite');
  const vista = prepararVista(malla, camara, ancho, alto);
  // Perfil 'juego': cielo de fondo y, tras fijar el encuadre con la entidad sola, suelo y mancha (antes que la entidad, así no la oscurece) como capas más.
  let capas = mallas;
  let niebla = null;
  let capasBase = 0; // suelo y mancha: se dibujan antes que la entidad y quedan fuera del orden global de las caras mezcladas
  if (op.escena) {
    const esc = op.escena;
    if (esc.cielo) rellenarCielo({rgba, ancho, alto, vista, cielo: esc.cielo});
    // el suelo y la mancha son de una sola cara: con el ojo por debajo de los pies (cámara que mira hacia arriba desde abajo) no se dibujan
    const porEncima = !esc.suelo || vista.ojo[1] >= esc.suelo.y;
    const suelo = porEncima ? carasDeSuelo(esc) : null;
    const mancha = !esc.mancha || vista.ojo[1] >= alturaDeMancha(esc.mancha) ? carasDeMancha(esc) : null;
    capas = [...(suelo ? [suelo] : []), ...(mancha ? [mancha] : []), ...mallas];
    capasBase = (suelo ? 1 : 0) + (mancha ? 1 : 0);
    if (esc.niebla && esc.cielo && esc.niebla.fin > esc.niebla.inicio) niebla = {inicio: esc.niebla.inicio, inv: 1 / (esc.niebla.fin - esc.niebla.inicio), color: esc.cielo.horizonte};
  }
  const profundidad = new Float32Array(ancho * alto); // 1/z (mayor = más cerca)
  const glint = op.escena?.glint ?? null; // perfil 'juego': capa de brillo animada; sin ella, mezcla fija ALFA_GLINT
  const G = PERFIL_JUEGO.GLINT;
  const desplazamientoGlint = glint ? G.velocidad_u_s * (Number.isFinite(glint.t_s) ? glint.t_s : 0) : 0;
  const avisados = new Set();

  const preparadas = [];
  for (let capa = 0; capa < capas.length; capa++) for (const cara of capas[capa].caras) {
    const m = capas[capa];
    let cl = claseMaterial(cara.material);
    // perfil 'juego': el brillo ya no usa ALFA_GLINT, así que una cara encantada solo es translúcida si su material es alphablend
    if (glint && cl.glint && !String(cara.material ?? '').includes('alphablend')) cl = {...cl, mezcla: false};
    if (cl.glint && !avisados.has('glint')) {
      avisados.add('glint');
      if (glint) {
        av.supuesto(describirGlint());
        if (!texturaGlintValida(glint.textura)) av.aviso('brillo de encantamiento: sin textura vanilla, rayas sintéticas');
      } else av.supuesto(`material ${cara.material}: brillo de encantamiento aproximado con mezcla al ${ALFA_GLINT * 100} %, sin animación`);
    }
    if (!cl.conocido && !avisados.has(cara.material)) {
      avisados.add(cara.material);
      av.aviso(`material desconocido ${JSON.stringify(cara.material)}: se trata como opaco`);
    }
    const cen = [0, 0, 0];
    for (const v of cara.vertices) { cen[0] += v[0] / 4; cen[1] += v[1] / 4; cen[2] += v[2] / 4; }
    if (vista.primera && dot(cara.normal, sub(vista.ojo, cen)) <= 0) continue; // sin caras traseras desde dentro
    const cv = cara.vertices.map((p, i) => {
      const d = sub(p, vista.ojo);
      return {x: dot(d, vista.R), y: dot(d, vista.U), z: dot(d, vista.F), u: cara.uv[i][0], v: cara.uv[i][1]};
    });
    const profCentro = dot(sub(cen, vista.ojo), vista.F);
    preparadas.push({capa, tex: m.textura, envolver: m.envolver === true, tinte: Array.isArray(m.tinte) ? m.tinte : null, cl, cv, brillo: cl.emisivo && nivelBrillo === null ? [1, 1, 1] : (nivelBrillo === null ? (() => { const s = sombreado(cara.normal); return [s, s, s]; })() : (() => { const l = luzDeEntidad(cara.normal); return nivelBrillo.map((x) => l * x); })()), mascara: cl.emisivo && nivelBrillo !== null, prof: profCentro, orden: preparadas.length});
  }
  if (conParticulas) {
    const capa = capas.length; // pseudo-malla detrás de todas: solo desempata el orden; al triángulo se le pasa capa 0 (profundidad estricta)
    for (const q of op.escena.particulas) {
      const e = ejesDeCuadro(q, vista);
      if (!e) continue;
      const modo = q.material === 'particles_alpha' ? 'prueba' : q.material === 'particles_add' ? 'suma' : 'mezcla';
      const [c, w, h] = [q.centro, q.mitad[0], q.mitad[1]];
      const esq = (sr, su) => [c[0] + e.r[0] * w * sr + e.u[0] * h * su, c[1] + e.r[1] * w * sr + e.u[1] * h * su, c[2] + e.r[2] * w * sr + e.u[2] * h * su];
      const uv = [[q.uv[0], q.uv[1]], [q.uv[2], q.uv[1]], [q.uv[2], q.uv[3]], [q.uv[0], q.uv[3]]];
      const cv = [esq(-1, 1), esq(1, 1), esq(1, -1), esq(-1, -1)].map((pt, i) => {
        const d = sub(pt, vista.ojo);
        return {x: dot(d, vista.R), y: dot(d, vista.U), z: dot(d, vista.F), u: uv[i][0], v: uv[i][1]};
      });
      preparadas.push({capa, tex: q.textura, envolver: false, tinte: null, cl: {glint: false, emisivo: false, conocido: true, mezcla: modo !== 'prueba', prueba: modo === 'prueba'},
        cv, brillo: nivelBrillo, mascara: false, prof: dot(sub(c, vista.ojo), vista.F), orden: Number.isFinite(q.orden) ? q.orden : 0, part: {color: q.color.slice(0, 4).map((x) => Math.min(1, Math.max(0, x))), modo}});
    }
  }

  const dibujarTriangulo = (a0, b0, c0, cl, brillo, mezclar, tinteCara, tex, envolver, capa, mascara, part) => {
    const tw = tex.ancho; const th = tex.alto; const datos = tex.rgba;
    const minIz = capa > 0 ? 1 - 1e-6 : 1;
    const proy = (p) => ({sx: vista.cx + (p.x / p.z) * vista.foco, sy: vista.cy - (p.y / p.z) * vista.foco, iz: 1 / p.z, uz: p.u / p.z, vz: p.v / p.z});
    let a = proy(a0); let b = proy(b0); let c = proy(c0);
    let area = (b.sx - a.sx) * (c.sy - a.sy) - (b.sy - a.sy) * (c.sx - a.sx);
    if (!(Math.abs(area) > 1e-9)) return;
    if (area < 0) { [b, c] = [c, b]; area = -area; }
    // regla superior-izquierda: un píxel exactamente sobre una arista compartida lo dibuja un solo triángulo
    const sesgo = (p, q) => ((q.sy - p.sy) < 0 || ((q.sy - p.sy) === 0 && (q.sx - p.sx) > 0) ? 0 : 1);
    const sBC = sesgo(b, c); const sCA = sesgo(c, a); const sAB = sesgo(a, b);
    const x0 = a.sx; const y0 = a.sy; const x1 = b.sx; const y1 = b.sy; const x2 = c.sx; const y2 = c.sy;
    const iz0 = a.iz; const iz1 = b.iz; const iz2 = c.iz;
    const uz0 = a.uz; const uz1 = b.uz; const uz2 = c.uz;
    const vz0 = a.vz; const vz1 = b.vz; const vz2 = c.vz;
    const minX = Math.max(0, Math.floor(Math.min(x0, x1, x2)));
    const maxX = Math.min(ancho - 1, Math.ceil(Math.max(x0, x1, x2)));
    const minY = Math.max(0, Math.floor(Math.min(y0, y1, y2)));
    const maxY = Math.min(alto - 1, Math.ceil(Math.max(y0, y1, y2)));
    for (let py = minY; py <= maxY; py++) {
      for (let px = minX; px <= maxX; px++) {
        const sx = px + 0.5; const sy = py + 0.5;
        const e0 = (x2 - x1) * (sy - y1) - (y2 - y1) * (sx - x1); // arista b-c (peso de a)
        const e1 = (x0 - x2) * (sy - y2) - (y0 - y2) * (sx - x2); // arista c-a (peso de b)
        const e2 = (x1 - x0) * (sy - y0) - (y1 - y0) * (sx - x0); // arista a-b (peso de c)
        if (e0 < sBC * 1e-12 || e1 < sCA * 1e-12 || e2 < sAB * 1e-12) continue;
        const w0 = e0 / area; const w1 = e1 / area; const w2 = e2 / area;
        const iz = w0 * iz0 + w1 * iz1 + w2 * iz2;
        const idx = py * ancho + px;
        if (capa > 0 ? iz < profundidad[idx] * minIz : iz <= profundidad[idx]) continue;
        const u = (w0 * uz0 + w1 * uz1 + w2 * uz2) / iz;
        const v = (w0 * vz0 + w1 * vz1 + w2 * vz2) / iz;
        let tu = Math.floor(u); let tv = Math.floor(v);
        if (envolver) { tu = ((tu % tw) + tw) % tw; tv = ((tv % th) + th) % th; } else { tu = Math.min(Math.max(tu, 0), tw - 1); tv = Math.min(Math.max(tv, 0), th - 1); }
        const t = (tv * tw + tu) * 4;
        let alfa = datos[t + 3] / 255;
        if (part) alfa *= part.color[3];
        if (cl.prueba && alfa < umbral) continue;
        if (!cl.prueba && !cl.mezcla) alfa = 1;
        if (cl.glint && !glint) alfa *= ALFA_GLINT;
        let r = datos[t]; let g = datos[t + 1]; let bl = datos[t + 2];
        if (tinteCara) {
          const ta = tinteCara[3];
          r = r * (1 - ta) + tinteCara[0] * 255 * ta;
          g = g * (1 - ta) + tinteCara[1] * 255 * ta;
          bl = bl * (1 - ta) + tinteCara[2] * 255 * ta;
        }
        if (part) { r *= part.color[0]; g *= part.color[1]; bl *= part.color[2]; }
        if (mascara) { // perfil 'juego', material emisivo: el alfa de la textura es la máscara de brillo (255 = iluminado, menos = brilla)
          const m = datos[t + 3] / 255;
          r *= brillo[0] * m + (1 - m); g *= brillo[1] * m + (1 - m); bl *= brillo[2] * m + (1 - m);
        } else { r *= brillo[0]; g *= brillo[1]; bl *= brillo[2]; }
        if (cl.glint && glint) { // capa de brillo: textura de brillo con UV de la cara × escala, desplazada en u con el reloj, tintada y mezclada
          const gu = (u / tw) * G.escala + desplazamientoGlint;
          const gv = (v / th) * G.escala;
          let inten;
          const gt = glint.textura;
          if (texturaGlintValida(gt)) {
            const fu = gu - Math.floor(gu); const fv = gv - Math.floor(gv);
            const gx = Math.min(gt.ancho - 1, Math.floor(fu * gt.ancho)); const gy = Math.min(gt.alto - 1, Math.floor(fv * gt.alto));
            const gi = (gy * gt.ancho + gx) * 4;
            inten = ((gt.rgba[gi] + gt.rgba[gi + 1] + gt.rgba[gi + 2]) / 765) * (gt.rgba[gi + 3] / 255);
          } else { // rayas diagonales sintéticas (periodo 1 en u y v, 8 rayas)
            const d = (gu + gv) * 8;
            inten = d - Math.floor(d) < 0.5 ? 1 : 0;
          }
          const w = G.alfa * inten;
          r += (G.tinte[0] - r) * w; g += (G.tinte[1] - g) * w; bl += (G.tinte[2] - bl) * w;
        }
        if (niebla) { // niebla lineal por profundidad de cámara hacia el color del horizonte
          const f = Math.min(1, Math.max(0, (1 / iz - niebla.inicio) * niebla.inv));
          if (f > 0) { r += (niebla.color[0] - r) * f; g += (niebla.color[1] - g) * f; bl += (niebla.color[2] - bl) * f; }
        }
        const o = idx * 4;
        if (!mezclar) {
          profundidad[idx] = iz;
          rgba[o] = Math.round(r); rgba[o + 1] = Math.round(g); rgba[o + 2] = Math.round(bl); rgba[o + 3] = 255;
        } else {
          const da = rgba[o + 3] / 255;
          const sa = alfa + da * (1 - alfa);
          if (sa <= 0) continue;
          if (part?.modo === 'suma') {
            rgba[o] = Math.min(255, Math.round(rgba[o] + r * alfa)); rgba[o + 1] = Math.min(255, Math.round(rgba[o + 1] + g * alfa)); rgba[o + 2] = Math.min(255, Math.round(rgba[o + 2] + bl * alfa));
            rgba[o + 3] = Math.round(sa * 255);
            continue;
          }
          rgba[o] = Math.round((r * alfa + rgba[o] * da * (1 - alfa)) / sa);
          rgba[o + 1] = Math.round((g * alfa + rgba[o + 1] * da * (1 - alfa)) / sa);
          rgba[o + 2] = Math.round((bl * alfa + rgba[o + 2] * da * (1 - alfa)) / sa);
          rgba[o + 3] = Math.round(sa * 255);
        }
      }
    }
  };

  const dibujarCara = (p, mezclar) => {
    const poly = recortarCerca(p.cv);
    for (let i = 1; i + 1 < poly.length; i++) dibujarTriangulo(poly[0], poly[i], poly[i + 1], p.cl, p.brillo, mezclar, p.tinte, p.tex, p.envolver, p.part ? 0 : p.capa, p.mascara, p.part ?? null);
  };
  const dibujarCapa = (capa) => {
    for (const p of preparadas) if (p.capa === capa && !p.cl.mezcla) dibujarCara(p, false);
    const mezcladas = preparadas.filter((p) => p.capa === capa && p.cl.mezcla).sort((a, b) => b.prof - a.prof);
    for (const p of mezcladas) dibujarCara(p, true);
  };
  if (!conParticulas) {
    for (let capa = 0; capa < capas.length; capa++) dibujarCapa(capa);
  } else {
    for (let capa = 0; capa < capasBase; capa++) dibujarCapa(capa);
    // opacos y recortes de cada capa (los cuadros son la última) y luego una sola pasada con todo lo mezclado o aditivo, de atrás adelante
    for (let capa = capasBase; capa <= capas.length; capa++) for (const p of preparadas) if (p.capa === capa && !p.cl.mezcla) dibujarCara(p, false);
    const mezcladas = preparadas.filter((p) => p.capa >= capasBase && p.cl.mezcla).sort((a, b) => (b.prof - a.prof) || (a.capa - b.capa) || (a.orden - b.orden));
    for (const p of mezcladas) dibujarCara(p, true);
  }
  return {ancho, alto, rgba};
}

/** Malla + cámara + rasterizado en un paso. `tam`: número (cuadrado) o `{ancho, alto}`. */
export function dibujarCriatura({geometria, pose, aspecto, textura, camara, tam = 256, avisos, fondo, umbralAlfa}) {
  const malla = construirMalla(geometria, pose, aspecto, textura, avisos);
  const ancho = typeof tam === 'number' ? tam : tam?.ancho;
  const alto = typeof tam === 'number' ? tam : tam?.alto;
  return rasterizar(malla, camara ?? crearCamara(), {ancho, alto, fondo, umbralAlfa}, avisos);
}
