// Carga de geometrías Bedrock (formato nuevo `minecraft:geometry` y antiguo `geometry.<id>` en la raíz)
// a una forma plana. Isomórfico: sin imports de Node. Lo no soportado avisa una vez por geometría.

/** Funciones de geometría que el dibujo implementa (spec §8C). Todo lo demás sale como aviso. */
export const CARACTERISTICAS_SOPORTADAS = [
  'cubos', 'pivotes_y_rotacion', 'inflate', 'mirror', 'uv_por_caja', 'uv_por_cara', 'never_render', 'herencia',
];

const CLAVES_HUESO = new Set(['name', 'parent', 'pivot', 'rotation', 'mirror', 'inflate', 'neverRender', 'never_render',
  'cubes', 'locators', 'poly_mesh', 'texture_meshes', 'binding', 'reset', 'debug']);
const CLAVES_CUBO = new Set(['origin', 'size', 'pivot', 'rotation', 'inflate', 'mirror', 'uv']);
// `material_instance` elige una instancia de material por cara; el dibujo usa el material del render controller (ver DIFERENCIAS.md).
const CLAVES_CARA = new Set(['uv', 'uv_size', 'material_instance']);
const CARAS = new Map([['north', 'norte'], ['south', 'sur'], ['east', 'este'], ['west', 'oeste'], ['up', 'arriba'], ['down', 'abajo']]);

const esObjeto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const propio = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

function vec(v, defecto, n = 3) {
  if (!Array.isArray(v)) return defecto.slice();
  const salida = [];
  for (let i = 0; i < n; i++) salida.push(typeof v[i] === 'number' && Number.isFinite(v[i]) ? v[i] : defecto[i]);
  return salida;
}
const num = (v, defecto) => (typeof v === 'number' && Number.isFinite(v) ? v : defecto);

/** Candidatas `{clave, base, def}` de ambos formatos; `base` es el id sin herencia (antes de `:`). */
function candidatas(documento) {
  const lista = [];
  const nuevo = propio(documento, 'minecraft:geometry') ? documento['minecraft:geometry'] : null;
  if (Array.isArray(nuevo)) {
    for (const def of nuevo) {
      const id = esObjeto(def) && esObjeto(def.description) ? def.description.identifier : null;
      if (typeof id === 'string') lista.push({clave: id, base: id.split(':')[0], def, nuevo: true});
    }
  }
  for (const clave of Object.keys(documento)) {
    if (!clave.startsWith('geometry.') || !esObjeto(documento[clave])) continue;
    lista.push({clave, base: clave.split(':')[0], def: documento[clave], nuevo: false});
  }
  return lista;
}

function dimension(cand, nombreNuevo, nombreViejo) {
  const fuente = cand.nuevo ? (esObjeto(cand.def.description) ? cand.def.description : {}) : cand.def;
  const v = fuente[cand.nuevo ? nombreNuevo : nombreViejo];
  return typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null;
}

/** Huesos crudos de la geometría y de sus ancestros por herencia (el hijo gana por nombre, sin distinguir mayúsculas). */
function huesosConHerencia(cand, lista, id, avisar) {
  const cadena = [cand];
  const vistos = new Set([cand.base]);
  let actual = cand;
  while (actual.clave.includes(':')) {
    const baseP = actual.clave.split(':')[1];
    if (vistos.has(baseP)) { avisar(`geometría ${id}: ciclo de herencia en ${baseP}`); break; }
    vistos.add(baseP);
    const padre = lista.find((c) => c.base === baseP);
    if (!padre) { avisar(`geometría ${id}: geometría padre ${baseP} no encontrada`); break; }
    cadena.push(padre);
    actual = padre;
  }
  const crudos = [];
  const nombres = new Set();
  let ancho = null;
  let alto = null;
  for (const c of cadena) {
    ancho ??= dimension(c, 'texture_width', 'texturewidth');
    alto ??= dimension(c, 'texture_height', 'textureheight');
    const huesos = Array.isArray(c.def.bones) ? c.def.bones : [];
    for (const h of huesos) {
      if (!esObjeto(h)) continue;
      const clave = typeof h.name === 'string' ? h.name.toLowerCase() : null;
      if (clave !== null && cadena.length > 1 && c !== cand && nombres.has(clave)) continue; // el hijo pisa al padre
      crudos.push({h, ambito: c});
      if (clave !== null) nombres.add(clave);
    }
  }
  return {crudos, ancho, alto};
}

function convertirUv(uv, ctx) {
  if (Array.isArray(uv)) return {tipo: 'caja', u: num(uv[0], 0), v: num(uv[1], 0)};
  if (esObjeto(uv)) {
    const caras = {};
    for (const [en, es] of CARAS) {
      if (!propio(uv, en) || !esObjeto(uv[en])) continue;
      const c = uv[en];
      for (const k of Object.keys(c)) if (!CLAVES_CARA.has(k)) ctx.avisoUnico(`cara:${k}`, `geometría ${ctx.id}: clave de cara ${k} no soportada`);
      if (!Array.isArray(c.uv_size)) ctx.avisoUnico('uv_size', `geometría ${ctx.id}: cara sin uv_size (se usa 0x0)`);
      const [u, v] = vec(c.uv, [0, 0], 2);
      const [ancho, alto] = vec(c.uv_size, [0, 0], 2);
      caras[es] = {u, v, ancho, alto};
    }
    return {tipo: 'caras', caras};
  }
  ctx.avisoUnico('sin_uv', `geometría ${ctx.id}: cubo sin uv (se usa la caja en 0,0)`);
  return {tipo: 'caja', u: 0, v: 0};
}

function convertirCubo(c, hueso, ctx) {
  if (!esObjeto(c)) return null;
  for (const k of Object.keys(c)) if (!CLAVES_CUBO.has(k)) ctx.avisoUnico(`cubo:${k}`, `geometría ${ctx.id}: clave de cubo ${k} no soportada`);
  if (!Array.isArray(c.origin) || !Array.isArray(c.size)) ctx.avisoUnico('origen_tamano', `geometría ${ctx.id}: cubo sin origin o size (se usa 0)`);
  return {
    origen: vec(c.origin, [0, 0, 0]),
    tamano: vec(c.size, [0, 0, 0]),
    pivote: vec(c.pivot, [0, 0, 0]),
    rotacion: vec(c.rotation, [0, 0, 0]),
    inflar: num(c.inflate, hueso.inflar),
    espejo: typeof c.mirror === 'boolean' ? c.mirror : hueso.espejo,
    uv: convertirUv(c.uv, ctx),
  };
}

/** Padres antes que hijos, estable respecto al orden del JSON; corta ciclos y cuelga huérfanos de la raíz. */
function ordenar(huesos, ctx) {
  const porNombre = new Map(huesos.map((h) => [h.nombre, h]));
  for (const h of huesos) {
    if (h.padre !== null && !porNombre.has(h.padre)) {
      ctx.aviso(`geometría ${ctx.id}: hueso ${h.nombre} con parent ${h.padre} inexistente (se cuelga de la raíz)`);
      h.padre = null;
    }
  }
  for (const h of huesos) {
    const visto = new Set([h.nombre]);
    for (let p = h.padre; p !== null; p = porNombre.get(p).padre) {
      if (p === h.nombre || visto.has(p)) {
        ctx.aviso(`geometría ${ctx.id}: ciclo de parent en el hueso ${h.nombre} (se corta)`);
        h.padre = null;
        break;
      }
      visto.add(p);
    }
  }
  const orden = [];
  const hecho = new Set();
  const visitar = (h) => {
    if (hecho.has(h.nombre)) return;
    hecho.add(h.nombre);
    if (h.padre !== null) visitar(porNombre.get(h.padre));
    orden.push(h.nombre);
  };
  for (const h of huesos) visitar(h);
  return orden;
}

/** Locators `{nombre: [x,y,z] | {offset:[x,y,z]}}` en coordenadas absolutas del modelo; los no válidos se omiten con aviso. */
function leerLocators(crudo, base, ctx) {
  const salida = {};
  if (!esObjeto(crudo)) return salida;
  for (const [n, v] of Object.entries(crudo)) {
    const p = Array.isArray(v) ? v : (esObjeto(v) ? v.offset : null);
    if (Array.isArray(p) && p.length >= 3 && p.slice(0, 3).every((x) => typeof x === 'number' && Number.isFinite(x))) salida[n] = p.slice(0, 3);
    else ctx.avisoUnico(`locator:${n}`, `geometría ${base}: locator ${n} no válido`);
  }
  return salida;
}

/**
 * Carga la geometría `id` de un documento ya parseado. Devuelve `null` (con aviso) si no está.
 * `avisos` es `{aviso(texto), supuesto(texto)}`.
 */
export function cargarGeometria(documento, id, avisos) {
  if (!esObjeto(documento)) {
    avisos.aviso(`geometría ${id}: el documento no es un objeto JSON`);
    return null;
  }
  const lista = candidatas(documento);
  const base = String(id).split(':')[0];
  const cand = lista.find((c) => c.base === base);
  if (!cand) {
    avisos.aviso(`geometría ${id}: no está en el documento`);
    return null;
  }
  const dados = new Set();
  const ctx = {
    id: base,
    aviso: (t) => avisos.aviso(t),
    avisoUnico(clave, texto) { if (!dados.has(clave)) { dados.add(clave); avisos.aviso(texto); } },
  };
  const {crudos, ancho, alto} = huesosConHerencia(cand, lista, base, ctx.aviso);
  let anchoTextura = ancho;
  let altoTextura = alto;
  if (anchoTextura === null || altoTextura === null) {
    ctx.aviso(`geometría ${base}: sin texture_width/texture_height (se asume 64x64)`);
    avisos.supuesto(`geometría ${base}: tamaño de textura 64x64 por defecto`);
    anchoTextura ??= 64;
    altoTextura ??= 64;
  }

  const huesos = [];
  const nombres = new Set();
  for (const {h} of crudos) {
    if (typeof h.name !== 'string' || h.name === '') { ctx.aviso(`geometría ${base}: hueso sin nombre (se omite)`); continue; }
    const nombre = h.name.toLowerCase();
    if (nombres.has(nombre)) { ctx.aviso(`geometría ${base}: hueso ${h.name} repetido (gana el primero)`); continue; }
    nombres.add(nombre);
    for (const k of Object.keys(h)) {
      if (!CLAVES_HUESO.has(k)) ctx.avisoUnico(`hueso:${k}`, `geometría ${base}: clave de hueso ${k} no soportada`);
    }
    if (propio(h, 'poly_mesh')) ctx.avisoUnico('poly_mesh', `geometría ${base}: poly_mesh no soportado`);
    if (propio(h, 'texture_meshes')) ctx.avisoUnico('texture_meshes', `geometría ${base}: texture_meshes no soportado`);
    if (propio(h, 'binding')) ctx.avisoUnico('binding', `geometría ${base}: binding conservado como texto (lo resuelve el motor)`);
    const hueso = {
      nombre,
      original: h.name,
      padre: typeof h.parent === 'string' && h.parent !== '' ? h.parent.toLowerCase() : null,
      pivote: vec(h.pivot, [0, 0, 0]),
      rotacion: vec(h.rotation, [0, 0, 0]),
      cubos: [],
      espejo: h.mirror === true,
      inflar: num(h.inflate, 0),
      nunca_dibujar: h.never_render === true || h.neverRender === true,
      binding: typeof h.binding === 'string' ? h.binding : null,
      locators: leerLocators(h.locators, base, ctx),
    };
    if (Array.isArray(h.cubes)) {
      for (const c of h.cubes) {
        const cubo = convertirCubo(c, hueso, ctx);
        if (cubo) hueso.cubos.push(cubo);
      }
    }
    huesos.push(hueso);
  }
  const orden = ordenar(huesos, ctx);
  return {id: base, anchoTextura, altoTextura, huesos, orden};
}
