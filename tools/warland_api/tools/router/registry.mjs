import fs from 'node:fs';
import {isValidId} from '../common/ids.mjs';

export {ID_PATTERN} from '../common/ids.mjs';

const fail = (msg) => { throw new Error(`Registro inválido: ${msg}`); };
const isObj = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
const nonEmpty = (v) => typeof v === 'string' && v.length > 0;
const CONTROL = /^[a-z0-9_]+\.[a-z0-9_]+$/;

/** Ruta relativa segura: separador '/', sin raíz, sin unidad, sin segmentos '..' ni vacíos. */
export function isSafeRelative(p) {
  if (typeof p !== 'string' || p.length === 0 || p.includes('\\') || p.startsWith('/') || /^[A-Za-z]:/.test(p)) return false;
  return p.split('/').every((seg) => seg !== '' && seg !== '..');
}

export function loadRegistry(path) {
  let text;
  try { text = fs.readFileSync(path, 'utf8'); } catch (e) { throw new Error(`No se pudo leer el registro ${path}: ${e.message}`); }
  let doc;
  try { doc = JSON.parse(text); } catch (e) { throw new Error(`El registro ${path} no es JSON válido: ${e.message}`); }
  return validateRegistry(doc);
}

function validateDesign(where, d) {
  if (!isObj(d)) fail(`${where}: design debe ser un objeto`);
  if (d.kind === 'namespace') {
    if (typeof d.control !== 'string' || !CONTROL.test(d.control)) fail(`${where}: control debe tener la forma "namespace.control"`);
    if (d.uiSpec !== undefined) {
      if (!nonEmpty(d.uiSpec)) fail(`${where}: uiSpec debe ser una ruta no vacía`);
      if (!isSafeRelative(d.uiSpec)) fail(`${where}: uiSpec debe ser una ruta relativa a warland_api/ con '/', sin '..' ni ruta absoluta: ${JSON.stringify(d.uiSpec)}`);
    }
  } else if (d.kind === 'inline') {
    if (!nonEmpty(d.prefix)) fail(`${where}: inline.prefix vacío o ausente`);
    if (!nonEmpty(d.panel)) fail(`${where}: inline.panel vacío o ausente`);
    if (d.uiSpec !== undefined) fail(`${where}: uiSpec solo es válido con design.kind 'namespace'`);
  } else {
    fail(`${where}: design desconocido ${JSON.stringify(d.kind)}`);
  }
}

export function validateRegistry(doc) {
  if (!isObj(doc)) fail('el documento debe ser un objeto');
  if (doc.schemaVersion !== 1) fail(`schemaVersion no soportada: ${JSON.stringify(doc.schemaVersion)}`);
  if (!Array.isArray(doc.consumers)) fail('consumers debe ser una lista');
  const addonIds = new Set();
  const prefixes = [];
  let factories = 0;
  for (const [i, c] of doc.consumers.entries()) {
    if (!isObj(c)) fail(`consumers[${i}] debe ser un objeto`);
    if (!isValidId(c.addonId)) fail(`consumers[${i}]: addonId inválido ${JSON.stringify(c.addonId)}`);
    if (addonIds.has(c.addonId)) fail(`addonId duplicado: ${c.addonId}`);
    addonIds.add(c.addonId);
    const at = `consumidor ${c.addonId}`;
    if (c.contractVersion !== 1) fail(`${at}: contractVersion debe ser 1`);
    if (!nonEmpty(c.rpPath)) fail(`${at}: rpPath vacío o ausente`);
    if (!Array.isArray(c.interfaces)) fail(`${at}: interfaces debe ser una lista`);
    const ifaces = new Set();
    for (const [j, it] of c.interfaces.entries()) {
      if (!isObj(it)) fail(`${at}: interfaces[${j}] debe ser un objeto`);
      if (!isValidId(it.interfaceId)) fail(`${at}: interfaceId inválido ${JSON.stringify(it.interfaceId)}`);
      if (ifaces.has(it.interfaceId)) fail(`${at}: interfaceId duplicado ${it.interfaceId}`);
      ifaces.add(it.interfaceId);
      const where = `${c.addonId}/${it.interfaceId}`;
      validateDesign(where, it.design);
      if (it.legacyTitlePrefixes !== undefined) {
        if (!Array.isArray(it.legacyTitlePrefixes)) fail(`${where}: legacyTitlePrefixes debe ser una lista`);
        for (const p of it.legacyTitlePrefixes) {
          if (!nonEmpty(p)) fail(`${where}: prefijo heredado vacío`);
          prefixes.push({p, where});
        }
      }
    }
    if (c.legacyFactory !== undefined) {
      factories++;
      const r = isObj(c.legacyFactory) ? c.legacyFactory.routes : undefined;
      if (!isObj(r) || !nonEmpty(r.long_form) || !nonEmpty(r.custom_form)) fail(`${at}: legacyFactory.routes necesita long_form y custom_form`);
    }
  }
  if (factories > 1) fail('más de un legacyFactory');
  for (let a = 0; a < prefixes.length; a++) {
    for (let b = 0; b < prefixes.length; b++) {
      if (a === b) continue;
      const x = prefixes[a], y = prefixes[b];
      if (x.p === y.p ? a < b : y.p.startsWith(x.p)) fail(`prefijos heredados solapados: ${JSON.stringify(x.p)} (${x.where}) y ${JSON.stringify(y.p)} (${y.where})`);
    }
  }
  return doc;
}
