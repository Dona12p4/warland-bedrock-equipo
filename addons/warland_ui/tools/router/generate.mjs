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
// Exclusividad:
//   - marca k: contiene la marca k y ninguna marca registrada anterior (gana la primera del REGISTRO).
//   - heredada k: contiene algún prefijo propio, ningún prefijo heredado anterior (como el puente:
//     `sin_libro and not sin_venue`) y ninguna marca `[WLUI1|` (registrada o desconocida).
//   - respaldo: complemento de la unión de todas las rutas.
// Límite conocido frente al spec §6.1 ("marca al inicio"): JSON UI solo sabe si el título CONTIENE un
// texto, no dónde. Una marca escrita en medio del texto de usuario enruta igual que al inicio, y con
// dos marcas gana la primera según el registro, no la primera del título.
import fs from 'node:fs';
import path from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {makeMark, PROTOCOL_VERSION} from '../common/ids.mjs';
import {validateRegistry} from './registry.mjs';
import {renderCond} from './condition.mjs';

export const ROUTER_CONTROL = 'warland_ui_router';
const SERVER_FORM = 'ui/server_form.json';
const UI_DEFS = 'ui/_ui_defs.json';
const ANY_MARK = `[WLUI${PROTOCOL_VERSION}|`;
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

const visibility = (cond) => ({
  binding_type: 'view',
  source_property_name: renderCond(cond),
  target_property_name: '#visible',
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
  const names = new Set([FALLBACK]);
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
  if (!Array.isArray(bindings) || !bindings.some((b) => isDeepStrictEqual(b, {binding_name: '#title_text'}))) {
    throw new Error(`${who}: ${panel} no vincula #title_text`);
  }
  const idx = bindings.flatMap((b, i) => (isObj(b) && b.target_property_name === '#visible' ? [i] : []));
  if (idx.length !== 1 || bindings[idx[0]].binding_type !== 'view') {
    throw new Error(`${who}: ${panel} debe tener un único filtro de visibilidad por vista`);
  }
  bindings[idx[0]] = {...bindings[idx[0]], ...visibility(cond)};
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
  bindings: [{binding_name: '#title_text'}, visibility(cond)],
  controls: [{[child]: {}}],
});

export function buildServerForm(registry, rps, opts = {}) {
  const routes = collectRoutes(registry);
  validateRegistry(registry);
  if (routes.length === 0) throw new Error('el registro no tiene interfaces que enrutar');

  const factories = registry.consumers.filter((c) => c.legacyFactory !== undefined);
  if (factories.length !== 1) throw new Error('se necesita exactamente un consumidor con legacyFactory (Cajero)');
  const cajero = factories[0];
  const {screen, longForm, size} = cajeroScreen(cajero, rpOf(rps, cajero.addonId));

  // Condiciones de marca, mutuamente excluyentes en orden de registro.
  const markCond = new Map();
  routes.forEach((r, k) => {
    const earlier = routes.slice(0, k).map((x) => contains(x.mark));
    markCond.set(r, earlier.length ? allOf([contains(r.mark), noneOf(earlier)]) : contains(r.mark));
  });
  // Condiciones heredadas: excluyen prefijos anteriores y cualquier marca, como el puente.
  const legacyCond = new Map();
  const seenPrefixes = [];
  for (const r of routes) {
    if (r.prefixes.length === 0) continue;
    const parts = [];
    if (seenPrefixes.length) parts.push(noneOf(seenPrefixes.map(contains)));
    parts.push(anyOf(r.prefixes.map(contains)), {op: 'not', arg: contains(ANY_MARK)});
    legacyCond.set(r, allOf(parts));
    seenPrefixes.push(...r.prefixes);
  }
  const fallbackParts = [noneOf(routes.map((r) => contains(r.mark)))];
  if (seenPrefixes.length) fallbackParts.push(anyOf([noneOf(seenPrefixes.map(contains)), contains(ANY_MARK)]));
  const fallbackCond = allOf(fallbackParts);

  const markChildren = [];
  const legacyChildren = [];
  const copied = {};
  const taken = new Map(['namespace', 'main_screen_content', ROUTER_CONTROL].map((k) => [k, 'Warland UI']));
  for (const r of routes) {
    const rp = rpOf(rps, r.consumer.addonId);
    if (r.design.kind === 'inline') {
      const cond = legacyCond.has(r) ? anyOf([markCond.get(r), legacyCond.get(r)]) : markCond.get(r);
      Object.assign(copied, inlineControls(r, rp, cond, taken));
      markChildren.push({[`${r.name}@server_form.${r.design.panel}`]: {}});
    } else {
      checkNamespaceTemplate(r, rp, opts.outRp);
      const child = `${r.name}@${r.design.control}`;
      markChildren.push({[r.name]: wrapper(markCond.get(r), child)});
      if (legacyCond.has(r)) legacyChildren.push({[`${r.name}_heredado`]: wrapper(legacyCond.get(r), child)});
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
        {[FALLBACK]: wrapper(fallbackCond, `normal${longForm}`, size)},
      ],
    },
    ...copied,
  };
  return {serverForm};
}

export function serializeServerForm(doc) {
  return Buffer.from(`${JSON.stringify(doc, null, 2)}\n`, 'utf8');
}
