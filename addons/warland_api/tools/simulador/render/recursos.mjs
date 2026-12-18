// Recursos de UI del addon para el motor de render (solo Node, solo lectura): documentos JSON UI de los RP del
// registro efectivo, índice de texturas (RP y vanilla) y comprobación de destinos de escritura.
// Nada se escribe en disco y nada de Mojang sale de memoria. El índice no lleva rutas del disco.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {loadRegistry, isSafeRelative} from '../../router/registry.mjs';
import {buildServerForm, serializeServerForm} from '../../router/generate.mjs';
import {REGISTRY_PATH, resolveRps} from '../../router/cli.mjs';
import {pngSize} from '../../router/budget.mjs';
import {rutaExterna} from '../rutas.mjs';
import {sinRutas} from '../sin_rutas.mjs';
import {registroEfectivo} from '../escenario.mjs';
import {SIN_PERFIL} from '../perfil/perfilador.js';
import {PRESETS, variablesPlataforma} from './pantalla.js';
import {medirImagen} from './imagen.js';
import {localizarCliente, cargarUiVanilla, indiceTexturasVanilla, avisosArchivosVanilla, leerAnchosFuenteVanilla} from './cliente_vanilla.mjs';

export {registroEfectivo};

/** Directorios de addons dentro de la raíz externa: de solo lectura para el simulador. */
export const RAICES_EXTERNAS_ADDONS = Object.freeze([
  'experiencias', 'venue', 'sports_data', 'claw_machine_data', 'servidor_pruebas_bedrock', 'warland3-addon', 'warlandMcaddon',
]);

const PRESET_POR_DEFECTO = 'pc-1080p';
const EXTENSION = /\.(png|jpe?g|tga)$/i;
const claveTextura = (ruta) => String(ruta).replace(EXTENSION, '').toLowerCase();
const esObjeto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/**
 * Lee WARLAND_SIM_RP_OVERRIDES (JSON `{addonId: ruta}`); `undefined` si no está definida. Lanza nombrando la variable si no es válida.
 * Parser único: lo comparten `contexto` (cargarRecursosUi/rpsDelEscenario), headless.mjs y `--nuevo`.
 */
export function overridesDelEntorno(env = process.env) {
  const crudo = env.WARLAND_SIM_RP_OVERRIDES;
  if (!crudo) return undefined;
  let overrides;
  try { overrides = JSON.parse(crudo); } catch (e) { throw new Error(`WARLAND_SIM_RP_OVERRIDES no es JSON válido: ${e.message}`); }
  const forma = overrides !== null && typeof overrides === 'object' && !Array.isArray(overrides)
    && Object.values(overrides).every((v) => typeof v === 'string' && v);
  if (!forma) throw new Error('WARLAND_SIM_RP_OVERRIDES debe ser un objeto JSON {addonId: ruta} con rutas de texto');
  return overrides;
}

function contexto(router, escenario) {
  const cwd = router.cwd ?? process.cwd();
  const base = loadRegistry(path.resolve(cwd, router.registro ?? REGISTRY_PATH));
  const registro = registroEfectivo({registro: base, escenario});
  // Hermético: sin raíz externa (un `../` en rpPath cae bajo cwd); no se lee WARLAND_EXTERNAL_ROOT.
  const externalRoot = router.hermetico ? cwd : path.resolve(cwd, router.externalRoot ?? rutaExterna(''));
  // router.hermetico: ni el entorno del proceso influye en los RP.
  const overrides = {...(router.hermetico ? {} : overridesDelEntorno() ?? {}), ...(router.overrides ?? {}), ...(escenario && escenario.rutas && escenario.rutas.rp ? escenario.rutas.rp : {})};
  const rps = resolveRps(registro, {cwd, externalRoot, overrides});
  return {cwd, registro, externalRoot, overrides, rps};
}

/** Registro efectivo y directorios de RP (para servir /rp/<addonId>/…). */
export function rpsDelEscenario({escenario, router = {}}) {
  const {registro, rps} = contexto(router, escenario);
  return {registro, rps};
}

function leerJson(archivo) {
  return JSON.parse(fs.readFileSync(archivo, 'utf8'));
}

function documentosDeRp(addonId, rp, avisos, origenes) {
  const docs = [];
  const archivoDefs = path.join(rp, 'ui', '_ui_defs.json');
  if (!fs.existsSync(archivoDefs)) return docs;
  let defs;
  try { defs = leerJson(archivoDefs).ui_defs; } catch (e) { avisos.push(`${addonId}: ui/_ui_defs.json ilegible: ${sinRutas(e.message, {generico: true})}`); return docs; }
  if (!Array.isArray(defs)) { avisos.push(`${addonId}: ui/_ui_defs.json sin lista ui_defs`); return docs; }
  for (const rel of defs) {
    if (typeof rel !== 'string' || !isSafeRelative(rel) || !rel.startsWith('ui/') || !rel.endsWith('.json')) {
      avisos.push(`${addonId}: entrada de _ui_defs no válida ${JSON.stringify(rel)}`);
      continue;
    }
    if (rel === 'ui/server_form.json') continue;
    try { docs.push(leerJson(path.join(rp, rel))); origenes.push(`${addonId}:${rel}`); } catch (e) {
      avisos.push(`${addonId}: ${rel} no se pudo leer: ${e.code === 'ENOENT' ? 'no existe' : sinRutas(e.message, {generico: true})}`);
    }
  }
  return docs;
}

function texturasDeRp(addonId, rp, avisos, salida) {
  const raiz = path.join(rp, 'textures');
  const rec = (dir, rel) => {
    let entradas;
    try { entradas = fs.readdirSync(dir, {withFileTypes: true}); } catch { return; }
    for (const e of entradas.sort((a, b) => (a.name < b.name ? -1 : 1))) {
      const archivo = path.join(dir, e.name);
      const relativa = `${rel}/${e.name}`;
      if (e.isDirectory()) { rec(archivo, relativa); continue; }
      if (!e.isFile()) continue;
      const ext = path.extname(e.name).toLowerCase();
      if (ext !== '.png' && ext !== '.jpg') continue;
      const clave = relativa.slice(0, -ext.length);
      if (salida[clave]) continue;
      let medida;
      if (ext === '.png') {
        const m = pngSize(archivo);
        medida = m && {ancho: m.w, alto: m.h};
      } else {
        try { medida = medirImagen(new Uint8Array(fs.readFileSync(archivo))); } catch { medida = undefined; }
      }
      if (!medida) { avisos.push(`${addonId}: textura ilegible ${relativa}`); continue; }
      salida[clave] = {url: `/rp/${addonId}/${relativa.split('/').map(encodeURIComponent).join('/')}`, ancho: medida.ancho, alto: medida.alto};
    }
  };
  rec(raiz, 'textures');
}

const VARIABLE_CON_DEFECTO = /^\$.*\|default$/;

/** Rutas `textures/...` literales de los documentos (propiedad `texture` o variable `$x|default`). */
function texturasLiterales(documentos) {
  const rutas = new Set();
  const rec = (v) => {
    if (Array.isArray(v)) { v.forEach(rec); return; }
    if (!esObjeto(v)) return;
    for (const [k, x] of Object.entries(v)) {
      if (typeof x === 'string') {
        if ((k === 'texture' || VARIABLE_CON_DEFECTO.test(k)) && x.startsWith('textures/') && !/[$#]/.test(x)) rutas.add(x);
      } else rec(x);
    }
  };
  documentos.forEach(rec);
  return [...rutas];
}

const urlVanilla = (ruta) => `/vanilla/${ruta.split('/').map(encodeURIComponent).join('/')}`;

/**
 * Reúne lo que el motor necesita para dibujar los formularios del escenario.
 * `router`: {cwd?, registro? (ruta del registro), externalRoot?, overrides?}; `rutasExtra`: rutas vanilla ya conocidas.
 */
export function cargarRecursosUi({escenario, router = {}, cliente = router.hermetico ? {disponible: false, motivo: 'regresión hermética'} : localizarCliente(), rutasExtra = [], pantalla, perfilador = SIN_PERFIL} = {}) {
  const nombre = (escenario && escenario.nombre) || '(sin nombre)';
  const {cwd, registro, rps} = contexto(router, escenario);
  const avisos = [];

  const documentos = [];
  const origenes = [];
  let variablesGlobales = {};
  const vanilla = {disponible: false};
  let hayCliente = false;
  if (cliente && cliente.disponible) {
    const ui = perfilador.medir('recursos.vanilla', () => cargarUiVanilla(cliente));
    avisos.push(...ui.avisos);
    if (ui.documentos.length) {
      documentos.push(...ui.documentos);
      origenes.push(...ui.nombres.map((n) => `vanilla:${n}`));
      variablesGlobales = {...ui.variablesGlobales};
      vanilla.disponible = true;
      vanilla.version = ui.version ?? cliente.version;
      hayCliente = true;
    } else {
      vanilla.motivo = 'el JSON UI del cliente está vacío o corrupto';
    }
  } else {
    vanilla.motivo = sinRutas((cliente && cliente.motivo) || 'sin motivo', {generico: true});
  }
  if (!hayCliente) avisos.push(`modo sin cliente: fidelidad reducida (${vanilla.motivo})`);
  const propios = [];
  const texturas = {};
  for (const c of registro.consumers) {
    const rp = rps[c.addonId];
    propios.push(...perfilador.medir('recursos.documentos', () => documentosDeRp(c.addonId, rp, avisos, origenes)));
    perfilador.medir('recursos.texturas', () => texturasDeRp(c.addonId, rp, avisos, texturas));
  }
  documentos.push(...propios);
  const outRp = path.resolve(cwd, 'addon/resource_packs');
  const combinado = perfilador.medir('recursos.documentos', () => {
    const {serverForm} = buildServerForm(registro, rps, {outRp});
    return JSON.parse(serializeServerForm(serverForm).toString('utf8'));
  });
  documentos.push(combinado);
  origenes.push('generado');

  const preset = pantalla?.preset ?? escenario?.pantalla?.preset ?? PRESET_POR_DEFECTO;
  if (!Object.hasOwn(PRESETS, preset)) throw new Error(`Escenario ${nombre}: pantalla.preset desconocido: ${preset}`);
  variablesGlobales = {...variablesGlobales, ...variablesPlataforma(preset)};

  if (hayCliente) {
    const conocidas = new Set(Object.keys(texturas).map(claveTextura));
    const pedidas = [...new Set([...texturasLiterales(documentos), ...rutasExtra.map((r) => String(r).replace(EXTENSION, ''))])]
      .filter((r) => !conocidas.has(claveTextura(r)));
    const halladas = perfilador.medir('recursos.texturas', () => indiceTexturasVanilla(cliente, pedidas));
    for (const [ruta, m] of Object.entries(halladas)) {
      const clave = ruta.replace(EXTENSION, '');
      texturas[clave] = {url: urlVanilla(clave), ancho: m.ancho, alto: m.alto, ...(m.nineslice ? {nineslice: m.nineslice} : {})};
    }
    avisos.push(...avisosArchivosVanilla(cliente));
  }

  const huella = crypto.createHash('sha256')
    .update(JSON.stringify([propios, combinado, texturas, vanilla.version ?? null, preset])).digest('hex');
  const anchosFuente = hayCliente ? leerAnchosFuenteVanilla(cliente) : undefined;
  return {documentos, origenes, variablesGlobales, texturas, vanilla, avisos: avisos.map((a) => sinRutas(a, {generico: true})), huella, anchosFuente, registro, pantalla: {preset, escalaGui: pantalla?.escalaGui ?? escenario?.pantalla?.escalaGui}};
}

/** Resuelve `ruta` por el ancestro existente más profundo (enlaces simbólicos incluidos). */
function rutaReal(ruta) {
  let actual = path.resolve(ruta);
  const resto = [];
  for (;;) {
    try { return path.join(fs.realpathSync(actual), ...resto.reverse()); } catch {
      const padre = path.dirname(actual);
      if (padre === actual) return path.resolve(ruta);
      resto.push(path.basename(actual));
      actual = padre;
    }
  }
}

const dentroDe = (ruta, dir) => ruta === dir || ruta.startsWith(dir.endsWith(path.sep) ? dir : dir + path.sep);

/**
 * ¿Puede el simulador escribir en `ruta`? No si cae dentro de un RP del registro efectivo (con overrides)
 * ni de las raíces externas de addons.
 */
export function destinoPermitido(ruta, {registro, overrides = {}, externalRoot, cwd = process.cwd()} = {}) {
  const destino = rutaReal(path.resolve(cwd, ruta));
  const raizExterna = path.resolve(cwd, externalRoot ?? rutaExterna(''));
  // Un override suma protección, nunca la quita: se protegen tanto los RP reales del registro como los sustituidos.
  for (const rps of [resolveRps(registro, {cwd, externalRoot: raizExterna}), resolveRps(registro, {cwd, externalRoot: raizExterna, overrides})]) {
    for (const [addonId, rp] of Object.entries(rps)) {
      if (dentroDe(destino, rutaReal(rp))) return {ok: false, regla: `la ruta está dentro del RP del consumidor ${addonId}`};
    }
  }
  for (const nombre of RAICES_EXTERNAS_ADDONS) {
    if (dentroDe(destino, rutaReal(path.join(raizExterna, nombre)))) return {ok: false, regla: `la ruta está dentro de la raíz externa de addons ${nombre}`};
  }
  return {ok: true};
}
