// Perfilado T5: sondeo del progreso y cancelación de la exportación en el modelo (peticion y temporizador inyectados).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const {crearControlAnimaciones, INTERVALO_SONDEO_MS, textoProgresoVideo} = await import(pathToFileURL(path.resolve('tools/simulador/web/animaciones_modelo.js')).href);

const ESC = {nombre: 'e', animacion: {criatura: {id: 'prueba:criatura'}}};
function montar({progreso} = {}) {
  const pedidos = [];
  let soltarPost;
  const post = new Promise((res) => { soltarPost = res; });
  let n = 0;
  const peticion = async (ruta, op) => {
    pedidos.push({ruta, op});
    if (ruta.endsWith('/video/progreso')) return progreso ? progreso(++n) : {estado: 200, cuerpo: {activo: true, fase: 'codificacion', hechos: ++n, total: 10}};
    if (ruta.endsWith('/video/cancelar')) return {estado: 200, cuerpo: {cancelado: true}};
    if (ruta.endsWith('/video')) return post;
    return {estado: 404, cuerpo: {}};
  };
  let activos = 0;
  const llamadas = [];
  let tick;
  const temporizador = {cada(fn, ms) { llamadas.push(ms); activos++; tick = fn; return () => { activos--; }; }};
  return {pedidos, soltarPost, temporizador, activos: () => activos, llamadas, tick: () => tick(), peticion};
}
const vacia = () => new Promise((r) => setImmediate(r));

test('sondea durante el POST con el intervalo fijo, informa y se para al volver el POST', async () => {
  const m = montar();
  const c = crearControlAnimaciones({peticion: m.peticion, temporizador: m.temporizador});
  await c.aplicarEscenario(ESC);
  const vistos = [];
  const p = c.exportarVideo({alProgreso: (x) => vistos.push(x)});
  await vacia();
  assert.deepEqual(m.llamadas, [INTERVALO_SONDEO_MS]);
  assert.equal(m.activos(), 1);
  await m.tick(); await m.tick();
  assert.deepEqual(vistos.map((v) => v.hechos), [1, 2]);
  assert.equal(vistos[0].fase, 'codificacion');
  m.soltarPost({estado: 200, cuerpo: {archivo: 'v.mp4'}});
  assert.equal((await p).resultado.archivo, 'v.mp4');
  assert.equal(m.activos(), 0);
});

test('se para si la petición falla y si el escenario cambió', async () => {
  const f = montar();
  const c = crearControlAnimaciones({peticion: f.peticion, temporizador: f.temporizador});
  await c.aplicarEscenario(ESC);
  const p = c.exportarVideo({});
  await vacia();
  f.soltarPost({estado: 0, cuerpo: {error: 'sin red'}});
  assert.deepEqual(await p, {error: 'sin red'});
  assert.equal(f.activos(), 0);

  const d = montar();
  const c2 = crearControlAnimaciones({peticion: d.peticion, temporizador: d.temporizador});
  await c2.aplicarEscenario(ESC);
  const p2 = c2.exportarVideo({});
  await vacia();
  await c2.aplicarEscenario({...ESC, nombre: 'otro'});
  d.soltarPost({estado: 200, cuerpo: {archivo: 'tarde.mp4'}});
  assert.deepEqual(await p2, {descartado: true});
  assert.equal(d.activos(), 0);
});

test('un 410 da «Exportación cancelada» y cancelarExportacion hace POST con cuerpo {}', async () => {
  const m = montar();
  const c = crearControlAnimaciones({peticion: m.peticion, temporizador: m.temporizador});
  await c.aplicarEscenario(ESC);
  const p = c.exportarVideo({});
  await vacia();
  assert.deepEqual(await c.cancelarExportacion(), {cancelado: true});
  const pc = m.pedidos.find((x) => x.ruta.endsWith('/video/cancelar'));
  assert.deepEqual(pc.op, {metodo: 'POST', cuerpo: {}});
  m.soltarPost({estado: 410, cuerpo: {error: 'exportación cancelada'}});
  assert.deepEqual(await p, {error: 'Exportación cancelada'});
  assert.equal(m.activos(), 0);
});

test('un GET de progreso que falla no rompe la exportación', async () => {
  const m = montar({progreso: async () => { throw new Error('x'); }});
  const c = crearControlAnimaciones({peticion: m.peticion, temporizador: m.temporizador});
  await c.aplicarEscenario(ESC);
  const vistos = [];
  const p = c.exportarVideo({alProgreso: (x) => vistos.push(x)});
  await vacia();
  await m.tick();
  m.soltarPost({estado: 200, cuerpo: {archivo: 'v.mp4'}});
  assert.equal((await p).resultado.archivo, 'v.mp4');
  assert.deepEqual(vistos, []);
});

test('sin solapes: con el primer GET sin resolver, tres ticks dejan un solo GET', async () => {
  const m = montar({progreso: () => new Promise(() => {})});
  const c = crearControlAnimaciones({peticion: m.peticion, temporizador: m.temporizador});
  await c.aplicarEscenario(ESC);
  c.exportarVideo({});
  await vacia();
  m.tick(); m.tick(); m.tick();
  await vacia();
  assert.equal(m.pedidos.filter((x) => x.ruta.endsWith('/video/progreso')).length, 1);
});

test('textos de la barra: fase, avance y aviso solo en la simulación', () => {
  assert.match(textoProgresoVideo(null, 'e').aviso, /la cancelación se aplica al terminar la simulación/);
  assert.match(textoProgresoVideo({fase: 'simulacion', hechos: null, total: null}, 'e').aviso, /terminar la simulación/);
  const c = textoProgresoVideo({fase: 'codificacion', hechos: 3, total: 10}, 'e');
  assert.match(c.texto, /Codificando vídeo de e \(3\/10\)/);
  assert.equal(c.aviso, null);
});

test('un GET de progreso que resuelve tras volver el POST no llama a alProgreso', async () => {
  let soltarGet;
  const m = montar({progreso: () => new Promise((res) => { soltarGet = res; })});
  const c = crearControlAnimaciones({peticion: m.peticion, temporizador: m.temporizador});
  await c.aplicarEscenario(ESC);
  const vistos = [];
  const p = c.exportarVideo({alProgreso: (x) => vistos.push(x)});
  await vacia();
  m.tick();
  await vacia();
  m.soltarPost({estado: 200, cuerpo: {archivo: 'v.mp4'}});
  await p;
  soltarGet({estado: 200, cuerpo: {activo: true, fase: 'codificacion', hechos: 9, total: 10}});
  await vacia();
  assert.deepEqual(vistos, []);
});
