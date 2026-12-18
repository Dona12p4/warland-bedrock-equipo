// Construye el `PaqueteCriatura` (JSON puro) de una entidad o attachable a partir de las fuentes, y sirve los bytes
// de texturas y sonidos. Todo se resuelve por el `Conjunto` (nunca uniendo texto del cliente a una ruta).
import {duracionOgg, OggNoAnalizable} from '../packs/ogg.js';
import {decodificarImagen} from '../packs/imagen.mjs';
import {medirTga} from '../packs/tga.js';
import {medirImagen} from '../render/imagen.js';
import {tokenizarMolang, duracionesFijas} from '../packs/molang_lexico.js';
import {pngDesdeRgba} from '../muestras/png.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {parsearJsonBedrock} from '../packs/json_bedrock.js';
import {bpDelPack} from '../packs/mundo.mjs';
import {avisar, addonDe, asegurarCategoria, definicionDe} from './fuentes_criaturas.mjs';
import {avisoSonido} from './aviso_sonido.js';

export class ErrorCriatura extends Error {
  constructor(mensaje) {
    super(mensaje);
    this.name = 'ErrorCriatura';
  }
}

const esObjeto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const lista = (v) => (Array.isArray(v) ? v : v === undefined || v === null ? [] : [v]);
const cadenas = (obj) => (esObjeto(obj) ? Object.fromEntries(Object.entries(obj).filter(([, v]) => typeof v === 'string')) : {});
const ES_CONTROLADOR = /^controller\.animation\./i;
const EXT_AUDIO = ['.ogg', '.wav', '.fsb'];
const ES_MOLANG = /(^|[^a-z0-9_.])(q|query|v|variable|t|temp|math|c|context)\./i;
const PROFUNDIDAD_MAX = 24;

function textosMolang(valor, salida, prof = 0) {
  if (prof > PROFUNDIDAD_MAX) return;
  if (typeof valor === 'string') { if (ES_MOLANG.test(valor)) salida.push(valor); } else if (Array.isArray(valor)) {
    for (const v of valor) textosMolang(v, salida, prof + 1);
  } else if (esObjeto(valor)) {
    for (const v of Object.values(valor)) textosMolang(v, salida, prof + 1);
  }
}

/** Variantes de una definición de sonido, en orden: `{nombre, peso, crudo}` (`crudo` = la cadena u objeto original). */
function variantesDeSonido(def) {
  const salida = [];
  for (const s of lista(def && def.sounds)) {
    const nombre = typeof s === 'string' ? s : esObjeto(s) && typeof s.name === 'string' ? s.name : undefined;
    if (!nombre) continue;
    const w = esObjeto(s) ? s.weight : undefined;
    salida.push({nombre, peso: typeof w === 'number' && Number.isFinite(w) && w > 0 ? w : 1, crudo: s});
  }
  return salida;
}

/** Archivos de audio de una definición de sonido: nombres de `sounds` (cadena u objeto con `name`). */
const archivosDeSonido = (def) => variantesDeSonido(def).map((v) => v.nombre);

function candidatosAudio(nombre) {
  const base = nombre.replace(/\\/g, '/');
  return EXT_AUDIO.some((x) => base.toLowerCase().endsWith(x)) ? [base] : EXT_AUDIO.map((x) => base + x);
}

function buscarAudio(conjunto, nombre) {
  for (const c of candidatosAudio(nombre)) {
    const r = conjunto.buscarArchivo(c);
    if (r) return r;
  }
  return undefined;
}

function resolverSonido(f, id) {
  const d = f.conjunto.resolver('sonidos', id);
  return d ? {d, def: definicionDe(f, 'sonidos', d)} : undefined;
}

function entradaDe(f, id, pack, tipo) {
  const clave = String(id).toLowerCase();
  const candidatas = f.candidatas.filter((c) => c.id.toLowerCase() === clave && (!tipo || c.tipo === tipo));
  const elegida = pack === undefined ? candidatas[0] : candidatas.find((c) => c.indice.fuente.nombre === pack);
  if (elegida) return elegida;
  if (!f.conjunto.hayVanilla) return undefined;
  // criatura solo vanilla (p. ej. el rig del jugador)
  for (const [categoria, t] of [['entidades', 'entidad'], ['attachables', 'attachable']]) {
    if (tipo && t !== tipo) continue;
    const r = f.conjunto.resolver(categoria, id);
    if (r && r.indice.fuente.tipo === 'vanilla' && (pack === undefined || pack === 'vanilla')) {
      return {id: r.id, tipo: t, indice: r.indice, archivo: r.archivo, def: r.def};
    }
  }
  return undefined;
}

function descripcionDe(def, aviso) {
  const d = esObjeto(def) && esObjeto(def.description) ? def.description : {};
  const scripts = esObjeto(d.scripts) ? d.scripts : {};
  const rcs = lista(d.render_controllers).map((r) => {
    if (typeof r === 'string') return {id: r};
    if (esObjeto(r)) {
      const [id, cond] = Object.entries(r)[0] ?? [];
      return id ? (typeof cond === 'string' ? {id, condicion: cond} : {id}) : undefined;
    }
    return undefined;
  }).filter(Boolean);
  const animate = lista(scripts.animate).map((a) => {
    if (typeof a === 'string') return {nombre: a};
    if (esObjeto(a)) {
      const [nombre, cond] = Object.entries(a)[0] ?? [];
      return nombre ? (typeof cond === 'string' ? {nombre, condicion: cond} : {nombre}) : undefined;
    }
    return undefined;
  }).filter(Boolean);
  const propiedades = {};
  for (const [k, v] of Object.entries(esObjeto(d.properties) ? d.properties : {})) {
    if (!esObjeto(v)) { aviso(`propiedad ${k} no es un objeto; se ignora`); continue; }
    propiedades[k] = {tipo: v.type, defecto: v.default};
  }
  return {
    geometria: cadenas(d.geometry),
    texturas: cadenas(d.textures),
    materiales: cadenas(d.materials),
    animaciones: cadenas(d.animations),
    render_controllers: rcs,
    scripts: {
      initialize: lista(scripts.initialize).filter((s) => typeof s === 'string'),
      pre_animation: lista(scripts.pre_animation).filter((s) => typeof s === 'string'),
      animate,
    },
    propiedades,
    efectosSonido: cadenas(d.sound_effects),
    efectosParticula: cadenas(d.particle_effects),
  };
}

/** Todos los ids de efecto de sonido de las animaciones (clave corta de `sound_effects` de la criatura o id directo). */
function efectosDe(def) {
  const se = def && def.sound_effects;
  const entradas = Array.isArray(se) ? se : esObjeto(se) ? Object.values(se) : [];
  const salida = [];
  for (const e of entradas) for (const x of lista(e)) if (esObjeto(x) && typeof x.effect === 'string') salida.push(x.effect);
  return salida;
}

/** Propiedades de las entidades de un BP (`entities/**\/*.json`): `{identificador en minúsculas: description.properties}`; se lee una vez por BP. */
function entidadesDelBp(f, dirBp) {
  if (f.cacheBp.has(dirBp)) return f.cacheBp.get(dirBp);
  const mapa = new Map();
  const andar = (dir, prof) => {
    let entradas;
    try { entradas = fs.readdirSync(dir, {withFileTypes: true}); } catch { return; }
    for (const e of entradas.sort((a, b) => (a.name < b.name ? -1 : 1))) {
      const ruta = path.join(dir, e.name);
      if (e.isDirectory()) { if (prof < 6) andar(ruta, prof + 1); continue; }
      if (!/\.json$/i.test(e.name)) continue;
      try {
        const d = parsearJsonBedrock(fs.readFileSync(ruta, 'utf8'), e.name)?.['minecraft:entity']?.description;
        if (esObjeto(d) && typeof d.identifier === 'string' && !mapa.has(d.identifier.toLowerCase())) mapa.set(d.identifier.toLowerCase(), esObjeto(d.properties) ? d.properties : {});
      } catch { /* un JSON roto del BP no impide el resto */ }
    }
  };
  andar(path.join(dirBp, 'entities'), 0);
  if (f.cacheBp.size >= 8) f.cacheBp.delete(f.cacheBp.keys().next().value);
  f.cacheBp.set(dirBp, mapa);
  return mapa;
}

/** Propiedades declaradas por el BP de la entidad (`undefined` sin BP o sin la entidad). Las del RP, si las hay, mandan. */
function propiedadesDelBp(f, entrada) {
  const fuente = entrada.indice.fuente;
  if (!fuente.dir || fuente.tipo === 'vanilla') return {sinFuente: true};
  const dirBp = bpDelPack(fuente.dir, fuente.uuid, {dirMundo: f.dirMundo});
  if (!dirBp) return {};
  const props = entidadesDelBp(f, dirBp).get(entrada.id.toLowerCase());
  return props === undefined ? {bp: true} : {bp: true, props};
}

/** Archivo hallado solo si está bajo `sounds/` (una definición hostil no puede apuntar a otras carpetas). */
const dentroDeSounds = (h) => h && /^sounds\//i.test(h.nombre) ? h : undefined;

/**
 * Resuelve el sonido `id` de `sound_definitions` (único resolvedor del menú, la vista previa y la exportación). Sin
 * `conDuracion` no se leen bytes de audio. Ver los contratos del plan de sonido (motivos, `existe`, `reproducible`).
 */
export function resolverSonidoUi(f, id, {conDuracion = false} = {}) {
  asegurarCategoria(f, 'sonidos');
  const r = typeof id === 'string' && id ? resolverSonido(f, id) : undefined;
  if (!r || !r.def) return {id, ok: false, motivo: 'sin definición', archivos: [], volumen: 1, tono: 1};
  const archivos = [];
  const duraciones = [];
  variantesDeSonido(r.def).forEach((v, i) => {
    const hallado = dentroDeSounds(buscarAudio(f.conjunto, v.nombre));
    const ajustes = ajustesSonido(f, id, () => {}, i);
    archivos.push({
      nombre: hallado ? hallado.nombre : candidatosAudio(v.nombre)[0],
      existe: !!hallado,
      reproducible: !!hallado && /\.(ogg|wav)$/i.test(hallado.nombre),
      peso: v.peso, volumen: ajustes.volumen, tono: ajustes.tono,
    });
    if (!conDuracion) return;
    let d = null;
    if (hallado && /\.ogg$/i.test(hallado.nombre)) {
      const bytes = hallado.fuente.leer(hallado.nombre);
      try { if (bytes) d = duracionOgg(bytes).segundos; } catch (e) { if (!(e instanceof OggNoAnalizable)) throw e; }
    }
    duraciones.push(d);
  });
  const ok = archivos.some((a) => a.reproducible);
  const motivo = !ok ? (archivos.some((a) => a.existe) ? 'formato no reproducible' : 'sin archivo') : archivos.some((a) => !a.reproducible) ? (archivos.some((a) => a.existe && !a.reproducible) ? 'formato no reproducible' : 'sin archivo') : undefined;
  return {
    id, ok, ...(motivo ? {motivo} : {}), archivos,
    volumen: archivos[0]?.volumen ?? 1, tono: archivos[0]?.tono ?? 1,
    ...(conDuracion ? {duraciones_s: duraciones} : {}),
  };
}

/** Resuelve ids de sonido con la duración real de cada .ogg; los avisos van sin prefijo (texto único de `avisoSonido`). */
function resolverSonidos(f, ids, aviso, sonidos = {}) {
  for (const id of ids) {
    if (Object.hasOwn(sonidos, id)) continue;
    const r = resolverSonidoUi(f, id, {conDuracion: true});
    if (r.motivo === 'sin definición') { aviso(avisoSonido(id, r.motivo)); continue; }
    sonidos[id] = {archivos: r.archivos.map((a) => a.nombre), duraciones_s: r.duraciones_s, ...(r.ok ? {} : {motivo: r.motivo})};
    if (r.motivo) aviso(avisoSonido(id, r.motivo));
  }
  return sonidos;
}

/** Ids de efecto de partícula de todos los `particle_effects` (clips y controladores; búsqueda recursiva de la clave). */
function efectosDeParticula(valor, salida, enParticulas = false, prof = 0) {
  if (prof > PROFUNDIDAD_MAX) return;
  if (Array.isArray(valor)) { for (const v of valor) efectosDeParticula(v, salida, enParticulas, prof + 1); return; }
  if (!esObjeto(valor)) return;
  for (const [k, v] of Object.entries(valor)) {
    if (enParticulas && k === 'effect' && typeof v === 'string') salida.push(v);
    else efectosDeParticula(v, salida, enParticulas || k === 'particle_effects', prof + 1);
  }
}

/** Resuelve efectos de partícula por id completo; añade la definición y sus texturas medibles. */
function resolverParticulas(f, ids, aviso, particulas, texturas) {
  asegurarCategoria(f, 'particulas');
  asegurarCategoria(f, 'texturas');
  for (const id of ids) {
    if (Object.hasOwn(particulas, id)) continue;
    const r = f.conjunto.resolver('particulas', id);
    const def = r && definicionDe(f, 'particulas', r);
    if (!esObjeto(def)) { aviso(`la partícula ${id} no se resuelve (si es vanilla, hace falta el cliente instalado)`); continue; }
    particulas[id] = def;
    const ruta = def.description?.basic_render_parameters?.texture;
    if (typeof ruta !== 'string' || Object.hasOwn(texturas, ruta)) continue;
    const t = f.conjunto.textura(ruta);
    const bytes = t && f.conjunto.leer(t.indice, t.archivo);
    const dim = bytes && (/\.tga$/i.test(t.archivo) ? medirTga(bytes) : medirImagen(bytes));
    if (dim) texturas[ruta] = {ancho: dim.ancho, alto: dim.alto};
    else aviso(`la textura ${ruta} (partícula ${id}) no se encuentra o no se puede medir`);
  }
}

function construir(f, entrada, {conRig, particulas: conPart = false}) {
  const pack = entrada.indice.fuente.nombre;
  const avisos = [];
  const aviso = (t) => avisos.push(`${pack}: ${entrada.id}: ${t}`);
  for (const c of ['geometrias', 'animaciones', 'controladores', 'renderControllers', 'sonidos', 'texturas']) asegurarCategoria(f, c);
  const def = entrada.def ?? definicionDe(f, entrada.tipo === 'entidad' ? 'entidades' : 'attachables', entrada);
  const desc = descripcionDe(def, aviso);
  const {efectosSonido, efectosParticula, ...descripcion} = desc;
  const conBp = entrada.tipo === 'entidad' ? propiedadesDelBp(f, entrada) : {sinFuente: true};
  for (const [k, v] of Object.entries(conBp.props ?? {})) {
    if (!esObjeto(v)) continue;
    if (Object.hasOwn(descripcion.propiedades, k)) continue;
    descripcion.propiedades[k] = {tipo: v.type, defecto: v.default, ...(v.range !== undefined ? {rango: v.range} : {}), ...(v.values !== undefined ? {valores: v.values} : {}), ...(v.client_sync !== undefined ? {client_sync: v.client_sync} : {})};
  }

  const geometrias = {};
  const agregarGeometria = (id, nivel = 0) => {
    const base = id.split(':')[0];
    const clave = base.toLowerCase();
    if (nivel > 8 || Object.keys(geometrias).some((k) => k.toLowerCase() === clave)) return;
    const r = f.conjunto.resolver('geometrias', base);
    const g = r && definicionDe(f, 'geometrias', r);
    if (!g) { aviso(`la geometría ${id} no se resuelve`); return; }
    geometrias[r.id] = g;
    if (typeof g.padre === 'string') agregarGeometria(g.padre, nivel + 1);
  };
  for (const id of Object.values(desc.geometria)) agregarGeometria(id);
  if (!Object.keys(desc.geometria).length) aviso('sin geometría');

  const animaciones = {};
  const controladores = {};
  for (const id of Object.values(desc.animaciones)) {
    const esCtl = ES_CONTROLADOR.test(id);
    const r = f.conjunto.resolver(esCtl ? 'controladores' : 'animaciones', id);
    const d = r && definicionDe(f, esCtl ? 'controladores' : 'animaciones', r);
    if (!d) { aviso(`${esCtl ? 'controlador' : 'animación'} ${id} no se resuelve`); continue; }
    (esCtl ? controladores : animaciones)[r.id] = d;
  }
  const renderControllers = {};
  for (const {id} of desc.render_controllers) {
    const r = f.conjunto.resolver('renderControllers', id);
    const d = r && definicionDe(f, 'renderControllers', r);
    if (!d) { aviso(`render controller ${id} no se resuelve`); continue; }
    renderControllers[r.id] = d;
  }

  const texturas = {};
  for (const ruta of new Set(Object.values(desc.texturas))) {
    const t = f.conjunto.textura(ruta);
    if (!t) { aviso(`la textura ${ruta} no se encuentra`); continue; }
    const bytes = f.conjunto.leer(t.indice, t.archivo);
    const dim = bytes && (/\.tga$/i.test(t.archivo) ? medirTga(bytes) : medirImagen(bytes));
    if (!dim) { aviso(`la textura ${t.archivo} no se puede medir`); continue; }
    texturas[ruta] = {ancho: dim.ancho, alto: dim.alto};
  }

  // Sonidos: los de la criatura y los `effect` de sus animaciones (clave corta de `sound_effects` o id directo).
  const ids = new Set(Object.values(efectosSonido));
  for (const a of Object.values(animaciones)) for (const e of efectosDe(a)) ids.add(efectosSonido[e] ?? e);
  const sonidos = resolverSonidos(f, ids, (t) => avisos.push(t));

  // Partículas (solo con la bandera): el nombre corto se resuelve con `description.particle_effects`; un id con `:` va tal cual.
  let extraParticulas = {};
  if (conPart) {
    const cortos = [];
    efectosDeParticula([animaciones, controladores], cortos);
    const ids = new Set(cortos.map((c) => (Object.hasOwn(efectosParticula, c) ? efectosParticula[c] : c)));
    if (ids.size) {
      const particulas = {};
      resolverParticulas(f, ids, aviso, particulas, texturas);
      extraParticulas = {particulas, efectosParticula};
    }
  }

  // Duraciones fijas de todas las expresiones Molang de la criatura.
  const textos = [];
  textosMolang([def && def.description, animaciones, controladores, renderControllers], textos);
  if (!conBp.sinFuente && !conBp.props && textos.some((t) => /\b(q|query)\.property\s*\(/i.test(t))) {
    aviso(conBp.bp ? 'el BP no define esta entidad: sus propiedades por defecto se desconocen' : 'sin BP asociado al pack: las propiedades por defecto se desconocen (q.property se supone 0)');
  }
  const fijas = [];
  const vistas = new Set();
  for (const t of textos) {
    let tokens;
    try { tokens = tokenizarMolang(t); } catch { continue; }
    for (const d of duracionesFijas(tokens)) {
      const k = `${d.valor}\0${d.forma}\0${d.query}`;
      if (!vistas.has(k)) { vistas.add(k); fijas.push(d); }
    }
  }

  let rig = null;
  if (conRig && entrada.tipo === 'attachable') rig = rigJugador(f);
  return {
    id: entrada.id, tipo: entrada.tipo, addon: addonDe(entrada.id, pack), pack,
    descripcion, geometrias, animaciones, controladores, renderControllers, sonidos, texturas,
    duracionesFijas: fijas, rig, avisos, ...extraParticulas,
  };
}

/** @returns {object} PaqueteCriatura de `id` (entidad o attachable; `pack` desambigua entre packs). */
export function construirPaquete(f, id, {pack, tipo, particulas = false} = {}) {
  const entrada = entradaDe(f, id, pack, tipo);
  if (!entrada) throw new ErrorCriatura(`criatura inexistente: ${id}${pack ? ` (pack ${pack})` : ''}`);
  return construir(f, entrada, {conRig: true, particulas});
}

/**
 * Copia del paquete con los sonidos `ids` (p. ej. los de los eventos `sonido` del escenario) resueltos con su duración
 * real, de modo que la línea de tiempo los mida y el servicio pueda entregar el .ogg. Los ya presentes no se tocan.
 */
export function conSonidos(f, paquete, ids) {
  const nuevos = [...new Set(ids)].filter((id) => typeof id === 'string' && id && !Object.hasOwn(paquete.sonidos ?? {}, id));
  if (!nuevos.length) return paquete;
  asegurarCategoria(f, 'sonidos');
  const avisos = [...paquete.avisos];
  const sonidos = resolverSonidos(f, nuevos, (t) => avisos.push(t), {...paquete.sonidos});
  return {...paquete, sonidos, avisos};
}

/**
 * Copia del paquete con las partículas `ids` (id completo, p. ej. las de los `spawnParticle` de un script) resueltas, con la
 * textura en `texturas`. Las ya presentes no se tocan.
 */
export function conParticulas(f, paquete, ids) {
  const nuevos = [...new Set(ids)].filter((id) => typeof id === 'string' && id && !Object.hasOwn(paquete.particulas ?? {}, id));
  if (!nuevos.length) return paquete;
  const avisos = [...paquete.avisos];
  const particulas = {...paquete.particulas};
  const texturas = {...paquete.texturas};
  resolverParticulas(f, nuevos, (t) => avisos.push(`${paquete.pack}: ${paquete.id}: ${t}`), particulas, texturas);
  return {...paquete, particulas, texturas, avisos, efectosParticula: paquete.efectosParticula ?? {}};
}

/** Entidad cliente del jugador vanilla con su geometría, animaciones y controladores (en memoria); `null` sin cliente. */
export function rigJugador(f) {
  if (f.rig !== undefined) return f.rig;
  if (!f.vanilla) {
    avisar(f, 'sin cliente vanilla: el attachable se dibuja sin rig');
    return (f.rig = null);
  }
  const r = f.conjunto.definiciones('entidades', 'minecraft:player', {conVanilla: true}).find((d) => d.indice.fuente.tipo === 'vanilla');
  if (!r || !r.def) {
    avisar(f, 'el cliente vanilla no trae minecraft:player: el attachable se dibuja sin rig');
    return (f.rig = null);
  }
  f.rig = construir(f, {id: r.id, tipo: 'entidad', indice: r.indice, archivo: r.archivo, def: r.def}, {conRig: false});
  return f.rig;
}

/** @returns {{bytes: Uint8Array, tipo: 'image/png'}}; un TGA se entrega convertido a PNG. */
export function bytesTextura(f, ruta) {
  asegurarCategoria(f, 'texturas');
  const t = f.conjunto.textura(ruta);
  if (!t) throw new ErrorCriatura(`textura inexistente: ${ruta}`);
  const bytes = f.conjunto.leer(t.indice, t.archivo);
  if (!bytes) throw new ErrorCriatura(`textura ilegible: ${ruta}`);
  if (/\.png$/i.test(t.archivo)) return {bytes, tipo: 'image/png'};
  if (!/\.tga$/i.test(t.archivo)) throw new ErrorCriatura(`formato de textura no soportado: ${t.archivo}`);
  try {
    const {ancho, alto, rgba} = decodificarImagen(bytes, t.archivo);
    return {bytes: pngDesdeRgba(ancho, alto, rgba), tipo: 'image/png'};
  } catch (e) {
    throw new ErrorCriatura(`textura no analizable ${t.archivo}: ${e.message}`);
  }
}

/** Bytes del archivo `indice` de la definición de sonido `id`. */
export function bytesSonido(f, id, indice) {
  asegurarCategoria(f, 'sonidos');
  const r = resolverSonido(f, id);
  const nombre = r && r.def ? archivosDeSonido(r.def)[indice] : undefined;
  if (nombre === undefined) throw new ErrorCriatura(`sonido inexistente: ${id}[${indice}]`);
  const hallado = buscarAudio(f.conjunto, nombre);
  const bytes = hallado && hallado.fuente.leer(hallado.nombre);
  if (!bytes) throw new ErrorCriatura(`audio ausente: ${nombre}`);
  return bytes;
}

/**
 * Volumen y tono de la definición de sonido `id` (variante 0, la que usa la traza; si la variante no los trae, los de la
 * definición). 1 si no hay; un rango `[a, b]` usa el punto medio y avisa. `avisos` es una función, un array o algo con
 * `.aviso(texto)`; sin él, el aviso va a `f.avisos`.
 * @returns {{volumen: number, tono: number}}
 */
export function ajustesSonido(f, id, avisos, indice = 0) {
  asegurarCategoria(f, 'sonidos');
  const emitir = (t) => {
    if (typeof avisos === 'function') avisos(t);
    else if (Array.isArray(avisos)) avisos.push(t);
    else if (avisos && typeof avisos.aviso === 'function') avisos.aviso(t);
    else avisar(f, t);
  };
  const r = resolverSonido(f, id);
  const def = r && r.def;
  const primera = def ? variantesDeSonido(def)[indice]?.crudo : undefined;
  const valor = (clave) => {
    const v = esObjeto(primera) && primera[clave] !== undefined ? primera[clave] : def?.[clave];
    if (v === undefined) return 1;
    if (typeof v === 'number' && Number.isFinite(v) && v >= 0) return v;
    if (Array.isArray(v) && v.length === 2 && v.every((x) => typeof x === 'number' && Number.isFinite(x) && x >= 0)) {
      emitir(`sonido ${id}: ${clave} es un rango [${v[0]}, ${v[1]}]; se usa el punto medio`);
      return (v[0] + v[1]) / 2;
    }
    emitir(`sonido ${id}: ${clave} no es válido; se usa 1`);
    return 1;
  };
  return {volumen: valor('volume'), tono: valor('pitch')};
}
