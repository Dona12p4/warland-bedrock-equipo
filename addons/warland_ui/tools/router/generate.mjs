// Generador del único ui/server_form.json del RP de Warland UI (port ampliado de puente_ui.py).
//
// warland_ui_router (panel 0×0) tiene un hijo por ruta, exactamente uno visible por título:
//   1. Rutas por marca, una por interfaz en orden del registro. Una interfaz `inline` es UN solo hijo
//      (`<addonId>_<interfaceId>@server_form.<panel>`): su panel copiado tiene un único filtro #visible,
//      que pasa a ser `marca OR heredada`. Una interfaz `namespace` es un envoltorio
//      `<addonId>_<interfaceId>` con el filtro y el hijo `<addonId>_<interfaceId>@<ns>.<control>`.
//   2. Rutas heredadas por prefijo de interfaces `namespace` (`<addonId>_<interfaceId>_heredado`).
//   3. `cajero`: respaldo `normal@warland_book.route`, visible si no coincide ninguna ruta anterior.
//
//   4. `warland_ui_sonda`: sonda de diagnóstico, NO es una ruta. Panel pequeño, arriba y en una capa superior,
//      visible solo si el título contiene 'WLUI-SONDA'. 0.2.0: sonda de RUTAS: cada filtro exacto del enrutador
//      como fila sí/no, control positivo y negativo, igualdad de marca en #visible, resta en #text (R) y el
//      experimento de rejilla perezosa (ver evidencias/0.2.0). Su plantilla de celda es `warland_ui_sonda_celda`.
//
// 0.2.0: en las copias inline, los bindings view que solo leen #title_text pasan a binding_condition "once"
// (onceTitleBindings); buildServerForm devuelve también cuántos por interfaz (onceBindings).
//
// Exclusividad:
//   - marca k: contiene la marca k y ninguna marca registrada anterior (gana la primera del REGISTRO).
//   - heredada k (0.1.7): contiene algún prefijo propio, ningún prefijo heredado anterior (como el puente:
//     `sin_libro and not sin_venue`) y ninguna marca registrada de OTRA interfaz (namespace: ninguna marca
//     registrada, también la propia, porque su ruta de marca es otro hijo). Ya no se exige "sin '[WLUI1|'":
//     en el cliente real (0.1.6) un título marcado del cuaderno no casó con su marca completa y sí con
//     '[WLUI1|', y acabó en el respaldo vanilla. Ahora un título marcado que además lleva el prefijo heredado
//     llega a su interfaz por cualquiera de las dos vías. Una marca desconocida con prefijo heredado va a la
//     interfaz del prefijo; sin prefijo sigue en el respaldo.
//   - respaldo: complemento de la unión de todas las rutas = sin marcas registradas y sin prefijos heredados.
// Límite conocido frente al spec §6.1 ("marca al inicio"): JSON UI solo sabe si el título CONTIENE un
// texto, no dónde. Una marca escrita en medio del texto de usuario enruta igual que al inicio, y con
// dos marcas gana la primera según el registro, no la primera del título.
import fs from 'node:fs';
import path from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {makeMark} from '../common/ids.mjs';
import {validateRegistry} from './registry.mjs';
import {renderCond} from './condition.mjs';

export const ROUTER_CONTROL = 'warland_ui_router';
const SERVER_FORM = 'ui/server_form.json';
const UI_DEFS = 'ui/_ui_defs.json';
const LOCAL_REF = /(?<![\w.])server_form\.([a-zA-Z0-9_]+)/g;
const FALLBACK = 'cajero';

const isObj = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
const baseName = (key) => key.split('@', 1)[0];

function readJson(file, who, namespace) {
  let doc;
  try {
    doc = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^﻿/, ''));
  } catch (e) {
    throw new Error(`${who}: no se pudo leer ${file}: ${e.message}`);
  }
  if (!isObj(doc) || (namespace !== undefined && doc.namespace !== namespace)) {
    throw new Error(`${who}: namespace o formato inesperado en ${file} (se esperaba ${JSON.stringify(namespace)})`);
  }
  return doc;
}

// El título de un formulario no cambia mientras está abierto (cada página es un formulario nuevo), así que
// los bindings que genera el enrutador se evalúan UNA vez y no en cada fotograma (docs/OPTIMIZACION_UI.md).
// Precedente vanilla: `#visible` con binding_condition "once" (progress_screen, manifest_validation_screen) y
// `#title_text` con "once" (add_external_server_screen).
export const ROUTE_BINDING_CONDITION = 'once';

const visibility = (cond) => ({
  binding_type: 'view',
  source_property_name: renderCond(cond),
  target_property_name: '#visible',
  binding_condition: ROUTE_BINDING_CONDITION,
});

// ---- Condiciones -------------------------------------------------------------------------------

const contains = (text) => ({op: 'contains', text});
const anyOf = (conds) => (conds.length === 1 ? conds[0] : {op: 'or', args: conds});
const noneOf = (conds) => ({op: 'not', arg: anyOf(conds)});
const allOf = (conds) => (conds.length === 1 ? conds[0] : {op: 'and', args: conds});

// ---- Rutas ---------------------------------------------------------------------------------------

/** Extrae las rutas del registro y rechaza cualquier configuración que daría rutas ambiguas. */
function collectRoutes(registry) {
  const consumers = Array.isArray(registry?.consumers) ? registry.consumers : [];
  const routes = [];
  const marks = new Map();
  const names = new Set([FALLBACK, 'warland_ui_sonda', 'warland_ui_sonda_celda']);
  const inlinePrefixes = new Map();
  const inlinePanels = new Map();
  const nsControls = new Map();
  const claim = (map, key, where, what) => {
    if (map.has(key)) throw new Error(`ruta ambigua: ${what} ${JSON.stringify(key)} usado por ${map.get(key)} y ${where}`);
    map.set(key, where);
  };
  const claimName = (name) => {
    if (names.has(name)) throw new Error(`nombre de ruta duplicado: ${name}`);
    names.add(name);
  };
  for (const c of consumers) {
    for (const it of Array.isArray(c?.interfaces) ? c.interfaces : []) {
      const where = `${c.addonId}/${it?.interfaceId}`;
      const mark = makeMark(c.addonId, it?.interfaceId);
      if (marks.has(mark)) throw new Error(`marca duplicada ${mark} en ${marks.get(mark)} y ${where}`);
      marks.set(mark, where);
      const name = `${c.addonId}_${it.interfaceId}`;
      const design = it.design ?? {};
      const prefixes = Array.isArray(it.legacyTitlePrefixes) ? it.legacyTitlePrefixes : [];
      claimName(name);
      if (design.kind === 'inline') {
        claim(inlinePrefixes, design.prefix, where, 'prefijo inline');
        claim(inlinePanels, design.panel, where, 'panel inline');
      } else if (design.kind === 'namespace') {
        claim(nsControls, design.control, where, 'control namespace');
        if (prefixes.length > 0) claimName(`${name}_heredado`);
      }
      routes.push({consumer: c, where, mark, name, design, prefixes});
    }
  }
  return routes;
}

function rpOf(rps, addonId) {
  const rp = rps?.[addonId];
  if (typeof rp !== 'string' || rp.length === 0) throw new Error(`${addonId}: falta la ruta de su RP`);
  return rp;
}

function parseTarget(ref, who) {
  const m = /^@([a-z0-9_]+)\.([a-zA-Z0-9_]+)$/.exec(ref);
  if (!m) throw new Error(`${who}: referencia de control inválida ${JSON.stringify(ref)}`);
  return {namespace: m[1], control: m[2]};
}

function requireUiDef(rp, who, file) {
  const defs = readJson(path.join(rp, UI_DEFS), who).ui_defs;
  if (!Array.isArray(defs) || !defs.includes(file)) throw new Error(`${who}: falta registrar ${file} en _ui_defs.json`);
}

/** Port de _factory_cajero: valida el factory heredado y lo redirige al enrutador. */
function cajeroScreen(consumer, rp) {
  const who = consumer.addonId;
  const routesWanted = consumer.legacyFactory.routes;
  const form = readJson(path.join(rp, SERVER_FORM), who, 'server_form');
  const screen = form.main_screen_content;
  const keys = Object.keys(form).sort();
  if (
    !isDeepStrictEqual(keys, ['main_screen_content', 'namespace'])
    || !isObj(screen)
    || screen.type !== 'panel'
    || !Array.isArray(screen.controls)
    || screen.controls.length !== 1
    || !isObj(screen.controls[0])
    || !isDeepStrictEqual(Object.keys(screen.controls[0]), ['server_form_factory'])
    || !isDeepStrictEqual(withoutSize(screen.controls[0].server_form_factory), {type: 'factory', control_ids: routesWanted})
  ) {
    throw new Error(`${who}: se esperaba un único factory con ${Object.values(routesWanted).join(' y ')} en ${SERVER_FORM}`);
  }
  for (const ref of Object.values(routesWanted)) {
    const {namespace, control} = parseTarget(ref, who);
    const file = `ui/${namespace}.json`;
    requireUiDef(rp, who, file);
    const def = readJson(path.join(rp, file), who, namespace)[control];
    if (!isObj(def) || def.type !== 'panel') throw new Error(`${who}: se esperaba el panel ${ref} en ${file}`);
  }
  screen.controls[0].server_form_factory.control_ids.long_form = `@server_form.${ROUTER_CONTROL}`;
  // Cajero >= 1.2.17 da tamaño 100% al factory: el enrutador y el respaldo deben heredarlo o el libro quedaría a 0x0.
  const size = screen.controls[0].server_form_factory.size ?? [0, 0];
  return {screen, longForm: routesWanted.long_form, size};
}

/** Copia del factory sin `size` (único campo opcional que Cajero puede añadir). */
function withoutSize(f) {
  if (!isObj(f)) return f;
  const {size: _size, ...rest} = f;
  return rest;
}

const TITLE_TOKEN = /#title_text(?![\w])/g;

/**
 * 0.1.6: las expresiones del consumidor que DERIVAN contenido de `#title_text` (destino distinto de `#visible`)
 * restan el prefijo heredado ('Cuaderno de pesca · ' ...) y quedarían con la marca por delante cuando el título
 * llega marcado. Cada `#title_text` pasa a `(#title_text - '<marca>')`: la marca se quita antes de su expresión.
 * Los filtros `#visible` no se tocan (la selección de ruta tiene que funcionar con marca y con prefijo heredado).
 * Idempotente: una expresión que ya contiene `(#title_text - '<marca>')` no se vuelve a envolver.
 * Devuelve cuántos bindings se reescribieron.
 */
export function stripMarkInContentBindings(node, mark) {
  const wrapped = `(#title_text - '${mark}')`;
  let count = 0;
  const walk = (v) => {
    if (Array.isArray(v)) return v.forEach(walk);
    if (!isObj(v)) return;
    if (Array.isArray(v.bindings)) {
      for (const b of v.bindings) {
        if (!isObj(b) || typeof b.source_property_name !== 'string' || b.target_property_name === '#visible') continue;
        if (!b.source_property_name.includes('#title_text') || b.source_property_name.includes(wrapped)) continue;
        b.source_property_name = b.source_property_name.replace(TITLE_TOKEN, wrapped);
        count++;
      }
    }
    Object.values(v).forEach(walk);
  };
  walk(node);
  return count;
}

/** Port de _controles: copia los controles con el prefijo y reescribe el filtro del panel. */
function inlineControls(route, rp, cond, taken) {
  const who = route.consumer.addonId;
  const {prefix, panel} = route.design;
  const form = readJson(path.join(rp, SERVER_FORM), who, 'server_form');
  const controls = {};
  for (const [key, value] of Object.entries(form)) {
    if (!key.startsWith(prefix)) continue;
    const base = baseName(key);
    if (taken.has(base)) throw new Error(`${who}: control duplicado ${base} (ya lo aporta ${taken.get(base)}); prefijos inline solapados`);
    taken.set(base, route.where);
    controls[key] = value;
  }
  const own = new Set(Object.keys(controls).map(baseName));
  const missing = [...new Set([...JSON.stringify(controls).matchAll(LOCAL_REF)].map((m) => m[1]))].filter((r) => !own.has(r)).sort();
  if (missing.length > 0) throw new Error(`${who}: faltan controles en ${SERVER_FORM}: ${missing.join(', ')}`);

  const main = controls[panel];
  if (!isObj(main) || main.type !== 'panel') throw new Error(`${who}: falta el panel ${panel} en ${SERVER_FORM}`);
  const bindings = main.bindings;
  const titleIdx = Array.isArray(bindings) ? bindings.findIndex((b) => isDeepStrictEqual(b, {binding_name: '#title_text'})) : -1;
  if (titleIdx < 0) {
    throw new Error(`${who}: ${panel} no vincula #title_text`);
  }
  const idx = bindings.flatMap((b, i) => (isObj(b) && b.target_property_name === '#visible' ? [i] : []));
  if (idx.length !== 1 || bindings[idx[0]].binding_type !== 'view') {
    throw new Error(`${who}: ${panel} debe tener un único filtro de visibilidad por vista`);
  }
  // El filtro se evalúa una sola vez: el #title_text del panel tiene que estar ya copiado en esa pasada.
  // Solo se cambia el filtro (que ya es nuestro); el binding #title_text del consumidor queda intacto.
  if (titleIdx > idx[0]) {
    throw new Error(`${who}: ${panel} debe vincular #title_text antes de su filtro de visibilidad`);
  }
  bindings[idx[0]] = {...bindings[idx[0]], ...visibility(cond)};
  route.rewrittenBindings = stripMarkInContentBindings(controls, route.mark);
  route.onceBindings = onceTitleBindings(controls);
  return controls;
}

/** Valida la plantilla de un consumidor namespace (sin server_form.json propio). */
function checkNamespaceTemplate(route, rp, outRp) {
  const who = route.consumer.addonId;
  // El RP de salida (el de Warland UI) contiene el server_form.json que se está generando: eso no es una
  // redefinición ajena. Cualquier otro RP de namespace con server_form.json sigue siendo un error.
  const isOutRp = outRp !== undefined && path.resolve(rp) === path.resolve(outRp);
  if (!isOutRp && fs.existsSync(path.join(rp, SERVER_FORM))) {
    throw new Error(`${who}: un consumidor namespace no puede definir ${SERVER_FORM}; Warland UI es el único dueño de server_form`);
  }
  const ref = `@${route.design.control}`;
  const {namespace, control} = parseTarget(ref, who);
  const file = `ui/${namespace}.json`;
  const doc = readJson(path.join(rp, file), who, namespace);
  const key = Object.keys(doc).find((k) => k === control || k.startsWith(`${control}@`));
  if (key === undefined || !isObj(doc[key])) throw new Error(`${who}: falta el control ${route.design.control} en ${file}`);
  requireUiDef(rp, who, file);
}

const wrapper = (cond, child, size = [0, 0]) => ({
  type: 'panel',
  size,
  bindings: [{binding_name: '#title_text', binding_condition: ROUTE_BINDING_CONDITION}, visibility(cond)],
  controls: [{[child]: {}}],
});

// ---- Condiciones de ruta (compartidas con --explain, --budget y la sonda) -------------------------

/**
 * Condiciones de cada ruta, en el orden de los hijos del enrutador. No lee ningún RP.
 *   routes: [{name, where, mark, design, prefixes, consumer}]
 *   branches: [{route, child, kind: 'marca'|'heredada'|'respaldo', cond}]
 *   filters:  [{child, kind, cond}]  filtro #visible EXACTO de cada hijo del enrutador (inline = marca OR heredada)
 */
export function routeConditions(registry) {
  const routes = collectRoutes(registry);
  validateRegistry(registry);
  if (routes.length === 0) throw new Error('el registro no tiene interfaces que enrutar');
  // Condiciones de marca, mutuamente excluyentes en orden de registro.
  const markCond = new Map();
  routes.forEach((r, k) => {
    const earlier = routes.slice(0, k).map((x) => contains(x.mark));
    markCond.set(r, earlier.length ? allOf([contains(r.mark), noneOf(earlier)]) : contains(r.mark));
  });
  // Condiciones heredadas: excluyen prefijos heredados anteriores y las marcas registradas de otras interfaces.
  const legacyCond = new Map();
  const seenPrefixes = [];
  for (const r of routes) {
    if (r.prefixes.length === 0) continue;
    const parts = [];
    if (seenPrefixes.length) parts.push(noneOf(seenPrefixes.map(contains)));
    parts.push(anyOf(r.prefixes.map(contains)));
    const excluded = routes.filter((x) => x !== r || r.design.kind !== 'inline').map((x) => contains(x.mark));
    if (excluded.length) parts.push(noneOf(excluded));
    legacyCond.set(r, allOf(parts));
    seenPrefixes.push(...r.prefixes);
  }
  // Respaldo: complemento exacto de la unión de rutas (unión = alguna marca registrada o algún prefijo heredado).
  const fallbackCond = noneOf([...routes.map((r) => contains(r.mark)), ...seenPrefixes.map(contains)]);

  const branches = [];
  const markFilters = [];
  const legacyFilters = [];
  for (const r of routes) {
    branches.push({route: r, child: r.name, kind: 'marca', cond: markCond.get(r)});
    if (legacyCond.has(r)) {
      const child = r.design.kind === 'inline' ? r.name : `${r.name}_heredado`;
      branches.push({route: r, child, kind: 'heredada', cond: legacyCond.get(r)});
    }
    if (r.design.kind === 'inline') {
      markFilters.push({route: r, child: r.name, kind: 'marca', cond: legacyCond.has(r) ? anyOf([markCond.get(r), legacyCond.get(r)]) : markCond.get(r)});
    } else {
      markFilters.push({route: r, child: r.name, kind: 'marca', cond: markCond.get(r)});
      if (legacyCond.has(r)) legacyFilters.push({route: r, child: `${r.name}_heredado`, kind: 'heredada', cond: legacyCond.get(r)});
    }
  }
  branches.push({route: undefined, child: FALLBACK, kind: 'respaldo', cond: fallbackCond});
  const filters = [...markFilters, ...legacyFilters, {route: undefined, child: FALLBACK, kind: 'respaldo', cond: fallbackCond}];
  return {routes, branches, filters, fallbackCond};
}

// ---- once en las copias inline (0.2.0) ------------------------------------------------------------

/**
 * 0.2.0: el título no cambia mientras el formulario está abierto. Un binding `view` cuya expresión solo lee
 * `#title_text` (ningún otro `#propiedad`, p. ej. #form_button_text o datos de colección) y sin
 * binding_condition propia pasa a `binding_condition: "once"`, siempre que su control vincule antes
 * `#title_text` (la única pasada de once necesita el título ya copiado). Devuelve cuántos cambió.
 */
export function onceTitleBindings(node) {
  let count = 0;
  const walk = (v) => {
    if (Array.isArray(v)) return v.forEach(walk);
    if (!isObj(v)) return;
    if (Array.isArray(v.bindings)) {
      const fetchAt = v.bindings.findIndex((b) => isObj(b) && b.binding_name === '#title_text'
        && (b.binding_type === undefined || b.binding_type === 'global') && b.binding_collection_name === undefined);
      v.bindings.forEach((b, i) => {
        if (!isObj(b) || b.binding_type !== 'view' || b.binding_condition !== undefined) return;
        if (fetchAt < 0 || fetchAt > i || typeof b.source_property_name !== 'string') return;
        const props = new Set(b.source_property_name.match(/#[A-Za-z0-9_]+/g) ?? []);
        if (props.size !== 1 || !props.has('#title_text')) return;
        b.binding_condition = ROUTE_BINDING_CONDITION;
        count++;
      });
    }
    Object.values(v).forEach(walk);
  };
  walk(node);
  return count;
}

// ---- Sonda de rutas (0.2.0; sustituye a la de literales de 0.1.7) ----------------------------------

export const PROBE_CONTROL = 'warland_ui_sonda';
export const PROBE_TOKEN = 'WLUI-SONDA';
/** Texto que ningún título lleva: el control negativo y la rejilla "0" dependen de él. */
export const PROBE_NEVER = 'WLUI-NUNCA-PRESENTE';
export const PROBE_MARK = makeMark('warland_ui', 'diagnostic');
export const DEMO_MARK = makeMark('warland_ui', 'demo');
export const PROBE_CELL = 'warland_ui_sonda_celda';
const PROBE_LINE = 9;
const PROBE_COL = 150;
const WHITE = [1, 1, 1];
const YES = [0.4, 1, 0.4];
const NO = [1, 0.5, 0.4];
const INFO = [0.6, 1, 1];
const TITLE_FETCH = {binding_name: '#title_text', binding_condition: ROUTE_BINDING_CONDITION};
const viewOnce = (source, target) => ({binding_type: 'view', source_property_name: source, target_property_name: target, binding_condition: ROUTE_BINDING_CONDITION});

const probeLabel = (name, text, x, y, color, source, width = PROBE_COL) => ({[name]: {
  type: 'label',
  text,
  color,
  shadow: true,
  size: [width, PROBE_LINE],
  offset: [x, y],
  anchor_from: 'top_left',
  anchor_to: 'top_left',
  layer: 1,
  bindings: source === undefined ? [] : [TITLE_FETCH, viewOnce(source, '#visible')],
}});

/**
 * Fila sí/no: dos etiquetas con la expresión EXACTA y su negación literal `(not …)`. Debe verse una y solo una;
 * si se ven las dos, el cliente no aplicó los bindings (el visible por defecto es verdadero).
 */
const yesNo = (name, text, x, y, expr) => [
  probeLabel(`${name}_nombre`, text, x, y, WHITE, undefined, 108),
  probeLabel(`${name}_si`, 'SI', x + 110, y, YES, expr, 18),
  probeLabel(`${name}_no`, 'no', x + 130, y, NO, `(not ${expr})`, 18),
];

/** Expresiones de la rejilla perezosa (experimento 0.2.0): [sufijo, texto, expresión o undefined = sin binding]. */
export const PROBE_GRIDS = [
  ['base', 'G base (sin binding)', undefined],
  ['b1', 'G bool 1', `(not ((#title_text - '${PROBE_TOKEN}') = #title_text))`],
  ['b0', 'G bool 0', `(not ((#title_text - '${PROBE_NEVER}') = #title_text))`],
  ['m1', 'G bool*1 = 1', `((not ((#title_text - '${PROBE_TOKEN}') = #title_text)) * 1)`],
  ['m0', 'G bool*1 = 0', `((not ((#title_text - '${PROBE_NEVER}') = #title_text)) * 1)`],
];

/**
 * Rejilla 1×1 cuya plantilla es una etiqueta "CREADA". `#maximum_grid_items` sale del título con
 * binding_condition "visible" (precedente vanilla: ui_common container_grid), así que solo se evalúa cuando la
 * sonda está visible: fuera de un título con WLUI-SONDA la expresión no corre.
 */
const probeGrid = (name, x, y, expr) => ({[name]: {
  type: 'grid',
  size: [40, PROBE_LINE],
  offset: [x, y],
  anchor_from: 'top_left',
  anchor_to: 'top_left',
  layer: 1,
  grid_dimensions: [1, 1],
  grid_item_template: `server_form.${PROBE_CELL}`,
  bindings: expr === undefined ? [] : [
    {binding_name: '#title_text', binding_condition: 'visible'},
    {binding_type: 'view', source_property_name: expr, target_property_name: '#maximum_grid_items', binding_condition: 'visible'},
  ],
}});

/** Plantilla de la celda (control de primer nivel de server_form; solo la usa la sonda). */
export const probeCell = () => ({type: 'label', text: 'CREADA', color: YES, shadow: true, size: [40, PROBE_LINE], layer: 1});

/**
 * Panel de la sonda: solo etiquetas y las rejillas del experimento; sin scroll_view, factories, imágenes ni
 * animaciones; no captura entrada. Se ve solo si el título contiene WLUI-SONDA.
 *   Izquierda: cada filtro EXACTO del enrutador (y, en las rutas inline, sus ramas marca/heredada) como sí/no.
 *   Derecha: control positivo, control negativo (debe NO verse), igualdad de marca en #visible, rejillas.
 *   Abajo: R = texto del título menos las marcas de diagnóstico y demo (resta en #text).
 */
function probePanel(rc, withGrids = false) {
  const left = [probeLabel(`${PROBE_CONTROL}_rutas`, 'rutas (debe verse SI o no):', 0, 0, INFO)];
  let row = 1;
  rc.filters.forEach((f, i) => {
    left.push(...yesNo(`${PROBE_CONTROL}_f${i}`, f.child, 0, row++ * PROBE_LINE, renderCond(f.cond)));
    if (f.route?.design.kind === 'inline') {
      for (const b of rc.branches.filter((x) => x.route === f.route)) {
        left.push(...yesNo(`${PROBE_CONTROL}_f${i}_${b.kind}`, `  rama ${b.kind}`, 0, row++ * PROBE_LINE, renderCond(b.cond)));
      }
    }
  });
  const leftRows = row;

  const X = PROBE_COL + 4;
  const right = [
    probeLabel(`${PROBE_CONTROL}_control`, 'sonda 0.2.0', X, 0, INFO),
    probeLabel(`${PROBE_CONTROL}_positivo`, 'control +: visible (OK)', X, PROBE_LINE, YES, renderCond(contains(PROBE_TOKEN))),
    probeLabel(`${PROBE_CONTROL}_negativo`, 'ERROR control - visible', X, PROBE_LINE * 2, NO, renderCond(contains(PROBE_NEVER))),
  ];
  row = 3;
  for (const [suffix, mark] of [['diag', PROBE_MARK], ['demo', DEMO_MARK]]) {
    // Igualdad cruda, tal como la usan los filtros: ((T - marca) = T) es verdadero si el título NO lleva la marca.
    right.push(...yesNo(`${PROBE_CONTROL}_eq_${suffix}`, `T-${suffix} = T`, X, row++ * PROBE_LINE, `((#title_text - '${mark}') = #title_text)`));
  }
  if (withGrids) right.push(probeLabel(`${PROBE_CONTROL}_rejillas`, 'rejilla 1x1 (CREADA o nada):', X, row++ * PROBE_LINE, INFO));
  for (const [suffix, text, expr] of withGrids ? PROBE_GRIDS : []) {
    right.push(probeLabel(`${PROBE_CONTROL}_g_${suffix}_nombre`, text, X, row * PROBE_LINE, WHITE, undefined, 100));
    right.push(probeGrid(`${PROBE_CONTROL}_g_${suffix}`, X + 104, row * PROBE_LINE, expr));
    row++;
  }
  const rows = Math.max(leftRows, row);
  // R: lo que queda del título tras restar las marcas (prueba la resta que usan los bindings de contenido).
  const rest = probeLabel(`${PROBE_CONTROL}_r`, '#text', 0, rows * PROBE_LINE, INFO, undefined, PROBE_COL * 2);
  rest[`${PROBE_CONTROL}_r`].bindings = [TITLE_FETCH, viewOnce(`('R: ' + (#title_text - '${PROBE_MARK}' - '${DEMO_MARK}'))`, '#text')];
  return {
    type: 'panel',
    size: [PROBE_COL * 2 + 4, PROBE_LINE * (rows + 1)],
    anchor_from: 'top_middle',
    anchor_to: 'top_middle',
    offset: [0, 4],
    layer: 100,
    bindings: [TITLE_FETCH, visibility(contains(PROBE_TOKEN))],
    controls: [...left, ...right, rest],
  };
}

/** opts.probeGrid (experimento, NUNCA en la salida por defecto): añade las rejillas perezosas y su plantilla a la sonda. */
export function buildServerForm(registry, rps, opts = {}) {
  const rc = routeConditions(registry);
  const {routes} = rc;

  const factories = registry.consumers.filter((c) => c.legacyFactory !== undefined);
  if (factories.length !== 1) throw new Error('se necesita exactamente un consumidor con legacyFactory (Cajero)');
  const cajero = factories[0];
  const {screen, longForm, size} = cajeroScreen(cajero, rpOf(rps, cajero.addonId));
  const filterOf = (child) => rc.filters.find((f) => f.child === child).cond;

  const markChildren = [];
  const legacyChildren = [];
  const copied = {};
  const taken = new Map(['namespace', 'main_screen_content', ROUTER_CONTROL, PROBE_CELL].map((k) => [k, 'Warland UI']));
  for (const r of routes) {
    const rp = rpOf(rps, r.consumer.addonId);
    if (r.design.kind === 'inline') {
      Object.assign(copied, inlineControls(r, rp, filterOf(r.name), taken));
      markChildren.push({[`${r.name}@server_form.${r.design.panel}`]: {}});
    } else {
      checkNamespaceTemplate(r, rp, opts.outRp);
      const child = `${r.name}@${r.design.control}`;
      markChildren.push({[r.name]: wrapper(filterOf(r.name), child)});
      if (r.prefixes.length > 0) legacyChildren.push({[`${r.name}_heredado`]: wrapper(filterOf(`${r.name}_heredado`), child)});
    }
  }

  const serverForm = {
    namespace: 'server_form',
    main_screen_content: screen,
    [ROUTER_CONTROL]: {
      type: 'panel',
      size,
      controls: [
        ...markChildren,
        ...legacyChildren,
        {[FALLBACK]: wrapper(rc.fallbackCond, `normal${longForm}`, size)},
        {[PROBE_CONTROL]: probePanel(rc, opts.probeGrid === true)},
      ],
    },
    ...(opts.probeGrid === true ? {[PROBE_CELL]: probeCell()} : {}),
    ...copied,
  };
  const onceBindings = Object.fromEntries(routes.filter((r) => r.design.kind === 'inline').map((r) => [r.where, r.onceBindings]));
  return {serverForm, onceBindings};
}

export function serializeServerForm(doc) {
  return Buffer.from(`${JSON.stringify(doc, null, 2)}\n`, 'utf8');
}
