// Propone, aplica y serializa los cambios del registro (registro/consumidores.json). Puro: no toca el disco.
import {validateRegistry, isSafeRelative} from '../router/registry.mjs';

const isObj = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Una entrada por interfaz con marca en el RP (más las registradas de namespace sin marca, que quedan `igual`).
 * Los prefijos heredados ya registrados se conservan siempre; los deducidos solo se escriben en una interfaz nueva
 * (en una existente salen como `propuestos`, sin escribirse).
 * @returns {Array<{addonId: string, interfaceId: string, estado: 'igual'|'nueva'|'cambia', antes?: object, despues: object, rpPath?: string, nota?: string}>}
 */
export function proponerCambios(registry, deducido) {
  const cambios = [];
  const addons = [...registry.consumers.map((c) => c.addonId), ...Object.keys(deducido).filter((id) => !registry.consumers.some((c) => c.addonId === id))];
  for (const addonId of addons) {
    const c = registry.consumers.find((x) => x.addonId === addonId);
    const porInterfaz = new Map();
    for (const f of deducido[addonId] ?? []) {
      const ids = [...new Set(f.marcas.filter((m) => m.addonId === addonId).map((m) => m.interfaceId))];
      if (ids.length !== 1) continue; // sin marca propia, o mezclada (la comprobación ya la rechaza)
      const g = porInterfaz.get(ids[0]) ?? {control: null, prefijos: []};
      if (f.control && !g.control) g.control = f.control;
      g.prefijos.push(...f.prefijos);
      porInterfaz.set(ids[0], g);
    }
    for (const [interfaceId, g] of porInterfaz) {
      const antes = c?.interfaces.find((i) => i.interfaceId === interfaceId);
      if (antes && antes.design.kind !== 'namespace') continue; // inline: nunca se reescribe
      const control = g.control ?? antes?.design.control;
      if (!control) continue; // sin control no hay entrada válida; la deducción ya avisó
      const registrados = antes?.legacyTitlePrefixes ?? [];
      const sinCubrir = [...new Set(g.prefijos)].filter((p) => !registrados.some((r) => p.startsWith(r))).sort();
      // Solo una interfaz nueva recibe los prefijos deducidos; en una existente quedan como propuestos y no se escriben.
      const nuevos = antes ? [] : sinCubrir;
      const prefijos = [...registrados, ...nuevos];
      const despues = {...(antes ?? {interfaceId}), interfaceId, design: {...(antes?.design ?? {kind: 'namespace'}), kind: 'namespace', control}};
      if (prefijos.length) despues.legacyTitlePrefixes = prefijos;
      cambios.push({addonId, interfaceId, estado: !antes ? 'nueva' : igual(antes, despues) ? 'igual' : 'cambia', ...(antes ? {antes} : {}), despues, ...(antes && sinCubrir.length ? {propuestos: sinCubrir} : {})});
    }
    for (const i of c?.interfaces ?? []) {
      if (i.design.kind === 'namespace' && !porInterfaz.has(i.interfaceId)) {
        cambios.push({addonId, interfaceId: i.interfaceId, estado: 'igual', antes: i, despues: i, nota: 'sin marca en el RP'});
      }
    }
  }
  return cambios;
}

/** Ruta de RP válida para el registro: relativa segura a warland_api/ o de un paquete hermano `../<segura>`. */
export const rpPathValido = (p) => isSafeRelative(p) || (typeof p === 'string' && p.startsWith('../') && isSafeRelative(p.slice(3)));

/** Registro nuevo con los cambios aplicados; un addon nuevo lleva su `rpPath` en el propio cambio. */
export function aplicarCambios(registry, cambios) {
  const doc = structuredClone(registry);
  for (const cambio of cambios) {
    if (cambio.estado === 'igual') continue;
    let c = doc.consumers.find((x) => x.addonId === cambio.addonId);
    if (!c) {
      const rpPath = cambio.rpPath;
      if (!rpPathValido(rpPath)) throw new Error(`el addon nuevo ${cambio.addonId} necesita un rpPath relativo seguro (recibió ${JSON.stringify(rpPath)})`);
      c = {addonId: cambio.addonId, contractVersion: 1, rpPath, interfaces: []};
      doc.consumers.push(c);
    }
    const k = c.interfaces.findIndex((i) => i.interfaceId === cambio.interfaceId);
    if (k >= 0) c.interfaces[k] = cambio.despues; else c.interfaces.push(cambio.despues);
  }
  return validateRegistry(doc);
}

const prim = (v) => !isObj(v) && !Array.isArray(v);
const compacto = (v, clave) => clave === 'legacyFactory' || (isObj(v) ? Object.values(v).every(prim) : Array.isArray(v) && v.every(prim));
const una = (v) => (isObj(v) ? `{${Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${una(x)}`).join(', ')}}` : Array.isArray(v) ? `[${v.map(una).join(', ')}]` : JSON.stringify(v));

function fmt(v, ind, clave) {
  if (prim(v) || compacto(v, clave)) return una(v);
  const pad = '  '.repeat(ind + 1);
  const fin = '  '.repeat(ind);
  if (Array.isArray(v)) return v.length ? `[\n${v.map((x) => pad + fmt(x, ind + 1)).join(',\n')}\n${fin}]` : '[]';
  return `{\n${Object.entries(v).map(([k, x]) => `${pad}${JSON.stringify(k)}: ${fmt(x, ind + 1, k)}`).join(',\n')}\n${fin}}`;
}

/** Formato estable del registro: sangría de 2, objetos y listas solo de primitivos en una línea, salto final. */
export function serializarRegistro(doc) {
  return `${fmt(doc, 0)}\n`;
}
