// Entorno con el que el padre lanza el hijo: en casos herméticos se quitan las variables externas.
export const ENTORNO_EXTERNO = ['WARLAND_BEDROCK_VERSION_DIR', 'WARLAND_SIM_RP_OVERRIDES', 'WARLAND_EXTERNAL_ROOT'];

export function entornoDelHijo(base, hermetico) {
  const env = {...base};
  if (hermetico) for (const v of ENTORNO_EXTERNO) delete env[v];
  return env;
}
