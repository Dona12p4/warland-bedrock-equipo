// Extractor genérico de diseños `inline`: lee (solo lectura) el server_form.json de un consumidor y escribe su
// diseño como archivo de namespace propio, listo para que el dueño del addon lo adopte (design.kind "namespace").
//
//   node tools/extraer_diseno.mjs --addon <id> --interfaz <id> --out <dir> [--namespace <ns>]
//   node tools/extraer_diseno.mjs --todas --out <dir>      (cada entrada inline en <dir>/<addon>_<interfaz>/)
//   opciones comunes: --registry <ruta> --rp <addonId>=<ruta> --external-root <ruta>
//
// Escribe `<dir>/ui/<namespace>.json` (namespace por defecto = `design.panel` de la entrada). Reescribe:
//   - `server_form.<propio>` → `<namespace>.<propio>` (claves `x@server_form.y` y valores);
//   - referencias a vanilla/common se conservan;
//   - 0.1.6: cada `#title_text` de un binding de contenido pasa a `(#title_text - '<marca>')`;
//   - 0.2.0: bindings que solo leen `#title_text` pasan a `binding_condition: "once"`;
//   - el filtro `#visible` del panel raíz se elimina: el enrutador envuelve el diseño `namespace` con su filtro
//     (marca y prefijo heredado), así que el panel ya no necesita ni debe filtrar por su cuenta.
// Referencias a controles de server_form que no se pueden mover se listan y el comando falla (código 1).
// Nada específico de un addon: sirve para cualquier entrada inline del registro.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {makeMark} from './common/ids.mjs';
import {loadRegistry} from './router/registry.mjs';
import {stripMarkInContentBindings, onceTitleBindings} from './router/generate.mjs';
import {resolveRps, DEFAULT_EXTERNAL_ROOT, REGISTRY_PATH} from './router/cli.mjs';

const isObj = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
const SERVER_FORM = 'ui/server_form.json';
const LOCAL_REF = /(?<![\w.])server_form\.([a-zA-Z0-9_]+)/g;
/** Namespaces vanilla que un diseño puede referenciar sin copiarlos. */
export const VANILLA_NAMESPACES = ['common', 'common_buttons', 'common_dialogs', 'common_tabs', 'common_toggles', 'common_store', 'common_sliders', 'common_edu'];
const baseName = (key) => key.split('@', 1)[0];

function deepMap(v, fnKey, fnStr) {
  if (Array.isArray(v)) return v.map((x) => deepMap(x, fnKey, fnStr));
  if (isObj(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [fnKey(k), deepMap(x, fnKey, fnStr)]));
  return typeof v === 'string' ? fnStr(v) : v;
}

/** Lista las referencias a controles de un diseño: {ns|undefined, name, where}. */
export function collectRefs(doc) {
  const refs = [];
  const add = (text, where) => {
    const m = /^@?(?:([a-z0-9_]+)\.)?([A-Za-z0-9_]+)$/.exec(text);
    if (m) refs.push({ns: m[1], name: m[2], where});
  };
  const walk = (v, key) => {
    if (Array.isArray(v)) return v.forEach((x) => walk(x, key));
    if (isObj(v)) {
      for (const [k, x] of Object.entries(v)) {
        const at = k.indexOf('@');
        if (at >= 0) add(k.slice(at + 1), k);
        if (k === 'control_ids') {
          for (const t of Object.values(x)) if (typeof t === 'string') add(t, k);
        } else walk(x, k);
      }
      return;
    }
    if (typeof v === 'string' && (key === 'grid_item_template' || key === 'control_name' || v.startsWith('@'))) add(v, key);
  };
  walk(doc, '');
  return refs;
}

/** Resolutor: toda referencia debe caer en el namespace nuevo o en uno vanilla. Devuelve las que no resuelven. */
export function unresolvedRefs(doc, vanilla = VANILLA_NAMESPACES) {
  const own = new Set(Object.keys(doc).filter((k) => k !== 'namespace').map(baseName));
  return collectRefs(doc).filter((r) => (r.ns === undefined || r.ns === doc.namespace ? !own.has(r.name) : !vanilla.includes(r.ns)));
}

/** Extrae una entrada inline. Devuelve {namespace, doc, moved, unresolved, rewritten, once, stripped}. */
export function extractDesign(registry, rps, {addon, interfaz, namespace}) {
  const consumer = registry.consumers.find((c) => c.addonId === addon);
  if (!consumer) throw new Error(`addon desconocido: ${addon}`);
  const it = consumer.interfaces.find((i) => i.interfaceId === interfaz);
  if (!it) throw new Error(`${addon}: interfaz desconocida: ${interfaz}`);
  if (it.design.kind !== 'inline') throw new Error(`${addon}/${interfaz} ya es '${it.design.kind}': solo se extraen diseños inline`);
  const {prefix, panel} = it.design;
  const ns = namespace ?? panel;
  if (!/^[a-z0-9_]+$/.test(ns)) throw new Error(`namespace inválido: ${JSON.stringify(ns)}`);
  const file = path.join(rps[addon], SERVER_FORM);
  const form = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^﻿/, ''));
  const controls = {};
  for (const [k, v] of Object.entries(form)) if (k.startsWith(prefix)) controls[k] = structuredClone(v);
  const own = new Set(Object.keys(controls).map(baseName));
  if (!own.has(panel)) throw new Error(`${addon}/${interfaz}: falta el panel ${panel} en ${file}`);
  const unresolved = new Set();
  const swap = (s) => s.replace(LOCAL_REF, (all, name) => {
    if (own.has(name)) return `${ns}.${name}`;
    unresolved.add(name);
    return all;
  });
  const moved = deepMap(controls, swap, swap);
  const rootKey = Object.keys(moved).find((k) => baseName(k) === panel);
  const root = moved[rootKey];
  if (!isObj(root) || !Array.isArray(root.bindings)) throw new Error(`${addon}/${interfaz}: el panel ${panel} no tiene bindings`);
  if (!root.bindings.some((b) => isObj(b) && b.binding_name === '#title_text')) throw new Error(`${addon}/${interfaz}: ${panel} no vincula #title_text`);
  root.bindings = root.bindings.filter((b) => !(isObj(b) && b.target_property_name === '#visible'));
  const stripped = stripMarkInContentBindings(moved, makeMark(addon, interfaz));
  const once = onceTitleBindings(moved);
  const doc = {namespace: ns, ...moved};
  return {namespace: ns, doc, moved: Object.keys(moved).length, unresolved: [...unresolved].sort(), stripped, once, leftovers: unresolvedRefs(doc)};
}

const uiDefsHelp = (ns, addon, interfaz, control) => [
  `  1. Copie ui/${ns}.json a su RP (ui/${ns}.json).`,
  `  2. Añada "ui/${ns}.json" a ui/_ui_defs.json (cree el archivo si no existe).`,
  `  3. Elimine esos controles de su ui/server_form.json; si solo contenía este diseño, borre el archivo (Warland API es el único dueño de server_form.json).`,
  `  4. Warland API cambia el registro a {"kind": "namespace", "control": "${control}"}.`,
].join('\n');

export function main(argv, io = {}) {
  const cwd = io.cwd ?? process.cwd();
  const out = io.out ?? ((s) => process.stdout.write(s));
  const err = io.err ?? ((s) => process.stderr.write(s));
  try {
    const o = {overrides: {}, externalRoot: process.env.WARLAND_EXTERNAL_ROOT ?? DEFAULT_EXTERNAL_ROOT};
    const value = (i, flag) => {
      if (i + 1 >= argv.length || argv[i + 1].startsWith('--')) throw new Error(`${flag} necesita un valor`);
      return argv[i + 1];
    };
    for (let i = 0; i < argv.length; i++) {
      const a = argv[i];
      if (a === '--todas') o.all = true;
      else if (a === '--addon') o.addon = value(i++, a);
      else if (a === '--interfaz') o.interfaz = value(i++, a);
      else if (a === '--out') o.dir = value(i++, a);
      else if (a === '--namespace') o.namespace = value(i++, a);
      else if (a === '--registry') o.registry = value(i++, a);
      else if (a === '--external-root') o.externalRoot = value(i++, a);
      else if (a === '--rp') {
        const v = value(i++, a);
        const eq = v.indexOf('=');
        if (eq <= 0) throw new Error(`--rp espera <addonId>=<ruta>, recibió ${JSON.stringify(v)}`);
        o.overrides[v.slice(0, eq)] = v.slice(eq + 1);
      } else throw new Error(`argumento desconocido: ${a}`);
    }
    if (!o.dir) throw new Error('falta --out <dir>');
    if (!o.all && !(o.addon && o.interfaz)) throw new Error('use --addon <id> --interfaz <id>, o --todas');
    if (o.all && (o.addon || o.interfaz || o.namespace)) throw new Error('--todas no se combina con --addon/--interfaz/--namespace');
    const registry = loadRegistry(path.resolve(cwd, o.registry ?? REGISTRY_PATH));
    const rps = resolveRps(registry, {cwd, externalRoot: path.resolve(cwd, o.externalRoot), overrides: o.overrides});
    const targets = o.all
      ? registry.consumers.flatMap((c) => c.interfaces.filter((i) => i.design.kind === 'inline').map((i) => ({addon: c.addonId, interfaz: i.interfaceId})))
      : [{addon: o.addon, interfaz: o.interfaz, namespace: o.namespace}];
    if (targets.length === 0) { out('no hay entradas inline en el registro\n'); return 0; }
    let bad = false;
    for (const t of targets) {
      const r = extractDesign(registry, rps, t);
      const dir = path.resolve(cwd, o.all ? path.join(o.dir, `${t.addon}_${t.interfaz}`) : o.dir);
      const target = path.join(dir, 'ui', `${r.namespace}.json`);
      fs.mkdirSync(path.dirname(target), {recursive: true});
      fs.writeFileSync(target, `${JSON.stringify(r.doc, null, 2)}\n`);
      const panel = registry.consumers.find((c) => c.addonId === t.addon).interfaces.find((i) => i.interfaceId === t.interfaz).design.panel;
      out(`${t.addon}/${t.interfaz}: ${r.moved} controles → ${target}\n`
        + `  marca restada en ${r.stripped} bindings de contenido; "once" en ${r.once} bindings; filtro #visible del panel raíz eliminado\n`
        + `  referencias sin resolver: ${r.unresolved.length + r.leftovers.length === 0 ? 'ninguna' : [...r.unresolved, ...r.leftovers.map((x) => `${x.ns ?? ''}.${x.name}`)].join(', ')}\n`
        + `Pasos para el dueño de ${t.addon}:\n${uiDefsHelp(r.namespace, t.addon, t.interfaz, `${r.namespace}.${panel}`)}\n`);
      if (r.unresolved.length + r.leftovers.length > 0) bad = true;
    }
    if (bad) { err('hay referencias que no se pueden mover (ver arriba)\n'); return 1; }
    return 0;
  } catch (e) {
    err(`error: ${e.message}\n`);
    return 1;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
