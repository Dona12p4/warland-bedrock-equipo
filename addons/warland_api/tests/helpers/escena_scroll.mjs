// Escena de un control sintético de scroll (tests/fixtures/sim/scroll/rp). Mismas métricas que headless.
// `vanilla`: false (sin plantilla `common.scrolling_panel`), true (sustituto sintético con la forma comprobada)
// o 'minimo' (el panel vacío de vanilla_minimo.json).
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const imp = (f) => import(pathToFileURL(path.resolve('tools/simulador/render', f)).href);
const {crearEntornoRender} = await imp('entorno.js');
const {renderizarRaiz} = await imp('motor.js');
const {cargarMetricas} = await imp('fuente.js');

const leer = (f) => JSON.parse(fs.readFileSync(path.resolve(f), 'utf8'));
const metricas = cargarMetricas(leer('tools/simulador/web/fuente/metricas.json'));
const RP = 'tests/fixtures/sim/scroll/rp/ui';

export function escenaDe({archivo = 'scroll_fixture.json', ref, form = {titulo: 't', cuerpo: '', botones: []}, pantalla = {w: 400, h: 300}, vanilla = false, extra = {}, edita, origenes}) {
  const documentos = [leer(`${RP}/${archivo}`)];
  if (edita) edita(documentos[0]);
  if (vanilla === true) documentos.push(leer(`${RP}/common_scroll.json`));
  if (vanilla === 'minimo') documentos.push(leer('tests/fixtures/sim/catalogo/vanilla_minimo.json'));
  const {catalogo, medirTexto, tamanoTextura} = crearEntornoRender({documentos, origenes, variablesGlobales: {}, texturas: {}}, metricas);
  return renderizarRaiz({catalogo, ref, form, pantalla, medirTexto, tamanoTextura, ...extra});
}

/** Cajas aplanadas con sus ids, para comparar maquetas. */
export function aplanar(caja, salida = []) {
  salida.push({id: caja.id, x: caja.x, y: caja.y, w: caja.w, h: caja.h, capa: caja.capa, visible: caja.visible});
  for (const h of caja.hijos) aplanar(h, salida);
  return salida;
}
