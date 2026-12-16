// Mapa especificador -> módulo simulado (rutas relativas a tools/simulador/).
export const ESPECIFICADORES = Object.freeze({
  '@minecraft/server': 'mc/server.js',
  '@minecraft/server-ui': 'mc/server-ui.js',
});

// baseUrl tipo '/sim/': el servidor sirve tools/simulador/ bajo esa base.
export function generarImportMap(baseUrl) {
  const base = baseUrl.endsWith('/') ? baseUrl : baseUrl + '/';
  const imports = {};
  for (const [spec, rel] of Object.entries(ESPECIFICADORES)) imports[spec] = base + rel;
  return {imports};
}
