// `--budget`: coste estimado de cada ruta del enrutador (todas se instancian en CADA long_form, aunque solo una
// se vea, así que la suma es lo que paga cualquier formulario al abrirse).
//
// Por ruta, recorriendo el árbol de controles que crea (referencias `nombre@ns.control` expandidas, herencia
// incluida, plantillas de rejilla y factories contadas una vez):
//   controles            nodos de control instanciados
//   sinCondicion         bindings sin binding_condition (se reevalúan en cada fotograma)
//   animaciones          entradas de `anims` y propiedades que apuntan a una animación (`"alpha": "@ns.anim"`)
//   texturas             rutas de textura literales (propiedad `texture` o literal 'textures/...' en una expresión)
//   resueltas / mb       las que existen como PNG en algún RP gestionado y su memoria estimada (ancho × alto × 4)
//   grandes              PNG con algún lado > 1024 px
//   externas             referencias a controles fuera de los RP gestionados (vanilla: common.*, long_form…)
// Es una estimación estática: no sabe cuántos elementos crea un factory ni qué textura elige una expresión.
//
//   measureBudget(registry, rps, serverForm) → [{ruta, ...métricas}]
//   formatBudget(rows) → texto
import fs from 'node:fs';
import path from 'node:path';
import {routeConditions, PROBE_CONTROL, ROUTER_CONTROL} from './generate.mjs';

const isObj = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
const MAX_DEPTH = 64;

/** Mapa namespace → documento: el server_form generado + cada ui/*.json de _ui_defs de cada RP (sin sus server_form). */
export function loadNamespaces(rps, serverForm) {
  const ns = {server_form: serverForm};
  for (const rp of new Set(Object.values(rps))) {
    let defs = [];
    try { defs = JSON.parse(fs.readFileSync(path.join(rp, 'ui/_ui_defs.json'), 'utf8')).ui_defs ?? []; } catch { continue; }
    for (const rel of defs) {
      if (rel === 'ui/server_form.json') continue;
      try {
        const doc = JSON.parse(fs.readFileSync(path.join(rp, rel), 'utf8').replace(/^﻿/, ''));
        if (isObj(doc) && typeof doc.namespace === 'string' && ns[doc.namespace] === undefined) ns[doc.namespace] = doc;
      } catch { /* un archivo ilegible cuenta como externo */ }
    }
  }
  return ns;
}

/** Dimensiones de un PNG (cabecera IHDR) o undefined. */
export function pngSize(file) {
  try {
    const fd = fs.openSync(file, 'r');
    const b = Buffer.alloc(24);
    fs.readSync(fd, b, 0, 24, 0);
    fs.closeSync(fd);
    if (b.readUInt32BE(0) !== 0x89504e47 || b.toString('ascii', 12, 16) !== 'IHDR') return undefined;
    return {w: b.readUInt32BE(16), h: b.readUInt32BE(20)};
  } catch {
    return undefined;
  }
}

function findDef(ns, namespace, name) {
  const doc = ns[namespace];
  if (!isObj(doc)) return undefined;
  const key = Object.keys(doc).find((k) => k === name || k.startsWith(`${name}@`));
  return key === undefined ? undefined : {key, body: doc[key], namespace};
}

/** "a.b" / "@a.b" / "b" (mismo namespace) → {namespace, name}. */
function parseRef(ref, currentNs) {
  const r = ref.startsWith('@') ? ref.slice(1) : ref;
  const dot = r.indexOf('.');
  return dot < 0 ? {namespace: currentNs, name: r} : {namespace: r.slice(0, dot), name: r.slice(dot + 1)};
}

export function measureTree(ns, rootRef, rps) {
  const m = {controles: 0, sinCondicion: 0, animaciones: 0, texturas: new Set(), externas: new Set()};
  const textureLiteral = /'(textures\/[^']*[^'/])'/g;

  // Cuerpo efectivo de una definición: el suyo sobre el de su base (cadena de herencia `nombre@base`).
  const resolve = (namespace, name, depth) => {
    const def = findDef(ns, namespace, name);
    if (!def) return undefined;
    const at = def.key.indexOf('@');
    if (at < 0 || depth > MAX_DEPTH) return {body: def.body, namespace};
    const base = parseRef(def.key.slice(at + 1), namespace);
    const parent = resolve(base.namespace, base.name, depth + 1);
    if (!parent) { m.externas.add(`${base.namespace}.${base.name}`); return {body: def.body, namespace}; }
    return {body: {...parent.body, ...def.body}, namespace};
  };

  const visit = (body, namespace, depth) => {
    if (!isObj(body) || depth > MAX_DEPTH) return;
    m.controles++;
    for (const b of Array.isArray(body.bindings) ? body.bindings : []) {
      if (!isObj(b)) continue;
      if (b.binding_condition === undefined) m.sinCondicion++;
      if (typeof b.source_property_name === 'string') for (const t of b.source_property_name.matchAll(textureLiteral)) m.texturas.add(t[1]);
    }
    if (Array.isArray(body.anims)) m.animaciones += body.anims.length;
    // Animación referenciada desde una propiedad: "alpha": "@ns.fundido" (definición con anim_type).
    for (const [k, v] of Object.entries(body)) {
      if (k === 'controls' || typeof v !== 'string' || !v.startsWith('@')) continue;
      const {namespace: n, name} = parseRef(v, namespace);
      if (isObj(findDef(ns, n, name)?.body) && findDef(ns, n, name).body.anim_type !== undefined) m.animaciones++;
    }
    if (typeof body.texture === 'string' && body.texture.startsWith('textures/')) m.texturas.add(body.texture);
    const expandRef = (ref) => {
      const {namespace: n, name} = parseRef(ref, namespace);
      const r = resolve(n, name, 0);
      if (!r) { m.externas.add(`${n}.${name}`); return; }
      visit(r.body, r.namespace, depth + 1);
    };
    if (typeof body.grid_item_template === 'string') expandRef(body.grid_item_template);
    const factory = isObj(body.factory) ? body.factory : body.type === 'factory' ? body : undefined;
    if (factory) {
      if (typeof factory.control_name === 'string') expandRef(factory.control_name);
      if (isObj(factory.control_ids)) for (const v of Object.values(factory.control_ids)) if (typeof v === 'string') expandRef(v);
    }
    for (const entry of Array.isArray(body.controls) ? body.controls : []) {
      if (!isObj(entry)) continue;
      for (const [key, child] of Object.entries(entry)) {
        const at = key.indexOf('@');
        if (at < 0) { visit(child, namespace, depth + 1); continue; }
        const base = parseRef(key.slice(at + 1), namespace);
        const parent = resolve(base.namespace, base.name, 0);
        if (!parent) { m.externas.add(`${base.namespace}.${base.name}`); m.controles++; continue; }
        visit({...parent.body, ...(isObj(child) ? child : {})}, parent.namespace, depth + 1);
      }
    }
  };

  const root = parseRef(rootRef, 'server_form');
  const r = resolve(root.namespace, root.name, 0);
  if (r) visit(r.body, r.namespace, 0);
  else m.externas.add(`${root.namespace}.${root.name}`);

  let bytes = 0;
  let resueltas = 0;
  const grandes = [];
  for (const t of m.texturas) {
    const size = Object.values(rps).map((rp) => pngSize(path.join(rp, `${t}.png`))).find(Boolean);
    if (!size) continue;
    resueltas++;
    bytes += size.w * size.h * 4;
    if (size.w > 1024 || size.h > 1024) grandes.push(`${t} (${size.w}x${size.h})`);
  }
  return {
    controles: m.controles, sinCondicion: m.sinCondicion, animaciones: m.animaciones,
    texturas: m.texturas.size, resueltas, mb: Math.round((bytes / 1048576) * 10) / 10, grandes, externas: m.externas.size,
  };
}

/** Raíz de cada hijo del enrutador (las rutas heredadas namespace comparten diseño con su ruta de marca). */
export function routeRoots(registry, serverForm) {
  const rc = routeConditions(registry);
  const roots = [];
  for (const f of rc.filters) {
    if (f.route === undefined) {
      const ref = Object.keys(serverForm[ROUTER_CONTROL].controls.find((e) => Object.keys(e)[0] === 'cajero').cajero.controls[0])[0];
      roots.push({ruta: f.child, root: ref.slice(ref.indexOf('@') + 1)});
    } else if (f.route.design.kind === 'inline') {
      roots.push({ruta: f.child, root: `server_form.${f.route.design.panel}`});
    } else {
      roots.push({ruta: f.child, root: f.route.design.control});
    }
  }
  roots.push({ruta: `${PROBE_CONTROL} (no es ruta)`, root: null});
  return roots;
}

export function measureBudget(registry, rps, serverForm) {
  const ns = loadNamespaces(rps, serverForm);
  const probeNs = {...ns, __sonda: {namespace: '__sonda', root: serverForm[ROUTER_CONTROL].controls.at(-1)[PROBE_CONTROL]}};
  return routeRoots(registry, serverForm).map(({ruta, root}) => ({
    ruta, root: root ?? `server_form.${ROUTER_CONTROL}/${PROBE_CONTROL}`,
    ...(root === null ? measureTree(probeNs, '__sonda.root', rps) : measureTree(ns, root, rps)),
  }));
}

export function formatBudget(rows) {
  const head = ['ruta', 'controles', 'sin condición', 'animaciones', 'texturas', 'resueltas', 'MB', '>1024px', 'externas'];
  const data = rows.map((r) => [r.ruta, r.controles, r.sinCondicion, r.animaciones, r.texturas, r.resueltas, r.mb, r.grandes.length, r.externas].map(String));
  const total = rows.reduce((t, r) => ({
    controles: t.controles + r.controles, sinCondicion: t.sinCondicion + r.sinCondicion, animaciones: t.animaciones + r.animaciones,
    mb: Math.round((t.mb + r.mb) * 10) / 10,
  }), {controles: 0, sinCondicion: 0, animaciones: 0, mb: 0});
  data.push(['TOTAL (todas se crean en cada long_form)', total.controles, total.sinCondicion, total.animaciones, '', '', total.mb, '', ''].map(String));
  const widths = head.map((h, i) => Math.max(h.length, ...data.map((d) => d[i].length)));
  const line = (cells) => cells.map((c, i) => (i === 0 ? c.padEnd(widths[i]) : c.padStart(widths[i]))).join('  ');
  const out = [line(head), ...data.map(line)];
  const big = rows.flatMap((r) => r.grandes.map((g) => `  ${r.ruta}: ${g}`));
  if (big.length) out.push('', 'Texturas > 1024 px (aviso):', ...big);
  out.push('', 'Estimación estática: un factory o una rejilla cuentan su plantilla una vez; texturas elegidas por expresión no cuentan.');
  return `${out.join('\n')}\n`;
}
