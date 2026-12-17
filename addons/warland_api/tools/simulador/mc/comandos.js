// `runCommand`/`runCommandAsync` acotados: un subconjunto fijo de comandos convertido en las mismas marcas
// que la llamada de API equivalente (con `via: 'comando'`). Todo lo demás deja una marca `comando_no_simulado`
// y un aviso agrupado por nombre de comando; nunca se ignora en silencio ni lanza. Isomorfo (sin node:*).
// No importa `mundo.js` (evita un ciclo): reconoce el origen por sus miembros con `in` (no dispara el aviso del proxy).
import {sim} from './nucleo.js';
import {registrarMarca} from './marcas.js';
import {avisarEnSumidero, PROFUNDIDAD_MAXIMA} from './eventos_bp.js';

export const MAX_CARACTERES = 512;
export const MAX_ARGUMENTOS = 32;
const VIA = {via: 'comando'};
const EASING = new Set(['InBack', 'InBounce', 'InCirc', 'InCubic', 'InElastic', 'InExpo', 'InOutBack', 'InOutBounce', 'InOutCirc',
  'InOutCubic', 'InOutElastic', 'InOutExpo', 'InOutQuad', 'InOutQuart', 'InOutQuint', 'InOutSine', 'InQuad',
  'InQuart', 'InQuint', 'InSine', 'Linear', 'OutBack', 'OutBounce', 'OutCirc', 'OutCubic', 'OutElastic',
  'OutExpo', 'OutQuad', 'OutQuart', 'OutQuint', 'OutSine', 'Spring']);

let enlace = {enviarScriptEvent: () => {}};
/** `server.js` aporta cómo encolar un scriptevent (misma entrega que `system.sendScriptEvent`). */
export function conectarComandos(opciones) { enlace = {...enlace, ...opciones}; }

let profundidad = 0;
sim.alReiniciar.push(() => { profundidad = 0; });

class NoSoportado extends Error {}
const no = (motivo) => { throw new NoSoportado(motivo); };

/** Trocea por espacios respetando comillas dobles y corchetes de selector. Lanza NoSoportado si quedan abiertos. */
function trocear(texto) {
  const tokens = [];
  let actual = '';
  let hay = false;
  let comillas = false;
  let corchetes = 0;
  for (const c of texto) {
    if (c === '"') { comillas = !comillas; hay = true; continue; }
    if (!comillas) {
      if (c === '[' || c === '{') corchetes++;
      else if (c === ']' || c === '}') corchetes--;
      if (/\s/.test(c) && corchetes <= 0) {
        if (hay) { tokens.push(actual); actual = ''; hay = false; }
        continue;
      }
    }
    actual += c;
    hay = true;
  }
  if (comillas) no('comillas sin cerrar');
  if (corchetes !== 0) no('corchetes sin cerrar');
  if (hay) tokens.push(actual);
  return tokens;
}

const esDimension = (o) => o && typeof o === 'object' && 'getPlayers' in o && !('dimension' in o);
const dimensionDe = (o) => (esDimension(o) ? o : o.dimension);
const esJugador = (e) => e.typeId === 'minecraft:player';

function numero(t, nombre) {
  const n = Number(t);
  if (t === undefined || t === '' || !Number.isFinite(n)) no(`${nombre} no es un número: ${String(t).slice(0, 30)}`);
  return n;
}

/** Entidades que designa un selector o un nombre de jugador. */
function resolver(sel, origen) {
  if (sel === undefined) no('falta el destinatario');
  const dim = dimensionDe(origen);
  const m = /^@([a-z]+)(?:\[(.*)\])?$/s.exec(sel);
  if (!m) { // nombre de jugador
    if (sel.startsWith('@')) no(`selector no soportado ${sel.slice(0, 40)}`);
    return dim.getPlayers().filter((p) => p.name === sel);
  }
  const [, tipoSel, cuerpo] = m;
  if (!['s', 'a', 'p', 'e'].includes(tipoSel)) no(`selector no soportado @${tipoSel}`);
  const filtro = {tags: []};
  if (cuerpo !== undefined && cuerpo.trim() !== '') {
    for (const par of cuerpo.split(',')) {
      const i = par.indexOf('=');
      const k = (i < 0 ? par : par.slice(0, i)).trim();
      const v = i < 0 ? '' : par.slice(i + 1).trim();
      if (k === 'type' && v && !v.startsWith('!')) filtro.type = v.includes(':') ? v : `minecraft:${v}`;
      else if (k === 'tag' && v && !v.startsWith('!')) filtro.tags.push(v);
      else if (k === 'r') {
        filtro.r = numero(v, 'r');
        if (filtro.r < 0) no('r negativo');
      } else no(`argumento de selector no soportado ${k.slice(0, 30)}`);
    }
  }
  let lista;
  if (tipoSel === 's') lista = esDimension(origen) ? [] : [origen];
  else if (tipoSel === 'a' || tipoSel === 'p') lista = dim.getPlayers();
  else lista = dim.getEntities();
  if (filtro.type !== undefined) lista = lista.filter((e) => e.typeId === filtro.type);
  if (filtro.tags.length) lista = lista.filter((e) => filtro.tags.every((t) => e.hasTag(t)));
  if (filtro.r !== undefined) {
    if (esDimension(origen)) no('r sin posición de origen');
    const o = origen.location;
    lista = lista.filter((e) => Math.hypot(e.location.x - o.x, e.location.y - o.y, e.location.z - o.z) <= filtro.r);
  }
  if (tipoSel === 'p') {
    if (esDimension(origen)) return lista.slice(0, 1);
    const o = origen.location;
    const d = (e) => Math.hypot(e.location.x - o.x, e.location.y - o.y, e.location.z - o.z);
    return [...lista].sort((a, b) => d(a) - d(b)).slice(0, 1);
  }
  return lista;
}

function soloJugadores(lista) {
  if (lista.some((e) => !esJugador(e))) no('el destinatario debe ser un jugador');
  return lista;
}

function maximoArgumentos(args, max) {
  if (args.length > max) no(`argumentos de más (máximo ${max})`);
}

// --- Comandos ---

function cmdPlayanimation(args, origen) {
  maximoArgumentos(args, 6);
  if (args.length < 2) no('falta la animación');
  const [sel, nombre, nextState, blend, stop, controlador] = args;
  const opciones = {};
  if (nextState !== undefined) opciones.nextState = nextState;
  if (blend !== undefined) opciones.blendOutTime = numero(blend, 'blend_out_time');
  if (stop !== undefined) opciones.stopExpression = stop;
  if (controlador !== undefined) opciones.controller = controlador;
  const objetivos = resolver(sel, origen);
  for (const e of objetivos) e._reproducirAnimacion(nombre, opciones, VIA);
  return objetivos;
}

function posicionSonido(args, origen) {
  const partes = args.slice(0, 3);
  const o = esDimension(origen) ? undefined : origen.location;
  const ejes = ['x', 'y', 'z'];
  const r = {};
  partes.forEach((t, i) => {
    if (t.startsWith('^')) no('coordenadas locales ^ no soportadas');
    if (t.startsWith('~')) {
      if (!o) no('posición relativa sin origen');
      r[ejes[i]] = o[ejes[i]] + (t.length > 1 ? numero(t.slice(1), 'posición') : 0);
    } else r[ejes[i]] = numero(t, 'posición');
  });
  return r;
}

function cmdPlaysound(args, origen) {
  maximoArgumentos(args, 7);
  if (args.length < 1) no('falta el sonido');
  const [id, sel, ...resto] = args;
  const objetivos = sel === undefined ? (esDimension(origen) ? [] : [origen]) : resolver(sel, origen);
  soloJugadores(objetivos);
  const opciones = {};
  if (resto.length) {
    if (resto.length < 3) no('posición incompleta');
    opciones.location = posicionSonido(resto, origen);
  }
  if (resto[3] !== undefined) opciones.volume = numero(resto[3], 'volumen');
  if (resto[4] !== undefined) opciones.pitch = numero(resto[4], 'tono');
  if (resto[5] !== undefined) {
    numero(resto[5], 'volumenMin');
    registrarMarca('comando_no_simulado', {comando: 'playsound', motivo: 'volumenMin se ignora', ...VIA});
  }
  for (const p of objetivos) p._reproducirSonido(id, opciones, VIA);
  return objetivos;
}

function cmdCamera(args, origen) {
  if (args.length < 2) no('falta la acción de cámara');
  const objetivos = soloJugadores(resolver(args[0], origen));
  const [accion, ...resto] = args.slice(1);
  if (accion === 'clear') {
    maximoArgumentos(resto, 0);
    for (const p of objetivos) p._camaraClear(VIA);
  } else if (accion === 'set') {
    if (resto.length < 1) no('falta el preset');
    const [preset, ...mas] = resto;
    const opciones = {};
    if (mas.length) {
      if (mas[0] !== 'ease' || mas.length !== 3) no(`argumento de camera set no soportado ${String(mas[0]).slice(0, 30)}`);
      const tipo = mas[2].split('_').map((s) => s.charAt(0).toUpperCase() + s.slice(1)).join('');
      if (!EASING.has(tipo)) no(`tipo de ease desconocido ${mas[2].slice(0, 30)}`);
      opciones.easeOptions = {easeTime: numero(mas[1], 'ease'), easeType: tipo};
    }
    for (const p of objetivos) p._camaraSet(preset, opciones, VIA);
  } else if (accion === 'fade') {
    const opciones = {};
    for (let i = 0; i < resto.length;) {
      if (resto[i] === 'time' && opciones.fadeTime === undefined && resto.length >= i + 4) {
        opciones.fadeTime = {fadeInTime: numero(resto[i + 1], 'time'), holdTime: numero(resto[i + 2], 'time'), fadeOutTime: numero(resto[i + 3], 'time')};
        i += 4;
      } else if (resto[i] === 'color' && opciones.fadeColor === undefined && resto.length >= i + 4) {
        // El comando usa 0-255; `fadeColor` de la API usa 0-1 (la misma marca que la llamada de API).
        const [red, green, blue] = [1, 2, 3].map((k) => numero(resto[i + k], 'color'));
        if (![red, green, blue].every((c) => c >= 0 && c <= 255)) no('camera fade color: los componentes van de 0 a 255');
        opciones.fadeColor = {red: red / 255, green: green / 255, blue: blue / 255};
        i += 4;
      } else no(`argumento de camera fade no soportado ${String(resto[i]).slice(0, 30)}`);
    }
    for (const p of objetivos) p._camaraFade(opciones, VIA);
  } else no(`camera ${String(accion).slice(0, 30)} no soportado`);
  return objetivos;
}

function cmdEvent(args, origen) {
  if (args[0] !== 'entity' || args.length !== 3) no('se espera: event entity <entidad> <evento>');
  if (profundidad >= PROFUNDIDAD_MAXIMA) no(`profundidad de comandos superior a ${PROFUNDIDAD_MAXIMA}`);
  const objetivos = resolver(args[1], origen);
  const hechos = [];
  profundidad++;
  try {
    for (const e of objetivos) {
      try { e._dispararEvento(args[2], 'comando'); hechos.push(e); } catch (err) { no(`el evento falló: ${err?.message ?? err}`); }
    }
  } finally { profundidad--; }
  return hechos;
}

function cmdScriptevent(args, origen) {
  if (args.length < 1) no('falta el id');
  const id = args[0];
  const mensaje = args.slice(1).join(' ');
  enlace.enviarScriptEvent(id, mensaje, {sourceEntity: esDimension(origen) ? undefined : origen, ...VIA});
  return [origen];
}

function cmdTag(args, origen) {
  if (args.length !== 3) no('se espera: tag <entidad> add|remove <nombre>');
  if (!['add', 'remove'].includes(args[1])) no(`tag ${String(args[1]).slice(0, 30)} no soportado`);
  const objetivos = resolver(args[0], origen);
  for (const e of objetivos) e._etiqueta(args[1] === 'add' ? 'añadir' : 'quitar', args[2], VIA);
  return objetivos;
}

const TABLA = {
  playanimation: cmdPlayanimation, playsound: cmdPlaysound, camera: cmdCamera, event: cmdEvent,
  scriptevent: cmdScriptevent, tag: cmdTag,
};

function rechazar(texto, nombre, motivo, avisos) {
  registrarMarca('comando_no_simulado', {comando: String(texto).slice(0, 120), motivo});
  avisarEnSumidero(avisos, motivo === 'sin destinatarios' ? `comando sin destinatarios: ${nombre}` : `comando no simulado: ${nombre}`);
  return {successCount: 0};
}

/** Ejecuta `texto` con `origen` (Entity, Player o Dimension). Nunca lanza; devuelve `{successCount}`. */
export function ejecutarComando(texto, origen, avisos) {
  if (typeof texto !== 'string') return rechazar(String(texto), '(no es texto)', 'el comando no es texto', avisos);
  if (texto.length > MAX_CARACTERES) return rechazar(texto, texto.trimStart().slice(0, 40).split(/\s/, 1)[0].replace(/^\//, '').toLowerCase() || '(vacío)', 'demasiado largo', avisos);
  const nombreCorto = (texto.replace(/^\s*\/?/, '').split(/\s/, 1)[0] || '(vacío)').slice(0, 40).toLowerCase();
  if (texto.length > MAX_CARACTERES) return rechazar(texto, nombreCorto, 'demasiado largo', avisos);
  let tokens;
  try { tokens = trocear(texto.trim()); } catch (e) {
    if (e instanceof NoSoportado) return rechazar(texto, nombreCorto, e.message, avisos);
    throw e;
  }
  if (tokens.length === 0) return rechazar(texto, '(vacío)', 'comando vacío', avisos);
  if (tokens.length - 1 > MAX_ARGUMENTOS) return rechazar(texto, nombreCorto, 'demasiado largo', avisos);
  const nombre = tokens[0].replace(/^\//, '').toLowerCase();
  const fn = Object.hasOwn(TABLA, nombre) ? TABLA[nombre] : undefined;
  if (!fn) return rechazar(texto, nombre.slice(0, 40), 'comando no simulado', avisos);
  try {
    const objetivos = fn(tokens.slice(1), origen);
    if (objetivos.length === 0) rechazar(texto, nombre, 'sin destinatarios', avisos);
    return {successCount: objetivos.length};
  } catch (e) {
    if (e instanceof NoSoportado) return rechazar(texto, nombre, e.message, avisos);
    return rechazar(texto, nombre, `error interno: ${String(e?.message ?? e).slice(0, 80)}`, avisos);
  }
}

/** `runCommandAsync` simulado: se ejecuta en el acto (supuesto visible en la traza, una vez) y devuelve una promesa. */
export function ejecutarComandoAsync(texto, origen, avisos) {
  avisarEnSumidero(avisos, 'runCommandAsync se ejecuta de forma síncrona en el simulador: el orden de las marcas dentro del tick puede diferir del juego');
  return Promise.resolve(ejecutarComando(texto, origen, avisos));
}
