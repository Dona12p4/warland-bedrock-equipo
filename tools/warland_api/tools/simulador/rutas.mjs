// Rutas de solo lectura hacia los addons externos. Isomorfo: sin `fs`, corre en Node y en el navegador.
// Los escenarios importan este módulo (nunca escenario.mjs, que es solo-Node).
// Fuente única de la raíz externa: la usan también `tools/router/cli.mjs` y el resto de herramientas.

/**
 * Raíz externa por defecto (sin variable de entorno): el directorio que contiene `warland_api/`
 * (en el monorepo, donde viven `experiencias/` y `venue/` como hermanos). Vacía en el navegador.
 */
// El pathname de file:///C:/... empieza por /C:/ y no es una ruta nativa de Windows.
// El navegador no debe intentar importar módulos de Node.
export const DEFAULT_EXTERNAL_ROOT = globalThis.process?.versions?.node && import.meta.url.startsWith('file:')
  ? (await import('node:url')).fileURLToPath(new URL('../../../', import.meta.url)).replace(/[\\/]$/, '')
  : '';

/** Raíz externa efectiva: `WARLAND_EXTERNAL_ROOT` si está definida (y no vacía), si no la de por defecto. */
export function raizExterna(env = globalThis.process?.env) {
  const v = env?.WARLAND_EXTERNAL_ROOT;
  return v !== undefined && v !== '' ? v : DEFAULT_EXTERNAL_ROOT;
}

/** `<raíz externa>/<rel>` (`WARLAND_EXTERNAL_ROOT` o el defecto relativo al repo); sin `process` (navegador) devuelve `rel` tal cual. */
export function rutaExterna(rel) {
  const env = globalThis.process?.env;
  if (!env) return rel;
  return `${String(raizExterna(env)).replace(/[\\/]+$/, '')}/${String(rel).replace(/^[\\/]+/, '')}`;
}
