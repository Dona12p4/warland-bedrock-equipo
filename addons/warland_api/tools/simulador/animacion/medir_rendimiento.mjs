// Medición de rendimiento del dibujo (calidad juego, §12.8). Script de mantenimiento: no está en package.json.
// Uso: node tools/simulador/animacion/medir_rendimiento.mjs [--tam 1024] [--fps 30] [--segundos 10] [--fotogramas n] [--perfil basica|juego]
import {pathToFileURL} from 'node:url';
import {cargarGeometria} from '../dibujo/geometria.js';
import {construirMalla} from '../dibujo/malla.js';
import {crearCamara, rasterizar} from '../dibujo/rasterizador.js';
import {construirEscenaJuego, fondoDeJuego} from '../dibujo/escena_juego.js';
import {cargarTexturasJuego} from '../render/texturas_juego.mjs';

const CUBOS = 34; // 34 cubos x 6 caras = 204 caras
const avisosNulos = {aviso() {}, supuesto() {}};

function mallaSintetica() {
  const cubes = [];
  for (let i = 0; i < CUBOS; i++) cubes.push({origin: [(i % 6) * 5 - 15, Math.floor(i / 6) * 5, -2], size: [4, 4, 4], uv: [(i % 4) * 4, 0]});
  const geo = cargarGeometria(
    {format_version: '1.12.0', 'minecraft:geometry': [{description: {identifier: 'geometry.medida', texture_width: 16, texture_height: 16}, bones: [{name: 'cuerpo', pivot: [0, 0, 0], cubes}]}]},
    'geometry.medida', avisosNulos);
  const rgba = new Uint8Array(16 * 16 * 4);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) rgba.set([(x * 16) & 255, (y * 16) & 255, (x * 7 + y * 11) & 255, 255], (y * 16 + x) * 4);
  return construirMalla(geo, {}, {geometria: 'geometry.medida', textura: 't', material: 'entity_alphatest', uvAnim: null, tinte: null}, {ancho: 16, alto: 16, rgba}, avisosNulos);
}

/**
 * Dibuja `fotogramas` cuadros (por defecto fps x segundos) de una malla de ~200 caras. Con `perfil:'juego'` añade cielo, suelo
 * (con `grass_top` si hay cliente vanilla), niebla, mancha y luz, como el vídeo real (la escena se construye en cada cuadro).
 * `cuadros` (solo con 'juego'): cuadros de partículas semitransparentes repartidos alrededor de la malla, para medir el coste de dibujarlos.
 */
export function medirRendimiento({tam = 1024, fps = 30, segundos = 10, fotogramas, perfil = 'basica', cuadros = 0} = {}) {
  const n = fotogramas ?? Math.round(fps * segundos);
  const malla = mallaSintetica();
  const juego = perfil === 'juego';
  const texturas = juego ? cargarTexturasJuego() : null;
  const blanco = {ancho: 1, alto: 1, rgba: [255, 255, 255, 255]};
  const particulas = juego ? Array.from({length: cuadros}, (_, k) => ({centro: [((k * 7) % 41) - 20, (k * 3) % 30, ((k * 11) % 31) - 15], mitad: [1.5, 1.5], giro: 0, orientacion: 'lookat_xyz', color: [1, 0.6, 0.2, 0.6], material: 'particles_blend', textura: blanco, uv: [0, 0, 1, 1], orden: k})) : [];
  let rss = process.resourceUsage().maxRSS;
  const t0 = performance.now();
  for (let i = 0; i < n; i++) {
    const camara = crearCamara({vista: 'tercera', yaw: (i * 360) / Math.max(n, 1), pitch: 20});
    const opciones = {ancho: tam, alto: tam, fondo: [20, 40, 60, 255]};
    if (juego) {
      opciones.escena = construirEscenaJuego({mallas: [malla], luz: 'dia', fondo: 'cielo', texturas, t_s: i / fps, avisos: avisosNulos});
      opciones.fondo = fondoDeJuego('cielo');
      if (particulas.length) opciones.escena.particulas = particulas;
    }
    rasterizar(malla, camara, opciones, avisosNulos); // el cuadro se descarta: nunca se acumulan
    if (i % 16 === 0) rss = Math.max(rss, process.resourceUsage().maxRSS);
  }
  const ms_total = performance.now() - t0;
  rss = Math.max(rss, process.resourceUsage().maxRSS);
  const ms_por_fotograma = n > 0 ? ms_total / n : 0;
  return {
    perfil, suelo_con_textura: Boolean(texturas?.suelo), tam, fotogramas: n, ms_total: Math.round(ms_total), ms_por_fotograma: Math.round(ms_por_fotograma * 100) / 100,
    rss_max_mb: Math.round((rss / 1024) * 10) / 10, // maxRSS viene en KiB en Linux
    proyeccion_clip_s: Math.round(((ms_por_fotograma * fps * segundos) / 1000) * 10) / 10,
  };
}

function main(argv) {
  const o = {tam: 1024, fps: 30, segundos: 10, perfil: 'basica'};
  for (let i = 0; i < argv.length; i += 2) {
    const k = argv[i]?.replace(/^--/, '');
    if (!['tam', 'fps', 'segundos', 'fotogramas', 'perfil'].includes(k) || argv[i + 1] === undefined) {
      process.stderr.write(`Argumento no válido: ${argv[i]}\nUso: medir_rendimiento.mjs [--tam n] [--fps n] [--segundos n] [--fotogramas n] [--perfil basica|juego]\n`);
      return 1;
    }
    o[k] = k === 'perfil' ? argv[i + 1] : Number(argv[i + 1]);
  }
  if (o.perfil !== 'basica' && o.perfil !== 'juego') { process.stderr.write(`Perfil desconocido: ${o.perfil}\n`); return 1; }
  const {perfil, ...parametros} = o;
  parametros.perfil = perfil;
  if (![parametros.tam, parametros.fps, parametros.segundos].every((v) => Number.isFinite(v) && v > 0) || (parametros.fotogramas !== undefined && !(Number.isFinite(parametros.fotogramas) && parametros.fotogramas >= 0))) {
    process.stderr.write('tam, fps y segundos deben ser números positivos y fotogramas un número finito no negativo\n');
    return 1;
  }
  process.stdout.write(`${JSON.stringify(medirRendimiento(parametros), null, 2)}\n`);
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) process.exitCode = main(process.argv.slice(2));
