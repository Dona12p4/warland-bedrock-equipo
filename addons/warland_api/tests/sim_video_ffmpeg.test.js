// Vídeo, Task 6: envoltura de ffmpeg y mezcla de audio (medios sintéticos en directorios temporales).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const imp = (p) => import(pathToFileURL(path.resolve(p)).href);
const {localizarFfmpeg, abrirCodificador, sondear, ErrorFfmpeg} = await imp('tools/simulador/animacion/ffmpeg.mjs');
const {eventosSonidoDe, construirFiltroAudio, medirSilencioInicial} = await imp('tools/simulador/animacion/mezcla_audio.mjs');
const {avisoSonidoSinArchivo} = await imp('tools/simulador/animacion/linea_tiempo.js');
const {ajustesSonido} = await imp('tools/simulador/animacion/paquete.mjs');
const {abrirFuentes} = await imp('tools/simulador/animacion/fuentes_criaturas.mjs');
const {crearPack, packCriatura} = await imp('tests/helpers/packs_prueba.mjs');
const {omitirSinFfmpeg, crearOggPitido, binariosPrueba, infoFfmpeg} = await imp('tests/helpers/medios_prueba.mjs');

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'video-ffmpeg-'));
const omitir = omitirSinFfmpeg();
const opcionesFfmpeg = {skip: omitir || false};
const info = () => binariosPrueba();
const fotograma = (n, v) => new Uint8Array(n * n * 4).fill(v);

test('localizarFfmpeg: sin PATH o con WARLAND_FFMPEG inexistente no está disponible y el motivo nombra ffmpeg', () => {
  const a = localizarFfmpeg({env: {PATH: ''}});
  assert.equal(a.disponible, false);
  assert.match(a.motivo, /ffmpeg/);
  const b = localizarFfmpeg({env: {PATH: '', WARLAND_FFMPEG: '/no/existe'}});
  assert.equal(b.disponible, false);
  assert.match(b.motivo, /ffmpeg/);
  assert.ok(!b.motivo.includes('/no/existe'), 'sin rutas en el motivo');
});

test('abrirCodificador: 5 fotogramas sin sonidos dan un MP4 de 16x16 con pista de audio silenciosa', opcionesFfmpeg, async () => {
  const dir = tmp();
  const salida = path.join(dir, 'a.mp4');
  const fps = 10;
  const cod = abrirCodificador({
    ffmpeg: info().ffmpeg, ancho: 16, alto: 16, fps, entradasAudio: [], duracion_s: 5 / fps, salida,
    filtro: construirFiltroAudio([], {duracion_s: 5 / fps, primeraEntrada: 1}),
  });
  for (let i = 0; i < 5; i++) await cod.escribir(fotograma(16, i * 40));
  const r = await cod.cerrar();
  assert.equal(r.codigo, 0);
  const s = await sondear(salida);
  assert.equal(s.fps, fps);
  assert.equal(s.ancho, 16);
  assert.equal(s.alto, 16);
  assert.equal(s.fotogramas, 5);
  assert.ok(Math.abs(s.duracion_s - 5 / fps) <= 1 / fps, `duración ${s.duracion_s}`);
  assert.equal(s.tieneAudio, true);
  assert.equal(s.audio.canales, 2);
  assert.equal(s.audio.tasa, 48000);
});

test('abrirCodificador: la contrapresión mantiene acotada la memoria (200 fotogramas de 256x256)', opcionesFfmpeg, async () => {
  const dir = tmp();
  const salida = path.join(dir, 'b.mp4');
  const base = process.memoryUsage().rss;
  let maximo = base;
  const cod = abrirCodificador({
    ffmpeg: info().ffmpeg, ancho: 256, alto: 256, fps: 30, entradasAudio: [], duracion_s: 200 / 30, salida,
    filtro: construirFiltroAudio([], {duracion_s: 200 / 30, primeraEntrada: 1}),
  });
  for (let i = 0; i < 200; i++) {
    await cod.escribir(fotograma(256, i % 256));
    if (i % 20 === 0) maximo = Math.max(maximo, process.memoryUsage().rss);
  }
  await cod.cerrar();
  maximo = Math.max(maximo, process.memoryUsage().rss);
  assert.ok(maximo - base < 150 * 1024 * 1024, `RSS +${Math.round((maximo - base) / 1048576)} MB`);
  assert.equal((await sondear(salida)).fotogramas, 200);
});

test('abrirCodificador: un ffmpeg que muere rechaza con ErrorFfmpeg, sin EPIPE suelto y sin dejar el archivo', opcionesFfmpeg, async () => {
  const dir = tmp();
  const salida = path.join(dir, 'c.mp4');
  const cod = abrirCodificador({
    ffmpeg: info().ffmpeg, ancho: 256, alto: 256, fps: 30, entradasAudio: [], duracion_s: 1, salida,
    filtro: 'filtro_que_no_existe=1[a]',
  });
  await assert.rejects(async () => {
    for (let i = 0; i < 200; i++) await cod.escribir(fotograma(256, 1));
    await cod.cerrar();
  }, (e) => e instanceof ErrorFfmpeg && !e.message.includes(dir));
  await assert.rejects(() => cod.escribir(fotograma(256, 1)), ErrorFfmpeg);
  assert.equal(fs.existsSync(salida), false);
});

test('construirFiltroAudio: adelay y amix con números calculados y sin rutas; sin sonidos usa anullsrc', () => {
  const dos = [
    {t_s: 0.25, id: 'a/../../b', archivo: '/x/y.ogg', volumen: 0.5, tono: 1},
    {t_s: 1, id: 'b', archivo: 'sounds/b.ogg', volumen: 1, tono: 1.5},
  ];
  const f = construirFiltroAudio(dos, {duracion_s: 2, primeraEntrada: 1});
  assert.match(f, /adelay=250\|250/);
  assert.match(f, /adelay=1000\|1000/);
  assert.match(f, /amix=inputs=2:normalize=0/);
  assert.match(f, /\[1:a\]/);
  assert.match(f, /\[2:a\]/);
  assert.match(f, /volume=0\.5/);
  assert.match(f, /asetrate=72000/);
  for (const t of ['/x/y', 'sounds/', 'a/..']) assert.ok(!f.includes(t), t);
  const vacio = construirFiltroAudio([], {duracion_s: 2, primeraEntrada: 1});
  assert.match(vacio, /anullsrc/);
  assert.match(vacio, /\[a\]$/);
});

test('eventosSonidoDe: omite sin archivo y t_s negativo con aviso; dos sonidos del mismo t_s se conservan', () => {
  const dir = tmp();
  const f = abrirFuentes({registro: false, cliente: null, packs: [packCriatura(dir, {id: 'oso', addon: 'prueba'})]});
  const id = 'prueba.oso.golpe';
  const cliente = {nombre: 'c', eventos: [
    {t_s: 0.5, tipo: 'sonido', id, archivo: 'sounds/prueba/oso/golpe.ogg', duracion_s: 0.5},
    {t_s: 0.5, tipo: 'sonido', id, archivo: 'sounds/prueba/oso/golpe.ogg', duracion_s: 0.5},
    {t_s: 0.7, tipo: 'sonido', id: 'sin.definir'},
    {t_s: -0.1, tipo: 'sonido', id, archivo: 'sounds/prueba/oso/golpe.ogg'},
    {t_s: 1, tipo: 'golpe', id},
  ]};
  const avisos = [];
  const omitidos = [];
  const r = eventosSonidoDe(cliente, {fuentes: f, paquete: {}, avisos, omitidos});
  assert.equal(r.length, 2);
  assert.deepEqual(r.map((e) => [e.t_s, e.id, e.volumen, e.tono, e.silencio_inicial_ms]), [[0.5, id, 1, 1, 0], [0.5, id, 1, 1, 0]]);
  assert.ok(r[0].bytes.length > 0);
  assert.ok(avisos.includes(avisoSonidoSinArchivo('sin.definir')), avisos.join('\n'));
  assert.ok(avisos.some((a) => /antes de t = 0/.test(a)), avisos.join('\n'));
  assert.deepEqual(omitidos.map((o) => o.id), ['sin.definir', id]);
  assert.ok(omitidos.every((o) => typeof o.omitido === 'string'));
});

test('medirSilencioInicial: un .ogg con 0,2 s de silencio inicial da 200 ± 30 ms', opcionesFfmpeg, async () => {
  const dir = tmp();
  const ruta = crearOggPitido({dir, nombre: 'p', silencio_inicial_s: 0.2});
  const ms = await medirSilencioInicial(ruta, info());
  assert.ok(Math.abs(ms - 200) <= 30, `${ms} ms`);
  const sin = crearOggPitido({dir, nombre: 'q'});
  assert.ok((await medirSilencioInicial(sin, info())) <= 30);
});

test('ajustesSonido: volume 0,5 y pitch [0,8; 1,2] dan volumen 0,5, tono 1 y aviso de rango', () => {
  const dir = tmp();
  crearPack(dir, {
    'manifest.json': {format_version: 2, header: {name: 'Sonidos', uuid: 'aaaaaaaa-0000-4000-8000-000000000001', version: [1, 0, 0]}, modules: [{type: 'resources', uuid: 'aaaaaaaa-0000-4000-8000-000000000002', version: [1, 0, 0]}]},
    'sounds/sound_definitions.json': {format_version: '1.14.0', sound_definitions: {
      'prueba.ajustado': {sounds: [{name: 'sounds/prueba/x', volume: 0.5, pitch: [0.8, 1.2]}]},
      'prueba.llano': {sounds: ['sounds/prueba/x']},
    }},
  });
  const f = abrirFuentes({registro: false, cliente: null, packs: [dir]});
  const avisos = [];
  assert.deepEqual(ajustesSonido(f, 'prueba.ajustado', avisos), {volumen: 0.5, tono: 1});
  assert.ok(avisos.some((a) => /pitch/.test(a) && /rango/.test(a)), avisos.join('\n'));
  assert.deepEqual(ajustesSonido(f, 'prueba.llano', avisos), {volumen: 1, tono: 1});
  assert.deepEqual(ajustesSonido(f, 'no.existe', avisos), {volumen: 1, tono: 1});
});

test('mezcla real: dos sonidos retardados arrancan en su instante en la pista decodificada', opcionesFfmpeg, async () => {
  const {decodificarAudio} = await imp('tools/simulador/animacion/ffmpeg.mjs');
  const dir = tmp();
  const ogg = crearOggPitido({dir, nombre: 'p', duracion_s: 0.2});
  const sonidos = [{t_s: 0.5, volumen: 1, tono: 1}, {t_s: 1.2, volumen: 0.5, tono: 1}];
  const salida = path.join(dir, 'm.mp4');
  const fps = 10;
  const dur = 2;
  const cod = abrirCodificador({
    ffmpeg: info().ffmpeg, ancho: 16, alto: 16, fps, duracion_s: dur, salida,
    entradasAudio: sonidos.map(() => ({ruta: ogg})),
    filtro: construirFiltroAudio(sonidos, {duracion_s: dur, primeraEntrada: 1}),
  });
  for (let i = 0; i < dur * fps; i++) await cod.escribir(fotograma(16, 10));
  await cod.cerrar();
  const m = await decodificarAudio(salida, {canales: 1, tasa: 16000});
  const arranque = (desde) => { let i = Math.round(desde * 16000); while (i < m.length && Math.abs(m[i]) < 0.02) i++; return i / 16000; };
  const a = arranque(0.3);
  const b = arranque(1.0);
  assert.ok(Math.abs(a - 0.5) < 0.08, `primer arranque ${a}`);
  assert.ok(Math.abs(b - 1.2) < 0.08, `segundo arranque ${b}`);
  assert.ok(m.length / 16000 >= dur - 0.1, 'la pista cubre la duración');
});

test('abrirCodificador: si ffmpeg muere, el MP4 a medias se borra aunque nadie llame a cerrar() ni abortar()', async () => {
  const dir = tmp();
  const falso = path.join(dir, 'ffmpeg-falso.mjs');
  const marca = path.join(dir, 'escrito'); // el falso lo crea tras dejar el MP4 a medias: la prueba nunca pasa por vacía
  fs.writeFileSync(falso, `#!${process.execPath}\nimport fs from 'node:fs';\nfs.writeFileSync(process.argv[process.argv.length - 1], 'mp4 a medias');\nfs.writeFileSync(${JSON.stringify(marca)}, '1');\nprocess.exit(1);\n`, {mode: 0o755});
  const salida = path.join(dir, 'muerto.mp4');
  const cod = abrirCodificador({ffmpeg: falso, ancho: 16, alto: 16, fps: 10, entradasAudio: [], duracion_s: 1, salida, filtro: construirFiltroAudio([], {duracion_s: 1, primeraEntrada: 1})});
  // no se vuelve a llamar a escribir(), cerrar() ni abortar(): solo el cierre del proceso puede borrar el archivo
  // (condiciones, no pausas fijas: con la máquina cargada el arranque de Node tarda lo que tarde)
  const hasta = async (cond, que) => {
    const limite = Date.now() + 60_000;
    while (!cond()) {
      if (Date.now() > limite) assert.fail(`tiempo agotado esperando: ${que}`);
      await new Promise((r) => setTimeout(r, 20));
    }
  };
  await hasta(() => fs.existsSync(marca), 'que el ffmpeg falso deje el MP4 a medias');
  await hasta(() => !fs.existsSync(salida), 'que el MP4 parcial se borre al cerrarse el proceso');
  assert.equal(fs.existsSync(salida), false, 'el MP4 parcial debe haberse borrado');
  cod.abortar();
});

test('localizarFfmpeg: un fallo pasajero del sondeo se reintenta y un fallo no se guarda', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ffmpeg-flaky-'));
  try {
    const real = infoFfmpeg();
    if (!real.disponible) { console.warn('AVISO: prueba omitida, no hay ffmpeg real'); return; }
    fs.symlinkSync(real.ffprobe, path.join(dir, 'ffprobe'));
    const cuenta = path.join(dir, 'cuenta');
    const falso = path.join(dir, 'ffmpeg');
    // las dos primeras ejecuciones fallan (como bajo carga); después delega en el ffmpeg real
    fs.writeFileSync(falso, `#!/bin/sh\nn=$(cat '${cuenta}' 2>/dev/null || echo 0)\nn=$((n+1))\necho $n > '${cuenta}'\n[ $n -le 2 ] && exit 1\nexec '${real.ffmpeg}' "$@"\n`, {mode: 0o755});
    const r = localizarFfmpeg({env: {PATH: '', WARLAND_FFMPEG: falso}});
    assert.equal(r.disponible, true, JSON.stringify(r));
    // si falla siempre, el motivo dice qué falló
    fs.writeFileSync(falso, '#!/bin/sh\nexit 1\n', {mode: 0o755});
    const mal = localizarFfmpeg({env: {PATH: '', WARLAND_FFMPEG: falso}});
    assert.equal(mal.disponible, false);
    assert.match(mal.motivo, /no se pudo ejecutar \(estado 1\)/);
    assert.equal(mal.transitorio, true, 'un ffmpeg que existe pero no responde es transitorio, no ausente');
    assert.equal(localizarFfmpeg({env: {PATH: ''}}).transitorio, undefined, 'un ffmpeg ausente no es transitorio');
    assert.ok(r.codificadores.has('libx264') && r.codificadores.has('aac'), 'la lista de codificadores sale del sondeo con reintentos');
  } finally { fs.rmSync(dir, {recursive: true, force: true}); }
});
