// Patrón de ids y marca compartidos por todas las herramientas (router, generador de UI).
// Espejo de sdk/protocol.ts (ID_PATTERN, makeMark); tests/registry.test.js verifica que coinciden leyendo su fuente.
export const ID_PATTERN = /^[a-z0-9_]{1,32}$/;
export const PROTOCOL_VERSION = 1;

export function isValidId(v) {
  return typeof v === 'string' && ID_PATTERN.test(v);
}

export function makeMark(addonId, interfaceId) {
  for (const id of [addonId, interfaceId]) {
    if (!isValidId(id)) throw new Error(`Id inválido para la marca: ${JSON.stringify(id)}`);
  }
  return `[WLUI${PROTOCOL_VERSION}|${addonId}|${interfaceId}]`;
}
