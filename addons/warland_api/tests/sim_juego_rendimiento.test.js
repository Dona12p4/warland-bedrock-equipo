// Calidad juego, Task 12: rendimiento del perfil `juego` completo (cielo, suelo, niebla, mancha, luz) a 1024 px.
// Sin ffmpeg ni material de Mojang: usa la malla sintética de `medir_rendimiento.mjs`; con cliente vanilla el suelo lleva `grass_top`.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const imp = (r) => import(pathToFileURL(path.resolve(r)).href);
const {medirRendimiento} = await imp('tools/simulador/animacion/medir_rendimiento.mjs');
const {PERFIL_JUEGO} = await imp('tools/simulador/dibujo/perfil_juego.js');

test('perfil juego completo a TAM_JUEGO: memoria por debajo de 600 MB y proyección coherente (30 fotogramas)', {timeout: 300_000}, () => {
  const tam = PERFIL_JUEGO.TAM_JUEGO;
  const r = medirRendimiento({tam, fps: 30, fotogramas: 30, perfil: 'juego'});
  assert.equal(r.perfil, 'juego');
  assert.equal(r.tam, tam);
  assert.equal(r.fotogramas, 30);
  assert.ok(r.ms_por_fotograma > 0 && Number.isFinite(r.ms_por_fotograma), JSON.stringify(r));
  assert.ok(r.rss_max_mb > 0 && r.rss_max_mb < 600, `RSS ${r.rss_max_mb} MB`);
  // proyección a 300 fotogramas (10 s a 30 fps) = ms por fotograma x 300 (con el redondeo de ambos campos)
  const esperado = (r.ms_por_fotograma * 300) / 1000;
  assert.ok(Math.abs(r.proyeccion_clip_s - esperado) <= 0.1 + esperado * 0.01, `${r.proyeccion_clip_s} s contra ${esperado} s`);
  // El tiempo es una medida, no una regresión: con la máquina cargada el reloj no dice nada del código. Solo se afirma con WARLAND_MEDIR=1.
  if (process.env.WARLAND_MEDIR === '1') assert.ok(r.proyeccion_clip_s <= 180, `proyección ${r.proyeccion_clip_s} s: el §12.8 manda bajar TAM_JUEGO a 768`);
  else console.warn(`AVISO: sin comprobar el tiempo (${r.proyeccion_clip_s} s proyectados para 10 s); se afirma solo con WARLAND_MEDIR=1`);
});

test('medir_rendimiento: --fotogramas Infinity o NaN se rechaza (no bucle infinito)', async () => {
  const {spawnSync} = await import('node:child_process');
  for (const v of ['Infinity', 'NaN', '-1']) {
    const r = spawnSync(process.execPath, [path.resolve('tools/simulador/animacion/medir_rendimiento.mjs'), '--fotogramas', v], {encoding: 'utf8', timeout: 20000});
    assert.equal(r.status, 1, `--fotogramas ${v}: ${r.status} ${r.stderr}`);
  }
});
