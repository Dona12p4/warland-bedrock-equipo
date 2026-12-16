// Mapa addonId → RP de prueba bajo tests/fixtures/rps.
//
// Copias de solo lectura (cp, 2026-12-15) de los originales; nunca se modifican los originales:
//   cajero/ui/{server_form,_ui_defs,warland_book,warland_cash}.json  (refrescadas 2026-12-15 desde WARLAND_Cajero_RP 1.2.17, equipo 0.8.124)
//     ← /var/home/TheDarkness6859/Documentos/warland_3/servidor_pruebas_bedrock/resource_packs/WARLAND_Cajero_RP/ui/
//   venue/ui/server_form.json
//     ← /var/home/TheDarkness6859/Documentos/warland_3/venue/addon/resource_packs/ui/server_form.json
//   experiencias/ui/server_form.json  (refrescada 2026-12-15 desde el pack instalado warland_experiencias 0.13.6, copia de solo lectura)
//     ← /var/home/TheDarkness6859/Documentos/warland_3/servidor_pruebas_bedrock/resource_packs/warland_experiencias/ui/server_form.json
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
