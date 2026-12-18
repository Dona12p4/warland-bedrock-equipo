// Proyecto 2, Task 1: guardia de compatibilidad. Con la tabla de scroll vacía, traza y cajas son las de los dorados
// guardados antes del cambio (tests/fixtures/sim/scroll/dorados), salvo las claves nuevas de scroll.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {pathToFileURL} from 'node:url';

const imp = (f) => import(pathToFileURL(path.resolve(f)).href);
const {capturar, ESCENARIOS, DIR_DORADOS} = await imp('tests/helpers/dorado_scroll.mjs');
const {crearEntornoRender} = await imp('tools/simulador/render/entorno.js');
const {renderizarRaiz} = await imp('tools/simulador/render/motor.js');
const {cargarMetricas} = await imp('tools/simulador/render/fuente.js');
const {aplanar} = await imp('tests/helpers/escena_scroll.mjs');

const NUEVAS = ['scrolls', 'fueraDeVista', 'supuestosScroll'];
const sinNuevas = (d) => Object.fromEntries(Object.entries(d).filter(([k]) => !NUEVAS.includes(k)));
// Los dorados grandes guardan el SHA-256 de cada página de cajas (JSON canónico de la lista aplanada).
const huella = (cajas) => crypto.createHash('sha256').update(JSON.stringify(cajas)).digest('hex');
const leer = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));

for (const nombre of ESCENARIOS) {
  test(`dorado ${nombre}: traza y cajas idénticas con tabla vacía`, (t) => {
    if (nombre === 'exp_journal' && !process.env.WARLAND_EXTERNAL_ROOT) {
      console.warn('AVISO: guardia de exp_journal omitida: falta WARLAND_EXTERNAL_ROOT');
      t.skip('falta WARLAND_EXTERNAL_ROOT');
      return;
    }
    const dorado = leer(path.join(DIR_DORADOS, `${nombre}.json`));
    const actual = capturar(nombre);
    if (dorado.cajasSha256) assert.deepEqual(actual.cajas.map(huella), dorado.cajasSha256);
    else assert.deepEqual(actual.cajas, dorado.cajas);
    assert.deepEqual(actual.errores, dorado.errores);
    assert.deepEqual(actual.dibujos.map(sinNuevas), dorado.dibujos.map(sinNuevas));
    if (nombre !== 'exp_journal') {
      for (const d of actual.dibujos) for (const k of NUEVAS) assert.ok(!(k in d), `${k} no debe aparecer sin scroll con yMax > 0`);
    }
  });
}

// Guardia de bytes: la escena completa (no solo las cajas) no cambia al añadir procedencia fuera de banda.
const SHAS = leer('tests/fixtures/sim/inspector/escenas_sha.json');
const {localizarCliente} = await imp('tools/simulador/render/cliente_vanilla.mjs');
for (const nombre of ESCENARIOS) {
  test(`escenas completas idénticas: ${nombre}`, (t) => {
    if (nombre === 'exp_journal' && !process.env.WARLAND_EXTERNAL_ROOT) {
      console.warn('AVISO: guardia de exp_journal omitida: falta WARLAND_EXTERNAL_ROOT');
      t.skip('falta WARLAND_EXTERNAL_ROOT');
      return;
    }
    if (localizarCliente().disponible !== SHAS[nombre].vanilla) {
      console.warn(`AVISO: guardia de ${nombre} omitida: el cliente vanilla no coincide con el de la generación`);
      t.skip('cliente vanilla distinto');
      return;
    }
    assert.deepEqual(capturar(nombre).escenasSha, SHAS[nombre].sha);
  });
}

test('dorado sc: las maquetas conservan sus cajas', () => {
  const dorado = leer(path.join(DIR_DORADOS, 'sc.json'));
  const doc = leer('tests/fixtures/sim/motor/sc.json');
  const env = crearEntornoRender({documentos: [doc], variablesGlobales: {}, texturas: {}}, cargarMetricas(leer('tools/simulador/web/fuente/metricas.json')));
  for (const [k, cajas] of Object.entries(dorado)) {
    const e = renderizarRaiz({
      catalogo: env.catalogo, ref: `sc.${k}`, form: {titulo: 't', cuerpo: 'c', botones: [{texto: 'a'}]}, pantalla: {w: 400, h: 300}, medirTexto: env.medirTexto, tamanoTextura: env.tamanoTextura,
    });
    assert.deepEqual(aplanar(e.raiz), cajas, k);
  }
});
