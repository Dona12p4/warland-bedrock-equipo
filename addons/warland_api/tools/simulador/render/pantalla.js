// Presets de pantalla y espacio de UI (isomorfo, sin DOM).
export const PRESETS = {
  'pc-1080p': {ancho: 1920, alto: 1080, escalaGui: 3},
  'pc-720p': {ancho: 1280, alto: 720, escalaGui: 2},
  'movil-horizontal': {ancho: 2400, alto: 1080, escalaGui: 3},
};

// Variables globales de plataforma que el cliente define y el catálogo deja sin resolver.
// Base de escritorio con ratón: sin táctil, sin consola, sin bolsillo (los presets PC no la cambian).
export const VARIABLES_PLATAFORMA = Object.freeze({
  $touch: false,
  $pocket_screen: false,
  $desktop_screen: true,
  $is_ps4: false,
  $is_xbox: false,
  $is_switch: false,
  $is_console: false,
  $is_pregame: false,
  $is_holographic: false,
});

function presetValido(preset) {
  const p = Object.hasOwn(PRESETS, preset) ? PRESETS[preset] : undefined;
  if (!p) throw new Error(`preset de pantalla desconocido: ${preset} (disponibles: ${Object.keys(PRESETS).join(', ')})`);
  return p;
}

/** Tamaño de la pantalla en unidades de UI: píxeles / escala de GUI. */
export function espacioUi(preset, escalaGui) {
  const p = presetValido(preset);
  const escala = escalaGui === undefined ? p.escalaGui : escalaGui;
  if (!Number.isInteger(escala) || escala < 1 || escala > 4) throw new Error(`escala de GUI no válida: ${escala} (1 a 4)`);
  return {w: p.ancho / escala, h: p.alto / escala, escalaGui: escala};
}

/** Variables de plataforma del preset, para pasarlas como `variablesGlobales` al catálogo. */
export function variablesPlataforma(preset) {
  presetValido(preset);
  return preset === 'movil-horizontal' ? {...VARIABLES_PLATAFORMA, $touch: true, $pocket_screen: true, $desktop_screen: false} : {...VARIABLES_PLATAFORMA};
}
