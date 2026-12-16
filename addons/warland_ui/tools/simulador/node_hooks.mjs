// Hook de resolución síncrono: redirige @minecraft/* a los módulos simulados.
import {pathToFileURL, fileURLToPath} from 'node:url';
import path from 'node:path';
import {ESPECIFICADORES} from './especificadores.js';

const raiz = path.dirname(fileURLToPath(import.meta.url));

export function resolve(specifier, context, nextResolve) {
  const rel = Object.hasOwn(ESPECIFICADORES, specifier) ? ESPECIFICADORES[specifier] : undefined;
  if (rel) return {url: pathToFileURL(path.join(raiz, rel)).href, shortCircuit: true};
  return nextResolve(specifier, context);
}
