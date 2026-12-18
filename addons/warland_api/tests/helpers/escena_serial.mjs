// Serialización canónica de una escena completa (claves ordenadas a todos los niveles) para la guardia de bytes.
const ordenar = (v) => {
  if (Array.isArray(v)) return v.map(ordenar);
  if (v !== null && typeof v === 'object') return Object.fromEntries(Object.keys(v).sort().map((k) => [k, ordenar(v[k])]));
  return v;
};

export const serializarEscena = (escena) => JSON.stringify(ordenar(escena));
