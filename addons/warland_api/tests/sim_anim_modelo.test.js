// Reproductor P2, Task 14: modelo de la pestaña "Animaciones" (sin DOM, `peticion` y `leerImagen` inyectadas).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const imp = (r) => import(pathToFileURL(path.resolve(r)).href);
const {opcionesCriaturas, crearControlAnimaciones, golpeDelAddon} = await imp('tools/simulador/web/animaciones_modelo.js');
const {paqueteMinimo, clipGirar} = await imp('tests/helpers/paquetes_animacion.mjs');

const casi = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} no está a ±${tol} de ${b}`);

function paquete() {
  const base = paqueteMinimo();
  return paqueteMinimo({
    animaciones: {'animation.g': {...clipGirar('g', 2, 90), loop: true}},
    sonidos: {s: {archivos: ['sounds/s.ogg'], duraciones_s: [0.5]}},
    descripcion: {
      ...base.descripcion,
      animaciones: {g: 'animation.g'},
      propiedades: {'x:go': {tipo: 'int', defecto: 0}},
      scripts: {initialize: [], pre_animation: [], animate: [{nombre: 'g', condicion: "q.property('x:go')"}]},
    },
  });
}

const LISTA = {
  fuentes: [{tipo: 'pack', nombre: 'p'}],
  grupos: [
    {addon: 'zeta', criaturas: [{id: 'zeta:b', tipo: 'entidad', pack: 'P'}, {id: 'zeta:a', tipo: 'attachable', pack: 'P', geometria: 'geometry.x'}]},
    {addon: 'alfa', criaturas: [{id: 'alfa:x', tipo: 'entidad', pack: 'Q', geometria: 'geometry.y'}]},
  ],
  avisos: ['aviso de la lista'],
};

function peticionDe(paq, {lista = LISTA} = {}) {
  const llamadas = [];
  const peticion = async (ruta) => {
    llamadas.push(ruta);
    if (ruta.startsWith('/api/animacion/criaturas')) return lista ? {estado: 200, cuerpo: lista} : {estado: 404, cuerpo: {error: 'no hay'}};
    if (ruta.startsWith('/api/animacion/escenarios')) return {estado: 200, cuerpo: {escenarios: [{nombre: 'e', animacion: {criatura: {id: 'prueba:criatura'}, hastaTick: 40, eventos: [{tick: 4, tipo: 'golpe'}]}}]}};
    if (ruta.startsWith('/api/animacion/criatura?')) return ruta.includes('prueba') ? {estado: 200, cuerpo: paq} : {estado: 404, cuerpo: {error: 'criatura inexistente'}};
    return {estado: 404};
  };
  return {peticion, llamadas};
}
const IMAGEN = async () => ({ancho: 16, alto: 16, rgba: Uint8Array.from({length: 16 * 16 * 4}, (_, i) => (i % 4 === 3 ? 255 : 120))});

test('opcionesCriaturas: agrupa por addon, ordena y marca sinGeometria', () => {
  const o = opcionesCriaturas(LISTA);
  assert.deepEqual(o.map((g) => g.grupo), ['alfa', 'zeta']);
  assert.deepEqual(o[1].opciones.map((x) => [x.id, x.sinGeometria]), [['zeta:a', false], ['zeta:b', true]]);
  assert.deepEqual(opcionesCriaturas(undefined), []);
});

test('cargarLista con 404: lista vacía con aviso, sin lanzar', async () => {
  const {peticion} = peticionDe(paquete(), {lista: null});
  const c = crearControlAnimaciones({peticion});
  await c.cargarLista();
  assert.deepEqual(c.lista().grupos, []);
  assert.ok(c.avisosVisibles().some((a) => /lista de criaturas/.test(a)), c.avisosVisibles().join('|'));
  const r = crearControlAnimaciones({peticion: async () => { throw new Error('red caída'); }});
  await r.cargarLista();
  assert.ok(r.avisosVisibles().some((a) => /red caída/.test(a)));
});

test('latencia de propiedades: el deslizador cambia el resultado de ejecutar()', async () => {
  const {peticion} = peticionDe(paquete());
  const c = crearControlAnimaciones({peticion});
  await c.cargarLista();
  assert.ok(await c.cargarCriatura('prueba:criatura', 'prueba'));
  c.disparar({tick: 0, tipo: 'sonido', id: 's'});
  c.disparar({tick: 0, tipo: 'propiedad', clave: 'x:go', valor: 1});
  const desfase = () => c.ejecutar().resumen.desfases[0].desfase_s;
  casi(desfase(), 0.1, 1 / 60 + 1e-6);
  assert.equal(c.fijarSupuesto('latencia_propiedades_ms', 300), true);
  casi(desfase(), 0.3, 1 / 60 + 1e-6);
  const s = c.supuestos().find((x) => x.clave === 'latencia_propiedades_ms');
  assert.equal(s.valor, 300);
  assert.equal(s.cambiado, true);
  assert.equal(s.max, 500);
});

test('fps 0 se rechaza con aviso visible y deja 60', async () => {
  const {peticion} = peticionDe(paquete());
  const c = crearControlAnimaciones({peticion});
  await c.cargarCriatura('prueba:criatura', 'prueba');
  assert.equal(c.fijarSupuesto('fps', 0), false);
  assert.equal(c.supuestos().find((x) => x.clave === 'fps').valor, 60);
  assert.ok(c.avisosVisibles().some((a) => /fps/.test(a)));
  assert.equal(c.ejecutar().fps, 60);
  assert.equal(c.fijarSupuesto('fps', 30), true);
  assert.equal(c.ejecutar().fps, 30);
  assert.equal(c.fijarSupuesto('fps', 60), true);
  assert.equal(c.supuestos().find((x) => x.clave === 'fps').cambiado, false);
});

test('disparar un golpe lo pone en marcasTiempo; un evento inválido no entra y avisa', async () => {
  const {peticion} = peticionDe(paquete());
  const c = crearControlAnimaciones({peticion});
  await c.cargarCriatura('prueba:criatura', 'prueba');
  assert.equal(c.disparar({tipo: 'golpe', tick: 10}), true);
  const m = c.marcasTiempo().find((x) => x.tipo === 'golpe');
  assert.ok(m);
  casi(m.t_s, 0.5, 1e-9);
  assert.equal(c.disparar({tipo: 'inventado', tick: 3}), false);
  assert.ok(c.avisosVisibles().some((a) => /tipo/.test(a)));
  c.disparar({tipo: 'sonido', tick: 4, id: 's'});
  const so = c.marcasTiempo().find((x) => x.tipo === 'sonido');
  casi(so.t_s, 0.2, 1 / 60 + 1e-6);
  assert.equal(so.id, 's');
  assert.match(c.urlSonido('s'), /^\/api\/animacion\/sonido\?id=prueba%3Acriatura&sonido=s&n=0/);
});

test('estadoEn es determinista y la pose cambia con el tiempo', async () => {
  const {peticion} = peticionDe(paquete());
  const c = crearControlAnimaciones({peticion});
  await c.cargarCriatura('prueba:criatura', 'prueba');
  c.fijarPropiedad('x:go', 1);
  const a = c.estadoEn(0.5);
  const b = c.estadoEn(0.5);
  assert.deepEqual(a, b);
  assert.notDeepEqual(c.estadoEn(1.5).pose.huesos.cuerpo, a.pose.huesos.cuerpo);
  const c2 = crearControlAnimaciones({peticion});
  await c2.cargarCriatura('prueba:criatura', 'prueba');
  c2.fijarPropiedad('x:go', 1);
  assert.deepEqual(c2.estadoEn(0.5), a);
});

test('escenario aplicado y animación extra elegida', async () => {
  const {peticion} = peticionDe(paquete());
  const c = crearControlAnimaciones({peticion});
  await c.cargarLista();
  await c.cargarCriatura('prueba:criatura', 'prueba');
  c.aplicarEscenario(c.escenarios()[0]);
  assert.equal(c.duracion_s(), 2);
  assert.ok(c.marcasTiempo().some((x) => x.tipo === 'golpe'));
  assert.deepEqual(c.animacionesDisponibles().map((x) => [x.nombre, x.tipo]), [['g', 'animación']]);
  c.elegirAnimacion('g');
  assert.ok(c.ejecutar().clientes[0].pistas.some((p) => p.id === 'animation.g'));
});

test('dibujar: con la textura cargada el lienzo no queda vacío', async () => {
  const {peticion} = peticionDe(paquete());
  let cambios = 0;
  const c = crearControlAnimaciones({peticion, leerImagen: IMAGEN, alCambiar: () => { cambios += 1; }});
  await c.cargarCriatura('prueba:criatura', 'prueba');
  const primero = c.dibujar(0);
  assert.equal(primero.ancho, 256);
  await c.cargarTextura('prueba:criatura', 'textures/prueba');
  const img = c.dibujar(0);
  assert.equal(img.pendientes, 0);
  let opacos = 0;
  for (let i = 3; i < img.rgba.length; i += 4) if (img.rgba[i] > 0) opacos += 1;
  assert.ok(opacos > 200, `píxeles dibujados: ${opacos}`);
  assert.ok(cambios >= 1);
});

test('golpeDelAddon: lee la duración fija de v.attack_time', () => {
  assert.deepEqual(golpeDelAddon({duracionesFijas: [{valor: 0.35, forma: 'division', query: 'v.attack_time'}]}), {segundos: 0.35, forma: 'division'});
  assert.equal(golpeDelAddon({duracionesFijas: [{valor: 2, forma: 'resta', query: 'q.anim_time'}]}), undefined);
  assert.equal(golpeDelAddon({duracionesFijas: []}), undefined);
  assert.equal(golpeDelAddon(undefined), undefined);
});

// ---- Plan 3, Task 13: marcas del script, pista de cámara y un solo POST por escenario ----
const {eventosDeEscenario} = await imp('tools/simulador/web/animaciones_modelo.js');
const {marcasAEventos} = await imp('tools/simulador/animacion/marcas_a_eventos.js');

const RESULTADO = {
  ticks: 40,
  jugadores: [{id: 'j1', nombre: 'Ana', entra_tick: 0, dimension: 'minecraft:overworld'}],
  entidadObservada: 'e1',
  marcas: [
    {tick: 2, orden: 0, tipo: 'propiedad_override', jugador: 'j1', entidad: 'e1', clave: 'x:go', valor: 1},
    {tick: 4, orden: 1, tipo: 'camara', jugador: 'j1', accion: 'set', preset: 'prueba:cerca', ease_ticks: 10},
    {tick: 20, orden: 2, tipo: 'camara', jugador: 'j1', accion: 'clear', ease_ticks: 0},
    {tick: 24, orden: 3, tipo: 'camara', jugador: 'j1', accion: 'fade'},
    {tick: 6, orden: 4, tipo: 'sonido', jugador: 'j1', id: 's'},
    {tick: 8, orden: 5, tipo: 'propiedad', entidad: 'otra', clave: 'x:go', valor: 3},
    {tick: 9, orden: 6, tipo: 'particula', dimension: 'minecraft:overworld', id: 'p', ubicacion: [0, 0, 0]},
  ],
  avisos: [], errores: [], recortado: false, supuestos: [],
};
const ESCENARIO = {nombre: 'sc', conScript: true, origen: 'pack:0', script: {observa: ['j1'], ticks: 40}, animacion: {criatura: {id: 'prueba:criatura'}, eventos: [{tick: 2, tipo: 'golpe'}]}};

function peticionScript({resultado = RESULTADO, estado = 200} = {}) {
  const base = peticionDe(paquete());
  const posts = [];
  const peticion = async (ruta, opciones) => {
    if (ruta.startsWith('/api/animacion/script')) { posts.push({ruta, opciones}); return {estado, cuerpo: estado === 200 ? resultado : {error: 'no se pudo'}}; }
    if (ruta.startsWith('/api/animacion/escenarios')) return {estado: 200, cuerpo: {escenarios: [ESCENARIO], origenes: [{id: 'pack:0', nombre: 'bp'}]}};
    return base.peticion(ruta);
  };
  return {peticion, posts};
}
async function control(opts) {
  const {peticion, posts} = peticionScript(opts);
  const c = crearControlAnimaciones({peticion, leerImagen: IMAGEN});
  await c.cargarLista();
  await c.cargarCriatura('prueba:criatura', 'P');
  return {c, posts};
}

test('eventosDeEscenario produce lo mismo que marcasAEventos y mezcla lo escrito a mano primero a igual tick', () => {
  const r = eventosDeEscenario(ESCENARIO, RESULTADO, {propiedadesIniciales: {'x:go': 0}});
  const directo = marcasAEventos(RESULTADO, {observa: ['j1'], propiedadesIniciales: {'x:go': 0}});
  assert.deepEqual(r.eventosScript, directo.eventos);
  assert.deepEqual(r.clientes, directo.clientes);
  assert.deepEqual(r.marcasAnotadas, directo.marcasAnotadas);
  const t2 = r.eventos.filter((e) => e.tick === 2);
  assert.deepEqual(t2.map((e) => e.origen), ['escenario', 'script']);
  assert.equal(t2[0].tipo, 'golpe');
  assert.deepEqual(eventosDeEscenario(ESCENARIO, undefined).eventos.map((e) => e.origen), ['escenario']);
});

test('aplicarEscenario con script hace un POST con el nombre y el id de origen; los supuestos no lo repiten', async () => {
  const {c, posts} = await control();
  await c.aplicarEscenario(ESCENARIO);
  assert.equal(posts.length, 1);
  assert.equal(posts[0].opciones.metodo, 'POST');
  assert.deepEqual(posts[0].opciones.cuerpo, {escenario: 'sc', origen: 'pack:0'});
  const a = c.ejecutar();
  assert.equal(c.opciones().hastaTick, 40, 'sin hastaTick vale script.ticks');
  const prop = (tr) => tr.clientes[0].eventos.find((e) => e.tipo === 'propiedad' && e.origen === 'script');
  const t100 = prop(a).t_s;
  assert.equal(c.fijarSupuesto('latencia_propiedades_ms', 400), true);
  const b = c.ejecutar();
  assert.ok(Math.abs(prop(b).t_s - t100 - 0.3) < 1e-9, `${prop(b).t_s} vs ${t100}`);
  c.fijarPropiedad('x:go', 0);
  c.ejecutar();
  c.fijarOpciones({vista: 'mano'});
  c.ejecutar();
  assert.equal(posts.length, 1, 'el script no se vuelve a ejecutar');
  assert.equal(c.opciones().vista, 'mano');
});

test('pista Cámara: planos set/clear/fade con su duración o ease_ticks', async () => {
  const {c} = await control();
  await c.aplicarEscenario(ESCENARIO);
  c.ejecutar();
  const p = c.pistaCamara();
  assert.deepEqual(p.map((x) => [x.plano, x.accion]), [['prueba:cerca', 'set'], ['clear', 'clear'], ['fade', 'fade']]);
  casi(p[0].duracion_s, 0.5, 1e-9);
  casi(p[0].hasta_s - p[0].desde_s, 0.5, 1e-9);
  assert.equal(p[0].ease_ticks, 10);
  casi(p[1].hasta_s - p[1].desde_s, 0, 1e-9);
  assert.equal(c.pistaCamara('no_existe').length, 3, 'un cliente desconocido cae en el primero');
});

test('lista de marcas: tick, tipo, destinatario y, si no se convirtió, el motivo', async () => {
  const {c} = await control();
  await c.aplicarEscenario(ESCENARIO);
  const m = c.marcasScript();
  assert.equal(m.length, RESULTADO.marcas.length);
  assert.deepEqual(m.map((x) => x.tick), [2, 4, 6, 8, 9, 20, 24], 'ordenadas por tick');
  const por = (tipo) => m.filter((x) => x.tipo === tipo);
  assert.equal(por('propiedad_override')[0].convertida, true);
  assert.equal(por('propiedad_override')[0].destinatario, 'j1');
  assert.equal(por('propiedad_override')[0].t_s, 0.1);
  assert.equal(por('camara')[0].texto, 'prueba:cerca (set)');
  const ajena = por('propiedad')[0];
  assert.equal(ajena.convertida, false);
  assert.match(ajena.motivo, /entidad no observada/);
  assert.match(por('particula')[0].motivo, /partículas/);
  const sin = crearControlAnimaciones({peticion: peticionDe(paquete()).peticion});
  assert.deepEqual(sin.marcasScript(), []);
});

test('errores del script: el POST fallido y los `errores` del resultado salen en los avisos, sin lanzar', async () => {
  const mal = await control({estado: 409});
  await mal.c.aplicarEscenario(ESCENARIO);
  assert.ok(mal.c.avisosVisibles().some((a) => /no se pudo ejecutar el script.*409.*no se pudo/.test(a)), mal.c.avisosVisibles().join('|'));
  assert.deepEqual(mal.c.marcasScript(), []);
  assert.ok(mal.c.ejecutar() !== undefined);
  const roto = await control({resultado: {...RESULTADO, marcas: [], errores: ['el BP no declara un módulo de tipo `script`']}});
  await roto.c.aplicarEscenario(ESCENARIO);
  assert.ok(roto.c.avisosVisibles().includes('script: el BP no declara un módulo de tipo `script`'));
  const sinOrigen = await control();
  await sinOrigen.c.aplicarEscenario({...ESCENARIO, origen: null});
  assert.equal(sinOrigen.posts.length, 0);
  assert.ok(sinOrigen.c.avisosVisibles().some((a) => /origen de scripts/.test(a)));
});

// ---- Fix wave Plan 3: la página enseña los avisos y supuestos del script ----
test('I1: avisos, recorte y supuestos del script, y la mezcla, son visibles en la página', async () => {
  const resultado = {...RESULTADO, avisos: ['API sin simular: world.getPlayers'], recortado: true, supuestos: ['reloj determinista: Date.now = base + tick*50']};
  const {c} = await control({resultado});
  await c.aplicarEscenario(ESCENARIO);
  c.ejecutar();
  const av = c.avisosVisibles();
  assert.ok(av.includes('API sin simular: world.getPlayers'), av.join('|'));
  assert.ok(av.some((a) => /recortad/i.test(a)), av.join('|'));
  const su = c.supuestosAplicados();
  assert.ok(su.includes('reloj determinista: Date.now = base + tick*50'), su.join('|'));
  assert.ok(su.some((s) => /mezcla de eventos/.test(s)), su.join('|'));
  // sin script no aparece la mezcla
  const sin = crearControlAnimaciones({peticion: peticionDe(paquete()).peticion});
  assert.ok(!sin.supuestosAplicados().some((s) => /mezcla de eventos/.test(s)));
});

// ---- Fix wave Plan 3: aviso de imagen vacía en la página ----
const TRANSPARENTE = async () => ({ancho: 16, alto: 16, rgba: new Uint8Array(16 * 16 * 4)});
test('imagen vacía: textura transparente avisa (tras cargarla), con textura opaca no, y no mientras cargan', async () => {
  const vacia = /^imagen vacía/;
  const t = crearControlAnimaciones({peticion: peticionDe(paquete()).peticion, leerImagen: TRANSPARENTE});
  await t.cargarCriatura('prueba:criatura', 'prueba');
  const primero = t.dibujar(0);
  assert.ok(primero.pendientes > 0);
  assert.ok(!t.avisosVisibles().some((a) => vacia.test(a)), 'con texturas pendientes no se juzga');
  await t.cargarTextura('prueba:criatura', 'textures/prueba');
  const img = t.dibujar(0);
  assert.equal(img.pendientes, 0);
  const av = t.avisosVisibles();
  assert.ok(av.some((a) => vacia.test(a)), av.join('|'));
  assert.ok(av.some((a) => /^textura textures\/prueba: 100 % transparente/.test(a)), av.join('|'));
  const o = crearControlAnimaciones({peticion: peticionDe(paquete()).peticion, leerImagen: IMAGEN});
  await o.cargarCriatura('prueba:criatura', 'prueba');
  o.dibujar(0);
  await o.cargarTextura('prueba:criatura', 'textures/prueba');
  o.dibujar(0);
  assert.ok(!o.avisosVisibles().some((a) => vacia.test(a) || /100 % transparente/.test(a)), o.avisosVisibles().join('|'));
});
