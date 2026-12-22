// Deduce las interfaces de un RP a partir de sus archivos de UI (solo lectura).
// Una interfaz se reconoce por su marca `[WLUI1|<addon>|<interfaz>]`, que el propio archivo resta de #title_text.
import fs from 'node:fs';
import path from 'node:path';
import {ID_PATTERN} from '../common/ids.mjs';

const IGNORADOS = new Set(['_ui_defs.json', 'server_form.json']);
const MARCA = new RegExp(`^\\[WLUI1\\|([a-z0-9_]{1,32})\\|([a-z0-9_]{1,32})\\]$`);
const isObj = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);

// Lector estricto, igual que el del enrutador (tools/router/generate.mjs): un JSON con comentarios falla aquí
// y también fallaría allí, así que se informa como error en lugar de aceptarlo.
function leerJson(archivo) {
  return JSON.parse(fs.readFileSync(archivo, 'utf8').replace(/^\uFEFF/, ''));
}

function* cadenasDeTitulo(nodo) {
  if (Array.isArray(nodo)) {
    for (const v of nodo) yield* cadenasDeTitulo(v);
  } else if (isObj(nodo)) {
    for (const [k, v] of Object.entries(nodo)) {
      if ((k === 'source_property_name' || k === 'binding_name_override') && typeof v === 'string' && v.includes('#title_text')) yield v;
      else yield* cadenasDeTitulo(v);
    }
  }
}

export function literalesDeTitulo(doc) {
  const vistos = new Set();
  for (const expr of cadenasDeTitulo(doc)) {
    for (const m of expr.matchAll(/-\s*'([^']*)'/g)) vistos.add(m[1]);
  }
  return [...vistos];
}

export function prefijosMinimos(literales) {
  const cand = literales.filter((l) => l.includes(' · ') && !l.startsWith('['));
  return cand.filter((l) => !cand.some((o) => o !== l && l.startsWith(o)));
}

function deducirControl(doc, namespace, marcasTexto, nombreArchivo, avisos) {
  const raices = Object.keys(doc).filter((k) => k !== 'namespace' && isObj(doc[k]));
  const base = (k) => k.split('@', 1)[0];
  const propio = raices.find((k) => base(k) === namespace);
  if (propio) return `${namespace}.${base(propio)}`;
  const candidatos = raices.filter((k) => {
    const lit = literalesDeTitulo(doc[k]);
    return marcasTexto.some((m) => lit.includes(m));
  });
  if (candidatos.length === 1) return `${namespace}.${base(candidatos[0])}`;
  avisos.push(`${nombreArchivo}: no se pudo deducir el control (${candidatos.length} candidatos con la marca); indícalo a mano en el registro`);
  return null;
}

export function deducirRp(addonId, rpDir) {
  const archivos = [];
  const errores = [];
  const avisos = [];
  const uiDir = path.join(rpDir, 'ui');
  if (!fs.existsSync(uiDir) || !fs.statSync(uiDir).isDirectory()) {
    avisos.push(`${addonId}: no existe ${path.relative(process.cwd(), uiDir).split(path.sep).join('/')}; no se pudo leer el RP`);
    return {archivos, errores, avisos};
  }
  for (const nombre of fs.readdirSync(uiDir).filter((f) => f.endsWith('.json') && !IGNORADOS.has(f)).sort()) {
    const archivo = `ui/${nombre}`;
    let doc;
    try {
      doc = leerJson(path.join(uiDir, nombre));
    } catch (e) {
      errores.push(`${addonId}: ${archivo} no es JSON válido: ${e.message}`);
      continue;
    }
    const literales = literalesDeTitulo(doc);
    const tieneNamespace = isObj(doc) && typeof doc.namespace === 'string' && doc.namespace !== '';
    if (!tieneNamespace) {
      if (literales.some((l) => MARCA.test(l))) errores.push(`${addonId}: ${archivo} lleva una marca pero no tiene "namespace"`);
      continue;
    }
    const marcas = [];
    const marcasTexto = [];
    for (const l of literales) {
      const m = MARCA.exec(l);
      if (m && ID_PATTERN.test(m[1]) && ID_PATTERN.test(m[2])) {
        marcas.push({addonId: m[1], interfaceId: m[2]});
        marcasTexto.push(l);
      }
    }
    const control = marcas.length ? deducirControl(doc, doc.namespace, marcasTexto, `${addonId}: ${archivo}`, avisos) : null;
    archivos.push({archivo, namespace: doc.namespace, marcas, control, prefijos: marcas.length ? prefijosMinimos(literales) : []});
  }
  return {archivos, errores, avisos};
}
