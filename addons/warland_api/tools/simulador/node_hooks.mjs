// Hook de módulos síncrono: redirige @minecraft/* a los módulos simulados. Cada especificador se sirve como un módulo
// virtual que reexporta todo lo simulado y, para cada otro nombre exportado por los typings instalados (leídos en
// memoria, nunca copiados), un "no simulado" (enumeración, clase, función o constante); así un `import {X}` ausente
// no impide cargar el script. Solo Node: la lista sale de node_modules/@minecraft/<paquete>/index.d.ts.
import {pathToFileURL, fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import {ESPECIFICADORES} from './especificadores.js';

const raiz = path.dirname(fileURLToPath(import.meta.url));
const requerir = createRequire(import.meta.url);
const PREFIJO = 'warland-sim:';
const virtuales = new Map(); // url virtual -> código fuente (cache por especificador)

/** Nombres exportados como valor (no `interface` ni `type`) por los typings: `{enum, otros}` o `undefined` si faltan. */
function leerTypings(especificador) {
  // WARLAND_TYPINGS_RAIZ (directorio tipo node_modules) permite probar la ausencia de typings.
  const archivo = path.join(process.env.WARLAND_TYPINGS_RAIZ ?? path.join(raiz, '..', '..', 'node_modules'), ...especificador.split('/'), 'index.d.ts');
  let texto;
  try { texto = fs.readFileSync(archivo, 'utf8'); } catch { return undefined; }
  const enums = new Map(); // nombre -> miembros
  const otros = new Set();
  for (const m of texto.matchAll(/^export (?:declare )?(?:abstract )?(?:const )?(enum|class|function|const|let|var) ([A-Za-z_$][\w$]*)/gm)) {
    if (m[1] !== 'enum') { otros.add(m[2]); continue; }
    const cuerpo = texto.slice(m.index + m[0].length).match(/^\s*\{([\s\S]*?)^\}/m)?.[1] ?? '';
    enums.set(m[2], [...cuerpo.matchAll(/^ {4}([A-Za-z_$][\w$]*)\s*(?:=|,|$)/gm)].map((x) => x[1]));
  }
  return {enums, otros};
}

function fuenteVirtual(especificador, rel) {
  const url = pathToFileURL(path.join(raiz, rel)).href;
  const simulados = new Set(Object.keys(requerir(path.join(raiz, rel))));
  const tipos = leerTypings(especificador);
  const corto = especificador.replace('@minecraft/', '');
  const nuevo = pathToFileURL(path.join(raiz, 'mc', 'no_simulado.js')).href;
  const l = [`export * from ${JSON.stringify(url)};`, `import {crearNoSimuladoPerezoso, crearEnumNoSimulado, avisarTipadosAusentes} from ${JSON.stringify(nuevo)};`];
  if (!tipos) l.push(`avisarTipadosAusentes(${JSON.stringify(especificador)});`);
  else {
    for (const [n, miembros] of [...tipos.enums].sort((a, b) => (a[0] < b[0] ? -1 : 1))) if (!simulados.has(n)) l.push(`export const ${n} = crearEnumNoSimulado(${JSON.stringify(`${corto}.${n}`)}, ${JSON.stringify(miembros)});`);
    for (const n of [...tipos.otros].sort()) if (!simulados.has(n) && !tipos.enums.has(n)) l.push(`export const ${n} = crearNoSimuladoPerezoso(${JSON.stringify(`${corto}.${n}`)});`);
  }
  return l.join('\n');
}

export function resolve(specifier, context, nextResolve) {
  const rel = Object.hasOwn(ESPECIFICADORES, specifier) ? ESPECIFICADORES[specifier] : undefined;
  if (rel) {
    const url = PREFIJO + specifier;
    if (!virtuales.has(url)) virtuales.set(url, fuenteVirtual(specifier, rel));
    return {url, shortCircuit: true};
  }
  return nextResolve(specifier, context);
}

export function load(url, context, nextLoad) {
  if (url.startsWith(PREFIJO) && virtuales.has(url)) return {format: 'module', source: virtuales.get(url), shortCircuit: true};
  return nextLoad(url, context);
}
