// Modelo del panel lateral, sin DOM.
import {quitarCodigos} from './modo_texto.js';

const TIPOS_CONOCIDOS = new Set(['chat', 'actionbar', 'sonido', 'scriptevent', 'formulario', 'registro', 'error', 'no_simulado', 'consola']);
const linea = (e) => `[${e.tick}] ${e.jugador ?? ''}${e.jugador ? ': ' : ''}${quitarCodigos(e.texto)}`;

const AVISO_APROXIMADO = 'dibujo aproximado: no es exacto al píxel';

function modeloDibujo(escena, extras) {
  const e = escena && typeof escena === 'object' ? escena : {};
  const unicos = (l) => [...new Set(l)];
  return {
    ruta: e.ruta ?? null,
    noSoportados: (e.noSoportados ?? []).map((n) => (typeof n === 'string' ? n : `elemento ${n.nombre} de tipo ${n.tipo} no soportado: ${n.motivo}`)),
    texturasAusentes: [...(e.texturasAusentes ?? [])],
    avisos: unicos([...extras, ...(e.avisos ?? []), AVISO_APROXIMADO]),
  };
}

/** `dibujo`: la Escena del motor (opcional); `avisosExtra`: avisos de la página (sin cliente, fuente sustituta). */
export function modeloPanel({log, noSimulado, dibujo, avisosExtra} = {}) {
  const entradas = (Array.isArray(log) ? log : []).filter((e) => e && typeof e === 'object');
  const de = (tipo) => entradas.filter((e) => e.tipo === tipo);
  const aviso = (e) => `[${e.tick}] ${e.tipo}: ${e.mensaje ?? e.titulo ?? e.api ?? JSON.stringify(e)}`;
  return {
    chat: de('chat').map(linea),
    actionbar: de('actionbar').map(linea),
    sonidos: de('sonido').map((e) => `[${e.tick}] ${e.jugador ?? ''}${e.jugador ? ': ' : ''}${e.sonido}`),
    noSimulado: (Array.isArray(noSimulado) ? noSimulado : []).filter(Boolean).sort((a, b) => b.cuenta - a.cuenta).map(({api, cuenta}) => ({api, cuenta})),
    eventos: de('scriptevent').map((e) => `[${e.tick}] ${e.id}${e.message ? ` ${e.message}` : ''}`),
    errores: de('error').map((e) => `[${e.tick}] ${e.mensaje}`),
    consola: de('consola').map((e) => `[${e.tick}] console.${e.nivel}: ${e.mensaje}`),
    avisos: entradas.filter((e) => e.tipo !== 'error' && !TIPOS_CONOCIDOS.has(e.tipo)).map(aviso),
    dibujo: dibujo ? modeloDibujo(dibujo, Array.isArray(avisosExtra) ? avisosExtra : []) : undefined,
  };
}

/**
 * Aplica un JSON de objeto plano (valores string, number, boolean o null para borrar) con `setDynamicProperty`.
 * Valida todo antes de tocar nada; cualquier otra cosa devuelve `{ok: false, error}` sin aplicar.
 */
export function aplicarEdicionPropiedades(objetivo, texto) {
  let obj;
  try { obj = JSON.parse(texto); } catch (e) { return {ok: false, error: `JSON no válido: ${e.message}`}; }
  if (obj === null || typeof obj !== 'object' || Array.isArray(obj)) return {ok: false, error: 'se esperaba un objeto JSON plano'};
  const claves = Object.keys(obj);
  for (const k of claves) {
    const v = obj[k];
    if (v !== null && !['string', 'number', 'boolean'].includes(typeof v)) return {ok: false, error: `valor no válido en "${k}": solo string, number, boolean o null`};
  }
  try {
    for (const k of claves) objetivo.setDynamicProperty(k, obj[k] === null ? undefined : obj[k]);
  } catch (e) { return {ok: false, error: `no se pudo aplicar: ${e && e.message ? e.message : e}`}; }
  return {ok: true, claves};
}

/**
 * ¿Hay que reconstruir el formulario? Solo si cambia el formulario abierto (por id).
 * `idPrevio === undefined` significa "aún no se ha pintado nada": la primera vez se pinta aunque no haya formulario
 * (así sale "(ningún formulario abierto)"); sin formulario el id es `null`.
 */
export function decidirRender(idPrevio, form) {
  const id = form ? form.id : null;
  return {renderizar: id !== idPrevio, id};
}

/** Corta el bucle de ticks tras `limite` errores idénticos seguidos. */
export function crearVigilanteErrores(limite = 3) {
  let ultimo; let n = 0;
  return (mensaje) => {
    n = mensaje === ultimo ? n + 1 : 1;
    ultimo = mensaje;
    return n >= limite;
  };
}
