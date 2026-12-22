// Captura (en un proceso hijo) la traza y las cajas de un escenario; sirve para generar y para comprobar dorados.
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import {spawnSync} from 'node:child_process';

const OVERRIDES = {
  exp: 'tests/fixtures/rps/experiencias', venue: 'tests/fixtures/rps/venue', cajero: 'tests/fixtures/rps/cajero', warland_ui: 'tests/fixtures/rps/warland_ui',
};

export const ESCENARIOS = ['menu_muestra', 'demo_warland_ui', 'exp_journal'];
export const DIR_DORADOS = path.resolve('tests/fixtures/sim/scroll/dorados');

/** exp_journal lee el RP real vía WARLAND_EXTERNAL_ROOT, sin sustituciones; los otros usan los RP de prueba. */
export function capturar(nombre, env = process.env) {
  const e = {...env};
  if (nombre === 'exp_journal') delete e.WARLAND_SIM_RP_OVERRIDES;
  else e.WARLAND_SIM_RP_OVERRIDES = JSON.stringify(OVERRIDES);
  const r = spawnSync(process.execPath, ['--import', pathToFileURL(path.resolve('tools/simulador/node_registro.mjs')).href, path.resolve('tests/helpers/dorado_scroll_hijo.mjs'), nombre], {encoding: 'utf8', env: e, timeout: 240000, maxBuffer: 256 * 1024 * 1024});
  const linea = (r.stdout || '').split('\n').find((l) => l.startsWith('@@'));
  if (!linea) throw new Error(`sin salida de ${nombre}: ${r.stderr}`);
  return JSON.parse(linea.slice(2));
}
