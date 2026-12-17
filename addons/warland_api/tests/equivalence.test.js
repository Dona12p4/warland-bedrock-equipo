// Hito 1 (spec §9): equivalencia del enrutador nuevo con el puente de formularios.
//
// Fixture: tests/fixtures/puente_1_0_3/{server_form,manifest}.json, copiados (cp, 2026-12-15) del puente
// instalado, versión 1.0.3 (el plan decía 1.0.1; Codex lo actualizó dos veces; se fija la instalada,
// refrescada en la Task 11):
//   <raíz externa>/servidor_pruebas_bedrock/resource_packs/warland_puente_ui/
//
// Criterio: MISMAS RUTAS (semántica de la condición + control destino, mismo orden relativo), módulo la
// marca que el enrutador nuevo añade (disyunción `marca OR heredada` en rutas inline y condiciones de
// exclusión con marcas en el respaldo). No se compara el formato textual: cada condición se parsea con
// parseCondition y se evalúa con evalCond sobre una batería de títulos sin marca, y las rutas se
// comparan por el control destino que queda visible.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const load = (p) => import(pathToFileURL(path.resolve(p)).href);
const {buildServerForm, ROUTER_CONTROL, PROBE_CONTROL} = await load('tools/router/generate.mjs');
const {parseCondition, evalCond} = await load('tools/router/condition.mjs');
const {loadRegistry} = await load('tools/router/registry.mjs');
const {INLINE_RPS: FIXTURE_RPS, withExpInline} = await load('tests/helpers/fixture_rps.mjs'); // 0.2.2: el mecanismo inline se prueba con exp inline

const FIX = path.resolve('tests/fixtures/puente_1_0_3');
const old = JSON.parse(fs.readFileSync(path.join(FIX, 'server_form.json'), 'utf8'));
const oldManifest = JSON.parse(fs.readFileSync(path.join(FIX, 'manifest.json'), 'utf8'));
const now = buildServerForm(withExpInline(loadRegistry(path.resolve('registro/consumidores.json'))), FIXTURE_RPS).serverForm;

const OLD_ROUTER = 'warland_puente_formularios';
const baseName = (k) => k.split('@', 1)[0];

// Ruta = {name, target, cond}. target: control al que apunta el hijo (o, si es envoltorio, su hijo).
function routesOf(doc, routerName) {
  // 0.1.7: la sonda no es una ruta.
  return doc[routerName].controls.filter((entry) => Object.keys(entry)[0] !== PROBE_CONTROL).map((entry) => {
    const [key, body] = Object.entries(entry)[0];
    const [name, ref] = key.split('@');
    let panelBody = body;
    let target = ref;
    if (ref?.startsWith('server_form.')) {
      // Referencia a un panel copiado: el filtro está en el panel.
      panelBody = doc[ref.slice('server_form.'.length)];
    } else if (Array.isArray(body.controls)) {
      const [ck, cv] = Object.entries(body.controls[0])[0];
      assert.deepEqual(cv, {});
      target = ck.split('@')[1];
    }
    const filters = panelBody.bindings.filter((b) => b.target_property_name === '#visible');
    assert.equal(filters.length, 1, `${name}: un único filtro #visible`);
    return {name, target, cond: parseCondition(filters[0].source_property_name)};
  });
}

const oldRoutes = routesOf(old, OLD_ROUTER);
const newRoutes = routesOf(now, ROUTER_CONTROL);
const LEGACY_TARGETS = ['server_form.warland_experiencias_cuaderno', 'server_form.warland_venue_agenda', 'warland_book.route'];
const newLegacy = LEGACY_TARGETS.map((t) => newRoutes.find((r) => r.target === t));
const oldLegacy = LEGACY_TARGETS.map((t) => oldRoutes.find((r) => r.target === t));

const visibleTargets = (routes, title) => routes.filter((r) => evalCond(r.cond, title)).map((r) => r.target);

const LEGACY_TITLES = [
  'Cuaderno de pesca · a', 'Agenda de Warland · a', 'Bestiario de Warland · a', 'Maestría de Warland · a',
  'Cofre', '', 'Cuaderno de pesca · Agenda de Warland · x', 'Tienda', 'Agenda de Warland', 'x Maestría de Warland · y',
];

test('cabecera de la fixture: puente instalado 1.0.3 y su estructura esperada', () => {
  assert.deepEqual(oldManifest.header.version, [1, 0, 3]);
  assert.deepEqual(oldRoutes.map((r) => r.target), LEGACY_TARGETS);
});

test('(1) mismos destinos heredados y mismo orden relativo cuaderno < venue < cajero', () => {
  assert.ok(newLegacy.every(Boolean), 'las tres rutas existen en la salida nueva');
  const order = (routes) => LEGACY_TARGETS.map((t) => routes.findIndex((r) => r.target === t));
  const o = order(oldRoutes);
  const n = order(newRoutes);
  assert.deepEqual([...o].sort((a, b) => a - b), o);
  assert.deepEqual([...n].sort((a, b) => a - b), n);
  assert.equal(newRoutes.at(-1).target, 'warland_book.route', 'el respaldo de Cajero es el último');
});

test('(2) batería de títulos heredados: mismo destino visible en ambos documentos', () => {
  for (const title of LEGACY_TITLES) {
    const a = visibleTargets(oldRoutes, title);
    const b = visibleTargets(newRoutes, title);
    assert.equal(a.length, 1, `puente: exactamente un destino para ${JSON.stringify(title)}`);
    assert.deepEqual(b, a, `mismo destino para ${JSON.stringify(title)}`);
  }
});

test('(2b) cada ruta heredada es equivalente a la del puente fuera de las marcas', () => {
  // Sobre títulos sin marca la condición nueva y la del puente coinciden ruta a ruta.
  for (const k of LEGACY_TARGETS.keys()) {
    for (const title of LEGACY_TITLES) {
      assert.equal(evalCond(newLegacy[k].cond, title), evalCond(oldLegacy[k].cond, title), `${LEGACY_TARGETS[k]} / ${JSON.stringify(title)}`);
    }
  }
});

test('(3) main_screen_content idéntico salvo el nombre del control del enrutador', () => {
  // Cajero 1.2.17 añadió size 100% (pantalla y factory); el puente 1.0.3 usaba 0x0: el tamaño se excluye de la comparación.
  const norm = (doc, router) => {
    const m = JSON.parse(JSON.stringify(doc.main_screen_content).replaceAll(`@server_form.${router}`, '@server_form.ROUTER'));
    delete m.size;
    delete m.controls[0].server_form_factory.size;
    return m;
  };
  assert.deepEqual(norm(now, ROUTER_CONTROL), norm(old, OLD_ROUTER));
  assert.equal(
    now.main_screen_content.controls[0].server_form_factory.control_ids.custom_form,
    old.main_screen_content.controls[0].server_form_factory.control_ids.custom_form,
  );
});

test('(4) controles cuaderno y venue de la fixture existen en la salida con igual contenido salvo #visible', () => {
  const strip = (v) => {
    const c = structuredClone(v);
    if (Array.isArray(c.bindings)) c.bindings = c.bindings.filter((b) => b.target_property_name !== '#visible');
    return c;
  };
  // 0.1.6: las expresiones de contenido llevan `(#title_text - '<marca>')`; se deshace para comparar con el origen.
  const unwrap = (v) => JSON.parse(JSON.stringify(v).replace(/\(#title_text - '\[WLUI1\|[a-z0-9_]+\|[a-z0-9_]+\]'\)/g, '#title_text'));
  // 0.2.0: los bindings view que solo leen #title_text llevan además binding_condition "once"; se quita para comparar.
  const unOnce = (v) => JSON.parse(JSON.stringify(v), (k, x) => {
    if (x && typeof x === 'object' && x.binding_type === 'view' && x.binding_condition === 'once') { const {binding_condition: _c, ...rest} = x; return rest; }
    return x;
  });
  // Venue se compara con el puente 1.0.3. El cuaderno de Experiencias cambió después del puente (0.13.6), así que
  // se compara con la fixture refrescada del pack instalado (tests/fixtures/rps/experiencias), no con el puente.
  const expFixture = JSON.parse(fs.readFileSync(path.join(FIXTURE_RPS.exp, 'ui/server_form.json'), 'utf8'));
  const sourceOf = (key) => (key.startsWith('warland_experiencias_cuaderno') ? expFixture : old);
  const keysOf = (doc) => Object.keys(doc).filter((k) => /^warland_(experiencias_cuaderno|venue_)/.test(k));
  const copied = [...new Set([...keysOf(old).filter((k) => k.startsWith('warland_venue_')), ...keysOf(expFixture).filter((k) => k.startsWith('warland_experiencias_cuaderno'))])];
  assert.ok(copied.length > 20, 'hay controles que comparar');
  for (const key of copied) {
    assert.ok(key in now, `falta ${key}`);
    assert.deepEqual(unOnce(unwrap(strip(now[key]))), unOnce(strip(sourceOf(key)[key])), key);
  }
  // Y no se añade ningún control copiado nuevo.
  const newCopied = Object.keys(now).filter((k) => /^warland_(experiencias_cuaderno|venue_)/.test(k));
  assert.deepEqual(newCopied.map(baseName).sort(), copied.map(baseName).sort());
});
