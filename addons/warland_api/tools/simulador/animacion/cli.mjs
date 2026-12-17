// CLI de animaciones: npm run animar -- <escenario> | --criatura <id> | --listar-criaturas  [opciones]
// stdout: la traza JSON (o la lista de criaturas); stderr: resumen legible. Códigos: 0 correcto, 2 traza con errores,
// 1 argumentos inválidos, escenario o criatura inexistente, o escenario fuera de rango.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {abrirFuentes, listarCriaturas, mundoPorDefecto} from './fuentes_criaturas.mjs';
import {ErrorCriatura} from './paquete.mjs';
import {ErrorEscenario} from './linea_tiempo.js';
import {cargarEscenarioAnimacion, cargarEscenarioDeArchivo, listarEscenariosAnimacion, escenarioImplicito, validarEscenarioAnimacion, errorCalidad, errorLuz, errorFondo, DIR_ESCENARIOS_ANIMACION} from './escenario_animacion.mjs';
import {ejecutarAnimacion, TAM_POR_DEFECTO} from './ejecutar.mjs';
import {generarVideo} from './video.mjs';
import {ErrorFfmpeg} from './ffmpeg.mjs';
import {compararConGrabacion, ErrorComparacion, choqueConGrabacion, salidasDeComparacion} from './comparar.mjs';
import {construirPaquete} from './paquete.mjs';
import {sinRutas} from '../sin_rutas.mjs';
import {PERFIL_JUEGO} from '../dibujo/perfil_juego.js';

const MAX_LINEAS_MARCAS = 200;
const TAM_MAX_BASICA = 1024;
const TAM_MAX_JUEGO = 1080;
const limpio = (t) => sinRutas(t, {generico: true});

function uso(motivo) {
  const l = [];
  if (motivo) l.push(limpio(motivo));
  l.push('Uso: npm run animar -- <escenario> [opciones]');
  l.push('     npm run animar -- --escenario <archivo.mjs> [opciones]   (escenario por ruta de archivo, con o sin bloque `script`)');
  l.push('     npm run animar -- --criatura <id> [--en-pack <nombre>] [opciones]   (escenario implícito)');
  l.push('     npm run animar -- --listar-criaturas [fuentes]');
  l.push('  Fuentes: --mundo <dir> (por defecto el mundo de pruebas si existe), --pack <dir>... (repetible), --registro');
  l.push('  --escenarios <dir>   carpeta de escenarios (por defecto tools/simulador/escenarios_animacion)');
  l.push('  --salida <dir>       dónde escribir los PNG (por defecto un directorio temporal)');
  l.push(`  --tam <px>           lado de cada PNG (16 a 1024; por defecto ${TAM_POR_DEFECTO}; con --calidad juego 16 a ${TAM_MAX_JUEGO}, por defecto ${PERFIL_JUEGO.TAM_JUEGO})`);
  l.push('  --calidad basica|juego   perfil de dibujo (por defecto basica); juego: luz de entidad, cielo, suelo, niebla y mancha');
  l.push('  --luz dia|noche|cueva|0..15   nivel de luz del perfil juego (por defecto dia)');
  l.push('  --fondo cielo|transparente|r,g,b,a   fondo del perfil juego (por defecto cielo)');
  l.push('  --sin-png            no dibujar');
  l.push('  --video [archivo.mp4]   MP4 con el sonido mezclado (necesita ffmpeg) y su JSON, en --salida o en un directorio temporal; sin PNG salvo --png');
  l.push('  --png                con --video, escribe además los PNG de las capturas');
  l.push('  --fps <n>            fotogramas por segundo del vídeo (1 a 60; por defecto 30); --tam debe ser par con --video');
  l.push('  --bucles <n>         repite la animación n veces en el vídeo (entero >= 1)');
  l.push('  --duracion-max <s>   duración máxima del vídeo (por defecto 60); --lado-max <px> lado máximo (por defecto 1080)');
  l.push('  --cliente <nombre>   cliente cuyo sonido se mezcla en el vídeo (por defecto el primero)');
  l.push('  --comparar <grabacion.mp4>   compara el vídeo con una grabación del juego (implica --video): <nombre>_lado_a_lado.mp4, _lamina.png y _comparacion.json');
  l.push('  --desfase <s>        segundo de la grabación en que cae el t=0 de la simulación (puede ser negativo); manda sobre la detección automática');
  l.push('  --recorte x,y,w,h    zona de la grabación que se compara (enteros >= 0, w y h > 0)');
  l.push('  --laminas <n>        fotogramas emparejados de la lámina (1 a 16; por defecto 8)');
  l.push('  --json               traza con sangría (por defecto una sola línea)');
  l.push('  --consulta <nombre>=<valor>   fija una query q.* (repetible), p. ej. --consulta is_enchanted=1');
  l.push('  --supuesto <clave>=<valor>    cambia un supuesto (repetible), p. ej. --supuesto fps=30');
  l.push('  --propiedad <clave>=<valor>   fija una propiedad de la criatura (repetible)');
  l.push('  --hasta-tick <n>  --variante <n>  --vista tercera|primera|mano  --headless (se acepta; la CLI nunca abre ventana)');
  process.stderr.write(`${l.join('\n')}\n`);
}

class ErrorArgs extends Error {}

function valorTipado(t) {
  if (t === 'true') return true;
  if (t === 'false') return false;
  if (t.trim() !== '' && Number.isFinite(Number(t))) return Number(t);
  if (/^[[{]/.test(t)) { try { return JSON.parse(t); } catch { /* texto */ } }
  return t;
}

function parsear(argv) {
  const o = {packs: [], consultas: {}, supuestos: {}, propiedades: {}, png: true, pngPedido: false, json: false, listar: false};
  const valor = (i, nombre) => {
    const v = argv[i];
    if (v === undefined || v.startsWith('--')) throw new ErrorArgs(`${nombre} necesita un valor`);
    return v;
  };
  const par = (i, nombre) => {
    const v = valor(i, nombre);
    const k = v.indexOf('=');
    if (k < 1) throw new ErrorArgs(`${nombre} espera <clave>=<valor> (recibido ${JSON.stringify(v)})`);
    return [v.slice(0, k), valorTipado(v.slice(k + 1))];
  };
  const entero = (i, nombre) => {
    const n = Number(valor(i, nombre));
    if (!Number.isInteger(n)) throw new ErrorArgs(`${nombre} espera un entero`);
    return n;
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--json') o.json = true;
    else if (a === '--sin-png') o.png = false;
    else if (a === '--png') o.pngPedido = true;
    else if (a === '--video') {
      o.video = true;
      const sig = argv[i + 1];
      if (sig !== undefined && !sig.startsWith('--') && /\.mp4$/i.test(sig)) {
        i += 1;
        if (/^\.mp4$/i.test(sig)) throw new ErrorArgs('--video: el archivo necesita un nombre antes de ".mp4"');
        if (path.basename(sig) !== sig) throw new ErrorArgs('--video: el archivo va sin directorios (se escribe en --salida o en un directorio temporal)');
        o.videoArchivo = sig;
      }
    } else if (a === '--comparar') {
      o.comparar = valor(++i, a);
      if (o.video === undefined) o.video = true;
    } else if (a === '--desfase') {
      const t = valor(++i, a);
      o.desfase = t.trim() === '' ? NaN : Number(t);
      if (!Number.isFinite(o.desfase)) throw new ErrorArgs(`--desfase: se esperaba un número de segundos (recibido ${JSON.stringify(t)})`);
    } else if (a === '--recorte') {
      const t = valor(++i, a);
      const n = t.split(',');
      if (n.length !== 4 || !n.every((x) => /^\d+$/.test(x.trim())) || Number(n[2]) < 1 || Number(n[3]) < 1) throw new ErrorArgs(`--recorte: se esperaba x,y,w,h con enteros >= 0 y w, h > 0 (recibido ${JSON.stringify(t)})`);
      o.recorte = n.map(Number);
    } else if (a === '--laminas') {
      o.laminas = entero(++i, a);
      if (o.laminas < 1 || o.laminas > 16) throw new ErrorArgs('--laminas: se esperaba un entero entre 1 y 16');
    } else if (a === '--fps') {
      o.fps = entero(++i, a);
      if (o.fps < 1 || o.fps > 60) throw new ErrorArgs('--fps: se esperaba un entero entre 1 y 60');
    } else if (a === '--bucles') {
      o.bucles = entero(++i, a);
      if (o.bucles < 1) throw new ErrorArgs('--bucles: se esperaba un entero de al menos 1');
    } else if (a === '--duracion-max') {
      o.duracionMax = Number(valor(++i, a));
      if (!(o.duracionMax > 0) || !Number.isFinite(o.duracionMax)) throw new ErrorArgs('--duracion-max: se esperaba un número de segundos mayor que 0');
    } else if (a === '--lado-max') {
      o.ladoMax = entero(++i, a);
      if (o.ladoMax < 16) throw new ErrorArgs('--lado-max: se esperaba un entero de al menos 16');
    } else if (a === '--cliente') o.cliente = valor(++i, a);
    else if (a === '--headless') { /* siempre sin ventana */ }
    else if (a === '--registro') o.registro = true;
    else if (a === '--listar-criaturas') o.listar = true;
    else if (a === '--pack') o.packs.push(valor(++i, a));
    else if (a === '--mundo') o.mundo = valor(++i, a);
    else if (a === '--criatura') o.criatura = valor(++i, a);
    else if (a === '--en-pack') o.enPack = valor(++i, a);
    else if (a === '--escenario') o.archivo = valor(++i, a);
    else if (a === '--escenarios') o.dirEscenarios = valor(++i, a);
    else if (a === '--salida') o.salida = valor(++i, a);
    else if (a === '--tam') {
      o.tam = entero(++i, a);
      if (o.tam < 16 || o.tam > TAM_MAX_JUEGO) throw new ErrorArgs(`--tam: se esperaba un entero entre 16 y ${TAM_MAX_BASICA} (hasta ${TAM_MAX_JUEGO} con --calidad juego)`);
    } else if (a === '--calidad') {
      o.calidad = valor(++i, a);
      const m = errorCalidad(o.calidad);
      if (m) throw new ErrorArgs(`--calidad: ${m}`);
    } else if (a === '--luz') {
      const t = valor(++i, a);
      o.luz = valorTipado(t);
      // un número fuera de 0..15 pasa y la traza lo avisa (se usa dia); un texto que no es un nombre es un error de argumentos
      if (typeof o.luz !== 'number' && errorLuz(o.luz)) throw new ErrorArgs(`--luz: ${errorLuz(o.luz)} (recibido ${JSON.stringify(t)})`);
    } else if (a === '--fondo') {
      const t = valor(++i, a);
      o.fondo = t.includes(',') ? t.split(',').map((n) => (n.trim() === '' ? NaN : Number(n))) : t;
      const m = errorFondo(o.fondo);
      if (m) throw new ErrorArgs(`--fondo: ${m} (recibido ${JSON.stringify(t)})`);
    } else if (a === '--hasta-tick') o.hastaTick = entero(++i, a);
    else if (a === '--variante') o.variante = entero(++i, a);
    else if (a === '--vista') {
      o.vista = valor(++i, a);
      if (o.vista !== 'tercera' && o.vista !== 'primera' && o.vista !== 'mano') throw new ErrorArgs("--vista: 'tercera', 'primera' o 'mano'");
    } else if (a === '--consulta') { const [k, v] = par(++i, a); o.consultas[k.replace(/^q\./i, '').toLowerCase()] = v; }
    else if (a === '--supuesto') { const [k, v] = par(++i, a); o.supuestos[k] = v; }
    else if (a === '--propiedad') { const [k, v] = par(++i, a); o.propiedades[k] = v; }
    else if (a.startsWith('--')) throw new ErrorArgs(`argumento desconocido: ${a}`);
    else if (o.escenario === undefined) o.escenario = a;
    else throw new ErrorArgs(`sobra el argumento: ${a}`);
  }
  const modos = [o.escenario !== undefined, o.archivo !== undefined, o.criatura !== undefined, o.listar].filter(Boolean).length;
  if (modos !== 1) throw new ErrorArgs('hay que dar exactamente uno de: <escenario>, --escenario <archivo>, --criatura <id>, --listar-criaturas');
  if (o.comparar === undefined) {
    for (const [k, f] of [['desfase', '--desfase'], ['recorte', '--recorte'], ['laminas', '--laminas']]) {
      if (o[k] !== undefined) throw new ErrorArgs(`${f} solo tiene sentido con --comparar`);
    }
  } else if (o.videoArchivo !== undefined && !/^[A-Za-z0-9][A-Za-z0-9_.-]*\.mp4$/i.test(o.videoArchivo)) {
    throw new ErrorArgs('--video: con --comparar el nombre solo admite letras, números, "_", "-" y "." (y empieza por letra o número)');
  }
  if (o.video === undefined) {
    for (const [k, f] of [['fps', '--fps'], ['bucles', '--bucles'], ['duracionMax', '--duracion-max'], ['ladoMax', '--lado-max'], ['cliente', '--cliente']]) {
      if (o[k] !== undefined) throw new ErrorArgs(`${f} solo tiene sentido con --video`);
    }
  } else if (o.tam !== undefined && o.tam % 2 !== 0) throw new ErrorArgs('--tam: con --video debe ser un número par');
  return o;
}

const esDir = (d) => { try { return fs.statSync(d).isDirectory(); } catch { return false; } };

/** Fuentes: lo explícito (--pack, --mundo, --registro y lo que traiga el escenario) o, sin nada, el mundo de pruebas o el registro. */
function opcionesFuentes(o, escenario) {
  const packs = [...o.packs, ...(o.packs.length || o.mundo ? [] : escenario?.animacion.fuentes?.packs ?? [])].map((p) => path.resolve(p));
  let mundo = o.mundo ?? (packs.length ? undefined : escenario?.animacion.fuentes?.mundo);
  mundo = mundo ? path.resolve(mundo) : undefined;
  for (const d of [...packs, mundo].filter(Boolean)) if (!esDir(d)) throw new ErrorArgs(`no existe el directorio: ${path.basename(d)}`);
  let registro = o.registro === true;
  if (!packs.length && !mundo) {
    mundo = mundoPorDefecto();
    if (!mundo) registro = true;
  }
  return {registro, mundo, packs};
}

function resumen(traza, archivos, fuentesInfo, video, comparacion) {
  const l = [];
  l.push(`criatura: ${traza.criatura.id} (${traza.criatura.tipo}, pack ${traza.criatura.pack}); ${traza.hastaTick} ticks a ${traza.fps} fps`);
  const cambiados = Object.entries(traza.supuestos ?? {}).filter(([, s]) => JSON.stringify(s.valor) !== JSON.stringify(s.defecto));
  l.push(`supuestos cambiados: ${cambiados.length ? cambiados.map(([k, s]) => `${k}=${JSON.stringify(s.valor)}`).join(', ') : '(ninguno)'}`);
  if (traza.supuestosAplicados?.length) { l.push('supuestos aplicados:'); for (const s of traza.supuestosAplicados.slice(0, 30)) l.push(`  - ${s}`); }
  l.push(`avisos: ${traza.avisos.length}`);
  for (const t of traza.avisos.slice(0, 30)) l.push(`  - ${t}`);
  if (traza.avisos.length > 30) l.push(`  ... y ${traza.avisos.length - 30} más (están en la traza)`);
  for (const d of traza.resumen?.desfases ?? []) l.push(`desfase ${d.cliente}: sonido ${d.sonido} vs animación ${d.animacion}: ${d.desfase_s} s`);
  for (const c of traza.resumen?.cortes ?? []) l.push(`corte ${c.cliente}: ${c.tipo} ${c.pista} a ${c.hasta_s} s`);
  for (const m of traza.resumen?.margenes_corte ?? []) l.push(`margen ${m.cliente}: ${m.texto}`);
  if (traza.script) {
    const marcas = traza.script.marcas ?? [];
    l.push(`marcas del script: ${marcas.length}${traza.script.recortado ? ' (recortadas)' : ''}`);
    for (const m of marcas.slice(0, MAX_LINEAS_MARCAS)) {
      const dest = m.jugador ?? (Array.isArray(m.jugadores) ? m.jugadores.join(',') : undefined) ?? m.entidad ?? m.dimension ?? 'todos';
      l.push(`  tick ${m.tick} ${m.tipo} -> ${dest}: ${m.convertida ? 'convertida' : `no convertida (${m.motivo ?? 'sin motivo'})`}`);
    }
    if (marcas.length > MAX_LINEAS_MARCAS) l.push(`  ... y ${marcas.length - MAX_LINEAS_MARCAS} más (están en traza.script.marcas)`);
  }
  for (const e of traza.errores) l.push(`ERROR: ${e}`);
  if (video) {
    l.push(`vídeo: ${video.archivo} (${video.meta.ancho}x${video.meta.alto}, ${video.meta.fps} fps, ${video.meta.duracion_s} s, ${video.meta.fotogramas} fotogramas) y ${video.json} en ${limpio(video.dir)}`);
    l.push(`avisos del vídeo: ${video.avisos.length}`);
    for (const t of video.avisos.slice(0, 30)) l.push(`  - ${t}`);
  }
  if (comparacion) {
    l.push(`comparación: desfase ${comparacion.desfase_s} s (${comparacion.origen_desfase}); ${comparacion.lado_a_lado}, ${comparacion.lamina} y ${comparacion.json} en ${limpio(video.dir)}`);
    l.push(`avisos de la comparación: ${comparacion.avisos.length}`);
    for (const t of comparacion.avisos.slice(0, 30)) l.push(`  - ${limpio(t)}`);
  }
  if (archivos.length) l.push(`PNG (${archivos.length}) en ${limpio(path.dirname(archivos[0]))}: ${archivos.map((a) => path.basename(a)).join(', ')}`);
  l.push(`avisos de las fuentes: ${fuentesInfo}`);
  l.push(`memoria máxima: ${Math.round(process.resourceUsage().maxRSS / 1024)} MB`);
  return l.join('\n');
}

async function main(argv) {
  let o;
  try { o = parsear(argv); } catch (e) { uso(e.message); return 1; }
  if (o.comparar !== undefined) {
    // la grabación se abre en solo lectura; si no existe se dice antes de dibujar nada
    let existe = false;
    try { existe = fs.statSync(o.comparar).isFile(); } catch { /* no existe */ }
    if (!existe) { uso('--comparar: la grabación no existe o no es un archivo'); return 1; }
  }
  let escenario;
  try {
    if (o.archivo !== undefined) escenario = await cargarEscenarioDeArchivo(o.archivo);
    else if (o.escenario !== undefined) escenario = await cargarEscenarioAnimacion(o.escenario, {dir: o.dirEscenarios ? path.resolve(o.dirEscenarios) : DIR_ESCENARIOS_ANIMACION});
  } catch (e) { uso(e.message); return 1; }
  let fuentes;
  let mundoCli;
  try {
    const op = opcionesFuentes(o, escenario);
    mundoCli = op.mundo;
    fuentes = abrirFuentes(op);
  } catch (e) { uso(e instanceof ErrorArgs ? e.message : `fuentes: ${e.message}`); return 1; }

  if (o.listar) {
    process.stdout.write(`${JSON.stringify({fuentes: fuentes.fuentes, grupos: listarCriaturas(fuentes), avisos: fuentes.avisos.map(limpio)}, null, o.json ? 2 : undefined)}\n`);
    return 0;
  }
  try {
    let paquete;
    const avisosDesde = fuentes.avisos.length;
    if (!escenario) {
      paquete = construirPaquete(fuentes, o.criatura, {pack: o.enPack});
      escenario = {nombre: `criatura_${paquete.id.replace(/[^A-Za-z0-9_-]/g, '_')}`, animacion: escenarioImplicito(paquete)};
      escenario.animacion.criatura.pack = paquete.pack;
      escenario.implicito = true; // el vídeo añade 1 s de cola para el sonido
    }
    const a = escenario.animacion;
    if (o.hastaTick !== undefined) {
      a.hastaTick = o.hastaTick;
      if (o.criatura !== undefined) a.capturas = [{tick: 0}, {tick: o.hastaTick}];
      else if (a.capturas) {
        const dentro = a.capturas.filter((c) => (c.tick ?? 0) <= o.hastaTick && (c.t_s ?? 0) <= o.hastaTick / 20);
        if (!dentro.length && a.capturas.length) {
          escenario.avisos = [...(escenario.avisos ?? []), `--hasta-tick ${o.hastaTick}: ninguna de las ${a.capturas.length} capturas del escenario cae dentro; se usan las del tick 0 y el último`];
          delete a.capturas;
        } else a.capturas = dentro;
      }
    }
    if (o.variante !== undefined) a.variante = o.variante;
    const calidad = o.calidad ?? a.calidad ?? 'basica';
    if (calidad === 'basica' && o.tam > TAM_MAX_BASICA) throw new ErrorArgs(`--tam: se esperaba un entero entre 16 y ${TAM_MAX_BASICA} (hasta ${TAM_MAX_JUEGO} con --calidad juego)`);
    if (o.vista !== undefined) a.vista = o.vista;
    const conVideo = o.video !== undefined;
    if (conVideo) {
      if (!o.fps) o.fps = 30;
      a.supuestos = {...a.supuestos, fps: o.fps}; // generarVideo exige que la traza se simule a los fps del vídeo
    }
    if (Object.keys(o.supuestos).length) a.supuestos = {...a.supuestos, ...o.supuestos};
    if (conVideo) {
      // con --video, --fps manda: generarVideo exige que la traza se simule a los fps del vídeo
      if (o.supuestos.fps !== undefined && o.supuestos.fps !== o.fps) escenario.avisos = [...(escenario.avisos ?? []), `--supuesto fps=${o.supuestos.fps} ignorado con --video: manda --fps (${o.fps})`];
      a.supuestos = {...a.supuestos, fps: o.fps};
    }
    if (Object.keys(o.consultas).length) a.consultas = {...a.consultas, ...o.consultas};
    if (Object.keys(o.propiedades).length) a.propiedades = {...a.propiedades, ...o.propiedades};
    const avisosForma = validarEscenarioAnimacion(escenario, escenario.nombre);
    if (avisosForma.length) escenario.avisos = [...(escenario.avisos ?? []), ...avisosForma];
    // Los valores de la línea de órdenes mandan sobre el escenario; van tras validarlo porque `--luz 99` solo avisa (usa dia).
    if (o.calidad !== undefined) a.calidad = o.calidad;
    if (o.luz !== undefined) a.luz = o.luz;
    if (o.fondo !== undefined) a.fondo = o.fondo;
    const calidadFinal = a.calidad ?? 'basica';
    if (calidadFinal !== 'juego' && (o.luz !== undefined || o.fondo !== undefined)) {
      // sin perfil juego no se usan: un aviso (no un error), también con un número fuera de rango
      escenario.avisos = [...(escenario.avisos ?? []), '--luz y --fondo solo se usan con --calidad juego; con la calidad básica se ignoran'];
    } else if (o.luz !== undefined && typeof o.luz === 'number' && errorLuz(o.luz)) {
      // el aviso de ejecutar solo sale si se dibuja: aquí se da siempre (las trazas repiten el texto una vez)
      escenario.avisos = [...(escenario.avisos ?? []), `luz: ${o.luz} no válida, se usa dia`];
    }
    if (conVideo && calidadFinal === 'basica') escenario.avisos = [...(escenario.avisos ?? []), 'vídeo con perfil básico: sin luz, niebla ni cielo'];
    const base = escenario.nombre.replace(/[^A-Za-z0-9_-]/g, '_');
    const nombre = o.videoArchivo ?? `${/^[A-Za-z0-9]/.test(base) ? base : `sim_${base}`}.mp4`; // la comparación exige empezar por letra o número
    if (o.comparar !== undefined && !/^[A-Za-z0-9][A-Za-z0-9_.-]*\.mp4$/i.test(nombre)) throw new ErrorArgs('--comparar: el nombre del vídeo solo admite letras, números, "_", "-" y "."');
    const dirSalida = o.salida ? path.resolve(o.salida) : undefined;
    // La grabación del juego es irreemplazable: si es (o apunta a) uno de los archivos que se escribirían, se rechaza antes de dibujar.
    if (o.comparar !== undefined && dirSalida && choqueConGrabacion(o.comparar, salidasDeComparacion(dirSalida, path.basename(nombre, path.extname(nombre)), nombre))) {
      throw new ErrorArgs('--comparar: la grabación coincide con uno de los archivos que se escribirían en --salida; elige otra carpeta o otro nombre con --video');
    }
    // El escenario viene de un archivo local del usuario: aquí (y solo aquí) se confía en su `script.origen`.
    const entornoScript = {confiarOrigen: true, mundoPorDefecto: () => mundoCli ?? mundoPorDefecto()};
    const {traza, archivos} = await ejecutarAnimacion({escenario, fuentes, dirSalida, png: conVideo ? false : o.png, tam: o.tam, paquete, avisosDesde, entornoScript, conservarFotogramas: conVideo});
    let video;
    let comparacion;
    if (conVideo && traza.errores.length === 0) {
      const dirExistia = dirSalida ? fs.existsSync(dirSalida) : false; // sin --salida el directorio temporal lo crea esta ejecución
      const dir = dirSalida ?? fs.mkdtempSync(path.join(os.tmpdir(), 'warland-animar-'));
      const juego = calidadFinal === 'juego';
      const antes = new Set(traza.avisos);
      const lado = o.tam ?? (juego ? PERFIL_JUEGO.TAM_JUEGO : TAM_POR_DEFECTO);
      const r = await generarVideo({
        traza, escenario, fuentes, paquete: traza.paquete, cliente: o.cliente, salida: path.join(dir, nombre), fps: o.fps, tam: lado,
        calidad: {calidad: calidadFinal, luz: a.luz, fondo: a.fondo}, bucles: o.bucles ?? 1, incluirPng: o.pngPedido,
        presupuesto: {...(o.duracionMax !== undefined ? {duracion_max_s: o.duracionMax} : {}), ...(o.ladoMax !== undefined ? {lado_max: o.ladoMax} : {})},
      });
      for (const p of r.png) archivos.push(path.join(dir, p));
      traza.video = {archivo: path.basename(r.archivo), json: path.basename(r.json)};
      video = {dir, archivo: limpio(path.basename(r.archivo)), json: limpio(path.basename(r.json)), meta: r.meta.video, avisos: r.meta.avisos.filter((t) => !antes.has(t))};
      if (o.comparar !== undefined) {
        try {
          const c = await compararConGrabacion({
            videoSimulacion: {archivo: r.archivo, json: r.json}, grabacion: path.resolve(o.comparar), salida: dir, nombre: path.basename(nombre, path.extname(nombre)),
            desfase_s: o.desfase, recorte: o.recorte, laminas: o.laminas ?? 8,
          });
          comparacion = {desfase_s: c.meta.desfase_s, origen_desfase: c.meta.origen_desfase, lado_a_lado: path.basename(c.lado_a_lado), lamina: path.basename(c.lamina), json: path.basename(c.json), avisos: c.meta.avisos};
          traza.comparacion = {desfase_s: comparacion.desfase_s, origen_desfase: comparacion.origen_desfase, lado_a_lado: comparacion.lado_a_lado, lamina: comparacion.lamina, json: comparacion.json};
        } catch (e) {
          // sin resultados a medias: la comparación falló, así que no queda ni el vídeo de la simulación ni su carpeta recién creada
          for (const f of [r.archivo, r.json, ...r.png.map((p) => path.join(dir, p))]) fs.rmSync(f, {force: true});
          if (!dirExistia) { try { fs.rmdirSync(dir); } catch { /* no estaba vacía */ } }
          throw e;
        }
      }
    }
    process.stdout.write(`${JSON.stringify(traza, null, o.json ? 2 : undefined)}\n`);
    process.stderr.write(`${resumen(traza, archivos, fuentes.avisos.length, video, comparacion)}\n`);
    if (conVideo && !video) process.stderr.write('vídeo: no se genera porque la traza tiene errores\n');
    return traza.errores.length ? 2 : 0;
  } catch (e) {
    if (e instanceof ErrorFfmpeg || e instanceof ErrorComparacion) { process.stderr.write(`${limpio(e.message)}\n`); return 1; }
    if (e instanceof ErrorArgs || e instanceof ErrorCriatura || e instanceof ErrorEscenario || /^escenario|^[\w.-]+: animacion/.test(e.message)) { uso(e.message); return 1; }
    process.stderr.write(`${limpio(`error inesperado: ${e && e.message ? e.message : e}`)}\n`);
    return 1;
  }
}

process.exitCode = await main(process.argv.slice(2));
