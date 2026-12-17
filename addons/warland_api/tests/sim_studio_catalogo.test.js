import test from 'node:test';
import assert from 'node:assert/strict';
import {cargarBiblioteca, crearBiblioteca, filtrarTarjetas, addonsDelTipo, accionTarjeta, cambiarVista, reunirAvisos} from '../tools/simulador/web/studio_modelo.js';

const catalogo = {
  actual: 'pesca',
  escenarios: [
    {nombre: 'pesca', descripcion: 'Cuaderno de Día', interfaces: ['experiencias/diario', 'venue/agenda']},
    {nombre: 'roto', interfaces: [], error: 'falló la carga'},
  ],
  sinEscenario: [{addonId: 'sports', interfaceId: 'menu'}],
};
const criaturas = {grupos: [{addon: 'venue', criaturas: [
  {id: 'wl:avion', pack: 'venue_rp', tipo: 'entidad', geometria: 'geometry.avion'},
  {id: 'wl:sombra', pack: 'venue_rp', tipo: 'entidad'},
]}]};
const escenarios = {escenarios: [{nombre: 'vuelo', descripcion: 'Órbita', animacion: {criatura: {id: 'wl:avion'}}}]};

test('genera tarjetas de menú y criatura con filtros, sin exigir tildes', () => {
  const {tarjetas} = crearBiblioteca({catalogo, criaturas, escenarios});
  assert.equal(tarjetas.length, 5);
  assert.deepEqual(addonsDelTipo(tarjetas, 'menus'), ['experiencias', 'sports', 'venue']);
  assert.deepEqual(addonsDelTipo(tarjetas, 'animaciones'), ['venue']);
  assert.deepEqual(filtrarTarjetas(tarjetas, {buscar: 'DIA agenda', addon: 'venue'}).map((t) => t.valor), ['pesca']);
  assert.deepEqual(filtrarTarjetas(tarjetas, {buscar: 'orbita', tipo: 'animaciones'}).map((t) => t.valor), ['wl:avion\u0000venue_rp']);
  assert.equal(tarjetas.find((t) => t.valor === 'roto').motivo, 'falló la carga');
  assert.equal(tarjetas.find((t) => t.valor.includes('sombra')).motivo, 'Sin geometría');
});

test('las fichas con el mismo id conservan los escenarios de su pack', () => {
  const original = criaturas.grupos[0].criaturas[0];
  const otroPack = {...original, pack: 'alternativo_rp'};
  const {tarjetas} = crearBiblioteca({
    criaturas: {grupos: [{addon: 'venue', criaturas: [original, otroPack]}]},
    escenarios: {escenarios: [
      ...escenarios.escenarios,
      {nombre: 'muestra', descripcion: 'Pista exclusiva', animacion: {criatura: {id: original.id, pack: otroPack.pack}}},
    ]},
  });
  assert.deepEqual(tarjetas.map((t) => t.descripcion), ['vuelo', 'vuelo, muestra']);
  assert.deepEqual(filtrarTarjetas(tarjetas, {buscar: 'pista exclusiva'}).map((t) => t.valor), ['wl:avion\u0000alternativo_rp']);
});

test('abre una selección disponible y reconoce el escenario actual', () => {
  const {tarjetas} = crearBiblioteca({catalogo, criaturas});
  const [pesca, roto, sports, avion, sombra] = tarjetas;
  assert.deepEqual(accionTarjeta(pesca), {tipo: 'menus'});
  assert.equal(accionTarjeta(roto), null);
  assert.equal(accionTarjeta(sombra), null);
  assert.deepEqual(accionTarjeta(avion), {tipo: 'animaciones', valor: 'wl:avion\u0000venue_rp'});
  assert.deepEqual(accionTarjeta(sports, {opciones: [{value: sports.valor}]}), {tipo: 'menus', valor: 'sin:sports/menu'});
  assert.match(accionTarjeta(sports).error, /sin:sports\/menu/);
  assert.match(accionTarjeta(sports, {opciones: [{value: sports.valor, disabled: true}]}).error, /sin:sports\/menu/);
});

test('biblioteca y presentación vuelven al estudio con las acciones de navegación', () => {
  assert.equal(cambiarVista('estudio', 'inicio'), 'biblioteca');
  assert.equal(cambiarVista('biblioteca', 'volver'), 'estudio');
  assert.equal(cambiarVista('biblioteca', 'presentar'), 'presentacion');
  assert.equal(cambiarVista('presentacion', 'escape'), 'estudio');
  assert.equal(cambiarVista('presentacion', 'presentar'), 'estudio');
  assert.equal(cambiarVista('estudio', 'escape'), 'estudio');
});

test('la carga usa GET de metadatos y conserva el escenario actual si el catálogo falla', async () => {
  const visitas = [];
  const r = await cargarBiblioteca(async (ruta) => {
    visitas.push(ruta);
    const datos = {'/api/animacion/criaturas': criaturas, '/api/animacion/escenarios': escenarios, '/api/escenario': {nombre: 'pesca'}};
    return Object.hasOwn(datos, ruta) ? {ok: true, json: async () => datos[ruta]} : {ok: false, status: 500, text: async () => 'registro caído'};
  });
  assert.deepEqual(visitas, ['/api/catalogo', '/api/animacion/criaturas', '/api/animacion/escenarios', '/api/escenario']);
  assert.deepEqual(accionTarjeta(r.tarjetas[0]), {tipo: 'menus'});
  assert.deepEqual(r.errores, ['/api/catalogo · HTTP 500 · registro caído']);
});

test('si no hay catálogo ni criaturas queda disponible el escenario en uso', async () => {
  const datos = {
    '/api/animacion/criaturas': {grupos: [], avisos: ['sin fuentes de criaturas']},
    '/api/animacion/escenarios': {escenarios: [], avisos: []},
    '/api/escenario': {nombre: 'pesca', descripcion: 'Escenario activo'},
  };
  const {tarjetas, avisos, errores} = await cargarBiblioteca(async (ruta) => Object.hasOwn(datos, ruta)
    ? {ok: true, json: async () => datos[ruta]}
    : {ok: false, status: 404, text: async () => 'No encontrado'});
  assert.equal(tarjetas.length, 1);
  assert.equal(tarjetas[0].descripcion, 'Escenario activo');
  assert.deepEqual(accionTarjeta(tarjetas[0]), {tipo: 'menus'});
  assert.deepEqual(avisos, ['sin fuentes de criaturas']);
  assert.deepEqual(errores, []);
});

test('un 404 de otro endpoint sigue siendo un error de la biblioteca', async () => {
  const rutasAusentes = new Set(['/api/catalogo', '/api/animacion/criaturas', '/api/escenario']);
  const {errores} = await cargarBiblioteca(async (ruta) => rutasAusentes.has(ruta)
    ? {ok: false, status: 404, text: async () => 'No encontrado'}
    : {ok: true, json: async () => escenarios});
  assert.deepEqual(errores, [
    '/api/animacion/criaturas · HTTP 404 · No encontrado',
    '/api/escenario · HTTP 404 · No encontrado',
  ]);
});

test('consolida avisos íntegros y omite duplicados y marcadores de lista vacía', () => {
  assert.deepEqual(reunirAvisos(
    ['(ninguno)', ' Sin geometría '], ['(sin dibujo)', 'Molang\nlínea 2'],
    ['Sin geometría', '(sin avisos)', ''], [' aviso nuevo '],
  ), ['Sin geometría', 'Molang\nlínea 2', 'aviso nuevo']);
});
