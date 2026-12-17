import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const imp = (f) => import(pathToFileURL(path.resolve(f)).href);
const {generateUi} = await imp('tools/ui/generate.mjs');
const {BLOCK_TYPES, BASIC_BLOCK_TYPES} = await imp('tools/ui/schema.mjs');
const {CATALOG_BLOCK_TYPES} = await imp('tools/ui/catalog_schema.mjs');
const {crearEntornoRender} = await imp('tools/simulador/render/entorno.js');
const {renderizarRaiz, textosVisibles, cajasVisibles} = await imp('tools/simulador/render/motor.js');
const {METRICAS_PRUEBA} = await imp('tools/simulador/render/fuente.js');
const {MINIMOS, FORMULARIOS, ESPERADOS} = await imp('tests/fixtures/sim/bloques_minimos.mjs');

const leer = (ruta) => JSON.parse(fs.readFileSync(path.resolve(ruta), 'utf8'));
const COMPLETOS = {basico: leer('tests/fixtures/ui/completo.ui.json'), catalogo: leer('tests/fixtures/ui/catalogo.ui.json')};

function renderizar(spec, form) {
  const {doc} = generateUi(spec);
  const env = crearEntornoRender({documentos: [doc], texturas: {}}, METRICAS_PRUEBA);
  return renderizarRaiz({
    catalogo: env.catalogo, ref: `${spec.namespace}.root`, form, pantalla: {w: 640, h: 360},
    medirTexto: env.medirTexto, tamanoTextura: env.tamanoTextura,
  });
}

test('hay una descripción mínima, un formulario y lo esperado por cada uno de los 20 tipos', () => {
  assert.equal(BLOCK_TYPES.length, 20);
  assert.equal(BASIC_BLOCK_TYPES.length + CATALOG_BLOCK_TYPES.length, 20);
  for (const tabla of [MINIMOS, FORMULARIOS, ESPERADOS]) assert.deepEqual(Object.keys(tabla).sort(), [...BLOCK_TYPES].sort());
  for (const [tipo, e] of Object.entries(ESPERADOS)) assert.ok(e.nodos.length > 0 || e.textos.length > 0, `${tipo}: sin nodos ni textos esperados`);
});

for (const tipo of BLOCK_TYPES) {
  const grupo = BASIC_BLOCK_TYPES.includes(tipo) ? 'basico' : 'catalogo';
  for (const variante of ['mínimo', 'completo']) {
    test(`render ${tipo} (${variante})`, () => {
      const spec = variante === 'mínimo' ? MINIMOS[tipo] : COMPLETOS[grupo];
      assert.doesNotThrow(() => generateUi(spec));
      const esp = ESPERADOS[tipo];
      const escena = renderizar(spec, FORMULARIOS[tipo]);
      assert.deepEqual(escena.noSoportados, []);
      assert.deepEqual(escena.propiedadesIgnoradas, []);
      const nombres = new Set(cajasVisibles(escena).map((c) => c.nombre));
      const nodos = [...esp.nodos, ...(variante === 'completo' ? esp.nodosCompleto ?? [] : [])];
      for (const n of nodos) assert.ok(nombres.has(n), `falta la caja visible ${n}`);
      const textos = textosVisibles(escena);
      for (const t of [...esp.textos, ...(variante === 'completo' ? esp.textosCompleto ?? [] : [])]) {
        assert.ok(textos.includes(t), `falta el texto ${JSON.stringify(t)}; visibles: ${JSON.stringify(textos)}`);
      }
    });
  }
}

// Negativos: un nodo guardado desaparece cuando falta su token, su botón o su marca.
const nodosVisibles = (tipo, form) => new Set(cajasVisibles(renderizar(MINIMOS[tipo], form)).map((c) => c.nombre));

test('negativo: buttonList sin las filas 4 y 5 no dibuja esas filas', () => {
  const con = nodosVisibles('buttonList', FORMULARIOS.buttonList);
  assert.ok(con.has('prueba_libro_indice_row_5'));
  const f = FORMULARIOS.buttonList;
  const recortado = {...f, botones: f.botones.slice(0, 4)};
  const sin = nodosVisibles('buttonList', recortado);
  assert.ok(sin.has('prueba_libro_indice_row_3'));
  assert.ok(!sin.has('prueba_libro_indice_row_5'));
});

test('negativo: cardGrid con menos botones no dibuja las tarjetas que faltan', () => {
  const f = FORMULARIOS.cardGrid;
  assert.ok(nodosVisibles('cardGrid', f).has('prueba_libro_cromos_card_15'));
  const sin = nodosVisibles('cardGrid', {...f, botones: f.botones.slice(0, 12)});
  assert.ok(sin.has('prueba_libro_cromos_card_11'));
  assert.ok(!sin.has('prueba_libro_cromos_card_15'));
});

test('negativo: shopGrid sin la bandera de categoría no dibuja la categoría', () => {
  const f = FORMULARIOS.shopGrid;
  assert.ok(nodosVisibles('shopGrid', f).has('prueba_catalogo_tienda_category_salud'));
  const sin = nodosVisibles('shopGrid', {...f, titulo: f.titulo.replace(/\[cat:[^\]]*\]/, '')});
  assert.ok(!sin.has('prueba_catalogo_tienda_category_salud'));
});

test('negativo: homeBook sin la bandera de pestaña no dibuja la pestaña seleccionada', () => {
  const f = FORMULARIOS.homeBook;
  assert.ok(nodosVisibles('homeBook', f).has('prueba_catalogo_inicio_tab_perfil_selected'));
  const sin = nodosVisibles('homeBook', {...f, titulo: f.titulo.replace(/\[tab:[^\]]*\]/, '')});
  assert.ok(!sin.has('prueba_catalogo_inicio_tab_perfil_selected'));
});
