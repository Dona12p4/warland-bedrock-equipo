// Regresiones, Task 2: modo hermético, api.lista() y caso tienda.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

const url = (p) => pathToFileURL(path.resolve(p)).href;
const registro = pathToFileURL(path.resolve('tools/simulador/node_registro.mjs')).href;
const TIENDA = path.resolve('tests/fixtures/sim/regresion/tienda');
const {localizarCliente} = await import(url('tools/simulador/render/cliente_vanilla.mjs'));
const INEXISTENTE = path.join(os.tmpdir(), 'wl-regresion-no-existe-xyz');

/** Ejecuta `pasos` en un hijo sobre la tienda; devuelve {status, stderr, salida, errores}. */
function hijoCrudo(pasos, {hermetico = true, env = {}, base = TIENDA} = {}) {
  const codigo = `
    import {ejecutarHeadless} from ${JSON.stringify(url('tools/simulador/headless.mjs'))};
    let salida;
    const traza = await ejecutarHeadless('tienda', {dir: ${JSON.stringify(path.join(base, 'escenarios'))}, ${hermetico ? 'hermetico: true, ' : ''}router: {registro: ${JSON.stringify(path.join(base, 'registro.json'))}, cwd: ${JSON.stringify(base)}}, pasos: async (api) => { salida = await (async () => {${pasos}})(); }});
    console.log('@@' + JSON.stringify({salida, errores: traza.errores}));
  `;
  const r = spawnSync(process.execPath, ['--import', registro, '--input-type=module', '-e', codigo], {encoding: 'utf8', cwd: process.cwd(), timeout: 120000, env: {...Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('WARLAND_'))), ...env}});
  const l = r.stdout.split('\n').find((x) => x.startsWith('@@'));
  return {status: r.status, stderr: r.stderr, ...(l ? JSON.parse(l.slice(2)) : {})};
}
function hijo(pasos, opciones) {
  const r = hijoCrudo(pasos, opciones);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(r.errores, []);
  return r.salida;
}
const TODO = 'await api.avanzar(3); return {form: api.formularioActual(), dibujo: await api.dibujo(), huella: api.huella(), lista: await api.lista()};';
const ENV_SUCIO = {
  WARLAND_BEDROCK_VERSION_DIR: INEXISTENTE,
  WARLAND_SIM_RP_OVERRIDES: JSON.stringify({regr: INEXISTENTE, fabrica: INEXISTENTE}),
  WARLAND_EXTERNAL_ROOT: INEXISTENTE,
};

test('tienda hermética: formulario, dibujo y lista medidos', () => {
  const s = hijo(TODO);
  assert.deepEqual(s.form, {id: 'form_1', titulo: '[WLUI1|regr|tienda]Tienda'});
  const d = s.dibujo;
  assert.deepEqual(d.textos, ['pulsado: -', ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `Artículo ${i}`)]);
  assert.deepEqual(d.botones, [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(d.avisos, ['modo sin cliente: fidelidad reducida (regresión hermética)']);
  assert.deepEqual(d.noSoportados, []);
  assert.deepEqual(d.texturasAusentes, []);
  assert.equal(d.scrolls.length, 1);
  const sc = d.scrolls[0];
  assert.equal(sc.id, 'main_screen_content/0:server_form_factory/0:warland_ui_router/0:regr_tienda/0:regr_tienda/1:lista/0:scroll_mouse/0:vista');
  assert.deepEqual(sc.vista, {x: 335, y: 233, w: 60, h: 40});
  assert.equal(sc.contenido, 80);
  assert.equal(sc.yMax, 40);
  assert.equal(sc.y, 0);
  assert.match(s.huella, /^[0-9a-f]{64}$/);

  const l = s.lista;
  assert.equal(l.length, 13);
  assert.deepEqual(l.map((i) => (i.boton ? `button:${i.boton.indice}` : i.tipo)), ['label', 'button:0', 'image', 'label', 'button:1', 'image', 'label', 'button:2', 'image', 'label', 'button:3', 'image', 'label']);
  assert.equal(l[0].estilo.left, '1005px');
  assert.equal(l[0].estilo.top, '600px');
  assert.equal(l[0].estilo.width, '600px');
  assert.equal(l[0].lineas[0].escalaX, 1);
  assert.deepEqual(l[1].estilo, {position: 'absolute', left: '1005px', top: '699px', width: '180px', height: '30px', 'z-index': '0'});
  assert.deepEqual(l[1].recorte, {left: 1005, top: 699, width: 180, height: 120});
  assert.deepEqual(l[1].boton, {indice: 0});
  assert.equal(l[2].estilo.left, '1080px');
  assert.equal(l[2].estilo.width, '30px');
  assert.equal(l[2].estilo['background-image'], 'url("/rp/regr/textures/regr/boton.png")');
  assert.equal(l[3].estilo.left, '994.9995px');
  assert.equal(l[3].estilo.width, '200.001px');
  assert.equal(l[3].estilo['clip-path'], 'inset(0 10.0005px 0 10.0005px)');
  assert.equal(l[3].lineas[0].escalaX, 1);
});

test('hermético = limpio: el entorno no cambia nada; sin hermético sí se nota', () => {
  const limpio = hijo(TODO);
  assert.deepEqual(hijo(TODO, {env: ENV_SUCIO}), limpio);
  const a = hijoCrudo(TODO, {hermetico: false, env: {WARLAND_SIM_RP_OVERRIDES: ENV_SUCIO.WARLAND_SIM_RP_OVERRIDES}});
  assert.notEqual(a.status, 0);
  assert.match(a.stderr, /no se pudo leer/);
  const b = hijo(TODO, {hermetico: false, env: {WARLAND_BEDROCK_VERSION_DIR: INEXISTENTE}});
  assert.match(b.dibujo.avisos[0], /WARLAND_BEDROCK_VERSION_DIR no existe/);
  assert.deepEqual(b.lista, limpio.lista);
});

test('con cliente vanilla: mismos textos y scrolls, otra huella y lista', (t) => {
  if (!localizarCliente().disponible) { t.skip('sin cliente vanilla'); return; }
  const h = hijo(TODO);
  const c = hijo(TODO, {hermetico: false});
  assert.deepEqual(c.dibujo.textos, h.dibujo.textos);
  assert.deepEqual(c.dibujo.botones, h.dibujo.botones);
  assert.deepEqual(c.dibujo.scrolls, h.dibujo.scrolls);
  assert.equal(c.form.id, h.form.id);
  assert.notEqual(c.huella, h.huella);
  assert.equal(c.lista[0].lineas[0].escalaX, 0.795);
  assert.equal(c.lista[3].estilo.left, '1017px');
  assert.equal(c.lista[3].estilo.width, '156px');
  assert.equal(c.lista[3].estilo['clip-path'], undefined);
  assert.equal(c.lista[3].lineas[0].escalaX, 0.78);
});

test('sonido y textura ausente en la lista', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wl-tienda-'));
  try {
    fs.cpSync(TIENDA, tmp, {recursive: true});
    const f = path.join(tmp, 'rp/ui/regr_tienda.json');
    const j = JSON.parse(fs.readFileSync(f, 'utf8'));
    for (const i of [0, 2]) j.filas.controls[i][`fila_${i}`].controls[0][`boton_${i}`].button_mappings[0].sound_name = 'regr.clic';
    j.principal.controls.push({ausente: {type: 'image', texture: 'textures/regr/no_existe', size: [20, 20]}});
    fs.writeFileSync(f, JSON.stringify(j));
    const l = hijo(TODO, {base: tmp}).lista;
    const botones = l.filter((i) => i.boton).map((i) => i.boton);
    assert.deepEqual(botones, [{indice: 0, sonido: 'regr.clic'}, {indice: 1}, {indice: 2, sonido: 'regr.clic'}, {indice: 3}]);
    const aus = l.find((i) => i.aviso === 'textura no disponible: textures/regr/no_existe');
    assert.ok(aus);
    assert.equal(aus.estilo['background-image'], undefined);
  } finally { fs.rmSync(tmp, {recursive: true, force: true}); }
});

test('hermético ignora WARLAND_EXTERNAL_ROOT aunque el registro use ../', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wl-tienda-'));
  try {
    fs.cpSync(TIENDA, tmp, {recursive: true});
    const f = path.join(tmp, 'registro.json');
    fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace('"rpPath": "rp"', '"rpPath": "../rp"'));
    assert.deepEqual(hijo(TODO, {base: tmp, env: {WARLAND_EXTERNAL_ROOT: INEXISTENTE}}), hijo(TODO));
  } finally { fs.rmSync(tmp, {recursive: true, force: true}); }
});
