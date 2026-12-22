// Lado padre del corredor de scripts: resuelve el BP, lanza el proceso hijo, le da el bloque por stdin, lo mata
// si pasa `limite_ms` y devuelve el `ResultadoScript` sin rutas absolutas. Solo Node.
import {spawn} from 'node:child_process';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {resolverScripts} from './resolver_scripts.mjs';
import {validarBloqueScript, LIMITE_MS_DEFECTO} from './bloque_script.mjs';
import {mundoPorDefecto as mundoDefecto} from './fuentes_criaturas.mjs';
import {sinRutas} from '../sin_rutas.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const REGISTRO = new URL('../node_registro.mjs', import.meta.url).href;
const HIJO = path.join(AQUI, 'script_hijo.mjs');
const MARCA = '\n@@RESULTADO_SCRIPT@@';
const MAX_SALIDA = 64 * 1024 * 1024;
const MAX_STDERR = 4000;
const MEMORIA_MB = 400;

const limpio = (t) => sinRutas(t, {generico: true});
/** Texto que parece contener una ruta del sistema de archivos (URL file:, unidad de Windows o ruta absoluta de dos o más tramos). */
export function pareceRuta(t) {
  return /file:\/\//.test(t) || /(?:^|[\s"'`(=:,[])(?:[A-Za-z]:[\\/]|\\\\)/.test(t) || /(?:^|[\s"'`(=:,[])\/[\w.@+-]+\/[\w.@+-]/.test(t);
}
function limpiarProfundo(v) {
  if (typeof v === 'string') return pareceRuta(v) ? limpio(v) : v;
  if (Array.isArray(v)) return v.map(limpiarProfundo);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, limpiarProfundo(x)]));
  return v;
}

function resultadoVacio(script, errores, avisos = []) {
  const config = script.mundo ?? {};
  const obs = (config.entidades ?? []).find((e) => e.observada === true) ?? (config.entidades ?? [])[0];
  return {
    ticks: 0, marcas: [],
    jugadores: (config.jugadores ?? []).map((j) => ({id: j.id, nombre: j.nombre ?? j.id, entra_tick: j.entra_tick ?? 0, dimension: config.dimension ?? 'minecraft:overworld'})),
    entidadObservada: obs ? obs.id : '', avisos, errores, recortado: false, supuestos: [],
  };
}

/**
 * Valida y resuelve (lanza `Error` de escenario si algo no cumple) y corre el script en un proceso hijo.
 * `origen` (opcional) sustituye a `script.origen`; `archivo` es el nombre que aparece en los mensajes.
 */
export async function correrScript({script, origen, archivo = 'escenario', router = {}, semilla = 1, limite_ms, mundoPorDefecto = mundoDefecto} = {}) {
  const avisosBloque = validarBloqueScript(origen ? {...script, origen} : script, archivo);
  const r = resolverScripts(origen ?? script.origen, {router, mundoPorDefecto, entrada: script.entrada});
  const limite = limite_ms ?? script.limite_ms ?? LIMITE_MS_DEFECTO;
  const avisosPrevios = [...avisosBloque, ...r.avisos].map(limpio);

  const hijo = spawn(process.execPath, [`--max-old-space-size=${MEMORIA_MB}`, '--import', REGISTRO, HIJO], {stdio: ['pipe', 'pipe', 'pipe']});
  const partes = [];
  let bytes = 0;
  let stderr = '';
  let causa;
  hijo.stdout.on('data', (d) => {
    bytes += d.length;
    if (bytes > MAX_SALIDA) { causa = 'el script produjo una salida demasiado grande'; hijo.kill('SIGKILL'); return; }
    partes.push(d);
  });
  hijo.stderr.on('data', (d) => { if (stderr.length < MAX_STDERR) stderr += d.toString('utf8'); });
  hijo.stdin.on('error', () => {});
  const fin = new Promise((resolve) => { hijo.on('close', (codigo, senal) => resolve({codigo, senal})); hijo.on('error', (e) => { causa = `no se pudo lanzar el proceso: ${e.message}`; resolve({codigo: -1}); }); });
  const temporizador = setTimeout(() => { causa = `el script no terminó en ${limite} ms (¿bucle infinito?)`; hijo.kill('SIGKILL'); }, limite);
  hijo.stdin.end(JSON.stringify({script, dirScripts: r.dirScripts, entrada: r.entrada, dirEntidades: r.dirEntidades, semilla}));
  const {codigo, senal} = await fin;
  clearTimeout(temporizador);

  const texto = Buffer.concat(partes).toString('utf8');
  const i = texto.lastIndexOf(MARCA);
  let resultado;
  if (!causa && i >= 0) {
    try { resultado = JSON.parse(texto.slice(i + MARCA.length)); } catch { causa = 'el resultado del script no es JSON válido'; }
  }
  if (!resultado) {
    const motivo = causa ?? `el proceso del script terminó sin resultado (código ${codigo ?? senal})${stderr.trim() ? `: ${stderr.trim().split('\n')[0]}` : ''}`;
    resultado = resultadoVacio(script, [motivo]);
  }
  resultado.avisos = [...avisosPrevios, ...resultado.avisos];
  return limpiarProfundo(resultado);
}
