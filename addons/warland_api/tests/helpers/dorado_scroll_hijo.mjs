// Proceso hijo (con node_registro): recorre las páginas de un escenario y vuelca por stdout
// {dibujos, cajas}: la traza de cada dibujo() y las cajas serializadas de cada escena.
// Uso: node --import <node_registro.mjs> tests/helpers/dorado_scroll_hijo.mjs <escenario>
// WARLAND_SIM_RP_OVERRIDES (JSON) se suma a router.overrides; WARLAND_EXTERNAL_ROOT lo lee el escenario.
import path from 'node:path';
import crypto from 'node:crypto';
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';

const raiz = path.resolve('tools/simulador');
const imp = (f) => import(pathToFileURL(path.join(raiz, f)).href);
const {ejecutarHeadless} = await imp('headless.mjs');
const {cargarEscenario} = await imp('escenario.mjs');
const {cargarMetricas, metricasConAnchos} = await imp('render/fuente.js');
const {cargarRecursosUi, overridesDelEntorno} = await imp('render/recursos.mjs');
const {crearEntornoRender} = await imp('render/entorno.js');
const {renderizarFormulario} = await imp('render/motor.js');
const {espacioUi} = await imp('render/pantalla.js');
const {serializarEscena} = await import(pathToFileURL(path.resolve('tests/helpers/escena_serial.mjs')).href);

const nombre = process.argv[2];
const overrides = overridesDelEntorno();
const router = overrides ? {overrides} : {};
const escenario = await cargarEscenario(nombre);
const metricasBase = cargarMetricas(JSON.parse(fs.readFileSync(path.join(raiz, 'web/fuente/metricas.json'), 'utf8')));

const cajasDe = (c, salida = []) => {
  salida.push({id: c.id, x: c.x, y: c.y, w: c.w, h: c.h, capa: c.capa, visible: c.visible});
  for (const h of c.hijos) cajasDe(h, salida);
  return salida;
};

const cajas = [];
const escenasSha = [];
const vistos = new Set();
const traza = await ejecutarHeadless(nombre, {router, pasos: async (api) => {
  const registrar = async () => {
    const form = await api.formulario();
    await api.dibujo();
    const rutasExtra = form.botones.map((b) => b.icono).filter((i) => typeof i === 'string' && i.startsWith('textures/'));
    const r = cargarRecursosUi({escenario, router, rutasExtra});
    const entorno = crearEntornoRender({documentos: r.documentos, origenes: r.origenes, variablesGlobales: r.variablesGlobales, texturas: r.texturas}, metricasConAnchos(metricasBase, r.anchosFuente));
    const p = espacioUi(r.pantalla.preset, r.pantalla.escalaGui);
    const escena = renderizarFormulario({catalogo: entorno.catalogo, form, pantalla: {w: p.w, h: p.h}, medirTexto: entorno.medirTexto, tamanoTextura: entorno.tamanoTextura});
    cajas.push(cajasDe(escena.raiz));
    escenasSha.push(crypto.createHash('sha256').update(serializarEscena(escena)).digest('hex'));
    vistos.add(form.titulo);
    return form;
  };
  // Recorrido determinista: en cada formulario nuevo se prueban los botones en orden hasta llegar a un título no visto.
  let form = await registrar();
  for (let pulsaciones = 0; pulsaciones < 40; pulsaciones++) {
    let nuevo;
    for (let i = 0; i < form.botones.length && !nuevo; i++) {
      try {
        await api.pulsar(i);
        const f = await api.formulario();
        if (!vistos.has(f.titulo)) nuevo = true;
      } catch { break; }
    }
    if (!nuevo) break;
    form = await registrar();
  }
}});
// Salir solo cuando la tubería se vació: con salidas grandes `process.exit` las cortaría.
process.stdout.write(`@@${JSON.stringify({dibujos: traza.dibujos, cajas, escenasSha, errores: traza.errores})}\n`, () => process.exit(0));
