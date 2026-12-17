// Escenario de relleno: abre una interfaz del registro real con una página de texto y tres botones, para ver su
// diseño sin el código del addon. Solo Node. Solo escribe en el directorio de escenarios, nunca en un RP ni en un addon.
import fs from 'node:fs';
import path from 'node:path';
import {ID_PATTERN} from '../common/ids.mjs';
import {loadRegistry} from '../router/registry.mjs';
import {REGISTRY_PATH} from '../router/cli.mjs';
import {rutaExterna} from './rutas.mjs';
import {destinoPermitido, overridesDelEntorno} from './render/recursos.mjs';

export const SUFIJO_RELLENO = '_relleno';
const ESCENARIOS_POR_DEFECTO = 'tools/simulador/escenarios';

/** Texto del escenario de relleno de `<addonId>/<interfaceId>`. */
export function textoEscenarioRelleno({addonId, interfaceId}) {
  const j = (v) => JSON.stringify(v);
  const nombre = `${addonId}_${interfaceId}${SUFIJO_RELLENO}`;
  return `// Escenario de relleno generado por \`npm run simular -- --relleno ${addonId}/${interfaceId}\`. Edítalo con libertad.
const anotar = (ctx) => (e) => ctx.sim.registrar('error', {mensaje: \`${nombre}: \${e && e.message ? e.message : String(e)}\`});
let ui_;

export default {
  nombre: ${j(nombre)},
  descripcion: ${j(`Relleno de ${addonId}/${interfaceId} (texto y tres botones)`)},
  interfaces: [${j(`${addonId}/${interfaceId}`)}],
  jugador: {id: 'sim-1', name: 'Jugador'},
  pantalla: {preset: 'pc-1080p'},
  async arranque(ctx) {
    const {warlandUI} = await ctx.wlui.importar('sdk/bedrock.js');
    const {ActionFormData} = await ctx.simulador.importar('mc/server-ui.js');
    ui_ = warlandUI(${j(addonId)});
    ui_.register([${j(interfaceId)}]);
    ui_.page(${j(interfaceId)}, 'relleno', () => new ActionFormData()
      .title(ui_.title(${j(interfaceId)}, 'Relleno'))
      .body('Texto de relleno del escenario básico.')
      .button('Opción 1')
      .button('Opción 2')
      .button('Opción 3'));
  },
  async abrir(ctx) {
    ui_.open(ctx.jugador, ${j(interfaceId)}, 'relleno').catch(anotar(ctx));
  },
};
`;
}

/**
 * Crea `<addonId>_<interfaceId>_relleno.mjs`. Todo se comprueba antes de escribir; se prepara en un directorio
 * temporal junto al destino y se enlaza (falla si ya existe); ante cualquier fallo no queda nada.
 * @returns {{nombre: string, escenario: string}}
 */
export function crearEscenarioRelleno({addonId, interfaceId, dirEscenarios = ESCENARIOS_POR_DEFECTO, raiz = process.cwd(), externalRoot, overrides = {}} = {}) {
  for (const [campo, id] of [['addonId', addonId], ['interfaceId', interfaceId]]) {
    if (typeof id !== 'string' || !ID_PATTERN.test(id)) throw new Error(`--relleno: ${campo} ${JSON.stringify(id)} no es un id válido (${ID_PATTERN})`);
  }
  const registro = loadRegistry(path.resolve(raiz, REGISTRY_PATH));
  const existe = registro.consumers.some((c) => c.addonId === addonId && c.interfaces.some((i) => i.interfaceId === interfaceId));
  if (!existe) throw new Error(`--relleno: ${addonId}/${interfaceId} no está en el registro real (registro/consumidores.json)`);

  const dir = path.resolve(raiz, dirEscenarios);
  const nombre = `${addonId}_${interfaceId}${SUFIJO_RELLENO}`;
  const destino = path.join(dir, `${nombre}.mjs`);
  const ext = externalRoot ?? rutaExterna('');
  const ov = {...(overridesDelEntorno() ?? {}), ...overrides};
  for (const [que, ruta] of [['directorio de escenarios', dir], ['archivo', destino]]) {
    const r = destinoPermitido(ruta, {registro, overrides: ov, externalRoot: ext, cwd: raiz});
    if (!r.ok) throw new Error(`--relleno: no se escribe en ${ruta} (${que}): ${r.regla}. El relleno solo se escribe en el directorio de escenarios.`);
  }
  const yaExiste = () => new Error(`--relleno: ya existe (o es un enlace), no se sobrescribe: ${destino}`);
  try { fs.lstatSync(destino); throw yaExiste(); } catch (e) { if (e.code !== 'ENOENT') throw e; }

  const primero = fs.mkdirSync(dir, {recursive: true});
  let prep;
  try {
    prep = fs.mkdtempSync(path.join(dir, '.relleno-'));
    const temporal = path.join(prep, 'escenario.mjs');
    fs.writeFileSync(temporal, textoEscenarioRelleno({addonId, interfaceId}));
    try { fs.linkSync(temporal, destino); } catch (e) { throw e.code === 'EEXIST' ? yaExiste() : e; }
    fs.rmSync(prep, {recursive: true, force: true});
    return {nombre, escenario: destino};
  } catch (e) {
    if (prep) fs.rmSync(prep, {recursive: true, force: true});
    if (primero) { try { fs.rmSync(primero, {recursive: true}); } catch { /* ya no está */ } }
    throw e;
  }
}
