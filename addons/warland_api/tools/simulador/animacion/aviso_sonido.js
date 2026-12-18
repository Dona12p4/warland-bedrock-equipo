// Texto único de los avisos de sonido (menú, vista previa de animación y exportación). Isomórfico: sin imports.
const MOTIVOS = {
  'sin definición': (id) => `sonido '${id}': sin definición en sound_definitions`,
  'sin archivo': (id) => `sonido '${id}': sin archivo`,
  'formato no reproducible': (id) => `sonido '${id}': formato no reproducible`,
};

/** Aviso de un sonido que no suena; un motivo desconocido cae en `sin archivo`. */
export const avisoSonido = (id, motivo) => (Object.hasOwn(MOTIVOS, motivo) ? MOTIVOS[motivo] : MOTIVOS['sin archivo'])(id);
