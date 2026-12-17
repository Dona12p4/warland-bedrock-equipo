// Escena del perfil 'juego': cielo, suelo, mancha de sombra y niebla alrededor de la entidad. Isomórfico (sin imports de node:*).
// Las constantes viven en perfil_juego.js; aquí solo se construye la escena de un fotograma y sus caras.
import {PERFIL_JUEGO, colorCielo, resolverNivel, brilloDeNivel} from './perfil_juego.js';

const SEGMENTOS_SUELO = 64;
const SEGMENTOS_MANCHA = 32;
const LADO_TEXTURA_MANCHA = 64;
const MAX_BLOQUES_POR_LADO = 64; // acota las caras del suelo con entidades enormes (el bloque efectivo crece)
const LADO_BLOQUE = 16; // unidades del modelo por bloque: una repetición de la textura del suelo
const EPSILON_MANCHA = 0.005; // separación vertical de la mancha, en radios de la mancha, para que no haya z-fighting con el suelo

const colorValido = (c) => Array.isArray(c) && c.length === 4 && c.every((n) => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 255);

/**
 * Fondo plano (RGBA) que `rasterizar` debe recibir en `opciones.fondo` para un `fondo` de juego: `[r,g,b,a]` válido o
 * transparente. Con `'cielo'` el cielo lo pinta la escena, así que devuelve transparente.
 */
export function fondoDeJuego(fondo) {
  return colorValido(fondo) ? [...fondo] : [0, 0, 0, 0];
}

/** Caja que envuelve las caras de todas las mallas (como `prepararVista` del rasterizador): `{min, max}` o null sin caras. */
function cajaDeCaras(mallas) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  let n = 0;
  for (const m of mallas) for (const c of m?.caras ?? []) for (const v of c.vertices) {
    if (!(v.length >= 3 && Number.isFinite(v[0]) && Number.isFinite(v[1]) && Number.isFinite(v[2]))) continue;
    n++;
    for (let i = 0; i < 3; i++) { min[i] = Math.min(min[i], v[i]); max[i] = Math.max(max[i], v[i]); }
  }
  return n ? {min, max} : null;
}

/**
 * Escena de un fotograma. `mallas`: las de la entidad (sin suelo ni mancha); `luz`: `'dia'|'noche'|'cueva'|0..15`;
 * `fondo`: `'cielo'` (por defecto: cielo, suelo, mancha y niebla), `'transparente'` o `[r,g,b,a]` (solo la mancha);
 * `texturas`: `{suelo, glint}` de `cargarTexturasJuego` (null o ausente = suelo de color plano). Todo se mide en
 * radios de la entidad (mitad de la diagonal de la caja de todas sus caras). Devuelve la `EscenaJuego` de perfil_juego.js
 * (más `centro: [x, z]` en `suelo` y `mancha`).
 */
export function construirEscenaJuego({mallas, luz, fondo, texturas, t_s = 0, avisos} = {}) {
  const av = avisos ?? {aviso() {}, supuesto() {}};
  const nivel = resolverNivel(luz === undefined ? 'dia' : luz, av);
  let modo = 'cielo';
  if (fondo === undefined || fondo === 'cielo') modo = 'cielo';
  else if (fondo === 'transparente') modo = 'transparente';
  else if (colorValido(fondo)) modo = 'plano';
  else av.aviso(`escena juego: fondo ${JSON.stringify(fondo)} no válido, se usa cielo`);
  const cielo = modo === 'cielo' ? colorCielo(luz === 'cueva' ? 'cueva' : nivel, av) : null;
  const glint = {t_s: Number.isFinite(t_s) ? t_s : 0, textura: texturas?.glint ?? null};
  const caja = cajaDeCaras(mallas ?? []);
  const radio = caja ? Math.hypot(caja.max[0] - caja.min[0], caja.max[1] - caja.min[1], caja.max[2] - caja.min[2]) / 2 : 0;
  if (!caja || !(radio >= 1e-3)) {
    av.aviso('escena juego: entidad vacía');
    return {luz: nivel, cielo, niebla: null, suelo: null, mancha: null, glint};
  }
  const {NIEBLA, SUELO, MANCHA} = PERFIL_JUEGO;
  const y = caja.min[1];
  const medio = Math.min(caja.max[0] - caja.min[0], caja.max[2] - caja.min[2]) / 2; // mitad de la menor dimensión horizontal
  const radioMancha = Math.max(MANCHA.huella * medio, MANCHA.minimo_radios * radio);
  const centro = [(caja.min[0] + caja.max[0]) / 2, (caja.min[2] + caja.max[2]) / 2];
  return {
    luz: nivel,
    cielo,
    niebla: modo === 'cielo' ? {inicio: NIEBLA.inicio_radios * radio, fin: NIEBLA.fin_radios * radio} : null,
    suelo: modo === 'cielo'
      ? {radio: SUELO.radios * radio, y, centro, textura: texturas?.suelo ?? null, color: [...SUELO.plano], tinte: [...SUELO.verde_llanura]}
      : null,
    mancha: {radio: radioMancha, y, centro, alfa: MANCHA.alfa * brilloDeNivel(nivel)}, // de noche casi no se ve
    glint,
  };
}

/** Abanico de `segmentos` caras (cuadriláteros degenerados centro, p_i, p_i+1, p_i+1) de un disco horizontal. */
function discoDeCaras(centro, radio, y, segmentos, uvDe) {
  const punto = (i) => {
    const a = (i / segmentos) * 2 * Math.PI;
    return [centro[0] + Math.cos(a) * radio, y, centro[1] + Math.sin(a) * radio];
  };
  const c = [centro[0], y, centro[1]];
  const caras = [];
  for (let i = 0; i < segmentos; i++) {
    const p = punto(i); const q = punto(i + 1);
    caras.push({vertices: [c, p, q, q], uv: [uvDe(c), uvDe(p), uvDe(q), uvDe(q)], normal: [0, 1, 0], material: 'opaque'});
  }
  return caras;
}

/** Textura del suelo: el gris de `grass_top` multiplicado por el verde de llanura, o un texel de color plano sin textura. */
function texturaDeSuelo(suelo) {
  const t = suelo.textura;
  if (!t || !(t.ancho >= 1) || !(t.alto >= 1) || !t.rgba || t.rgba.length < t.ancho * t.alto * 4) {
    return {ancho: 1, alto: 1, rgba: new Uint8Array([suelo.color[0], suelo.color[1], suelo.color[2], 255])};
  }
  const rgba = new Uint8Array(t.ancho * t.alto * 4);
  for (let i = 0; i < t.ancho * t.alto; i++) {
    for (let k = 0; k < 3; k++) rgba[i * 4 + k] = Math.round((t.rgba[i * 4 + k] * suelo.tinte[k]) / 255);
    rgba[i * 4 + 3] = 255;
  }
  return {ancho: t.ancho, alto: t.alto, rgba};
}

/** Rotación (0..3) de la textura de un bloque: hash entero determinista de sus coordenadas (sin azar de ejecución). */
function rotacionDeBloque(ix, iz) {
  let h = Math.imul(ix, 73856093) ^ Math.imul(iz, 19349663);
  h = Math.imul(h ^ (h >>> 13), 0x5bd1e995);
  h ^= h >>> 15;
  return (h >>> 0) % 4;
}

/** Recorta un polígono convexo/cualquiera contra el semiplano a la izquierda de la arista a→b (Sutherland-Hodgman, plano x-z). */
function recortarContraArista(poli, a, b) {
  const lado = (p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
  const salida = [];
  for (let i = 0; i < poli.length; i++) {
    const p = poli[i]; const q = poli[(i + 1) % poli.length];
    const lp = lado(p); const lq = lado(q);
    if (lp >= 0) salida.push(p);
    if ((lp >= 0) !== (lq >= 0)) { const t = lp / (lp - lq); salida.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
  }
  return salida;
}

/**
 * Suelo: malla `{caras, textura, envolver, huesos}` (formato de `rasterizar`), un disco de 12 radios a la altura de los
 * pies hecho de bloques de `LADO_BLOQUE` unidades alineados con el mundo: cada bloque lleva la textura girada un múltiplo
 * de 90° elegido por un hash de sus coordenadas enteras (así se rompe la cuadrícula visible de la textura repetida y el
 * suelo no se desliza ni cambia al mover la entidad). Los bloques del borde se recortan contra el disco. Con entidades
 * enormes el bloque efectivo crece para acotar las caras. Devuelve null sin suelo en la escena.
 */
export function carasDeSuelo(escena) {
  const s = escena?.suelo;
  if (!s) return null;
  const textura = texturaDeSuelo(s);
  const lado = LADO_BLOQUE * Math.max(1, Math.ceil((2 * s.radio) / LADO_BLOQUE / MAX_BLOQUES_POR_LADO));
  const [cx, cz] = s.centro;
  const poligono = Array.from({length: SEGMENTOS_SUELO}, (_, i) => {
    const a = (i / SEGMENTOS_SUELO) * 2 * Math.PI;
    return [cx + Math.cos(a) * s.radio, cz + Math.sin(a) * s.radio];
  });
  const interior = s.radio * Math.cos(Math.PI / SEGMENTOS_SUELO); // radio de la circunferencia inscrita en el polígono
  const uvDe = (rot, sl, tl) => {
    const [a, b] = [[sl, tl], [1 - tl, sl], [1 - sl, 1 - tl], [tl, 1 - sl]][rot];
    return [a * textura.ancho, b * textura.alto];
  };
  const caras = [];
  const i0 = Math.floor((cx - s.radio) / lado); const i1 = Math.floor((cx + s.radio) / lado);
  const j0 = Math.floor((cz - s.radio) / lado); const j1 = Math.floor((cz + s.radio) / lado);
  for (let ix = i0; ix <= i1; ix++) for (let iz = j0; iz <= j1; iz++) {
    const x0 = ix * lado; const z0 = iz * lado;
    const esquinas = [[x0, z0], [x0 + lado, z0], [x0 + lado, z0 + lado], [x0, z0 + lado]];
    const lejos = Math.max(...esquinas.map((p) => Math.hypot(p[0] - cx, p[1] - cz)));
    const cerca = Math.hypot(Math.max(x0 - cx, 0, cx - (x0 + lado)), Math.max(z0 - cz, 0, cz - (z0 + lado)));
    if (cerca >= s.radio) continue;
    let poli = esquinas;
    if (lejos > interior) {
      for (let k = 0; k < SEGMENTOS_SUELO && poli.length >= 3; k++) poli = recortarContraArista(poli, poligono[k], poligono[(k + 1) % SEGMENTOS_SUELO]);
      if (poli.length < 3) continue;
    }
    const rot = rotacionDeBloque(ix, iz);
    const vert = poli.map((p) => [p[0], s.y, p[1]]);
    const uv = poli.map((p) => uvDe(rot, (p[0] - x0) / lado, (p[1] - z0) / lado));
    if (poli.length === 4) caras.push({vertices: vert, uv, normal: [0, 1, 0], material: 'opaque'});
    else for (let k = 1; k + 1 < poli.length; k++) caras.push({vertices: [vert[0], vert[k], vert[k + 1], vert[k + 1]], uv: [uv[0], uv[k], uv[k + 1], uv[k + 1]], normal: [0, 1, 0], material: 'opaque'});
  }
  return {caras, textura, envolver: true, huesos: {}};
}

/** Altura (y) a la que se dibuja el disco de la mancha: sobre los pies, con un desplazamiento mínimo contra el z-fighting. */
export function alturaDeMancha(m) {
  return m.y + m.radio * EPSILON_MANCHA;
}

/** Textura radial de la mancha: negra, alfa `alfa` hasta `nucleo` del radio y smoothstep a 0 en el borde (0 fuera del disco). */
function texturaDeMancha(alfa) {
  const n = LADO_TEXTURA_MANCHA;
  const {nucleo} = PERFIL_JUEGO.MANCHA;
  const rgba = new Uint8Array(n * n * 4);
  const a = Math.min(1, Math.max(0, alfa));
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const r = Math.hypot((x + 0.5) / n - 0.5, (y + 0.5) / n - 0.5) * 2; // 0 en el centro, 1 en el borde del disco
    const t = Math.min(1, Math.max(0, (r - nucleo) / (1 - nucleo)));
    rgba[(y * n + x) * 4 + 3] = Math.round(a * 255 * (1 - t * t * (3 - 2 * t)));
  }
  return {ancho: n, alto: n, rgba};
}

/** Mancha de sombra: disco negro suave (material `alphablend`, alfa radial) justo sobre el suelo; null sin mancha. */
export function carasDeMancha(escena) {
  const m = escena?.mancha;
  if (!m) return null;
  const textura = texturaDeMancha(m.alfa);
  const uvDe = (p) => [((p[0] - m.centro[0]) / m.radio * 0.5 + 0.5) * textura.ancho, ((p[2] - m.centro[1]) / m.radio * 0.5 + 0.5) * textura.alto];
  const caras = discoDeCaras(m.centro, m.radio, alturaDeMancha(m), SEGMENTOS_MANCHA, uvDe);
  for (const c of caras) c.material = 'alphablend';
  return {caras, textura, envolver: false, huesos: {}};
}

/**
 * Rellena `rgba` con el degradado del cielo por filas: el ángulo del rayo central de cada fila respecto del horizonte
 * (0º = color de horizonte, 90º = cénit); bajo el horizonte, el color de horizonte. Sin `vista` (entidad vacía), plano de horizonte.
 */
export function rellenarCielo({rgba, ancho, alto, vista, cielo}) {
  const {horizonte, cenit} = cielo;
  for (let py = 0; py < alto; py++) {
    let t = 0;
    if (vista) {
      const yc = (vista.cy - (py + 0.5)) / vista.foco;
      const dx = vista.F[0] + vista.U[0] * yc; const dy = vista.F[1] + vista.U[1] * yc; const dz = vista.F[2] + vista.U[2] * yc;
      const elevacion = Math.asin(Math.min(1, Math.max(-1, dy / Math.hypot(dx, dy, dz))));
      t = Math.min(1, Math.max(0, elevacion / (Math.PI / 2)));
    }
    const r = Math.round(horizonte[0] + (cenit[0] - horizonte[0]) * t);
    const g = Math.round(horizonte[1] + (cenit[1] - horizonte[1]) * t);
    const b = Math.round(horizonte[2] + (cenit[2] - horizonte[2]) * t);
    for (let px = 0; px < ancho; px++) {
      const o = (py * ancho + px) * 4;
      rgba[o] = r; rgba[o + 1] = g; rgba[o + 2] = b; rgba[o + 3] = 255;
    }
  }
}
