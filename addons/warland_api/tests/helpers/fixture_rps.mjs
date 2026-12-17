// Mapa addonId → RP de prueba bajo tests/fixtures/rps.
//
// Copias de solo lectura (cp, 2026-12-15) de los originales; nunca se modifican los originales:
//   cajero/ui/{server_form,_ui_defs,warland_book,warland_cash}.json  (refrescadas 2026-12-15 desde WARLAND_Cajero_RP 1.2.17, equipo 0.8.124)
//     ← <raíz externa>/servidor_pruebas_bedrock/resource_packs/WARLAND_Cajero_RP/ui/
//   venue/ui/server_form.json
//     ← <raíz externa>/venue/addon/resource_packs/ui/server_form.json
//   experiencias/ui/{warland_experiencias_cuaderno,warland_experiencias_hogar,_ui_defs}.json  (hogar y _ui_defs copiados de Experiencias 0.15.3, 2026-12-16; 0.2.2: diseño namespace; es la propuesta de
//     propuestas/exp_journal, generada con `npm run extraer`; Experiencias real aún no lo trae)
//   experiencias_inline/ui/server_form.json  (diseño inline anterior; fuente de las pruebas del extractor; refrescada 2026-12-15 desde el pack instalado warland_experiencias 0.13.6, copia de solo lectura)
//     ← <raíz externa>/servidor_pruebas_bedrock/resource_packs/warland_experiencias/ui/server_form.json
//   warland_ui/ui/{warland_ui_diagnostic,_ui_defs}.json
//     stub mínimo (panel `root`); se sustituye por la plantilla real en la Task 10.
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'fixtures', 'rps');

export const FIXTURE_RPS = Object.freeze({
  exp: path.join(ROOT, 'experiencias'),
  venue: path.join(ROOT, 'venue'),
  cajero: path.join(ROOT, 'cajero'),
  warland_ui: path.join(ROOT, 'warland_ui'),
});

/** Fixture del diseño inline anterior de Experiencias (server_form.json con el cuaderno). */
export const EXP_INLINE_RP = path.join(ROOT, 'experiencias_inline');
/** RP de prueba con exp inline: solo para ejercitar el mecanismo `inline` (que Venue sigue usando). */
export const INLINE_RPS = Object.freeze({...FIXTURE_RPS, exp: EXP_INLINE_RP});

/** Copia del registro con exp/journal otra vez como diseño inline (como en 0.2.1). */
export function withExpInline(registry) {
  const reg = structuredClone(registry);
  const exp = reg.consumers.find((c) => c.addonId === 'exp');
  // El RP inline anterior (0.13.x) es anterior a exp/hogar (0.15.3): sin su archivo de namespace, esa interfaz no aplica.
  exp.interfaces = exp.interfaces.filter((i) => i.interfaceId !== 'hogar');
  const it = exp.interfaces.find((i) => i.interfaceId === 'journal');
  it.design = {kind: 'inline', prefix: 'warland_experiencias_cuaderno', panel: 'warland_experiencias_cuaderno'};
  return reg;
}
