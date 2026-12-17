// Plan 1, Task 11: desplegable de escenarios (modelo sin DOM, con fetch y recarga inyectados).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const {opcionesEscenarios, accionAlElegir, crearControlEscenarios} = await import(pathToFileURL(path.resolve('tools/simulador/web/panel.js')).href);

const CAT = {actual: 'b', escenarios: [{nombre: 'a', descripcion: 'A', interfaces: []}, {nombre: 'b', interfaces: []}, {nombre: 'c', error: 'falla', interfaces: []}], sinEscenario: [{addonId: 'venue', interfaceId: 'agenda'}]};

const resp = (estado, cuerpo) => ({ok: estado >= 200 && estado < 300, status: estado, json: async () => cuerpo, text: async () => (typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo))});
function entorno(manejador) {
  const llamadas = [];
  let recargas = 0;
  const peticion = async (url, op = {}) => { llamadas.push({url, op, cuerpo: op.body ? JSON.parse(op.body) : undefined}); return manejador(url, op); };
  return {llamadas, recargas: () => recargas, ctl: crearControlEscenarios({peticion, recargar: () => { recargas++; }})};
}

test('opcionesEscenarios: orden, selección, deshabilitadas y textos', () => {
  const o = opcionesEscenarios(CAT);
  assert.deepEqual(o.map((x) => x.valor), ['a', 'b', 'c', 'sin:venue/agenda']);
  assert.deepEqual(o.map((x) => x.seleccionada), [false, true, false, false]);
  assert.deepEqual(o.map((x) => x.deshabilitada), [false, false, true, false]);
  assert.equal(o[0].texto, 'a — A');
  assert.equal(o[2].texto, 'c (error: falla)');
  assert.equal(o[3].texto, 'venue/agenda (sin escenario)');
  assert.deepEqual(o.map((x) => x.tipo), ['escenario', 'escenario', 'escenario', 'sin_escenario']);
});

test('accionAlElegir distingue escenario y sin escenario', () => {
  assert.deepEqual(accionAlElegir('sin:venue/agenda'), {tipo: 'relleno', addonId: 'venue', interfaceId: 'agenda'});
  assert.deepEqual(accionAlElegir('a'), {tipo: 'cambiar', nombre: 'a'});
});

test('catálogo 404: el selector queda oculto', async () => {
  const {ctl} = entorno(() => resp(404, 'no'));
  assert.equal((await ctl.cargar()).visible, false);
});

test('catálogo que falla por red: oculto, sin excepción', async () => {
  const {ctl} = entorno(() => { throw new Error('red'); });
  assert.equal((await ctl.cargar()).visible, false);
});

test('catálogo 200: visible con opciones y actual', async () => {
  const {ctl} = entorno(() => resp(200, CAT));
  const c = await ctl.cargar();
  assert.equal(c.visible, true);
  assert.equal(c.actual, 'b');
  assert.equal(c.opciones.length, 4);
});

test('cambio correcto: POST JSON a /api/cambiar y recarga', async () => {
  const e = entorno(() => resp(200, {nombre: 'a'}));
  const r = await e.ctl.elegir('a');
  assert.equal(r.ok, true);
  assert.equal(e.recargas(), 1);
  const [l] = e.llamadas;
  assert.equal(l.url, '/api/cambiar');
  assert.equal(l.op.method, 'POST');
  assert.equal(l.op.headers['Content-Type'], 'application/json');
  assert.deepEqual(l.cuerpo, {nombre: 'a'});
});

for (const [estado, cuerpo, texto] of [[409, {error: 'en curso'}, /en curso/], [502, {error: 'no carga'}, /no carga/], [500, 'boom', /500/]]) {
  test(`cambio fallido ${estado}: mensaje visible y sin recarga`, async () => {
    const e = entorno(() => resp(estado, cuerpo));
    const r = await e.ctl.elegir('a');
    assert.equal(r.ok, false);
    assert.match(r.mensaje, texto);
    assert.equal(e.recargas(), 0);
  });
}

test('cambio con excepción de red: mensaje y sin recarga', async () => {
  const e = entorno(() => { throw new Error('caído'); });
  const r = await e.ctl.elegir('a');
  assert.equal(r.ok, false);
  assert.match(r.mensaje, /caído/);
  assert.equal(e.recargas(), 0);
});

test('elegir "sin escenario" no hace peticiones: pide mostrar el botón', async () => {
  const e = entorno(() => resp(200, {}));
  const r = await e.ctl.elegir('sin:venue/agenda');
  assert.equal(r.requiereRelleno, true);
  assert.equal(e.llamadas.length, 0);
  assert.equal(e.recargas(), 0);
});

test('relleno: POST /api/relleno, luego /api/cambiar con el nombre devuelto y recarga', async () => {
  const e = entorno((url) => (url === '/api/relleno' ? resp(200, {nombre: 'venue_agenda_relleno'}) : resp(200, {nombre: 'venue_agenda_relleno'})));
  const r = await e.ctl.crearRelleno('sin:venue/agenda');
  assert.equal(r.ok, true);
  assert.deepEqual(e.llamadas.map((l) => l.url), ['/api/relleno', '/api/cambiar']);
  assert.deepEqual(e.llamadas[0].cuerpo, {addonId: 'venue', interfaceId: 'agenda'});
  assert.deepEqual(e.llamadas[1].cuerpo, {nombre: 'venue_agenda_relleno'});
  for (const l of e.llamadas) assert.equal(l.op.headers['Content-Type'], 'application/json');
  assert.equal(e.recargas(), 1);
});

test('relleno fallido (409 ya existe): mensaje, sin cambiar ni recargar', async () => {
  const e = entorno(() => resp(409, {error: 'ya existe'}));
  const r = await e.ctl.crearRelleno('sin:venue/agenda');
  assert.equal(r.ok, false);
  assert.match(r.mensaje, /ya existe/);
  assert.deepEqual(e.llamadas.map((l) => l.url), ['/api/relleno', '/api/catalogo'], 'tras el 409 recarga el catálogo');
  assert.equal(e.recargas(), 0);
});

test('relleno creado pero el cambio da 502: mensaje y sin recarga', async () => {
  const e = entorno((url) => (url === '/api/relleno' ? resp(200, {nombre: 'x_relleno'}) : resp(502, {error: 'no carga'})));
  const r = await e.ctl.crearRelleno('sin:venue/agenda');
  assert.equal(r.ok, false);
  assert.match(r.mensaje, /no carga/);
  assert.equal(e.recargas(), 0);
});

test('relleno creado pero el cambio falla: el catálogo se recarga y la opción "sin escenario" desaparece', async () => {
  let creado = false;
  const e = entorno((url) => {
    if (url === '/api/relleno') { creado = true; return resp(200, {nombre: 'venue_agenda_relleno'}); }
    if (url === '/api/catalogo') {
      return resp(200, {actual: 'demo', escenarios: [{nombre: 'demo'}, ...(creado ? [{nombre: 'venue_agenda_relleno'}] : [])], sinEscenario: creado ? [] : [{addonId: 'venue', interfaceId: 'agenda'}]});
    }
    return resp(502, {error: 'no carga'});
  });
  const antes = await e.ctl.cargar();
  assert.ok(antes.opciones.some((o) => o.tipo === 'sin_escenario'));
  const r = await e.ctl.crearRelleno('sin:venue/agenda');
  assert.equal(r.ok, false);
  assert.ok(r.catalogo && r.catalogo.visible);
  assert.ok(!r.catalogo.opciones.some((o) => o.tipo === 'sin_escenario'), 'ya no se ofrece crear el relleno');
  assert.ok(r.catalogo.opciones.some((o) => o.valor === 'venue_agenda_relleno'));
  // un segundo intento elige el escenario ya creado (no vuelve a pedir el relleno)
  const segunda = await e.ctl.elegir('venue_agenda_relleno');
  assert.equal(segunda.requiereRelleno, undefined);
  assert.equal(e.llamadas.filter((l) => l.url === '/api/relleno').length, 1);
});

test('la página trae los controles del desplegable', () => {
  const html = fs.readFileSync(path.resolve('tools/simulador/web/index.html'), 'utf8');
  for (const id of ['escenario', 'crear_relleno', 'escenario_msg']) assert.ok(html.includes(`id="${id}"`), id);
});
