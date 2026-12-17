// Único sitio que registra el hook (module.registerHooks, sin DEP0205). Idempotente.
import {registerHooks} from 'node:module';
import {resolve, load} from './node_hooks.mjs';

const CLAVE = Symbol.for('warland.simulador.hook');
if (!globalThis[CLAVE]) {
  registerHooks({resolve, load});
  globalThis[CLAVE] = true;
}
