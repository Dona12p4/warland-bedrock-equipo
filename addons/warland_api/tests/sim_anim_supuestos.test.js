// Motor de animación, Task 2: supuestos por defecto, combinación validada y descripción para el panel.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const {SUPUESTOS_POR_DEFECTO, combinarSupuestos, describirSupuestos} =
  await import(pathToFileURL(path.resolve('tools/simulador/animacion/supuestos.js')).href);
const {crearInforme} = await import(pathToFileURL(path.resolve('tools/simulador/revisor/informe.js')).href);
const {paqueteMinimo, clipGirar} = await import(pathToFileURL(path.resolve('tests/helpers/paquetes_animacion.mjs')).href);

test('valores por defecto fijados', () => {
  assert.equal(SUPUESTOS_POR_DEFECTO.golpe_ticks, 6);
  assert.equal(SUPUESTOS_POR_DEFECTO.latencia_propiedades_ms, 100);
  assert.equal(SUPUESTOS_POR_DEFECTO.fps, 60);
  assert.ok(Object.isFrozen(SUPUESTOS_POR_DEFECTO));
});

test('sin cambios: copia igual pero distinta', () => {
  const inf = crearInforme();
  const s = combinarSupuestos(undefined, inf);
  assert.deepEqual(s, SUPUESTOS_POR_DEFECTO);
  assert.notEqual(s, SUPUESTOS_POR_DEFECTO);
  assert.notEqual(s.camara_rotacion, SUPUESTOS_POR_DEFECTO.camara_rotacion);
  assert.equal(inf.resultado().avisos.length, 0);
});

test('cambios válidos se aplican', () => {
  const s = combinarSupuestos({fps: 30, golpe_ticks: 4}, crearInforme());
  assert.equal(s.fps, 30);
  assert.equal(s.golpe_ticks, 4);
});

test('fuera de rango o de tipo: defecto y aviso', () => {
  for (const [c, clave] of [[{fps: 0}, 'fps'], [{fps: 1000}, 'fps'], [{fps: 30.5}, 'fps'],
    [{latencia_propiedades_ms: 'x'}, 'latencia_propiedades_ms'], [{blend: 'cubico'}, 'blend'],
    [{umbral_alfa: 2}, 'umbral_alfa'], [{camara_rotacion: [1]}, 'camara_rotacion']]) {
    const inf = crearInforme();
    const s = combinarSupuestos(c, inf);
    assert.deepEqual(s, SUPUESTOS_POR_DEFECTO);
    assert.ok(inf.resultado().avisos.some((a) => a.includes(clave)), clave);
  }
});

test('clave desconocida: aviso', () => {
  const inf = crearInforme();
  combinarSupuestos({inventada: 1}, inf);
  assert.ok(inf.resultado().avisos.includes('supuesto desconocido: inventada'));
});

test('describirSupuestos marca solo lo cambiado', () => {
  const s = combinarSupuestos({fps: 30}, crearInforme());
  const d = describirSupuestos(s);
  assert.deepEqual(d.filter((e) => e.cambiado).map((e) => e.clave), ['fps']);
  for (const e of d) assert.ok(e.fuente && e.descripcion && e.etiqueta, e.clave);
  assert.equal(d.length, 13);
  assert.equal(d.find((e) => e.clave === 'golpe_ticks').etiqueta, 'Duración del golpe (ticks)');
  assert.match(d.find((e) => e.clave === 'golpe_ticks').fuente, /suposición de la investigación del cliente/);
  assert.equal(d.find((e) => e.clave === 'fps').min, 1);
});

test('helpers de paquetes', () => {
  const p = paqueteMinimo({id: 'x:y'});
  assert.equal(p.id, 'x:y');
  assert.deepEqual(p.avisos, []);
  const c = clipGirar('animation.t.girar', 2, 90);
  assert.equal(c.animation_length, 2);
});

test('claves heredadas o __proto__ son supuestos desconocidos, sin excepción', () => {
  const inf = crearInforme();
  const cambios = JSON.parse('{"__proto__": 1, "constructor": 2, "toString": 3, "hasOwnProperty": 4}');
  const s = combinarSupuestos(cambios, inf);
  const av = inf.resultado().avisos;
  for (const k of ['__proto__', 'constructor', 'toString', 'hasOwnProperty']) assert.ok(av.includes(`supuesto desconocido: ${k}`), k);
  assert.equal(s.fps, 60);
});

test('consultas: mapa de valores fijos validado', () => {
  const ok = combinarSupuestos({consultas: {is_enchanted: 1, es_si: true}}, crearInforme());
  assert.deepEqual(ok.consultas, {is_enchanted: 1, es_si: true});
  for (const malo of [[1], {'Mal-Nombre': 1}, {x: 'texto'}, {x: NaN}]) {
    const inf = crearInforme();
    assert.deepEqual(combinarSupuestos({consultas: malo}, inf).consultas, {});
    assert.equal(inf.resultado().avisos.length, 1);
  }
});

// ---- Fix wave Plan 3 (I5): camara_mano solo en la traza de la vista 'mano' (o si el escenario la cambia) ----
test('I5: traza.supuestos.camara_mano solo con vista mano o si el escenario la cambió', async () => {
  const {simular} = await import(pathToFileURL(path.resolve('tools/simulador/animacion/linea_tiempo.js')).href);
  const base = {paquete: paqueteMinimo(), eventos: [], hastaTick: 2};
  assert.ok(!('camara_mano' in simular({...base}).supuestos));
  assert.ok(!('camara_mano' in simular({...base, vista: 'primera'}).supuestos));
  assert.ok('camara_mano' in simular({...base, vista: 'mano'}).supuestos);
  assert.ok('camara_mano' in simular({...base, supuestos: {camara_mano: {campoDeVision: 60}}}).supuestos);
});
