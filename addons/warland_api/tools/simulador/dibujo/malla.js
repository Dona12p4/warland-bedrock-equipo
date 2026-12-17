// Geometría (Task 5) + Pose + Aspecto -> caras (quads) en el espacio del modelo. Isomórfico: sin imports de Node.
// Convención: espacio de Blockbench (el del juego tras el volteo de Bedrock): X del archivo NEGADA, Y arriba, +Z sur,
// diestro; el frente de la criatura es la cara "norte" (-Z). Conversión archivo -> espacio de malla: puntos y pivotes
// (x,y,z) -> (-x,y,z); ángulos de hueso, de cubo y de la pose (rx,ry,rz) -> (-rx,-ry,rz); `pos` de la pose (x,y,z) -> (-x,y,z).
// Las caras conservan su nombre (la cara "east" del archivo queda en +X del espacio de malla). Referencia: Blockbench.
// Matrices afines de 3x4 por filas (12 números): [r00 r01 r02 tx, r10 r11 r12 ty, r20 r21 r22 tz].

const RAD = Math.PI / 180;
export const IDENTIDAD = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];

export function multiplicar(a, b) {
  const m = new Array(12);
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) {
      m[r * 4 + c] = a[r * 4] * b[c] + a[r * 4 + 1] * b[4 + c] + a[r * 4 + 2] * b[8 + c] + (c === 3 ? a[r * 4 + 3] : 0);
    }
  }
  return m;
}
const traslacion = (x, y, z) => [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z];
const escala = (x, y, z) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0];
function rotacion(rx, ry, rz) { // Rz · Ry · Rx (grados): primero X, luego Y, luego Z
  const [cx, sx, cy, sy, cz, sz] = [Math.cos(rx * RAD), Math.sin(rx * RAD), Math.cos(ry * RAD), Math.sin(ry * RAD), Math.cos(rz * RAD), Math.sin(rz * RAD)];
  const mx = [1, 0, 0, 0, 0, cx, -sx, 0, 0, sx, cx, 0];
  const my = [cy, 0, sy, 0, 0, 1, 0, 0, -sy, 0, cy, 0];
  const mz = [cz, -sz, 0, 0, sz, cz, 0, 0, 0, 0, 1, 0];
  return multiplicar(mz, multiplicar(my, mx));
}
export const punto = (m, p) => [
  m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3],
  m[4] * p[0] + m[5] * p[1] + m[6] * p[2] + m[7],
  m[8] * p[0] + m[9] * p[1] + m[10] * p[2] + m[11],
];
export const lineal = (m, v) => [
  m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
  m[4] * v[0] + m[5] * v[1] + m[6] * v[2],
  m[8] * v[0] + m[9] * v[1] + m[10] * v[2],
];
const normalizar = (v) => {
  const l = Math.hypot(v[0], v[1], v[2]);
  return l > 1e-12 ? [v[0] / l, v[1] / l, v[2] / l] : [0, 0, 0];
};

const esObjeto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
function vec(v, defecto) {
  const s = [];
  for (let i = 0; i < 3; i++) s.push(Array.isArray(v) && typeof v[i] === 'number' && Number.isFinite(v[i]) ? v[i] : defecto[i]);
  return s;
}

/**
 * Matriz de mundo de cada hueso (Map nombre -> matriz). Local = T(pivote)·T(pos)·R(rot hueso + rot pose)·S(esc)·T(-pivote);
 * mundo = mundo(padre)·local. Un hueso con `pose.enlaces[nombre] = {geometria, pose, hueso}` (hueso de attachable
 * enlazado al rig) toma como padre la matriz de mundo de ese hueso del rig (supuesto: coordenadas del attachable en el
 * espacio del rig).
 */
export function matricesDeHuesos(geo, pose, avisos) {
  const mats = new Map();
  const porNombre = new Map(geo.huesos.map((h) => [h.nombre, h]));
  const huesosPose = esObjeto(pose?.huesos) ? pose.huesos : {};
  const enlaces = esObjeto(pose?.enlaces) ? pose.enlaces : {};
  // `pose.escala` [sx, sy, sz] (scripts.scale): escala visual de la entidad respecto del origen del modelo
  const sc = vec(pose?.escala, [1, 1, 1]);
  const raiz = sc[0] === 1 && sc[1] === 1 && sc[2] === 1 ? IDENTIDAD : escala(sc[0], sc[1], sc[2]);
  for (const nombre of geo.orden) {
    const h = porNombre.get(nombre);
    if (!h) continue;
    const p = esObjeto(huesosPose[nombre]) ? huesosPose[nombre] : {};
    const pos = vec(p.pos, [0, 0, 0]); pos[0] = -pos[0];
    const rot = vec(p.rot, [0, 0, 0]); rot[0] = -rot[0]; rot[1] = -rot[1];
    const hrot = [-h.rotacion[0], -h.rotacion[1], h.rotacion[2]];
    const esc = vec(p.esc, [1, 1, 1]);
    const px = -h.pivote[0]; const py = h.pivote[1]; const pz = h.pivote[2];
    let local = traslacion(px + pos[0], py + pos[1], pz + pos[2]);
    local = multiplicar(local, rotacion(hrot[0] + rot[0], hrot[1] + rot[1], hrot[2] + rot[2]));
    local = multiplicar(local, escala(esc[0], esc[1], esc[2]));
    local = multiplicar(local, traslacion(-px, -py, -pz));
    let padre = h.padre !== null ? (mats.get(h.padre) ?? IDENTIDAD) : raiz;
    const e = enlaces[nombre];
    if (e !== undefined && e !== null && !(esObjeto(e) && e.geometria && Array.isArray(e.geometria.huesos))) {
      avisos?.aviso(`enlace del hueso ${nombre}: valor no válido (se espera {geometria, pose, hueso}); se dibuja sin enlace`);
    } else if (e) {
      const rig = matricesDeHuesos(e.geometria, e.pose, avisos);
      const clave = String(e.hueso ?? '').toLowerCase();
      if (rig.has(clave)) padre = multiplicar(rig.get(clave), raiz);
      else avisos?.aviso(`enlace del hueso ${nombre}: el rig no tiene el hueso ${e.hueso}`);
    }
    mats.set(nombre, multiplicar(padre, local));
  }
  return mats;
}

const NORMALES = {norte: [0, 0, -1], sur: [0, 0, 1], este: [1, 0, 0], oeste: [-1, 0, 0], arriba: [0, 1, 0], abajo: [0, -1, 0]};

/** Regiones UV de la caja estándar de Bedrock: [u, v, ancho, alto] en unidades de la geometría. */
function regionesCaja(u, v, w, h, d, espejo) {
  const r = {
    arriba: [u + d, v, w, d], abajo: [u + d + w, v, w, d],
    este: [u, v + d, d, h], norte: [u + d, v + d, w, h], oeste: [u + d + w, v + d, d, h], sur: [u + 2 * d + w, v + d, w, h],
  };
  if (!espejo) return r;
  const m = {};
  for (const k of Object.keys(r)) {
    const origen = k === 'este' ? r.oeste : k === 'oeste' ? r.este : r[k];
    m[k] = [origen[0] + origen[2], origen[1], -origen[2], origen[3]];
  }
  return m;
}

/** Caras del cubo (ya inflado): punto P en (u=0,v=0) y vectores de recorrido de u y de v. */
function ejesCaras(x0, y0, z0, x1, y1, z1, porCara) {
  const W = x1 - x0; const H = y1 - y0; const D = z1 - z0;
  // Verificado con un render de Blockbench (cara superior): en UV por cara, arriba arranca en la esquina (x1,z1) y
  // recorre -X y -Z; en UV por caja arranca en la opuesta (Blockbench exporta la caja como cara con tamaño negativo).
  // Abajo se deduce igual (no hay vista inferior en el render de referencia).
  const udArriba = porCara ? [[x1, y1, z1], [-W, 0, 0], [0, 0, -D]] : [[x0, y1, z0], [W, 0, 0], [0, 0, D]];
  const udAbajo = porCara ? [[x1, y0, z0], [-W, 0, 0], [0, 0, D]] : [[x0, y0, z1], [W, 0, 0], [0, 0, -D]];
  return {
    norte: [[x1, y1, z0], [-W, 0, 0], [0, -H, 0]],
    sur: [[x0, y1, z1], [W, 0, 0], [0, -H, 0]],
    este: [[x1, y1, z1], [0, 0, -D], [0, -H, 0]],
    oeste: [[x0, y1, z0], [0, 0, D], [0, -H, 0]],
    arriba: udArriba,
    abajo: udAbajo,
  };
}

/**
 * Devuelve `{caras, textura, huesos, envolver}`. `huesos` (nombre -> {matriz, pivote}) sirve a la cámara de primera
 * persona; `envolver` es true si hay `uvAnim` (el muestreo repite la textura en vez de limitarse al borde).
 */
export function construirMalla(geo, pose, aspecto, textura, avisos) {
  const av = avisos ?? {aviso() {}, supuesto() {}};
  const ya = new Set();
  const una = (clave, texto) => { if (!ya.has(clave)) { ya.add(clave); av.aviso(texto); } };
  let tex = textura;
  if (!tex || !(tex.ancho >= 1) || !(tex.alto >= 1) || !tex.rgba || tex.rgba.length < tex.ancho * tex.alto * 4) {
    av.aviso(`geometría ${geo.id}: textura ausente o inválida (se usa un texel magenta)`);
    tex = {ancho: 1, alto: 1, rgba: new Uint8Array([255, 0, 255, 255])};
  }
  const escU = tex.ancho / geo.anchoTextura;
  const escV = tex.alto / geo.altoTextura;
  if (Math.abs(escU - escV) > 1e-9) {
    av.aviso(`geometría ${geo.id}: textura ${tex.ancho}x${tex.alto} con proporciones distintas a las de la geometría (${geo.anchoTextura}x${geo.altoTextura}); se escala cada eje por separado`);
  } else if (Math.abs(escU - 1) > 1e-9) {
    av.supuesto(`geometría ${geo.id}: textura ${tex.ancho}x${tex.alto} escalada desde ${geo.anchoTextura}x${geo.altoTextura}`);
  }
  const anim = esObjeto(aspecto?.uvAnim) ? aspecto.uvAnim : null;
  const num2 = (v, d) => [0, 1].map((i) => (Array.isArray(v) && typeof v[i] === 'number' && Number.isFinite(v[i]) ? v[i] : d[i]));
  const desp = anim ? num2(anim.desp, [0, 0]) : [0, 0];
  const escAnim = anim ? num2(anim.esc, [1, 1]) : [1, 1];
  const material = typeof aspecto?.material === 'string' ? aspecto.material : '';

  const mats = matricesDeHuesos(geo, pose, av);
  const visibilidad = esObjeto(pose?.visibilidad) ? pose.visibilidad : {};
  const caras = [];
  const huesosSalida = {};

  const mapearUv = (u, v) => {
    let pu = u * escU;
    let pv = v * escV;
    if (anim) {
      pu = ((pu / tex.ancho) * escAnim[0] + desp[0]) * tex.ancho;
      pv = ((pv / tex.alto) * escAnim[1] + desp[1]) * tex.alto;
    }
    return [pu, pv];
  };

  for (const hueso of geo.huesos) {
    const matriz = mats.get(hueso.nombre) ?? IDENTIDAD;
    huesosSalida[hueso.nombre] = {matriz, pivote: [-hueso.pivote[0], hueso.pivote[1], hueso.pivote[2]]};
  }
  for (const nombre of geo.orden) {
    const hueso = geo.huesos.find((h) => h.nombre === nombre);
    if (!hueso) continue;
    const matriz = mats.get(nombre) ?? IDENTIDAD;
    if (hueso.nunca_dibujar || visibilidad[nombre] === false) continue;
    for (const cubo of hueso.cubos) {
      const [ox, oy, oz] = cubo.origen;
      const [w, h, d] = cubo.tamano;
      if (w === 0 && h === 0 && d === 0) { una('cubo0', `geometría ${geo.id}: cubo de tamaño 0 en el hueso ${hueso.nombre} (se omite)`); continue; }
      const inf = cubo.inflar;
      const ejes = ejesCaras(-(ox + w) - inf, oy - inf, oz - inf, -ox + inf, oy + h + inf, oz + d + inf, cubo.uv.tipo !== 'caja');
      let regiones;
      if (cubo.uv.tipo === 'caja') {
        regiones = regionesCaja(cubo.uv.u, cubo.uv.v, w, h, d, cubo.espejo);
      } else {
        regiones = {};
        for (const [cara, c] of Object.entries(cubo.uv.caras)) regiones[cara] = [c.u, c.v, c.ancho, c.alto];
      }
      const cpx = -cubo.pivote[0]; const cpy = cubo.pivote[1]; const cpz = cubo.pivote[2];
      let m = matriz;
      if (cubo.rotacion[0] || cubo.rotacion[1] || cubo.rotacion[2]) {
        const rc = multiplicar(traslacion(cpx, cpy, cpz), multiplicar(rotacion(-cubo.rotacion[0], -cubo.rotacion[1], cubo.rotacion[2]), traslacion(-cpx, -cpy, -cpz)));
        m = multiplicar(matriz, rc);
      }
      for (const cara of Object.keys(NORMALES)) {
        const reg = regiones[cara];
        if (!reg) continue;
        const [P, du, dv] = ejes[cara];
        const q = [P, [P[0] + du[0], P[1] + du[1], P[2] + du[2]],
          [P[0] + du[0] + dv[0], P[1] + du[1] + dv[1], P[2] + du[2] + dv[2]], [P[0] + dv[0], P[1] + dv[1], P[2] + dv[2]]];
        const [u0, v0, uw, vh] = reg;
        caras.push({
          vertices: q.map((p) => punto(m, p)),
          uv: [mapearUv(u0, v0), mapearUv(u0 + uw, v0), mapearUv(u0 + uw, v0 + vh), mapearUv(u0, v0 + vh)],
          normal: normalizar(lineal(m, NORMALES[cara])),
          material,
          hueso: hueso.nombre,
        });
      }
    }
  }
  const t = aspecto?.tinte;
  const tinte = Array.isArray(t) && t.length >= 4 && t.slice(0, 4).every((n) => typeof n === 'number' && Number.isFinite(n)) ? t.slice(0, 4) : null;
  return {caras, textura: tex, huesos: huesosSalida, envolver: anim !== null, tinte};
}
