// Reproductor P2, Task 14: modelo de la pestaña "Animaciones" (sin DOM, `peticion` y `leerImagen` inyectadas).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {createHash} from 'node:crypto';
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
  assert.equal(por('particula')[0].convertida, true, 'la página convierte spawnParticle en evento (particulas: true)');
  assert.equal(por('particula')[0].motivo, undefined);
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

// ---- calidad 'juego' en la página ----
const hash = (img) => createHash('sha256').update(img.rgba).digest('hex');
const cielo = (img) => [...img.rgba.slice(0, 4)].join(',');
async function controlJuego(leerImagen, escenario) {
  const avisos = [];
  const c = crearControlAnimaciones({peticion: peticionDe(paquete()).peticion, leerImagen, avisos: {aviso: (t) => avisos.push(t)}});
  await c.cargarCriatura('prueba:criatura', 'prueba');
  if (escenario) await c.aplicarEscenario(escenario);
  await c.cargarTextura('prueba:criatura', 'textures/prueba');
  return c;
}
const sinVanilla = (urls) => async (url) => {
  if (url.startsWith('/vanilla/')) { urls.push(url); throw new Error('textura no disponible (404)'); }
  return IMAGEN();
};
const asentar = () => new Promise((r) => setTimeout(r, 5));

test('calidad: basica es idéntica a no pasar calidad, juego pinta cielo y la luz cambia el cielo', async () => {
  const urls = [];
  const c = await controlJuego(sinVanilla(urls));
  assert.equal(hash(c.dibujar(0, {calidad: 'basica'})), hash(c.dibujar(0)));
  const j = c.dibujar(0, {calidad: 'juego'});
  await asentar();
  const dia = c.dibujar(0, {calidad: 'juego'});
  assert.notEqual(hash(dia), hash(c.dibujar(0)));
  assert.notEqual(cielo(dia), cielo(c.dibujar(0)), 'la esquina superior es cielo, no el fondo transparente');
  assert.notEqual(cielo(c.dibujar(0, {calidad: 'juego', luz: 'noche'})), cielo(dia));
  assert.ok(j.pendientes > 0);
});

test('calidad: desconocida avisa con el mensaje de errorCalidad y dibuja básica', async () => {
  const errores = [];
  const c = crearControlAnimaciones({peticion: peticionDe(paquete()).peticion, leerImagen: IMAGEN, avisos: {error: (t) => errores.push(t)}});
  await c.cargarCriatura('prueba:criatura', 'prueba');
  assert.equal(hash(c.dibujar(0, {calidad: 'mala'})), hash(c.dibujar(0)));
  assert.ok(errores.some((e) => e.includes("se esperaba 'basica' o 'juego'")), errores.join('|'));
});

test('calidad juego: un 404 de textura vanilla se pide una sola vez y avisa del suelo plano', async () => {
  const urls = [];
  const c = await controlJuego(sinVanilla(urls));
  c.dibujar(0, {calidad: 'juego'});
  await asentar();
  for (let i = 0; i < 10; i++) c.dibujar(i / 10, {calidad: 'juego'});
  assert.deepEqual(urls.sort(), ['/vanilla/textures/blocks/grass_top', '/vanilla/textures/misc/enchanted_item_glint']);
  assert.ok(c.avisosVisibles().some((a) => /suelo de color plano/.test(a)), c.avisosVisibles().join('|'));
  assert.ok(c.supuestosAplicados().some((s) => /sin calibrar/.test(s)));
});

test('calidad: al volver a basica no queda ningún aviso ni supuesto de juego', async () => {
  const c = await controlJuego(sinVanilla([]));
  c.dibujar(0, {calidad: 'juego'});
  await asentar();
  c.dibujar(0, {calidad: 'juego'});
  assert.ok(c.avisosVisibles().some((a) => /suelo de color plano/.test(a)));
  c.dibujar(0, {calidad: 'basica'});
  assert.ok(!c.avisosVisibles().some((a) => /suelo|juego/.test(a)), c.avisosVisibles().join('|'));
  assert.ok(!c.supuestosAplicados().some((s) => /perfil juego/.test(s)));
});

test('calidad: luz y fondo del escenario se usan, y luz del selector manda', async () => {
  const esc = {nombre: 'e', animacion: {criatura: {id: 'prueba:criatura'}, hastaTick: 40, calidad: 'juego', luz: 'noche', fondo: [9, 8, 7, 255]}};
  const c = await controlJuego(sinVanilla([]), esc);
  assert.equal(c.opciones().calidad, 'juego');
  const a = c.dibujar(0, {calidad: 'juego'});
  assert.equal(cielo(a), '9,8,7,255');
  const b = c.dibujar(0, {calidad: 'juego', luz: 'dia'});
  assert.equal(cielo(b), '9,8,7,255');
  assert.notEqual(hash(a), hash(b), 'la luz del selector cambia el color de la entidad');
});

test('calidad juego: textura transparente con geometría válida sigue avisando imagen vacía; opaca no', async () => {
  const vacia = /^imagen vacía/;
  const t = await controlJuego(async (url) => (url.startsWith('/vanilla/') ? IMAGEN() : TRANSPARENTE()));
  t.dibujar(0, {calidad: 'juego'});
  await asentar();
  t.dibujar(0, {calidad: 'juego'});
  const av = t.avisosVisibles();
  assert.ok(av.some((a) => vacia.test(a)), av.join('|'));
  assert.ok(av.some((a) => /100 % transparente/.test(a)), av.join('|'));
  const o = await controlJuego(async () => IMAGEN());
  o.dibujar(0, {calidad: 'juego'});
  await asentar();
  o.dibujar(0, {calidad: 'juego'});
  assert.ok(!o.avisosVisibles().some((a) => vacia.test(a)), o.avisosVisibles().join('|'));
});

test('calidad juego: avisos de luz y fondo inválidos desaparecen al corregir o volver a basica', async () => {
  const esc = {nombre: 'e', animacion: {criatura: {id: 'prueba:criatura'}, hastaTick: 40, fondo: 'raro'}};
  const c = await controlJuego(sinVanilla([]), esc);
  const hay = (re) => c.avisosVisibles().some((a) => re.test(a));
  c.dibujar(0, {calidad: 'juego', luz: 'rara'});
  assert.ok(hay(/^luz:/) && hay(/^fondo:/));
  c.dibujar(0, {calidad: 'juego', luz: 'noche'});
  assert.ok(!hay(/^luz:/) && hay(/^fondo:/), 'la luz corregida ya no avisa');
  c.dibujar(0, {calidad: 'basica'});
  assert.ok(!hay(/^luz:/) && !hay(/^fondo:/), 'en basica no queda ninguno');
});

test('calidad juego: cambiar de escenario o de criatura limpia los supuestos del perfil', async () => {
  const c = await controlJuego(sinVanilla([]));
  c.dibujar(0, {calidad: 'juego'});
  await asentar();
  c.dibujar(0, {calidad: 'juego'});
  assert.ok(c.supuestosAplicados().some((s) => /perfil juego/.test(s)));
  c.limpiarDiagnosticos();
  assert.ok(!c.supuestosAplicados().some((s) => /perfil juego/.test(s)));
  c.dibujar(0, {calidad: 'juego'});
  assert.ok(c.supuestosAplicados().some((s) => /perfil juego/.test(s)));
  c.limpiarEscenario();
  c.limpiarDiagnosticos();
  assert.ok(!c.supuestosAplicados().some((s) => /perfil juego/.test(s)));
});

test('calidad juego: la pasada extra de entidad vacía corre una vez por fotograma, no por cuadro', async () => {
  const c = await controlJuego(async (url) => (url.startsWith('/vanilla/') ? IMAGEN() : TRANSPARENTE()));
  c.dibujar(0, {calidad: 'juego'});
  await asentar();
  c.dibujar(0, {calidad: 'juego'});
  const base = c.pasadasEntidad();
  for (let i = 0; i < 5; i++) c.dibujar(0, {calidad: 'juego'});
  c.dibujar(0.001, {calidad: 'juego'}); // mismo fotograma
  assert.equal(c.pasadasEntidad() - base, 0, 'el mismo fotograma ya se juzgó');
  c.dibujar(0.5, {calidad: 'juego'});
  assert.equal(c.pasadasEntidad() - base, 1, 'otro fotograma, otra pasada');
  c.dibujar(0.5, {calidad: 'juego'});
  assert.equal(c.pasadasEntidad() - base, 1);
  const o = await controlJuego(async () => IMAGEN());
  o.dibujar(0, {calidad: 'juego'});
  await asentar();
  o.dibujar(0, {calidad: 'juego'});
  const n = o.pasadasEntidad();
  o.dibujar(0.5, {calidad: 'juego'});
  assert.equal(o.pasadasEntidad(), n, 'con una imagen con entidad no se juzga más');
});

test('exportarVideo: envía escenario, origen, calidad y luz; traduce 409, 503 y 422; descarta lo tardío', async () => {
  const esc = {nombre: 'e', origen: 'pack:0', animacion: {criatura: {id: 'prueba:criatura'}}};
  const pedidos = [];
  let respuesta = {estado: 200, cuerpo: {archivo: 'v.mp4', escenario: 'e', calidad: 'juego', luz: 'noche', duracion_s: 2, tam: 256}};
  let espera;
  const peticion = async (ruta, op) => {
    if (ruta.endsWith('/video')) {
      pedidos.push({ruta, op});
      if (espera) await espera;
      return respuesta;
    }
    return {estado: 404, cuerpo: {}};
  };
  const c = crearControlAnimaciones({peticion});
  assert.deepEqual(await c.exportarVideo({}), {error: 'No hay escenario seleccionado'});
  assert.equal(pedidos.length, 0);
  await c.aplicarEscenario(esc);
  assert.equal((await c.exportarVideo({calidad: 'juego', luz: 'noche'})).resultado.archivo, 'v.mp4');
  assert.deepEqual(pedidos[0].op, {metodo: 'POST', cuerpo: {escenario: 'e', origen: 'pack:0', calidad: 'juego', luz: 'noche'}});
  await c.exportarVideo({calidad: 'juego', luz: 'escenario'});
  assert.deepEqual(pedidos[1].op.cuerpo, {escenario: 'e', origen: 'pack:0', calidad: 'juego'}, "luz 'escenario' no se envía");
  await c.exportarVideo({calidad: 'basica', luz: 'noche'});
  assert.deepEqual(pedidos[2].op.cuerpo, {escenario: 'e', origen: 'pack:0', calidad: 'basica'}, 'con básica no se envía luz');
  respuesta = {estado: 409, cuerpo: {error: 'Ya hay otra ejecución en curso (script o vídeo)'}};
  assert.deepEqual(await c.exportarVideo({}), {error: 'Ya hay otra ejecución en curso'});
  respuesta = {estado: 503, cuerpo: {error: 'ffmpeg'}};
  assert.deepEqual(await c.exportarVideo({}), {error: 'Falta ffmpeg en el equipo'});
  respuesta = {estado: 422, cuerpo: {error: 'traza: falta la criatura'}};
  assert.deepEqual(await c.exportarVideo({}), {error: 'traza: falta la criatura'});
  const peticionFalla = crearControlAnimaciones({peticion: async (ruta) => { if (ruta.endsWith('/video')) throw new Error('sin red'); return {estado: 404, cuerpo: {}}; }});
  await peticionFalla.aplicarEscenario(esc);
  assert.deepEqual(await peticionFalla.exportarVideo({}), {error: 'sin red'});
  // respuesta tardía tras cambiar de escenario
  respuesta = {estado: 200, cuerpo: {archivo: 'tarde.mp4'}};
  let soltar;
  espera = new Promise((res) => { soltar = res; });
  const tardia = c.exportarVideo({});
  await c.aplicarEscenario({...esc, nombre: 'otro'});
  soltar();
  assert.deepEqual(await tardia, {descartado: true});
});
