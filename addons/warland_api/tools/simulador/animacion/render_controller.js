// Render controllers (isomórfico): qué geometría, textura y material se dibujan, y con qué visibilidad, UV animada y tinte.
// molang.js evalúa `Geometry.x`, `Texture.x`, `Material.x` y `Array.x[i]` como 0 con aviso; aquí se resuelven antes de llamar a `evaluar`.
import {compilarMolang, evaluar} from './molang.js';

const CAMPOS_NO_SOPORTADOS = ['is_hurt_color', 'on_fire_color', 'ignore_lighting', 'color'];
const REF = /^\s*(geometry|texture|material)\.([\w.-]+)\s*$/i;
const ARRAY = /^\s*array\.([\w.-]+)\s*\[(.*)\]\s*$/is;
const TERNARIO = /^([^?]+)\?([^:]+):(.+)$/s;
const GRUPO = {geometry: 'geometries', texture: 'textures', material: 'materials'};

const minus = (s) => String(s).toLowerCase();
const mapaMinus = (o) => {
  const m = new Map();
  if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) m.set(minus(k), v);
  return m;
};
const esObjeto = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);

/** Nombres de hueso (en minúsculas) de una definición de geometría Bedrock, formato antiguo o nuevo. */
function nombresDeHuesos(def, id) {
  let bones = null;
  if (esObjeto(def)) {
    if (Array.isArray(def.bones)) bones = def.bones;
    else if (Array.isArray(def['minecraft:geometry'])) {
      const g = def['minecraft:geometry'].find((x) => x?.description?.identifier === id) ?? def['minecraft:geometry'][0];
      bones = g?.bones;
    } else if (esObjeto(def[id]) && Array.isArray(def[id].bones)) bones = def[id].bones;
  }
  return Array.isArray(bones) ? bones.map((b) => minus(b?.name ?? '')).filter(Boolean) : [];
}

function coincide(patron, nombre) {
  const p = minus(patron);
  if (!p.includes('*')) return p === nombre;
  const re = new RegExp(`^${p.split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`);
  return re.test(nombre);
}

export function crearRenderControllers(paquete, avisos) {
  const d = paquete?.descripcion ?? {};
  const entradas = (Array.isArray(d.render_controllers) ? d.render_controllers : []).map((e) => (typeof e === 'string' ? {id: e} : e));
  return {
    paquete, avisos, entradas,
    geometrias: mapaMinus(d.geometria), texturas: mapaMinus(d.texturas), materiales: mapaMinus(d.materiales),
    avisados: new Set(),
  };
}

function aviso(rc, texto) {
  if (rc.avisados.has(texto)) return;
  rc.avisados.add(texto);
  rc.avisos?.aviso(texto);
}

function definicion(rc, id) {
  const def = rc.paquete?.renderControllers?.[id];
  if (!esObjeto(def)) return null;
  // Tolera el archivo entero: {format_version, render_controllers: {id: def}} o {id: def}.
  if (esObjeto(def[id])) return def[id];
  if (esObjeto(def.render_controllers) && esObjeto(def.render_controllers[id])) return def.render_controllers[id];
  return def;
}

const verdad = (v) => (typeof v === 'string' ? v !== '' : typeof v === 'number' && Number.isFinite(v) && v !== 0);
const numero = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const evalNum = (texto, ctx, rc) => numero(evaluar(compilarMolang(String(texto), rc.avisos), ctx));

/** Resuelve una referencia (`Texture.x`, `Array.x[expr]`) al nombre corto en minúsculas, o null si no se entiende. */
function resolverNombre(rc, def, tipo, texto, ctx, idRc) {
  if (typeof texto !== 'string') return null;
  const a = ARRAY.exec(texto);
  if (a) {
    const lista = mapaMinus(def.arrays?.[GRUPO[tipo]]).get(minus(`array.${a[1]}`));
    if (!Array.isArray(lista) || lista.length === 0) { aviso(rc, `render_controller ${idRc}: array ${a[1]} no definido o vacío`); return null; }
    const i = Math.floor(evalNum(a[2], ctx, rc));
    const n = lista.length;
    const elegido = lista[((i % n) + n) % n];
    const r = typeof elegido === 'string' ? REF.exec(elegido) : null;
    if (!r || minus(r[1]) !== tipo) { aviso(rc, `render_controller ${idRc}: elemento de array no válido: ${String(elegido)}`); return null; }
    return minus(r[2]);
  }
  const r = REF.exec(texto);
  if (!r || minus(r[1]) !== tipo) {
    // `condición ? Tipo.a : Tipo.b` (p. ej. `query.is_enchanted ? Material.enchanted : Material.default`)
    const t = TERNARIO.exec(texto);
    if (t && /^\s*(geometry|texture|material|array)\./i.test(t[2]) && /^\s*(geometry|texture|material|array)\./i.test(t[3])) {
      return resolverNombre(rc, def, tipo, (verdad(evaluar(compilarMolang(t[1], rc.avisos), ctx)) ? t[2] : t[3]).trim(), ctx, idRc);
    }
    aviso(rc, `render_controller ${idRc}: referencia no soportada: ${texto}`);
    return null;
  }
  return minus(r[2]);
}

/** Pares [patrón, referencia] de `materials`; se elige el patrón `*` o, si no hay, el primero. */
function paresDeMateriales(def) {
  const pares = [];
  for (const m of Array.isArray(def.materials) ? def.materials : []) if (esObjeto(m)) for (const [patron, ref] of Object.entries(m)) pares.push([patron.trim(), ref]);
  return pares;
}

function visibilidad(rc, def, ctx, huesos) {
  const reglas = [];
  for (const m of Array.isArray(def.part_visibility) ? def.part_visibility : []) {
    if (esObjeto(m)) for (const [patron, ex] of Object.entries(m)) reglas.push([patron.trim(), ex]);
  }
  const salida = {};
  if (reglas.length === 0) return salida;
  const valores = [];
  const valor = (i) => (valores[i] ??= verdad(evaluar(compilarMolang(String(reglas[i][1]), rc.avisos), ctx)));
  const conocidos = new Set(huesos);
  for (const [p] of reglas) if (!p.includes('*')) conocidos.add(minus(p));
  for (const hueso of conocidos) {
    for (let i = reglas.length - 1; i >= 0; i--) {
      if (coincide(reglas[i][0], hueso)) { salida[hueso] = valor(i); break; }
    }
  }
  return salida;
}

function aspectoDe(rc, id, def, ctx) {
  const vacio = {aspecto: {geometria: '', textura: '', material: '', texturas: [], uvAnim: null, tinte: null}, huesos: []};
  const prefijo = `render_controller ${id}:`;
  for (const campo of CAMPOS_NO_SOPORTADOS) if (def[campo] !== undefined) aviso(rc, `${prefijo} ${campo} no soportado`);

  const nGeo = resolverNombre(rc, def, 'geometry', def.geometry, ctx, id);
  const geometria = nGeo !== null ? rc.geometrias.get(nGeo) : undefined;
  if (typeof geometria !== 'string') {
    if (nGeo !== null) aviso(rc, `${prefijo} la geometría "${nGeo}" no está en la descripción de la criatura`);
    return vacio;
  }

  const refsTex = Array.isArray(def.textures) ? def.textures : [];
  const nombresTex = [];
  for (const ref of refsTex) {
    const nTex = resolverNombre(rc, def, 'texture', ref, ctx, id);
    const t = nTex !== null ? rc.texturas.get(nTex) : undefined;
    if (typeof t === 'string') nombresTex.push(t);
    else if (nTex !== null) aviso(rc, `${prefijo} la textura "${nTex}" no está en la descripción de la criatura`);
  }
  if (nombresTex.length === 0) return vacio;

  const pares = paresDeMateriales(def);
  const elegido = pares.find(([p]) => p === '*') ?? pares[0];
  const nMat = elegido ? resolverNombre(rc, def, 'material', elegido[1], ctx, id) : null;
  let material = nMat !== null ? rc.materiales.get(nMat) : undefined;
  if (typeof material !== 'string') {
    material = 'entity_alphatest';
    aviso(rc, `${prefijo} material sin referencia en la descripción; supuesto entity_alphatest`);
    rc.avisos?.supuesto(`render_controller ${id}: material por defecto entity_alphatest`);
  }
  if (elegido && pares.some(([p, r]) => p !== elegido[0] && minus(r) !== minus(elegido[1]))) {
    aviso(rc, `${prefijo} materiales por hueso no soportados; se usa el de "${elegido[0]}"`);
    if (!rc.avisados.has(`supuesto-mat|${id}`)) {
      rc.avisados.add(`supuesto-mat|${id}`);
      rc.avisos?.supuesto(`render_controller ${id}: materiales por hueso colapsados a un solo material ("${elegido[0]}")`);
    }
  }
  // Todas las capas comparten el material elegido (en Bedrock el material se asigna por hueso, no por capa).
  // La textura de brillo de encantamiento solo se dibuja con un material encantado (el motor la aplica con ese material).
  const capas = [];
  for (const textura of nombresTex) {
    if (/enchanted_actor_glint/i.test(textura) && !/enchanted/i.test(material)) {
      rc.avisos?.supuesto(`render_controller ${id}: la capa de brillo de encantamiento (${textura}) no se dibuja si el material no es encantado`);
      continue;
    }
    // el material encantado es el de la capa de brillo; las demás capas llevan el material base (`armor_enchanted` -> `armor`)
    const esBrillo = /enchanted_actor_glint/i.test(textura);
    capas.push({textura, material: esBrillo ? material : material.replace(/_?enchanted/i, '')});
  }
  if (capas.length === 0) return vacio;

  let uvAnim = null;
  if (esObjeto(def.uv_anim)) {
    const par = (x, defecto) => [0, 1].map((i) => (Array.isArray(x) && x[i] !== undefined ? evalNum(x[i], ctx, rc) : defecto));
    uvAnim = {desp: par(def.uv_anim.offset, 0), esc: par(def.uv_anim.scale, 1)};
  }

  let tinte = null;
  if (esObjeto(def.overlay_color)) {
    const c = (k) => {
      if (def.overlay_color[k] === undefined) { aviso(rc, `render_controller ${id}: overlay_color sin el canal ${k}; se supone 0`); return 0; }
      return Math.min(1, Math.max(0, evalNum(def.overlay_color[k], ctx, rc)));
    };
    tinte = [c('r'), c('g'), c('b'), c('a')];
  }

  return {aspecto: {geometria, textura: capas[0].textura, material: capas[0].material, texturas: capas, uvAnim, tinte}, huesos: nombresDeHuesos(rc.paquete?.geometrias?.[geometria], geometria)};
}

/** Un Aspecto por render controller cuya condición sea cierta, y la visibilidad por hueso (los controladores posteriores pisan a los anteriores). */
export function resolverAspecto(rc, ctx, avisos) {
  const aspectos = [];
  const vis = {};
  for (const e of rc.entradas) {
    const id = typeof e?.id === 'string' ? e.id : null;
    if (id === null) { aviso(rc, 'render_controller sin id en la descripción de la criatura'); continue; }
    if (typeof e.condicion === 'string' && e.condicion.trim() !== '' && !verdad(evaluar(compilarMolang(e.condicion, rc.avisos), ctx))) continue;
    const def = definicion(rc, id);
    if (def === null) { aviso(rc, `render_controller ${id}: definición no encontrada`); continue; }
    const {aspecto, huesos} = aspectoDe(rc, id, def, ctx);
    aspectos.push(aspecto);
    if (aspecto.geometria !== '') Object.assign(vis, visibilidad(rc, def, ctx, huesos));
  }
  return {aspectos, visibilidad: vis};
}
