// Vídeo MP4 de una animación: los fotogramas se dibujan de uno en uno y se escriben a `ffmpeg` por `stdin` (nunca se
// acumulan los RGBA); el audio sale de los eventos `sonido` del cliente observado. Nada se escribe fuera de `salida`
// (MP4, JSON compañero y, con `incluirPng`, los PNG de las capturas) y de un directorio de trabajo que se borra siempre.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {localizarFfmpegMemo, abrirCodificador, ErrorFfmpeg} from './ffmpeg.mjs';
import {eventosSonidoDe, construirFiltroAudio, medirSilencioInicial} from './mezcla_audio.mjs';
import {TICKS_POR_SEGUNDO} from './linea_tiempo.js';
import {texturaDeFuente, resolverCapturas} from './ejecutar.mjs';
import {errorCalidad, errorFondo, errorLuz} from './escenario_animacion.mjs';
import {crearInforme} from '../revisor/informe.js';
import {mallasDeFotograma, camaraDeFotograma, crearAnclas} from '../dibujo/escena.js';
import {crearSistemaParticulas} from '../dibujo/particulas.js';
import {posicionObservadaDe} from './marcas_a_eventos.js';
import {SUPUESTOS_POR_DEFECTO} from './supuestos.js';
import {rasterizar} from '../dibujo/rasterizador.js';
import {construirEscenaJuego, fondoDeJuego} from '../dibujo/escena_juego.js';
import {CALIBRADO, describirPerfil} from '../dibujo/perfil_juego.js';
import {cargarTexturasJuego} from '../render/texturas_juego.mjs';
import {pngDesdeRgba} from '../muestras/png.mjs';
import {sinRutas} from '../sin_rutas.mjs';

const limpio = (t) => sinRutas(t, {generico: true});
const unico = (lista) => [...new Set(lista)];
const seguro = (t) => String(t).replace(/[^A-Za-z0-9_-]/g, '_');
const MAX_SONIDOS = 200; // entradas `-i` de ffmpeg: más allá se omite con aviso
export const SUPUESTO_ALFA = 'fondo transparente: el vídeo MP4 no tiene alfa, se aplana sobre negro';

/** Aplana in situ un RGBA sobre negro (el MP4 no lleva alfa). */
function aplanarSobreNegro(rgba) {
  for (let i = 0; i < rgba.length; i += 4) {
    const a = rgba[i + 3];
    if (a === 255) continue;
    rgba[i] = Math.round((rgba[i] * a) / 255);
    rgba[i + 1] = Math.round((rgba[i + 1] * a) / 255);
    rgba[i + 2] = Math.round((rgba[i + 2] * a) / 255);
    rgba[i + 3] = 255;
  }
}

function validar({traza, fps, tam, bucles, presupuesto, salida}) {
  if (!traza || !Array.isArray(traza.clientes) || traza.clientes.length === 0) throw new ErrorFfmpeg('vídeo: la traza no tiene ningún cliente que dibujar');
  if (typeof salida !== 'string' || !salida) throw new ErrorFfmpeg('vídeo: falta la ruta de salida');
  if (!Number.isInteger(fps) || fps < 1 || fps > 120) throw new ErrorFfmpeg(`vídeo: fps debe ser un entero entre 1 y 120 (recibido ${fps})`);
  if (!Number.isInteger(tam) || tam < 16 || tam % 2 !== 0) throw new ErrorFfmpeg(`vídeo: el tamaño debe ser un entero par de al menos 16 (recibido ${tam})`);
  if (!Number.isInteger(bucles) || bucles < 1) throw new ErrorFfmpeg(`vídeo: bucles debe ser un entero de al menos 1 (recibido ${bucles})`);
  if (!(presupuesto.duracion_max_s > 0) || !(presupuesto.lado_max >= 16)) throw new ErrorFfmpeg('vídeo: presupuesto no válido');
  if (traza.fps !== fps) throw new ErrorFfmpeg(`vídeo: la traza se simuló a ${traza.fps} fps y el vídeo pide ${fps}; fija supuestos.fps = ${fps} al ejecutar la animación`);
}

/**
 * Genera `salida` (MP4) y su JSON compañero (`<nombre>.json`). `traza` viene de `ejecutarAnimacion({conservarFotogramas: true})`
 * con `supuestos.fps = fps`. Con `incluirPng` escribe además los PNG de las capturas del escenario junto al MP4 (antes de
 * lanzar `ffmpeg`, de modo que salen aunque `ffmpeg` falte).
 * @returns {Promise<{archivo: string, json: string, meta: object, png: string[]}>}
 */
export async function generarVideo({traza, escenario, fuentes, paquete, cliente, salida, fps = 30, tam, calidad = {}, presupuesto = {}, bucles = 1, incluirPng = false, dirTrabajo, signal, clienteVanilla, hilos, alProgreso}) {
  const pres = {duracion_max_s: 60, lado_max: 1080, ...presupuesto};
  paquete ??= traza?.paquete;
  fuentes ??= traza?.fuentes;
  validar({traza, fps, tam, bucles, presupuesto: pres, salida});
  if (!paquete || !fuentes) throw new ErrorFfmpeg('vídeo: faltan el paquete y las fuentes de la criatura');
  const a = escenario.animacion;
  // lo dado al llamar manda sobre el escenario; se valida antes de dibujar o escribir nada
  const perfil = calidad.calidad ?? a.calidad ?? 'basica';
  const mCalidad = errorCalidad(perfil);
  if (mCalidad) throw new ErrorFfmpeg(`vídeo: calidad: ${mCalidad} (recibido ${JSON.stringify(perfil)})`);
  const fondo = calidad.fondo ?? a.fondo ?? 'cielo';
  const mFondo = errorFondo(fondo);
  if (mFondo) throw new ErrorFfmpeg(`vídeo: fondo: ${mFondo} (recibido ${JSON.stringify(fondo)})`);
  const juego = perfil === 'juego';
  let luz = calidad.luz ?? a.luz ?? 'dia';
  const nombreCliente = cliente ?? traza.clientes[0].nombre;
  const clienteTraza = traza.clientes.find((c) => c.nombre === nombreCliente);
  if (!clienteTraza) throw new ErrorFfmpeg(`vídeo: el cliente ${nombreCliente} no existe en la traza`);
  if (!Array.isArray(clienteTraza.fotogramas) || clienteTraza.fotogramas.length === 0) {
    throw new ErrorFfmpeg('vídeo: la traza no conserva los fotogramas (usa conservarFotogramas al ejecutar la animación)');
  }

  const avisos = [];
  const supuestos = [];
  if (errorLuz(luz)) { avisos.push(`luz: ${typeof luz === 'string' ? JSON.stringify(luz) : String(luz)} no válida, se usa dia`); luz = 'dia'; }
  const dibujo = crearInforme();

  // tamaño y duración
  let lado = tam;
  if (lado > pres.lado_max) {
    lado = Math.floor(pres.lado_max / 2) * 2;
    avisos.push(`vídeo: el tamaño ${tam} pasa del máximo ${pres.lado_max}; se baja a ${lado} px`);
  }
  const base_s = traza.hastaTick / TICKS_POR_SEGUNDO + (escenario.implicito === true ? 1 : 0);
  const fotogramasBase = Math.max(1, Math.round(base_s * fps));
  let total = fotogramasBase * bucles;
  let recortado = false;
  const maxFotogramas = Math.max(1, Math.floor(pres.duracion_max_s * fps));
  if (total > maxFotogramas) {
    total = maxFotogramas;
    recortado = true;
    avisos.push(`vídeo recortado a ${pres.duracion_max_s} s por el presupuesto`);
  }
  const duracion_s = total / fps;
  if (escenario.implicito === true) supuestos.push('escenario implícito: el vídeo dura el clip más 1 s para la cola del sonido (se mantiene el último fotograma)');
  if (bucles > 1) supuestos.push(`bucle: la animación se repite ${bucles} veces; el sonido se repite con ella`);
  if (juego ? (fondo === 'transparente' || (Array.isArray(fondo) && fondo[3] < 255)) : true) supuestos.push(SUPUESTO_ALFA);

  // fotogramas de la simulación por índice de fotograma de vídeo (los de después del último repiten el último)
  const porIndice = new Map(clienteTraza.fotogramas.map((f) => [Math.round(f.t_s * fps), f]));
  const ultimoIndice = Math.max(...porIndice.keys());
  const fotogramaDe = (k) => porIndice.get(Math.min(k, ultimoIndice)) ?? traza.reproducirHasta(k / fps, nombreCliente);

  // dibujo
  const cache = new Map();
  const texturaDe = texturaDeFuente(fuentes, cache, dibujo);
  const rot = Array.isArray(traza.supuestos?.camara_rotacion?.valor) ? traza.supuestos.camara_rotacion.valor : [0, 0];
  const texturasJuego = juego ? cargarTexturasJuego(clienteVanilla !== undefined ? {cliente: clienteVanilla} : {}) : null;
  if (juego && fondo === 'cielo') for (const t of texturasJuego.avisos) if (/suelo de color plano/.test(t)) dibujo.aviso(t);
  // partículas (solo juego): sin estado, así que cada fotograma sale igual dibujado suelto; con bucles > 1 cada bucle las reproduce desde el principio
  let sistema = null;
  let huboCuadros = false;
  if (juego) {
    const anclaDe = crearAnclas({paquete, fotogramaEn: (t) => fotogramaDe(Math.round(t * fps)), posicionObservada: posicionObservadaDe(a.script), avisos: dibujo});
    const semilla = traza.supuestos?.semilla_random?.valor ?? SUPUESTOS_POR_DEFECTO.semilla_random;
    sistema = crearSistemaParticulas({paquete, eventos: (clienteTraza.eventos ?? []).filter((e) => e.tipo === 'particula'), semilla, anclaDe, texturaDe});
    if (bucles > 1) supuestos.push('partículas: con bucles cada bucle las reproduce desde el principio; las del bucle anterior se cortan al reiniciar');
  }
  const dibujar = (fotograma, t_glint, t_particulas) => {
    const camara = camaraDeFotograma({vista: a.vista, fotograma, paquete, supuestos: {camara_mano: traza.supuestos?.camara_mano?.valor}, rotacion: rot, avisos: dibujo});
    const mallas = mallasDeFotograma({paquete, fotograma, texturaDe, avisos: dibujo, ocultarRig: camara.vista === 'mano'});
    const opciones = {ancho: lado, alto: lado, umbralAlfa: traza.supuestos?.umbral_alfa?.valor};
    if (juego) {
      opciones.escena = construirEscenaJuego({mallas, luz, fondo, texturas: texturasJuego, t_s: t_glint, avisos: dibujo});
      opciones.fondo = fondoDeJuego(fondo);
      const cuadros = sistema.cuadros(t_particulas, dibujo);
      if (cuadros.length) { opciones.escena.particulas = cuadros; huboCuadros = true; }
    }
    return rasterizar(mallas, camara, opciones, dibujo);
  };

  const dirSalida = path.dirname(path.resolve(salida));
  const base = path.basename(salida).replace(/\.mp4$/i, '');
  const archivoJson = path.join(dirSalida, `${base}.json`);
  fs.mkdirSync(dirSalida, {recursive: true});

  // PNG de las capturas (antes de ffmpeg: salen aunque falte)
  const png = [];
  if (incluirPng) {
    const usados = new Set();
    for (const cap of resolverCapturas(a, [nombreCliente], traza.hastaTick)) {
      if (cap.cliente !== nombreCliente) continue;
      const img = dibujar(fotogramaDe(Math.round(cap.t_s * fps)), 0, cap.t_s); // un PNG suelto se dibuja en t = 0, como en la CLI de imagen
      const raiz = `${seguro(escenario.nombre)}_${seguro(cap.cliente)}_${cap.tick}`;
      let nombre = `${raiz}.png`;
      for (let n = 2; usados.has(nombre); n++) nombre = `${raiz}_${n}.png`;
      usados.add(nombre);
      fs.writeFileSync(path.join(dirSalida, nombre), pngDesdeRgba(img.ancho, img.alto, img.rgba));
      png.push(nombre);
    }
    clienteTraza.png = [...png];
  }

  const info = localizarFfmpegMemo();
  if (!info.disponible) throw new ErrorFfmpeg(`ffmpeg no disponible: ${info.motivo}`);

  const trabajo = dirTrabajo ?? fs.mkdtempSync(path.join(os.tmpdir(), 'warland-video-'));
  fs.mkdirSync(trabajo, {recursive: true});
  let codificador;
  let cerrado = false;
  const sonidosJson = [];
  const alAbortar = () => codificador?.abortar();
  try {
    // sonidos: la base se repite por bucle y se corta al presupuesto
    const omitidos = [];
    const base_ = eventosSonidoDe(clienteTraza, {fuentes, paquete, avisos, omitidos});
    sonidosJson.push(...omitidos);
    const eventos = [];
    for (let b = 0; b < bucles; b++) for (const e of base_) eventos.push({...e, t_s: Number((e.t_s + (b * fotogramasBase) / fps).toFixed(6))});
    const motivoFin = recortado ? 'tras el corte' : 'tras el final';
    const mezcla = [];
    alProgreso?.({fase: 'audio', hechos: 0, total: eventos.length});
    const rutaPorId = new Map();
    const silencioPorId = new Map();
    for (const [i, e] of eventos.entries()) {
      if (i > 0) alProgreso?.({fase: 'audio', hechos: i, total: eventos.length});
      if (signal?.aborted) throw new ErrorFfmpeg('vídeo: cancelado'); // antes de cada ffprobe
      const ficha = {t_s: e.t_s, id: e.id, archivo: e.archivo, silencio_inicial_ms: 0, volumen: e.volumen, tono: e.tono};
      if (e.t_s >= duracion_s) {
        sonidosJson.push({...ficha, omitido: motivoFin});
        avisos.push(`sonido ${e.id}: empieza en ${e.t_s} s, ${motivoFin} del vídeo; se omite`);
        continue;
      }
      if (mezcla.length >= MAX_SONIDOS) {
        sonidosJson.push({...ficha, omitido: 'demasiados sonidos'});
        avisos.push(`vídeo: más de ${MAX_SONIDOS} sonidos; se omiten los que sobran`);
        continue;
      }
      if (!rutaPorId.has(e.id)) {
        const ruta = path.join(trabajo, `s${rutaPorId.size}.ogg`);
        fs.writeFileSync(ruta, e.bytes);
        rutaPorId.set(e.id, ruta);
        silencioPorId.set(e.id, await medirSilencioInicial(ruta, info));
      }
      ficha.silencio_inicial_ms = silencioPorId.get(e.id);
      sonidosJson.push(ficha);
      mezcla.push({...e, ruta: rutaPorId.get(e.id)});
    }
    alProgreso?.({fase: 'audio', hechos: eventos.length, total: eventos.length});
    sonidosJson.sort((x, y) => x.t_s - y.t_s);

    if (signal?.aborted) throw new ErrorFfmpeg('vídeo: cancelado');
    codificador = abrirCodificador({
      hilos, ffmpeg: info.ffmpeg, ancho: lado, alto: lado, fps, duracion_s, salida,
      entradasAudio: mezcla.map((m) => ({ruta: m.ruta})),
      filtro: construirFiltroAudio(mezcla, {duracion_s, primeraEntrada: 1}),
    });
    signal?.addEventListener('abort', alAbortar, {once: true}); // corta ffmpeg aunque esté en escribir() (drain) o en cerrar()
    for (let i = 0; i < total; i++) {
      if (signal?.aborted) throw new ErrorFfmpeg('vídeo: cancelado');
      alProgreso?.({fase: 'codificacion', hechos: i, total});
      const img = dibujar(fotogramaDe(i % fotogramasBase), i / fps, (i % fotogramasBase) / fps);
      aplanarSobreNegro(img.rgba);
      await codificador.escribir(img.rgba);
      img.rgba = null; // sin acumular fotogramas
    }
    alProgreso?.({fase: 'codificacion', hechos: total, total});
    await codificador.cerrar();
    cerrado = true;
  } finally {
    signal?.removeEventListener('abort', alAbortar);
    if (codificador && !cerrado) codificador.abortar();
    cache.clear();
    try { fs.rmSync(trabajo, {recursive: true, force: true}); } catch { /* ya no está */ }
  }

  const d = dibujo.resultado();
  if (juego) supuestos.push(...describirPerfil({cielo: fondo === 'cielo', suelo: fondo === 'cielo', niebla: fondo === 'cielo', mancha: true, particulas: huboCuadros}));
  const todosAvisos = unico([...(traza.avisos ?? []), ...d.avisos, ...avisos]).map(limpio);
  const todosSupuestos = unico([...(traza.supuestosAplicados ?? []), ...d.supuestos, ...supuestos]).map(limpio);
  traza.avisos = todosAvisos;
  traza.supuestosAplicados = todosSupuestos;
  const meta = {
    version: 1,
    video: {archivo: path.basename(salida), fps, ancho: lado, alto: lado, duracion_s, fotogramas: total, recortado},
    audio: {pista: 'estéreo 48 kHz', sonidos: sonidosJson},
    calidad: juego ? {perfil: 'juego', luz, fondo, calibrado: CALIBRADO} : {perfil: 'basica'},
    supuestos: todosSupuestos,
    avisos: todosAvisos,
    traza,
  };
  fs.writeFileSync(archivoJson, `${JSON.stringify(meta, null, 2)}\n`);
  return {archivo: salida, json: archivoJson, meta, png};
}
