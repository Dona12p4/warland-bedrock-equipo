// Simulador F1, Task 8: modo texto y panel (modelos sin DOM) y comprobación estática de la página.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const imp = (p) => import(pathToFileURL(path.resolve(p)).href);
const {modeloFormulario, textoPlano, quitarCodigos} = await imp('tools/simulador/web/modo_texto.js');
const {modeloPanel} = await imp('tools/simulador/web/panel.js');
const {parseMark} = await imp('addon/behavior_packs/scripts/sdk/protocol.js');
const mf = (f) => modeloFormulario(f, parseMark);

test('título con marca: separa la marca y quita §', () => {
  const m = mf({titulo: '[WLUI1|exp|journal]§lPortada', cuerpo: '', botones: []});
  assert.deepEqual(m.marca, {addonId: 'exp', interfaceId: 'journal'});
  assert.equal(m.titulo, 'Portada');
});

test('título sin marca o con marca desconocida queda intacto con marca null', () => {
  assert.equal(mf({titulo: 'Hola'}).marca, null);
  assert.equal(mf({titulo: 'Hola'}).titulo, 'Hola');
  const m = mf({titulo: '[WLUI9|a|b]X'});
  assert.equal(m.marca, null);
  assert.equal(m.titulo, '[WLUI9|a|b]X');
});

test('cuerpo: conserva [x] y quita §c', () => {
  assert.equal(mf({titulo: 't', cuerpo: 'Pulsa [x] §cya'}).cuerpo, 'Pulsa [x] ya');
  assert.equal(quitarCodigos('a§'), 'a');
});

test('botones con icono conservan icono; sin botones lo dice', () => {
  const m = mf({titulo: 't', botones: [{texto: '§aUno', icono: 'textures/x'}, {texto: 'Dos'}]});
  assert.deepEqual(m.botones, [{indice: 0, texto: 'Uno', icono: 'textures/x'}, {indice: 1, texto: 'Dos'}]);
  assert.match(textoPlano(m), /\[0\] Uno \(icono: textures\/x\)/);
  const v = mf({titulo: 't'});
  assert.deepEqual(v.botones, []);
  assert.match(textoPlano(v), /\(sin botones\)/);
});

test('entradas raras nunca lanzan', () => {
  for (const f of [undefined, null, {}, {titulo: 5, cuerpo: null, botones: [null, {texto: undefined}]}]) {
    assert.doesNotThrow(() => textoPlano(modeloFormulario(f, parseMark)));
  }
  assert.doesNotThrow(() => modeloFormulario({titulo: 'x'}));
  assert.doesNotThrow(() => modeloFormulario({titulo: 'x'}, () => { throw new Error('boom'); }));
});

test('modeloPanel agrupa el log y ordena noSimulado', () => {
  const p = modeloPanel({
    log: [
      {tick: 1, tipo: 'chat', jugador: 'Ana', texto: 'hola'},
      {tick: 2, tipo: 'actionbar', jugador: 'Ana', texto: 'barra'},
      {tick: 3, tipo: 'sonido', jugador: 'Ana', sonido: 'note.pling'},
      {tick: 4, tipo: 'scriptevent', id: 'warland_ui:test', message: 'abrir'},
      {tick: 5, tipo: 'formulario'},
    ],
    noSimulado: [{api: 'a', cuenta: 1}, {api: 'b', cuenta: 5}],
  });
  assert.equal(p.chat.length, 1);
  assert.match(p.chat[0], /Ana: hola/);
  assert.match(p.actionbar[0], /barra/);
  assert.match(p.sonidos[0], /note\.pling/);
  assert.match(p.eventos[0], /warland_ui:test abrir/);
  assert.deepEqual(p.noSimulado.map((n) => n.api), ['b', 'a']);
  assert.deepEqual(modeloPanel().chat, []);
});

test('página: marcador del import map y solo imports locales', () => {
  const html = fs.readFileSync('tools/simulador/web/index.html', 'utf8');
  assert.ok(html.includes('<!--IMPORTMAP-->'));
  assert.ok(!/https?:\/\//.test(html));
  const app = fs.readFileSync('tools/simulador/web/app.js', 'utf8');
  const especificadores = [...app.matchAll(/(?:from\s+|import\s*\(\s*)[`'"]([^`'"]+)[`'"]/g)].map((m) => m[1]);
  assert.ok(especificadores.length > 5);
  for (const e of especificadores) assert.match(e, /^\/(sim|wlui|addon)\//, e);
  assert.ok(!/https?:\/\//.test(app));
});

const {decidirRender, crearVigilanteErrores} = await imp('tools/simulador/web/panel.js');

test('decidirRender: mismo formulario en varios ticks no se vuelve a pintar', () => {
  const f = {id: 'form_1'};
  let d = decidirRender(undefined, f);
  assert.equal(d.renderizar, true);
  for (let i = 0; i < 5; i++) {
    const n = decidirRender(d.id, {...f});
    assert.equal(n.renderizar, false);
    d = n;
  }
  assert.equal(decidirRender('form_1', {id: 'form_2'}).renderizar, true);
  assert.equal(decidirRender('form_1', undefined).renderizar, true);
  assert.equal(decidirRender(undefined, undefined).renderizar, true, 'primera pintura sin formulario: muestra el aviso');
  assert.equal(decidirRender(null, undefined).renderizar, false);
  assert.equal(decidirRender(null, undefined).id, null);
});

test('modeloPanel muestra avisos, formulario_ocupado, startup_tardio y errores; tolera null', () => {
  const p = modeloPanel({log: [
    {tick: 1, tipo: 'aviso', mensaje: 'a1'},
    {tick: 2, tipo: 'formulario_ocupado', titulo: 'T', abierto: 'U'},
    {tick: 3, tipo: 'startup_tardio', mensaje: 'tarde'},
    {tick: 4, tipo: 'error', mensaje: 'e1'},
    {tick: 5, tipo: 'chat', jugador: 'A', texto: '§chola'},
    null,
  ], noSimulado: [null]});
  assert.equal(p.avisos.length, 3);
  assert.match(p.avisos[1], /formulario_ocupado/);
  assert.deepEqual(p.errores, ['[4] e1']);
  assert.equal(p.chat[0], '[5] A: hola');
  const dup = modeloPanel({log: [{tick: 1, tipo: 'no_simulado', api: 'server.X'}, {tick: 2, tipo: 'rara', mensaje: 'r'}], noSimulado: [{api: 'server.X', cuenta: 1}]});
  assert.equal(dup.avisos.length, 1, 'las entradas no_simulado no se repiten en Avisos');
  assert.match(dup.avisos[0], /rara/);
  assert.doesNotThrow(() => modeloPanel({log: null, noSimulado: null}));
});

test('vigilante de errores corta al repetirse el mismo error', () => {
  const v = crearVigilanteErrores(3);
  assert.equal(v('x'), false);
  assert.equal(v('x'), false);
  assert.equal(v('x'), true);
  assert.equal(v('y'), false);
});

// ---- F2, Task 10: panel de dibujo, edición de propiedades y comprobación estática de la página ----
const {aplicarEdicionPropiedades} = await imp('tools/simulador/web/panel.js');

test('modeloPanel con Escena: ruta, no soportados, texturas ausentes y avisos', () => {
  const escena = {
    ruta: 'ruta_a',
    noSoportados: [{nombre: 'rejilla', tipo: 'grid', motivo: 'tipo de elemento'}],
    texturasAusentes: ['textures/ui/nada'],
    avisos: ['modo sin cliente: fidelidad reducida', 'fuente sustituta'],
  };
  const p = modeloPanel({log: [], noSimulado: [], dibujo: escena});
  assert.equal(p.dibujo.ruta, 'ruta_a');
  assert.deepEqual(p.dibujo.noSoportados, ['elemento rejilla de tipo grid no soportado: tipo de elemento']);
  assert.deepEqual(p.dibujo.texturasAusentes, ['textures/ui/nada']);
  assert.ok(p.dibujo.avisos.includes('modo sin cliente: fidelidad reducida'));
  assert.ok(p.dibujo.avisos.includes('fuente sustituta'));
  assert.ok(p.dibujo.avisos.includes('dibujo aproximado: no es exacto al píxel'));
  assert.equal(modeloPanel({log: []}).dibujo, undefined);
  assert.equal(modeloPanel({dibujo: {}}).dibujo.ruta, null);
});

test('aplicarEdicionPropiedades: objeto plano de escalares; null borra', () => {
  const llamadas = [];
  const obj = {setDynamicProperty: (k, v) => llamadas.push([k, v])};
  const r = aplicarEdicionPropiedades(obj, '{"a":1,"b":"x","c":null}');
  assert.deepEqual(r, {ok: true, claves: ['a', 'b', 'c']});
  assert.equal(llamadas.length, 3);
  assert.deepEqual(llamadas[2], ['c', undefined]);
  assert.deepEqual(llamadas[0], ['a', 1]);
});

test('aplicarEdicionPropiedades: rechaza sin aplicar nada', () => {
  for (const t of ['[1]', '{"a":{}}', '{"a":1,"b":[2]}', '{roto', '"x"', 'null', '']) {
    const llamadas = [];
    const r = aplicarEdicionPropiedades({setDynamicProperty: (...a) => llamadas.push(a)}, t);
    assert.equal(r.ok, false, t);
    assert.ok(r.error.length > 0);
    assert.equal(llamadas.length, 0, t);
  }
  // si un setDynamicProperty lanza a mitad, no se declara éxito
  const r = aplicarEdicionPropiedades({setDynamicProperty: () => { throw new Error('boom'); }}, '{"a":1}');
  assert.equal(r.ok, false);
});

test('página F2: app.js y dibujo.js solo importan /sim/ y /wlui/; selector de modo', () => {
  for (const f of ['app.js', 'dibujo.js']) {
    const src = fs.readFileSync(`tools/simulador/web/${f}`, 'utf8');
    const imports = [...src.matchAll(/(?:^|\n)\s*import\s[^;]*?from\s+['"]([^'"]+)['"]/g)].map((m) => m[1]);
    const dinamicos = [...src.matchAll(/import\(\s*[`'"]([^`'"]+)/g)].map((m) => m[1]);
    for (const r of [...imports, ...dinamicos]) assert.match(r, /^(\/sim\/|\/wlui\/)/, `${f}: ${r}`);
    assert.ok(!/https?:\/\//.test(src), `${f} sin red externa`);
  }
  const html = fs.readFileSync('tools/simulador/web/index.html', 'utf8');
  assert.match(html, /<select[^>]*id="modo"[\s\S]*?<option[^>]*>JSON UI<\/option>[\s\S]*?<option[^>]*>texto<\/option>/);
});
