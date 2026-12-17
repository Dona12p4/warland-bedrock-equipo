// Tamaño de textura contra geometría y material contra alfa, para las entidades y attachables de los packs revisados.
// Solo lectura. Cada PNG se decodifica de uno en uno y solo se conservan los recuentos de alfa; nunca el búfer de píxeles.
import {resumenAlfa} from '../packs/png_rgba.mjs';
import {decodificarImagen} from '../packs/imagen.mjs';
import {medirTga} from '../packs/tga.js';
import {regionesUv} from '../packs/uv.js';
import {medirImagen} from '../render/imagen.js';

const EXT_TEXTURA = /\.(png|tga|jpe?g)$/i;
const TOL = 1e-9;

export const SUPUESTO_MATERIALES = 'clasificación de materiales por nombre y definición: entity, entity_emissive y entity_static son opacos (el alfa del PNG se ignora); '
  + 'un nombre con alphatest, o un material de pack con ALPHA_TEST en +defines, es de prueba de alfa; un nombre con alphablend, o un material de pack con Blending en +states, '
  + 'mezcla; emissive_alpha usa el alfa como brillo. Mezcla y emissive_alpha no se comprueban; un material no reconocido no se comprueba y sale como aviso. '
  + 'Las capas de textura posteriores a la primera son superposiciones mezcladas: se comprueba su tamaño pero no su alfa contra el material. Una tira de cuadros es vertical (alto = k·ancho, k entero ≥ 2) y solo vale con uv_anim o con una entrada en flipbook_textures.json; las regiones UV se revisan en cada cuadro.';

const esObjeto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const minus = (s) => String(s).toLowerCase();

/** Pares geometría/textura/materiales de una entidad o attachable (ver brief de la tarea). */
export function parejasRender(entidad, conjunto, informe) {
  const d = esObjeto(entidad.def) && esObjeto(entidad.def.description) ? entidad.def.description : undefined;
  if (!d) return [];
  const donde = `${entidad.indice ? entidad.indice.fuente.nombre : ''}: ${entidad.archivo}`;
  const claves = (obj) => (esObjeto(obj) ? obj : {});
  const geoms = claves(d.geometry);
  const texs = claves(d.textures);
  const mats = claves(d.materials);
  const pares = [];

  const par = (kGeo, kTex, kMats, uvAnim, ctx, capa) => {
    const geometria = geoms[kGeo];
    const textura = texs[kTex];
    if (typeof geometria !== 'string' || typeof textura !== 'string') {
      informe.aviso(`${ctx}: la geometría ${kGeo} o la textura ${kTex} no están declaradas en la entidad ${entidad.id} (${donde}); no se revisa`);
      return;
    }
    const materiales = [];
    for (const k of kMats) {
      if (typeof mats[k] === 'string') materiales.push(mats[k]);
      else informe.aviso(`${ctx}: el material ${k} no está declarado en la entidad ${entidad.id} (${donde})`);
    }
    pares.push({geometria, textura, materiales, uvAnim, capa});
  };

  const rcs = Array.isArray(d.render_controllers) ? d.render_controllers : [];
  const ids = rcs.flatMap((rc) => (typeof rc === 'string' ? [rc] : esObjeto(rc) ? Object.keys(rc) : []));
  if (!ids.length) {
    if (typeof geoms.default === 'string' && typeof texs.default === 'string') {
      pares.push({geometria: geoms.default, textura: texs.default, materiales: typeof mats.default === 'string' ? [mats.default] : [], uvAnim: false, capa: 0});
    }
    return pares;
  }
  for (const id of ids) {
    const r = conjunto.resolver('renderControllers', id);
    const rc = r && r.def;
    if (!esObjeto(rc)) { informe.aviso(`render controller ${id} no se resuelve: no se revisan sus texturas (${donde})`); continue; }
    const ctx = `render controller ${id}`;
    const kGeo = typeof rc.geometry === 'string' ? /^geometry\.([^\s.]+)$/i.exec(rc.geometry.trim()) : null;
    if (!kGeo) { informe.aviso(`${ctx}: la geometría ${JSON.stringify(rc.geometry)} no es literal; no se revisa (${donde})`); continue; }
    const claveEn = (obj, k) => Object.keys(obj).find((x) => minus(x) === minus(k));

    // Cada capa de textures: Texture.<k> o Array.<n>[…] expandido. Solo la primera se compara con el material.
    const capas = [];
    const lTex = Array.isArray(rc.textures) ? rc.textures : [];
    if (!lTex.length) informe.aviso(`${ctx}: sin textures; no se revisa (${donde})`);
    lTex.forEach((capa, n) => {
      const kTexs = [];
      const mTex = typeof capa === 'string' ? /^texture\.([^\s.]+)$/i.exec(capa.trim()) : null;
      const mArr = typeof capa === 'string' ? /^(array\.[^\s.\[]+)\s*\[.*\]$/i.exec(capa.trim()) : null;
      if (mTex) kTexs.push(mTex[1]);
      else if (mArr) {
        const tablas = esObjeto(rc.arrays) && esObjeto(rc.arrays.textures) ? rc.arrays.textures : {};
        const lista = tablas[claveEn(tablas, mArr[1]) ?? ''];
        for (const x of Array.isArray(lista) ? lista : []) {
          const m = typeof x === 'string' ? /^texture\.([^\s.]+)$/i.exec(x.trim()) : null;
          if (m) kTexs.push(m[1]);
          else informe.aviso(`${ctx}: la entrada ${JSON.stringify(x)} de ${mArr[1]} no es una textura literal (${donde})`);
        }
        if (!kTexs.length) informe.aviso(`${ctx}: la matriz ${mArr[1]} no se resuelve (${donde})`);
      } else informe.aviso(`${ctx}: la textura ${JSON.stringify(capa)} no es literal ni una matriz; no se revisa (${donde})`);
      capas.push({n, kTexs});
    });

    const kMats = [];
    const listaMat = Array.isArray(rc.materials) ? rc.materials : [];
    let matOk = true;
    for (const m of listaMat) {
      for (const v of esObjeto(m) ? Object.values(m) : []) {
        const mm = typeof v === 'string' ? /^material\.([^\s.]+)$/i.exec(v.trim()) : null;
        if (mm) kMats.push(mm[1]);
        else { matOk = false; informe.avisoAgrupado({tipo: 'material_no_literal', pack: entidad.indice ? entidad.indice.fuente.nombre : '?', descripcion: 'materiales con expresión no literal (no se comprueba su alfa)', archivo: entidad.archivo}); }
      }
    }
    if (!matOk && !kMats.length) continue;
    const real = (obj, k) => claveEn(obj, k) ?? k;
    for (const {n, kTexs} of capas) {
      for (const kt of kTexs) par(real(geoms, kGeo[1]), real(texs, kt), kMats.map((k) => real(mats, k)), esObjeto(rc.uv_anim), ctx, n);
    }
  }
  return pares;
}

const ENTIDAD_OPACA = new Set(['entity', 'entity_emissive', 'entity_static']);

function porNombre(nombre) {
  const n = minus(nombre);
  if (n.includes('alphablend')) return 'mezcla';
  if (n.includes('emissive_alpha')) return 'emisivo_alfa';
  if (n.includes('alphatest')) return 'prueba';
  if (ENTIDAD_OPACA.has(n)) return 'opaco';
  return 'desconocida';
}

/** Clase de un material: sigue `base` en los materiales de los packs; si no se encuentra, decide por nombre. */
export function claseMaterial(nombre, conjunto, _vistos = new Set()) {
  // En emissive_alpha el canal alfa es la máscara de emisión, no transparencia: manda el nombre aunque la definición traiga ALPHA_TEST.
  if (porNombre(nombre) === 'emisivo_alfa') return 'emisivo_alfa';
  const clave = minus(nombre);
  if (_vistos.has(clave) || _vistos.size > 16) return porNombre(nombre);
  _vistos.add(clave);
  let r;
  try { r = conjunto.resolver('materiales', nombre); } catch { r = undefined; }
  const def = r && r.def;
  if (!esObjeto(def)) return porNombre(nombre);
  const lista = (k) => (Array.isArray(def[k]) ? def[k].map(String) : []);
  if (lista('+states').includes('Blending')) return 'mezcla';
  if (lista('+defines').includes('ALPHA_TEST')) return 'prueba';
  if (typeof def.base === 'string') return claseMaterial(def.base, conjunto, _vistos);
  return porNombre(nombre);
}

const casi = (a, b) => Math.abs(a - b) < TOL * Math.max(1, Math.abs(a), Math.abs(b));

export function revisarTexturas(conjunto, revisados, informe) {
  informe.supuesto(SUPUESTO_MATERIALES);
  const enRevisados = new Set(revisados);
  const tareas = new Map(); // `${pack}\0${archivo}` → {t, usos}
  const claseCache = new Map();
  const clase = (m) => {
    if (!claseCache.has(m)) claseCache.set(m, claseMaterial(m, conjunto));
    return claseCache.get(m);
  };

  for (const indice of revisados) {
    for (const categoria of ['entidades', 'attachables']) {
      for (const e of indice[categoria].values()) {
        for (const p of parejasRender({...e, indice}, conjunto, informe)) {
          const g = conjunto.resolver('geometrias', p.geometria);
          if (!g) continue; // la ausencia ya la informa la comprobación de referencias
          if (!esObjeto(g.def)) { informe.aviso(`geometría ${p.geometria} (${g.indice.fuente.nombre}: ${g.archivo}) no se pudo leer; no se revisa su textura`); continue; }
          const t = conjunto.textura(p.textura);
          if (!t) continue;
          if (!enRevisados.has(t.indice)) {
            informe.aviso(`textura fuera de los packs revisados, no comprobada: ${p.textura} (${t.indice.fuente.nombre}: ${t.archivo}), referenciada por ${e.id} (${indice.fuente.nombre}: ${e.archivo})`);
            continue;
          }
          const k = `${t.indice.fuente.nombre}\0${t.archivo}`;
          if (!tareas.has(k)) tareas.set(k, {t, usos: []});
          tareas.get(k).usos.push({p, g});
        }
      }
    }
  }

  const vistos = new Set();
  const hallazgo = (h, clave) => {
    if (vistos.has(clave)) return;
    vistos.add(clave);
    informe.hallazgo(h);
  };

  for (const {t, usos} of tareas.values()) {
    const pack = t.indice.fuente.nombre;
    const archivo = t.archivo;
    const donde = `${pack}: ${archivo}`;
    const esTga = /\.tga$/i.test(archivo);
    if (!esTga && !/\.png$/i.test(archivo)) { informe.avisoAgrupado({tipo: 'textura_no_png', pack, descripcion: 'texturas no analizables (solo PNG y TGA)', archivo}); continue; }
    let bytes = t.indice.fuente.leer(archivo);
    const dim = bytes && (esTga ? medirTga(bytes) : medirImagen(bytes));
    if (!dim) { informe.aviso(`textura no analizable (cabecera ${esTga ? 'TGA' : 'PNG'} ilegible): ${donde}`); continue; }
    const claveTex = archivo.replace(EXT_TEXTURA, '').toLowerCase();
    const enFlipbook = conjunto.indices.some((i) => i.flipbooks.has(claveTex) || i.flipbooks.has(archivo.toLowerCase()));

    const pendientes = []; // {p, g, material, regiones}
    for (const {p, g} of usos) {
      const d = g.def.description ?? {};
      const tw = d.texture_width ?? g.def.texturewidth;
      const th = d.texture_height ?? g.def.textureheight;
      if (!(Number.isFinite(tw) && tw > 0 && Number.isFinite(th) && th > 0)) {
        informe.aviso(`geometría ${p.geometria} (${g.indice.fuente.nombre}: ${g.archivo}) sin tamaño de textura; no se revisa ${donde}`);
        continue;
      }
      const sx = dim.ancho / tw;
      const sy = dim.alto / th;
      const datosBase = {ancho: dim.ancho, alto: dim.alto, textureWidth: tw, textureHeight: th};
      let cuadros = 1;
      if (!casi(sx, sy)) {
        const k = Math.round(sy / sx);
        const esTira = k >= 2 && casi(sy, k * sx) && Number.isInteger(dim.alto / k);
        if (!esTira) {
          hallazgo({tipo: 'textura_tamano', gravedad: 'error', pack, archivo, id: p.geometria, mensaje: `la textura mide ${dim.ancho}x${dim.alto} y la geometría ${p.geometria} declara ${tw}x${th}: las proporciones no coinciden`, datos: datosBase}, `tam\0${pack}\0${archivo}\0${minus(p.geometria)}`);
          continue;
        }
        if (!p.uvAnim && !enFlipbook) {
          hallazgo({tipo: 'tira_sin_uv_anim', gravedad: 'error', pack, archivo, id: p.geometria, mensaje: `la textura mide ${dim.ancho}x${dim.alto}, ${k} cuadros de la geometría ${p.geometria} (${tw}x${th}), pero no hay uv_anim ni flipbook que los recorra`, datos: {...datosBase, cuadros: k}}, `tira\0${pack}\0${archivo}\0${minus(p.geometria)}`);
          continue;
        }
        cuadros = k;
      }
      const altoCuadro = dim.alto / cuadros;
      const base = regionesUv(g.def, {escalaX: sx, escalaY: altoCuadro / th});
      const regiones = [];
      for (let i = 0; i < cuadros; i++) for (const r of base) regiones.push({...r, y: r.y + i * altoCuadro});
      for (const m of p.materiales) {
        const c = clase(m);
        if (c === 'desconocida') { informe.aviso(`material ${m} no reconocido: no se comprueba el alfa de ${donde}`); continue; }
        if (c === 'opaco' || c === 'prueba') if (p.capa === 0) pendientes.push({p, m, c, regiones, datosBase});
      }
    }
    if (!pendientes.length) continue;

    let img;
    try { img = decodificarImagen(bytes, archivo); } catch (e) {
      informe.aviso(`textura no analizable: ${donde} (${e && e.message ? e.message : e})`);
      continue;
    } finally { bytes = undefined; }
    const resumenes = new Map(); // un recuento por geometría, compartido por todos sus materiales
    for (const {p, m, c, regiones, datosBase} of pendientes) {
      const kg = minus(p.geometria);
      if (!resumenes.has(kg)) resumenes.set(kg, resumenAlfa(img, regiones));
      const r = resumenes.get(kg);
      const datos = {...r, ...datosBase, material: m};
      if (c === 'opaco' && (r.transparentes > 0 || r.semitransparentes > 0)) {
        const n = r.transparentes + r.semitransparentes;
        const emisivo = /emissive/i.test(m) && !/emissive_alpha/i.test(m);
        const mensaje = emisivo
          ? `el material ${m} es opaco con brillo: el alfa es máscara de brillo; las zonas transparentes se verán sólidas en el juego (${n} píxeles con alfa < 255 dentro de las regiones UV de ${p.geometria})`
          : `el material ${m} es opaco pero la textura tiene ${n} píxeles con alfa < 255 dentro de las regiones UV de ${p.geometria}`;
        hallazgo({tipo: 'material_opaco_con_alfa', gravedad: emisivo ? 'sospecha' : 'error', pack, archivo, id: `${p.geometria}/${m}`, mensaje, datos}, `opaco\0${pack}\0${archivo}\0${minus(p.geometria)}\0${minus(m)}`);
      } else if (c === 'prueba' && r.semitransparentes > 0) {
        hallazgo({tipo: 'alphatest_semitransparente', gravedad: 'sospecha', pack, archivo, id: `${p.geometria}/${m}`, mensaje: `el material ${m} solo admite alfa 0 o 255 pero hay ${r.semitransparentes} píxeles semitransparentes dentro de las regiones UV de ${p.geometria}`, datos}, `prueba\0${pack}\0${archivo}\0${minus(p.geometria)}\0${minus(m)}`);
      }
    }
    img = undefined;
  }
}
