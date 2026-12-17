// Adaptador entre un fotograma del motor (pose + aspectos + paquete) y las llamadas de dibujo. Isomórfico.
// El motor emite los huesos y la visibilidad del rig con el prefijo `rig:`, los aspectos del rig con `rig: true` y los
// enlaces de attachable como `pose.enlaces[hueso] = 'rig:<hueso>'`; `malla.js` quiere `{geometria, pose, hueso}`. Aquí
// se separan las dos poses, se reconstruyen los enlaces y cada aspecto se convierte en una malla por capa de textura.
import {cargarGeometria} from './geometria.js';
import {construirMalla, matricesDeHuesos, punto} from './malla.js';
import {rasterizar, crearCamara} from './rasterizador.js';
import {SUPUESTOS_POR_DEFECTO} from '../animacion/supuestos.js';

const PREFIJO_RIG = 'rig:';
const esObjeto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/** `paquete.geometrias[id]` es la definición de una geometría (`{description, bones}`) o un archivo entero; `cargarGeometria` quiere un archivo. */
function comoDocumento(def, id) {
  if (!esObjeto(def) || Array.isArray(def['minecraft:geometry']) || esObjeto(def[id])) return def;
  return esObjeto(def.description) ? {format_version: '1.12.0', 'minecraft:geometry': [def]} : {[id]: def};
}

export function separarPose(pose) {
  const ent = {huesos: {}, visibilidad: {}};
  const rig = {huesos: {}, visibilidad: {}};
  for (const campo of ['huesos', 'visibilidad']) {
    for (const [k, v] of Object.entries(esObjeto(pose?.[campo]) ? pose[campo] : {})) {
      if (k.startsWith(PREFIJO_RIG)) rig[campo][k.slice(PREFIJO_RIG.length)] = v;
      else ent[campo][k] = v;
    }
  }
  if (Array.isArray(pose?.escala)) ent.escala = pose.escala;
  return {ent, rig};
}

/** Aspectos del rig, enlaces de attachable reconstruidos y las dos poses de un fotograma (lo comparten el dibujo y los localizadores). */
function prepararFotograma({paquete, fotograma, av}) {
  const {pose, aspectos} = fotograma ?? {};
  const {ent, rig: poseRig} = separarPose(pose);
  const caches = new Map();
  const geometriaDe = (paq, id) => {
    let c = caches.get(paq);
    if (!c) caches.set(paq, (c = new Map()));
    if (!c.has(id)) {
      const docs = paq?.geometrias ?? {};
      const clave = Object.hasOwn(docs, id) ? id : Object.keys(docs).find((k) => k.toLowerCase() === String(id).toLowerCase());
      if (clave === undefined) { av.aviso(`geometría ${id}: no está en el paquete`); c.set(id, null); }
      else c.set(id, cargarGeometria(comoDocumento(docs[clave], clave), clave, av));
    }
    return c.get(id);
  };
  const lista = Array.isArray(aspectos) ? aspectos : [];
  const rigs = lista.filter((a) => a.rig === true && a.geometria).map((a) => ({a, geo: geometriaDe(paquete?.rig, a.geometria)})).filter((x) => x.geo);

  // enlaces de cadena -> objetos
  const enlaces = {};
  const huesoEnRig = (nombre) => rigs.find((r) => r.geo.huesos.some((h) => h.nombre === nombre));
  for (const [hueso, destino] of Object.entries(esObjeto(pose?.enlaces) ? pose.enlaces : {})) {
    if (typeof destino !== 'string' || !destino.startsWith(PREFIJO_RIG)) { av.aviso(`enlace del hueso ${hueso}: valor no válido (se dibuja sin enlace)`); continue; }
    const nombre = destino.slice(PREFIJO_RIG.length);
    const r = huesoEnRig(nombre);
    if (!r) { av.aviso(`enlace del hueso ${hueso}: no hay un rig con el hueso ${nombre}; se dibuja sin enlace`); continue; }
    enlaces[hueso] = {geometria: r.geo, pose: poseRig, hueso: nombre};
  }
  return {lista, rigs, geometriaDe, poseRig, poseEnt: {...ent, enlaces}};
}

/**
 * Mallas (una por capa de textura, en orden) de un fotograma del motor.
 * `texturaDe(ruta, {rig})` devuelve `{ancho, alto, rgba}` o null. `avisos`: `{aviso, supuesto}`.
 * `ocultarRig`: no dibuja el rig del jugador (sus huesos siguen sirviendo de enlace a los attachables); lo usa la vista 'mano'.
 */
export function mallasDeFotograma({paquete, fotograma, texturaDe, avisos, ocultarRig = false}) {
  const av = avisos ?? {aviso() {}, supuesto() {}};
  const {lista, rigs, geometriaDe, poseRig, poseEnt} = prepararFotograma({paquete, fotograma, av});

  const mallas = [];
  const dibujar = (a, geo, p, paq, esRig) => {
    const capas = Array.isArray(a.texturas) && a.texturas.length ? a.texturas : [{textura: a.textura, material: a.material}];
    for (const capa of capas) {
      const tex = texturaDe?.(capa.textura, {rig: esRig}) ?? null;
      if (!tex) av.aviso(`textura ${capa.textura}: no disponible`);
      mallas.push(construirMalla(geo, p, {...a, textura: capa.textura, material: capa.material}, tex, av));
    }
  };
  if (!ocultarRig) for (const {a, geo} of rigs) dibujar(a, geo, poseRig, paquete.rig, true);
  for (const a of lista) {
    if (a.rig === true || !a.geometria) continue;
    const geo = geometriaDe(paquete, a.geometria);
    if (geo) dibujar(a, geo, poseEnt, paquete, false);
  }
  return mallas;
}

const SIN_AVISOS = {aviso() {}, supuesto() {}};

/**
 * Posición `[x,y,z]` (unidades del modelo) del localizador de un fotograma: el de los huesos de las geometrías de los aspectos
 * que no son del rig, con la pose y los enlaces del fotograma. Sin localizador, o si no existe, `[0,0,0]` (y aviso en el segundo caso).
 */
export function posicionDeLocalizador({paquete, fotograma, localizador, avisos}) {
  if (typeof localizador !== 'string' || localizador === '') return [0, 0, 0];
  const av = avisos ?? SIN_AVISOS;
  const {lista, geometriaDe, poseEnt} = prepararFotograma({paquete, fotograma, av});
  for (const a of lista) {
    if (a.rig === true || !a.geometria) continue;
    const geo = geometriaDe(paquete, a.geometria);
    for (const h of geo?.huesos ?? []) {
      const loc = Object.hasOwn(h.locators ?? {}, localizador) ? h.locators[localizador] : null;
      if (!loc) continue;
      const m = matricesDeHuesos(geo, poseEnt, av).get(h.nombre);
      if (m) return punto(m, [-loc[0], loc[1], loc[2]]);
    }
  }
  av.aviso(`partícula: localizador ${localizador} no existe en la geometría; se ancla al origen de la entidad`);
  return [0, 0, 0];
}

/**
 * Función `(emisor) => [x,y,z]|null` de anclas con memoria por emisor. Script (`ubicacion`): relativa a `posicionObservada` en
 * unidades del modelo (X negada); localizador: `posicionDeLocalizador` sobre `fotogramaEn(emisor.t_s)`; si no, el origen. El giro de la entidad no se aplica.
 */
export function crearAnclas({paquete, fotogramaEn, posicionObservada, avisos}) {
  const av = avisos ?? SIN_AVISOS;
  const memoria = new Map();
  const calcular = (em) => {
    const u = Array.isArray(em.ubicacion) ? {x: em.ubicacion[0], y: em.ubicacion[1], z: em.ubicacion[2]} : em.ubicacion; // los eventos de traza la llevan como [x, y, z]
    if (u && typeof u === 'object') {
      if (![u.x, u.y, u.z].every(Number.isFinite)) { av.aviso('partícula de script: ubicacion no finita; no se dibuja'); return null; }
      const p = posicionObservada;
      if (!Array.isArray(p) || p.length < 3 || !p.slice(0, 3).every(Number.isFinite)) {
        av.aviso('partícula de script: sin posición de la entidad observada; se ancla al origen de la entidad');
        return [0, 0, 0];
      }
      return [-(u.x - p[0]) * 16, (u.y - p[1]) * 16, (u.z - p[2]) * 16];
    }
    if (typeof em.localizador !== 'string' || em.localizador === '') return [0, 0, 0];
    try {
      return posicionDeLocalizador({paquete, fotograma: fotogramaEn(em.t_s), localizador: em.localizador, avisos: av});
    } catch (e) {
      av.aviso(`partícula: no se pudo anclar al localizador ${em.localizador} (${e?.message ?? e}); se ancla al origen de la entidad`);
      return [0, 0, 0];
    }
  };
  return (em) => {
    const k = Number.isInteger(em.indice) ? em.indice : em;
    if (!memoria.has(k)) memoria.set(k, calcular(em));
    return memoria.get(k);
  };
}

/** Dibuja un fotograma del motor. `tam`: número o `{ancho, alto}`. Devuelve `{ancho, alto, rgba}`. */
export function dibujarFotograma({paquete, fotograma, texturaDe, camara, tam = 256, avisos, fondo, umbralAlfa, escena}) {
  const mallas = mallasDeFotograma({paquete, fotograma, texturaDe, avisos, ocultarRig: camara?.vista === 'mano'});
  const ancho = typeof tam === 'number' ? tam : tam?.ancho;
  const alto = typeof tam === 'number' ? tam : tam?.alto;
  return rasterizar(mallas, camara ?? crearCamara(), {ancho, alto, fondo, umbralAlfa, ...(escena ? {escena} : {})}, avisos);
}

export const AVISO_IMAGEN_VACIA = 'imagen vacía: ningún píxel visible en las imágenes dibujadas (p. ej. textura invisible, objeto fuera de cuadro o un attachable visto en primera persona)';

/** ¿La imagen `{rgba}` no tiene ningún píxel con alfa > 0? (el rasterizador deja el fondo transparente) */
export function imagenVacia(img) {
  const d = img?.rgba;
  if (!d || d.length < 4) return true;
  for (let i = 3; i < d.length; i += 4) if (d[i] !== 0) return false;
  return true;
}

/** ¿La textura decodificada `{rgba}` es 100 % transparente? Solo lo afirma si hay píxeles y todos tienen alfa 0. */
export function texturaTransparente(tex) {
  const d = tex?.rgba;
  if (!d || d.length < 4) return false;
  for (let i = 3; i < d.length; i += 4) if (d[i] !== 0) return false;
  return true;
}

export const avisoTexturaTransparente = (ruta) => `textura ${ruta}: 100 % transparente (ningún píxel con alfa > 0)`;

const LARGO_BRAZO = 12; // el brazo del rig vanilla cuelga 12 unidades bajo su pivote; la cámara mira a ese extremo

/**
 * Cámara fija de la vista 'mano': el ojo cuelga del hueso `camara_mano.hueso` (por defecto `rightarm`) del rig vanilla,
 * así que sigue al brazo animado, y mira hacia el extremo del brazo. `pose` es la del fotograma (huesos del rig con el
 * prefijo `rig:`), `rig` el paquete del rig vanilla (`paquete.rig`) y `aspectos` los del fotograma (para saber qué
 * geometría es la del rig). Devuelve null (con aviso) si no hay rig o el hueso no existe.
 * Supuesto: no reproduce el espacio de vista del juego.
 */
export function camaraDeMano({pose, rig, supuestos, aspectos, avisos}) {
  const av = avisos ?? {aviso() {}, supuesto() {}};
  const cfg = {...SUPUESTOS_POR_DEFECTO.camara_mano, ...(esObjeto(supuestos?.camara_mano) ? supuestos.camara_mano : {})};
  const asp = (Array.isArray(aspectos) ? aspectos : []).find((a) => a.rig === true && a.geometria);
  const id = asp?.geometria ?? Object.keys(rig?.geometrias ?? {})[0];
  const docs = rig?.geometrias ?? {};
  const clave = id === undefined ? undefined : (Object.hasOwn(docs, id) ? id : Object.keys(docs).find((k) => k.toLowerCase() === String(id).toLowerCase()));
  if (clave === undefined) { av.aviso('vista mano: el rig vanilla no trae geometría; se usa la cámara de tercera persona'); return null; }
  const geo = cargarGeometria(comoDocumento(docs[clave], clave), clave, av);
  const hueso = geo?.huesos.find((h) => h.nombre.toLowerCase() === String(cfg.hueso).toLowerCase());
  if (!hueso) { av.aviso(`vista mano: el rig no tiene el hueso ${cfg.hueso}; se usa la cámara de tercera persona`); return null; }
  const m = matricesDeHuesos(geo, separarPose(pose).rig, av).get(hueso.nombre);
  const piv = [-hueso.pivote[0], hueso.pivote[1], hueso.pivote[2]];
  const [dx, dy, dz] = cfg.desplazamiento;
  // El ojo sigue la posición del pivote animado (y la de sus huesos padre) pero conserva la orientación de reposo: así
  // el giro del brazo se ve como movimiento del objeto en la imagen, que es lo que se quiere revisar.
  const base = punto(m, piv);
  const ojo = [base[0] + dx, base[1] + dy, base[2] + dz];
  av.supuesto(`vista mano: cámara fija a ${cfg.desplazamiento.join(', ')} del pivote del hueso ${hueso.nombre} del rig vanilla (sigue su posición animada, no su giro), mirando al extremo del brazo en reposo, campo de visión ${cfg.campoDeVision}º; no reproduce el espacio de vista del juego; el rig del jugador no se dibuja, solo los attachables`);
  let adelante = [-dx, -LARGO_BRAZO - dy, -dz];
  if (Math.hypot(...adelante) < 1e-6) {
    av.aviso('vista mano: el desplazamiento deja el ojo sobre el extremo del brazo (dirección de mira nula); se mira hacia +Z');
    adelante = [0, 0, 1];
  }
  return crearCamara({vista: 'mano', ojo, adelante, campoDeVision: cfg.campoDeVision});
}

/**
 * Cámara de un fotograma. `vista` 'tercera' | 'primera' | 'mano'; para 'mano' sin rig vanilla deja el aviso
 * `sin cliente vanilla` y vuelve a la tercera persona. `rotacion`: [pitch, yaw] de `camara_rotacion`.
 */
export function camaraDeFotograma({vista, fotograma, paquete, supuestos, rotacion, avisos}) {
  const rot = Array.isArray(rotacion) ? rotacion : [0, 0];
  const manual = rot[0] || rot[1] ? {pitch: rot[0], yaw: rot[1]} : {};
  if (vista === 'mano') {
    if (!paquete?.rig) avisos?.aviso('vista mano: sin cliente vanilla (no hay rig del jugador); se dibuja solo el attachable con la cámara de tercera persona');
    else {
      const c = camaraDeMano({pose: fotograma?.pose, rig: paquete.rig, aspectos: fotograma?.aspectos, supuestos, avisos});
      if (c) {
        if (manual.pitch || manual.yaw) avisos?.aviso('vista mano: camara_rotacion no se aplica (la cámara de mano es fija; usa camara_mano.desplazamiento)');
        return c;
      }
    }
    return crearCamara({vista: 'tercera', ...manual});
  }
  return crearCamara({vista, ...manual});
}
