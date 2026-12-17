// Índice por categoría de un pack (entidades, geometrías, animaciones…) y conjunto de packs con prioridad.
// Solo lectura. Los ids se guardan en minúsculas como clave; `Def.id` conserva el original.
import {parsearJsonBedrock} from './json_bedrock.js';

const DECODIFICADOR = new TextDecoder();
const EXT_TEXTURA = /\.(png|tga|jpe?g)$/i;
const RANGO_EXT = {png: 0, tga: 1, jpg: 2, jpeg: 2};

const esObjeto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const enJson = (r) => r.toLowerCase().endsWith('.json');

/** Categorías con Map de definiciones, con su carpeta y filtro de archivo. */
const CATEGORIAS = {
  entidades: {dir: 'entity', filtro: enJson},
  attachables: {dir: 'attachables', filtro: enJson},
  geometrias: {dir: 'models', filtro: enJson},
  animaciones: {dir: 'animations', filtro: enJson},
  controladores: {dir: 'animation_controllers', filtro: enJson},
  renderControllers: {dir: 'render_controllers', filtro: enJson},
  particulas: {dir: 'particles', filtro: enJson},
  sonidos: {dir: 'sounds', filtro: (r) => r.toLowerCase() === 'sounds/sound_definitions.json'},
  materiales: {dir: 'materials', filtro: (r) => r.toLowerCase().endsWith('.material')},
  texturas: {dir: 'textures', filtro: () => true},
};
export const CATEGORIAS_INDICE = Object.freeze(Object.keys(CATEGORIAS));

/** Entradas `[id, def]` de un documento ya parseado, por categoría. Devuelve también avisos de forma. */
const EXTRACTORES = {
  entidades: (json) => porIdentificador(json['minecraft:client_entity']),
  attachables: (json) => porIdentificador(json['minecraft:attachable']),
  particulas: (json) => porIdentificador(json.particle_effect),
  geometrias: (json) => {
    const salida = [];
    const nuevo = json['minecraft:geometry'];
    if (Array.isArray(nuevo)) {
      for (const g of nuevo) {
        const id = g && g.description && g.description.identifier;
        if (typeof id === 'string') salida.push([id, g]);
      }
    }
    for (const [clave, v] of Object.entries(json)) {
      if (!/^geometry\./i.test(clave) || !esObjeto(v)) continue;
      const [id, padre] = clave.split(':');
      // Formato antiguo: se normaliza a la forma nueva (description + resto) y se marca.
      const description = {identifier: id, texture_width: v.texturewidth, texture_height: v.textureheight};
      const def = {...v, description, formatoAntiguo: true};
      if (padre) def.padre = padre;
      salida.push([id, def]);
    }
    return salida;
  },
  animaciones: (json) => entradasDe(json.animations),
  controladores: (json) => entradasDe(json.animation_controllers),
  renderControllers: (json) => entradasDe(json.render_controllers),
  sonidos: (json) => entradasDe(esObjeto(json.sound_definitions) ? json.sound_definitions : json),
  materiales: (json) => {
    const cuerpo = esObjeto(json.materials) ? json.materials : json;
    const salida = [];
    for (const [clave, v] of Object.entries(cuerpo)) {
      if (clave === 'version' || !esObjeto(v)) continue;
      const i = clave.indexOf(':');
      salida.push(i < 0 ? [clave, v] : [clave.slice(0, i), {...v, base: clave.slice(i + 1)}]);
    }
    return salida;
  },
};

function entradasDe(obj) {
  return esObjeto(obj) ? Object.entries(obj).filter(([, v]) => esObjeto(v)) : [];
}

function porIdentificador(obj) {
  const id = esObjeto(obj) && obj.description && obj.description.identifier;
  return typeof id === 'string' ? [[id, obj]] : [];
}

function indiceVacio(fuente) {
  return {
    fuente,
    entidades: new Map(), attachables: new Map(), geometrias: new Map(), animaciones: new Map(), controladores: new Map(),
    renderControllers: new Map(), particulas: new Map(), sonidos: new Map(), materiales: new Map(),
    texturas: new Map(), flipbooks: new Set(), idsTextura: new Map(),
    duplicados: [], avisos: [],
  };
}

function registrar(indice, categoria, id, archivo, def, conDef) {
  const mapa = indice[categoria];
  const clave = id.toLowerCase();
  const previo = mapa.get(clave);
  if (previo) {
    const dup = indice.duplicados.find((d) => d.categoria === categoria && d.id === clave);
    if (dup) dup.archivos.push(archivo);
    else indice.duplicados.push({categoria, id: clave, archivos: [previo.archivo, archivo]});
    return;
  }
  mapa.set(clave, conDef ? {id, archivo, def} : {id, archivo});
}

function leerJson(fuente, archivo, indice) {
  const bytes = fuente.leer(archivo);
  if (!bytes) { indice.avisos.push(`${fuente.nombre}: ${archivo}: no se pudo leer`); return undefined; }
  try { return parsearJsonBedrock(DECODIFICADOR.decode(bytes), archivo); } catch (e) {
    indice.avisos.push(`${fuente.nombre}: ${e.message}`);
    return undefined;
  }
}

function rutasDeTextura(t) {
  const lista = Array.isArray(t) ? t : [t];
  return lista.map((x) => (typeof x === 'string' ? x : esObjeto(x) && typeof x.path === 'string' ? x.path : undefined)).filter(Boolean);
}

function indexarTexturas(fuente, indice, archivos) {
  const rango = (a) => RANGO_EXT[a.slice(a.lastIndexOf('.') + 1).toLowerCase()] ?? 9;
  for (const archivo of archivos) {
    if (!EXT_TEXTURA.test(archivo)) continue;
    const clave = archivo.replace(EXT_TEXTURA, '').toLowerCase();
    const previo = indice.texturas.get(clave);
    if (previo) {
      const dup = indice.duplicados.find((d) => d.categoria === 'texturas' && d.id === clave);
      if (dup) dup.archivos.push(archivo);
      else indice.duplicados.push({categoria: 'texturas', id: clave, archivos: [previo.archivo, archivo]});
      if (rango(archivo) >= rango(previo.archivo)) continue;
    }
    indice.texturas.set(clave, {archivo});
  }
  for (const archivo of archivos) {
    const minus = archivo.toLowerCase();
    if (minus === 'textures/flipbook_textures.json') {
      const json = leerJson(fuente, archivo, indice);
      if (!json) continue;
      if (!Array.isArray(json)) { indice.avisos.push(`${fuente.nombre}: ${archivo}: se esperaba una lista`); continue; }
      for (const e of json) if (esObjeto(e) && typeof e.flipbook_texture === 'string') indice.flipbooks.add(e.flipbook_texture.toLowerCase());
    } else if (minus === 'textures/terrain_texture.json' || minus === 'textures/item_texture.json') {
      const json = leerJson(fuente, archivo, indice);
      if (!json) continue;
      const datos = esObjeto(json.texture_data) ? json.texture_data : {};
      const tabla = minus.includes('terrain') ? 'terrain' : 'item';
      for (const [id, v] of Object.entries(datos)) {
        const rutas = esObjeto(v) ? rutasDeTextura(v.textures) : [];
        const clave = id.toLowerCase();
        if (!indice.idsTextura.has(clave)) indice.idsTextura.set(clave, {id, archivo, tabla, rutas});
      }
    }
  }
}

/**
 * Indexa un pack. `categorias` restringe el trabajo (por defecto todas); las demás quedan vacías.
 * `conDef: false` guarda solo `{id, archivo}` por entrada (sin `def`): lo usa el conjunto con vanilla para no retener documentos enteros.
 */
export function indexarPack(fuente, {categorias = CATEGORIAS_INDICE, conDef = true} = {}) {
  const indice = indiceVacio(fuente);
  for (const categoria of categorias) {
    const cfg = CATEGORIAS[categoria];
    if (!cfg) throw new Error(`categoría de índice desconocida: ${categoria}`);
    const archivos = fuente.listar(cfg.dir);
    if (categoria === 'texturas') { indexarTexturas(fuente, indice, archivos); continue; }
    for (const archivo of archivos.filter(cfg.filtro)) {
      const json = leerJson(fuente, archivo, indice);
      if (json === undefined) continue;
      if (!esObjeto(json)) { indice.avisos.push(`${fuente.nombre}: ${archivo}: se esperaba un objeto`); continue; }
      const entradas = EXTRACTORES[categoria](json);
      if (!entradas.length && ['entidades', 'attachables', 'particulas'].includes(categoria)) {
        indice.avisos.push(`${fuente.nombre}: ${archivo}: sin identificador`);
      }
      for (const [id, def] of entradas) registrar(indice, categoria, id, archivo, def, conDef);
    }
  }
  return indice;
}

const quitarExt = (ruta) => String(ruta).replace(EXT_TEXTURA, '').replace(/\\/g, '/').replace(/^\/+/, '').toLowerCase();

const MAX_DEFS_CACHE = 64;

/**
 * Conjunto de packs con prioridad: `indices[0]` la más alta, vanilla la última. Vanilla se indexa por categoría
 * (solo `{id, archivo}`) y solo cuando una búsqueda no se resuelve en los packs; la definición de una entrada
 * vanilla se parsea al resolverla, con una caché pequeña.
 */
export function crearConjunto(indices, {vanilla} = {}) {
  const porCategoriaVanilla = new Map();
  const avisosDefs = new Set(); // definiciones vanilla ilegibles (una vez por archivo)
  const defsVanilla = new Map(); // `${categoria}\0${clave}` → def (acotada)
  const vanillaDe = (categoria) => {
    if (!vanilla) return undefined;
    let i = porCategoriaVanilla.get(categoria);
    if (!i) {
      i = indexarPack(vanilla, {categorias: [categoria], conDef: false});
      porCategoriaVanilla.set(categoria, i);
    }
    return i;
  };
  const conDefVanilla = (categoria, clave, d, indice) => {
    const k = `${categoria}\0${clave}`;
    let def = defsVanilla.get(k);
    if (def === undefined) {
      const bytes = vanilla.leer(d.archivo);
      if (!bytes) avisosDefs.add(`definición vanilla no legible (${d.archivo}): lo que dependa de ${clave} no se compara`);
      try {
        const json = bytes ? parsearJsonBedrock(DECODIFICADOR.decode(bytes), d.archivo) : undefined;
        const par = json && esObjeto(json) ? EXTRACTORES[categoria](json).find(([id]) => id.toLowerCase() === clave) : undefined;
        def = par ? par[1] : null;
      } catch (e) {
        def = null;
        avisosDefs.add(`definición vanilla no analizable (${d.archivo}): ${e && e.message ? e.message : e}; lo que dependa de ${clave} no se compara`);
      }
      if (defsVanilla.size >= MAX_DEFS_CACHE) defsVanilla.delete(defsVanilla.keys().next().value);
      defsVanilla.set(k, def);
    }
    return {...d, def: def ?? undefined, indice};
  };
  const verificar = (categoria) => {
    if (!CATEGORIAS[categoria] || categoria === 'texturas') throw new Error(`categoría desconocida: ${categoria}`);
  };
  return {
    indices,
    hayVanilla: Boolean(vanilla),
    /** ¿El índice vanilla de `categoria` está vacío (cliente roto o categoría que no pudo indexarse)? Indexa esa categoría. */
    vanillaVacia(categoria) {
      const iv = vanillaDe(categoria);
      return !iv || !iv[categoria] || iv[categoria].size === 0;
    },
    /** Avisos de los índices vanilla ya construidos (archivos que no se pudieron leer o analizar). */
    avisosVanilla() { return [...porCategoriaVanilla.values()].flatMap((i) => i.avisos).concat([...avisosDefs]); },
    resolver(categoria, id) {
      verificar(categoria);
      const clave = String(id).toLowerCase();
      for (const indice of indices) {
        const d = indice[categoria].get(clave);
        if (d) return {...d, indice};
      }
      const iv = vanillaDe(categoria);
      const d = iv && iv[categoria].get(clave);
      return d ? conDefVanilla(categoria, clave, d, iv) : undefined;
    },
    /** Todas las definiciones de `id` en los packs, por prioridad. Vanilla solo con `{conVanilla: true}` (indexa esa categoría). */
    definiciones(categoria, id, {conVanilla = false} = {}) {
      verificar(categoria);
      const clave = String(id).toLowerCase();
      const salida = [];
      for (const indice of indices) {
        const d = indice[categoria].get(clave);
        if (d) salida.push({...d, indice});
      }
      if (conVanilla) {
        const iv = vanillaDe(categoria);
        const dv = iv && iv[categoria].get(clave);
        if (dv) salida.push(conDefVanilla(categoria, clave, dv, iv));
      }
      return salida;
    },
    textura(ruta) {
      const clave = quitarExt(ruta);
      for (const indice of indices) {
        const t = indice.texturas.get(clave);
        if (t) return {indice, archivo: t.archivo};
      }
      const iv = vanillaDe('texturas');
      const t = iv && iv.texturas.get(clave);
      return t ? {indice: iv, archivo: t.archivo} : undefined;
    },
    /** Primer archivo `rel` de los packs (por prioridad) o de vanilla: `{fuente, nombre, exacto}`; `undefined` si no está. */
    buscarArchivo(rel) {
      for (const f of [...indices.map((i) => i.fuente), ...(vanilla ? [vanilla] : [])]) {
        const r = f.resolverNombre(rel);
        if (r) return {fuente: f, nombre: r.nombre, exacto: r.exacto};
      }
      return undefined;
    },
    leer(indice, archivo) {
      return indice.fuente.leer(archivo);
    },
  };
}
