// Modelo de la pestaña "Animaciones", sin DOM (como `panel.js`): lista de criaturas, paquete, supuestos, eventos del usuario,
// ejecución del motor (el mismo de la CLI, en el navegador) y dibujo con el adaptador isomórfico `dibujo/escena.js`.
// Todo lo que toca el navegador entra inyectado: `peticion(ruta)` (JSON), `leerImagen(url)` (RGBA) y `avisos`.
import {simular, validarEventos, ErrorEscenario, TICKS_POR_SEGUNDO} from '../animacion/linea_tiempo.js';
import {combinarSupuestos, describirSupuestos} from '../animacion/supuestos.js';
import {crearInforme} from '../revisor/informe.js';
import {dibujarFotograma, camaraDeFotograma, crearAnclas, imagenVacia, texturaTransparente, avisoTexturaTransparente, AVISO_IMAGEN_VACIA} from '../dibujo/escena.js';
import {marcasAEventos, SUPUESTO_MEZCLA} from '../animacion/marcas_a_eventos.js';
import {mallasDeFotograma} from '../dibujo/escena.js';
import {rasterizar} from '../dibujo/rasterizador.js';
import {crearSistemaParticulas} from '../dibujo/particulas.js';
import {construirEscenaJuego, fondoDeJuego} from '../dibujo/escena_juego.js';
import {errorCalidad, errorLuz, errorFondo} from '../animacion/calidad.js';

const esObjeto = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const unicos = (l) => [...new Set(l)];
export const TICKS_POR_DEFECTO = 100;
const MAX_FOTOGRAMAS_GUARDADOS = 8000;
const API = '/api/animacion';
const TEXTURAS_JUEGO = {suelo: 'textures/blocks/grass_top', glint: 'textures/misc/enchanted_item_glint'};

/** Desplegable de criaturas: un grupo por addon; las que no tienen geometría salen marcadas (no se pueden dibujar). */
export function opcionesCriaturas(respuesta) {
  const grupos = Array.isArray(respuesta?.grupos) ? respuesta.grupos : [];
  return grupos
    .map((g) => ({
      grupo: String(g.addon),
      opciones: (Array.isArray(g.criaturas) ? g.criaturas : [])
        .map((c) => ({valor: `${c.id}\u0000${c.pack}`, id: c.id, pack: c.pack, texto: `${c.id} (${c.tipo})`, tipo: c.tipo, sinGeometria: !c.geometria}))
        .sort((a, b) => (a.texto < b.texto ? -1 : a.texto > b.texto ? 1 : 0)),
    }))
    .sort((a, b) => (a.grupo < b.grupo ? -1 : a.grupo > b.grupo ? 1 : 0));
}

/** Duración del golpe que fija el propio addon (`v.attack_time / N`), para mostrarla junto al supuesto `golpe_ticks`. */
export function golpeDelAddon(paquete) {
  const f = Array.isArray(paquete?.duracionesFijas) ? paquete.duracionesFijas : [];
  const d = f.find((x) => /attack_time/.test(String(x.query)) && typeof x.valor === 'number' && x.valor > 0);
  return d ? {segundos: d.valor, forma: d.forma} : undefined;
}

const copiaPlana = (o) => JSON.parse(JSON.stringify(o));

/** Mezcla estable por tick: a igual tick, primero los escritos a mano; dentro de cada origen se conserva el orden. */
function mezclar(mano, script) {
  const clave = (e) => (Number.isFinite(e?.tick) ? e.tick : -1);
  return [...mano.map((e, i) => ({e, k: clave(e), o: 0, i})), ...script.map((e, i) => ({e, k: clave(e), o: 1, i}))]
    .sort((x, y) => x.k - y.k || x.o - y.o || x.i - y.i).map((x) => x.e);
}

/**
 * Línea de eventos de un escenario con `script`: los eventos a mano (origen 'escenario', como `ejecutarAnimacion`) mezclados con los que salen de convertir las marcas
 * del script (`marcasAEventos`). No ejecuta el script: `resultadoScript` es lo que devolvió el servidor, así que mover supuestos o
 * propiedades solo vuelve a convertir.
 * @returns {{eventos: object[], clientes: object[], marcasAnotadas: object[], eventosScript: object[]}}
 */
export function eventosDeEscenario(escenario, resultadoScript, {propiedadesIniciales = {}, avisos, particulas = false} = {}) {
  const a = esObjeto(escenario?.animacion) ? escenario.animacion : {};
  const mano = [...(Array.isArray(a.eventos) ? a.eventos : []), ...Object.entries(a.variables ?? {}).map(([clave, valor]) => ({tick: 0, tipo: 'variable', clave, valor}))]
    .map((e) => (esObjeto(e) ? {...e, origen: e.origen ?? 'escenario'} : e));
  if (!resultadoScript) return {eventos: mano, clientes: [], marcasAnotadas: [], eventosScript: []};
  const observa = a.script?.observa ?? escenario?.script?.observa;
  const conv = marcasAEventos(resultadoScript, {observa: Array.isArray(observa) ? observa : [observa], propiedadesIniciales, avisos, particulas});
  return {eventos: mezclar(mano, conv.eventos), clientes: conv.clientes, marcasAnotadas: conv.marcasAnotadas, eventosScript: conv.eventos};
}

/** Clientes del script con los manuales del escenario encima, por nombre (como `ejecutarAnimacion`). */
function combinarClientes(observados, manuales) {
  if (!Array.isArray(manuales)) return observados;
  const salida = observados.map((o) => ({...o, ...(manuales.find((m) => m?.nombre === o.nombre) ?? {})}));
  for (const m of manuales) if (!observados.some((o) => o.nombre === m?.nombre)) salida.push(m);
  return salida;
}

const textoMarca = (m) => {
  switch (m.tipo) {
    case 'propiedad': case 'propiedad_override': return `${m.clave} = ${JSON.stringify(m.valor)}`;
    case 'propiedad_override_quitar': return `${m.clave} (se quita)`;
    case 'sonido': return String(m.id ?? '');
    case 'camara': return `${m.preset ?? m.accion ?? ''}${m.accion && m.preset ? ` (${m.accion})` : ''}`;
    case 'animacion': return String(m.nombre ?? '');
    case 'evento': return String(m.evento ?? '');
    case 'scriptevent': return String(m.id ?? '');
    case 'aviso': return String(m.texto ?? '');
    default: return '';
  }
};

/** Copia del paquete con las propiedades iniciales como valores por defecto (el original no se toca). */
function conPropiedades(paquete, propiedades) {
  const previas = esObjeto(paquete.descripcion?.propiedades) ? paquete.descripcion.propiedades : {};
  const nuevas = {...previas};
  for (const [k, valor] of Object.entries(propiedades)) nuevas[k] = {...(esObjeto(previas[k]) ? previas[k] : {tipo: typeof valor}), defecto: valor};
  return {...paquete, descripcion: {...paquete.descripcion, propiedades: nuevas}};
}

export const INTERVALO_SONDEO_MS = 500;
const FASES_VIDEO = {simulacion: 'Simulando', audio: 'Preparando el audio', codificacion: 'Codificando'};
/** Textos de la barra de progreso de la exportación; `p` es null hasta el primer sondeo (la fase inicial es la simulación). */
export function textoProgresoVideo(p, nombre) {
  const fase = FASES_VIDEO[p?.fase] ?? 'Generando';
  const avance = p && Number.isFinite(p.hechos) && Number.isFinite(p.total) && p.total > 0 ? ` (${p.hechos}/${p.total})` : '';
  return {
    texto: `${fase} vídeo de ${nombre}${avance}… con calidad juego puede tardar un par de minutos`,
    aviso: !p || p.fase === 'simulacion' ? 'En esta fase la cancelación se aplica al terminar la simulación.' : null,
  };
}
const TEMPORIZADOR = {cada: (fn, ms) => { const id = setInterval(fn, ms); return () => clearInterval(id); }};

/**
 * @param {{peticion: (ruta: string) => Promise<{estado: number, cuerpo?: any}>, leerImagen?: (url: string) => Promise<{ancho: number, alto: number, rgba: Uint8Array}>,
 *          avisos?: {aviso?(texto: string): void, error?(texto: string): void}, alCambiar?: () => void}} deps
 */
export function crearControlAnimaciones({peticion, leerImagen, avisos, alCambiar, temporizador = TEMPORIZADOR} = {}) {
  let escenarioActual; // escenario aplicado (de /api/animacion/escenarios)
  let resultadoScript; // lo que devolvió POST /api/animacion/script; no se vuelve a pedir al mover supuestos
  let conversion;      // {eventos, clientes, marcasAnotadas, eventosScript} de la última ejecución
  const propios = new Set();
  const avisosValidacion = new Map();
  const errores = new Set();
  let versionDiagnosticos = 0;
  const avisar = (texto) => {
    if (propios.has(texto)) return;
    propios.add(texto);
    avisos?.aviso?.(texto);
  };
  const avisarValidacion = (clave, texto) => {
    if (avisosValidacion.get(clave) === texto) return;
    avisosValidacion.set(clave, texto);
    avisos?.aviso?.(texto);
  };
  const informarError = (texto) => {
    if (errores.has(texto)) return;
    errores.add(texto);
    if (avisos?.error) avisos.error(texto);
    else avisos?.aviso?.(texto);
  };
  const cambio = () => alCambiar?.();

  let lista = {fuentes: [], grupos: [], avisos: []};
  let escenarios = [];
  let criatura; // {id, pack}
  let paquete;
  let cambiosSupuestos = {};
  let propiedades = {}; // valores iniciales puestos por el usuario o el escenario
  let eventosEscenario = [];
  let eventosUsuario = [];
  let animacionElegida;
  let variables = {};
  let opciones = {hastaTick: TICKS_POR_DEFECTO, variante: 0, vista: 'tercera', clientes: undefined, observar: undefined};
  let traza;
  let avisosMotor = [];
  let avisosScript = []; // avisos y recorte que devolvió el servidor al ejecutar el script
  let supuestosScript = [];
  let avisosSonidos = [];
  let sucio = true;
  const texturas = new Map(); // `${id}\0${pack}\0${ruta}` → {ancho, alto, rgba} | null | 'pendiente'
  let pendientes = 0;
  let avisosDibujo = [];
  const vacios = new Map(); // `${cliente}\0${t_s}` → ¿la imagen salió vacía? (solo con todas las texturas cargadas)
  const vanilla = new Map(); // ruta vanilla → {ancho, alto, rgba} | null (404: no se repite) | 'pendiente'
  let supuestosDibujo = []; // supuestos del perfil 'juego' del último dibujo
  let claveCalidad = 'basica';
  const sistemas = new Map(); // nombre de cliente → {sistema, avisos}; uno por traza, perfil y paquete
  let particulasPedidas = new Set(); // claves de ids ya pedidas al servidor con `particulas=`
  let avisosParticulas = []; // avisos del servidor al resolver partículas; solo en juego
  let idsParticulas = []; // ids de script pedidos (también viajan en `/textura`)
  let perfilActual = 'basica'; // con 'juego' las peticiones llevan siempre `particulas=`
  let pasadasEntidad = 0; // pasadas extra de "entidad vacía" con calidad juego (para las pruebas)

  function limpiarDiagnosticos({conservarAvisos = false} = {}) {
    versionDiagnosticos += 1;
    errores.clear();
    avisosScript = [];
    avisosMotor = [];
    avisosDibujo = [];
    supuestosDibujo = [];
    claveCalidad = 'basica';
    sistemas.clear();
    vacios.clear();
    if (!conservarAvisos) {
      propios.clear();
      avisosValidacion.clear();
    }
  }

  const pedir = async (ruta, opciones) => {
    try { return await (opciones ? peticion(ruta, opciones) : peticion(ruta)); } catch (e) { return {estado: 0, cuerpo: {error: e && e.message ? e.message : String(e)}}; }
  };

  async function cargarLista() {
    const r = await pedir(`${API}/criaturas`);
    if (r.estado === 200 && esObjeto(r.cuerpo)) lista = {fuentes: r.cuerpo.fuentes ?? [], grupos: r.cuerpo.grupos ?? [], avisos: r.cuerpo.avisos ?? []};
    else {
      lista = {fuentes: [], grupos: [], avisos: []};
      informarError(`no se pudo cargar la lista de criaturas (${r.estado || 'sin respuesta'}${r.cuerpo?.error ? `: ${r.cuerpo.error}` : ''})`);
    }
    const e = await pedir(`${API}/escenarios`);
    escenarios = e.estado === 200 && Array.isArray(e.cuerpo?.escenarios) ? e.cuerpo.escenarios : [];
    return lista;
  }

  async function cargarCriatura(id, pack) {
    const version = versionDiagnosticos;
    const q = `id=${encodeURIComponent(id)}${pack ? `&pack=${encodeURIComponent(pack)}` : ''}`;
    const r = await pedir(`${API}/criatura?${q}`);
    if (version !== versionDiagnosticos) return null;
    if (r.estado !== 200 || !esObjeto(r.cuerpo)) {
      informarError(`no se pudo cargar la criatura ${id} (${r.estado || 'sin respuesta'}${r.cuerpo?.error ? `: ${r.cuerpo.error}` : ''})`);
      return null;
    }
    paquete = r.cuerpo;
    criatura = {id, pack: pack ?? paquete.pack};
    particulasPedidas = new Set();
    idsParticulas = [];
    avisosParticulas = [];
    limpiarDiagnosticos();
    limpiarEscenario();
    return paquete;
  }

  function limpiarEscenario() {
    cambiosSupuestos = {};
    propiedades = {};
    eventosEscenario = [];
    eventosUsuario = [];
    animacionElegida = undefined;
    variables = {};
    escenarioActual = undefined;
    resultadoScript = undefined;
    conversion = undefined;
    opciones = {hastaTick: TICKS_POR_DEFECTO, variante: 0, vista: 'tercera', clientes: undefined, observar: undefined};
    supuestosScript = [];
    avisosSonidos = [];
    sucio = true;
  }

  const claveCriatura = (id, pack) => `${id}\u0000${pack ?? ''}\u0000`;

  /** Imagen de una textura de la criatura; `null` con aviso si no se puede leer. */
  async function cargarTextura(id, ruta) {
    const version = versionDiagnosticos;
    const pack = criatura?.pack;
    const k = claveCriatura(id, pack) + ruta;
    if (texturas.has(k)) {
      const textura = texturas.get(k);
      return textura === 'pendiente' ? null : textura;
    }
    texturas.set(k, 'pendiente');
    pendientes += 1;
    let img = null;
    try {
      if (!leerImagen) throw new Error('sin lector de imágenes');
      img = await leerImagen(`${API}/textura?id=${encodeURIComponent(id)}&ruta=${encodeURIComponent(ruta)}${pack ? `&pack=${encodeURIComponent(pack)}` : ''}${perfilActual === 'juego' ? `&particulas=${encodeURIComponent(idsParticulas.join(','))}` : ''}`);
    } catch (e) {
      if (version === versionDiagnosticos) avisar(`textura ${ruta}: ${e && e.message ? e.message : e}`);
    }
    if (!img && version !== versionDiagnosticos) texturas.delete(k);
    else texturas.set(k, img ?? null);
    pendientes -= 1;
    cambio();
    return img ?? null;
  }

  /** Para el dibujo: devuelve lo ya cargado o `null` y la pide en segundo plano. */
  function texturaDe(ruta) {
    if (!criatura) return null;
    const k = claveCriatura(criatura.id, criatura.pack) + ruta;
    if (!texturas.has(k)) cargarTextura(criatura.id, ruta);
    const v = texturas.get(k);
    return v && v !== 'pendiente' ? v : null;
  }

  const supuestosCombinados = (informe) => combinarSupuestos(cambiosSupuestos, informe);

  function supuestos() {
    return describirSupuestos(supuestosCombinados(undefined));
  }

  function fijarSupuesto(clave, valor) {
    const informe = crearInforme();
    const antes = combinarSupuestos({[clave]: valor}, informe);
    const r = informe.resultado();
    if (r.avisos.length) {
      avisarValidacion(`supuesto:${clave}`, `supuesto ${clave}: ${r.avisos.join('; ')}`);
      return false;
    }
    avisosValidacion.delete(`supuesto:${clave}`);
    const defecto = combinarSupuestos({}, undefined)[clave];
    if (JSON.stringify(antes[clave]) === JSON.stringify(defecto)) delete cambiosSupuestos[clave];
    else cambiosSupuestos[clave] = valor;
    sucio = true;
    return true;
  }

  function fijarPropiedad(clave, valor) {
    if (typeof clave !== 'string' || !clave || !['number', 'string', 'boolean'].includes(typeof valor)) { avisar(`propiedad ${clave}: valor no válido`); return false; }
    propiedades[clave] = valor;
    sucio = true;
    return true;
  }

  function disparar(evento) {
    const informe = crearInforme();
    try { validarEventos([evento], informe, Math.max(opciones.hastaTick, Number.isInteger(evento?.tick) ? evento.tick : 0)); } catch (e) {
      avisar(`evento no válido: ${e.message}`);
      return false;
    }
    if (Number.isInteger(evento.tick) && evento.tick > opciones.hastaTick) opciones.hastaTick = Math.min(evento.tick, 12000);
    eventosUsuario.push({...evento, origen: 'escenario'});
    sucio = true;
    if (evento.tipo === 'sonido') cargarSonidosDeEventos([evento]).catch(() => {});
    return true;
  }

  const hayEventosAnadidos = () => eventosUsuario.length > 0;
  const limpiarEventos = () => { eventosUsuario = []; sucio = true; };

  function fijarOpciones(cambios) {
    for (const [k, v] of Object.entries(cambios)) {
      if (k === 'hastaTick' && !(Number.isInteger(v) && v >= 1 && v <= 12000)) { avisarValidacion(k, `hastaTick: se esperaba un entero entre 1 y 12000 (recibido ${JSON.stringify(v)})`); continue; }
      if (k === 'vista' && v !== 'tercera' && v !== 'primera' && v !== 'mano') { avisarValidacion(k, `vista: 'tercera', 'primera' o 'mano' (recibido ${JSON.stringify(v)})`); continue; }
      if (k === 'variante' && !Number.isInteger(v)) { avisarValidacion(k, `variante: se esperaba un entero (recibido ${JSON.stringify(v)})`); continue; }
      avisosValidacion.delete(k);
      opciones[k] = v;
    }
    sucio = true;
  }

  /** Animaciones y controladores que `description.animations` ofrece como animación extra desde el tick 0. */
  function animacionesDisponibles() {
    const a = esObjeto(paquete?.descripcion?.animaciones) ? paquete.descripcion.animaciones : {};
    return Object.entries(a).map(([corto, id]) => ({nombre: corto, id, tipo: paquete.controladores && Object.hasOwn(paquete.controladores, id) ? 'controlador' : 'animación'}))
      .sort((x, y) => (x.nombre < y.nombre ? -1 : 1));
  }
  function elegirAnimacion(nombre) {
    animacionElegida = nombre || undefined;
    sucio = true;
  }

  /** Pide al servidor la duración y el .ogg de los sonidos de eventos que el paquete aún no trae; los fusiona en `paquete.sonidos`. */
  async function cargarSonidosDeEventos(eventos) {
    if (!paquete || !criatura) return;
    const ids = [...new Set((eventos ?? []).filter((e) => e && e.tipo === 'sonido' && typeof e.id === 'string' && e.id && !Object.hasOwn(paquete.sonidos ?? {}, e.id)).map((e) => e.id))].slice(0, 32);
    if (!ids.length) return;
    const q = `id=${encodeURIComponent(criatura.id)}${criatura.pack ? `&pack=${encodeURIComponent(criatura.pack)}` : ''}&sonidos=${encodeURIComponent(ids.join(','))}`;
    const version = versionDiagnosticos;
    const r = await pedir(`${API}/criatura?${q}`);
    if (version !== versionDiagnosticos) return;
    if (r.estado !== 200 || !esObjeto(r.cuerpo?.sonidos)) { avisar(`no se pudieron resolver los sonidos de los eventos (${r.estado || 'sin respuesta'})`); return; }
    paquete = {...paquete, sonidos: {...(paquete.sonidos ?? {}), ...r.cuerpo.sonidos}};
    avisosSonidos = unicos([...avisosSonidos, ...(r.cuerpo.avisos ?? [])]);
    sucio = true;
  }

  /**
   * Con 'juego': pide al servidor las partículas de clips y controladores (siempre con `particulas=`, aun vacío) y las de los eventos con id
   * completo que el paquete aún no trae; las fusiona en el paquete. Una respuesta 200 sin `particulas` es normal (ningún id resolvió).
   */
  async function cargarParticulasDeEventos(eventos) {
    if (!paquete || !criatura) return;
    const ids = unicos((eventos ?? []).filter((e) => e && e.tipo === 'particula' && typeof e.id === 'string' && e.id.includes(':') && !Object.hasOwn(paquete.particulas ?? {}, e.id)).map((e) => e.id)).sort().slice(0, 32);
    const clave = ids.join(',');
    if (particulasPedidas.has(clave)) return;
    particulasPedidas.add(clave);
    idsParticulas = unicos([...idsParticulas, ...ids]).sort().slice(0, 32);
    const q = `id=${encodeURIComponent(criatura.id)}${criatura.pack ? `&pack=${encodeURIComponent(criatura.pack)}` : ''}&particulas=${encodeURIComponent(idsParticulas.join(','))}`;
    const version = versionDiagnosticos;
    pendientes += 1; // mientras llegan no se guardan avisos de dibujo
    let r;
    try { r = await pedir(`${API}/criatura?${q}`); } finally { pendientes -= 1; }
    if (version !== versionDiagnosticos) return;
    if (r.estado !== 200 || !esObjeto(r.cuerpo)) avisar(`no se pudieron resolver las partículas (${r.estado || 'sin respuesta'})`);
    else if (esObjeto(r.cuerpo.particulas)) {
      paquete = {...paquete, particulas: {...(paquete.particulas ?? {}), ...r.cuerpo.particulas}, texturas: {...(paquete.texturas ?? {}), ...(r.cuerpo.texturas ?? {})},
        efectosParticula: {...(paquete.efectosParticula ?? {}), ...(r.cuerpo.efectosParticula ?? {})}};
      // aparte de `paquete.avisos`: solo se muestran con calidad juego (basica queda como antes)
      avisosParticulas = unicos([...avisosParticulas, ...(r.cuerpo.avisos ?? []).filter((t) => !(paquete.avisos ?? []).includes(t))]);
      sistemas.clear();
    }
    cambio();
  }

  /** Ejecuta el script del escenario en el servidor (una sola vez por escenario; el resultado se guarda). Un fallo se publica en el canal de errores. */
  async function cargarScript(esc, {forzar = false} = {}) {
    resultadoScript = undefined;
    conversion = undefined;
    avisosScript = []; supuestosScript = [];
    const cuerpo = {escenario: esc.nombre, ...(typeof esc.origen === 'string' ? {origen: esc.origen} : {}), ...(forzar ? {forzar: true} : {})};
    const version = versionDiagnosticos;
    const r = await pedir(`${API}/script`, {metodo: 'POST', cuerpo});
    if (version !== versionDiagnosticos) return;
    if (r.estado === 200 && esObjeto(r.cuerpo) && Array.isArray(r.cuerpo.marcas)) {
      resultadoScript = r.cuerpo;
      for (const e of r.cuerpo.errores ?? []) informarError(`script: ${e}`);
      avisosScript = (Array.isArray(r.cuerpo.avisos) ? r.cuerpo.avisos : []).filter((a) => typeof a === 'string');
      if (r.cuerpo.recortado === true) avisosScript.push('script: las marcas del script se recortaron (recortado); la línea de tiempo no las tiene todas');
      supuestosScript = (Array.isArray(r.cuerpo.supuestos) ? r.cuerpo.supuestos : []).filter((a) => typeof a === 'string');
    } else {
      informarError(`no se pudo ejecutar el script del escenario ${esc.nombre} (${r.estado || 'sin respuesta'}${r.cuerpo?.error ? `: ${r.cuerpo.error}` : ''})`);
    }
    sucio = true;
    cambio();
    return resultadoScript;
  }

  const MENSAJES_VIDEO = {409: 'Ya hay otra ejecución en curso', 503: 'Falta ffmpeg en el equipo', 410: 'Exportación cancelada'};
  /**
   * Exporta a MP4 el escenario guardado (sin los cambios hechos en la pestaña) con la calidad y la luz dadas.
   * Devuelve `{resultado}`, `{error}` o `{descartado: true}` si el escenario cambió mientras tanto.
   */
  async function exportarVideo({calidad = 'basica', luz, alProgreso} = {}) {
    const esc = escenarioActual;
    if (!esc) return {error: 'No hay escenario seleccionado'};
    const cuerpo = {escenario: esc.nombre, ...(typeof esc.origen === 'string' ? {origen: esc.origen} : {}), calidad, ...(calidad === 'juego' && luz && luz !== 'escenario' ? {luz} : {})};
    // Sondeo del progreso: se salta el tick si el GET anterior sigue en vuelo; se para al volver el POST (también si falla).
    let enVuelo = false;
    let sondeando = true;
    const parar = temporizador.cada(async () => {
      if (enVuelo || !sondeando) return;
      enVuelo = true;
      try {
        const p = await pedir(`${API}/video/progreso`);
        if (sondeando && p.estado === 200 && esObjeto(p.cuerpo)) alProgreso?.(p.cuerpo);
      } finally { enVuelo = false; }
    }, INTERVALO_SONDEO_MS);
    let r;
    try { r = await pedir(`${API}/video`, {metodo: 'POST', cuerpo}); } finally { sondeando = false; parar(); }
    if (esc !== escenarioActual) return {descartado: true};
    if (r.estado === 200 && esObjeto(r.cuerpo) && typeof r.cuerpo.archivo === 'string') return {resultado: r.cuerpo};
    const detalle = Array.isArray(r.cuerpo?.errores) && r.cuerpo.errores.length ? `: ${r.cuerpo.errores.join('; ')}` : '';
    return {error: MENSAJES_VIDEO[r.estado] ?? (r.cuerpo?.error ? `${r.cuerpo.error}${detalle}` : `no se pudo exportar el vídeo (${r.estado || 'sin respuesta'})`)};
  }

  /** Pide cancelar la exportación en curso; la verdad es la respuesta del POST de exportación. */
  async function cancelarExportacion() {
    const r = await pedir(`${API}/video/cancelar`, {metodo: 'POST', cuerpo: {}});
    return {cancelado: r.estado === 200 && r.cuerpo?.cancelado === true};
  }

  /** Aplica un escenario de `/api/animacion/escenarios` (la criatura debe estar cargada); con `script` pide sus marcas al servidor. */
  async function aplicarEscenario(esc) {
    const a = esObjeto(esc?.animacion) ? esc.animacion : {};
    escenarioActual = esc;
    resultadoScript = undefined;
    conversion = undefined;
    avisosScript = []; supuestosScript = [];
    propiedades = {...(a.propiedades ?? {})};
    variables = {...(a.variables ?? {})};
    eventosEscenario = Array.isArray(a.eventos) ? copiaPlana(a.eventos) : [];
    eventosUsuario = [];
    cambiosSupuestos = {};
    for (const [k, v] of Object.entries(a.supuestos ?? {})) fijarSupuesto(k, v);
    if (esObjeto(a.consultas) && Object.keys(a.consultas).length) cambiosSupuestos.consultas = {...a.consultas};
    const ticksScript = esc?.conScript && Number.isInteger(esc.script?.ticks) ? esc.script.ticks : undefined;
    opciones = {hastaTick: Number.isInteger(a.hastaTick) ? a.hastaTick : ticksScript ?? TICKS_POR_DEFECTO, variante: a.variante ?? 0, vista: a.vista ?? 'tercera', clientes: a.clientes ? copiaPlana(a.clientes) : undefined, observar: a.observar, calidad: a.calidad, luz: a.luz};
    sucio = true;
    avisosSonidos = [];
    if (esc?.conScript) {
      if (typeof esc.origen !== 'string') avisar(`el escenario ${esc.nombre} no tiene un origen de scripts entre los del servidor; no se ejecuta el script`);
      else {
        const version = versionDiagnosticos;
        await cargarScript(esc);
        if (version !== versionDiagnosticos) return;
      }
      await cargarSonidosDeEventos([...eventosEscenario, ...(resultadoScript?.marcas ?? []).filter((m) => m?.tipo === 'sonido' && typeof m.id === 'string').map((m) => ({tipo: 'sonido', id: m.id}))]);
      return;
    }
    return cargarSonidosDeEventos(eventosEscenario);
  }

  const propiedadesVigentes = () => {
    const d = esObjeto(paquete?.descripcion?.propiedades) ? paquete.descripcion.propiedades : {};
    return {...Object.fromEntries(Object.entries(d).filter(([, v]) => esObjeto(v) && v.defecto !== undefined).map(([k, v]) => [k, v.defecto])), ...propiedades};
  };

  function ejecutar() {
    if (!paquete) return null;
    vacios.clear();
    const informe = crearInforme();
    let eventos;
    let clientes = opciones.clientes;
    conversion = undefined;
    if (resultadoScript && escenarioActual?.conScript) {
      // Se vuelve a convertir (barato), no a ejecutar el script: las marcas son las del servidor.
      try {
        conversion = eventosDeEscenario({animacion: {eventos: eventosEscenario, variables, script: escenarioActual.script}}, resultadoScript, {propiedadesIniciales: propiedadesVigentes(), avisos: informe, particulas: true});
      } catch (e) {
        informarError(`marcas del script: ${e && e.message ? e.message : e}`);
        traza = null; avisosMotor = []; sucio = false;
        return null;
      }
      informe.supuesto(SUPUESTO_MEZCLA);
      eventos = [...conversion.eventos, ...eventosUsuario];
      clientes = combinarClientes(conversion.clientes, opciones.clientes);
    } else {
      eventos = [...eventosEscenario, ...eventosUsuario];
      for (const [clave, valor] of Object.entries(variables)) eventos.push({tick: 0, tipo: 'variable', clave, valor, origen: 'escenario'});
    }
    if (animacionElegida) eventos.push({tick: 0, tipo: 'animacion', nombre: animacionElegida, origen: 'escenario'});
    const total = (supuestosCombinados(undefined).fps * opciones.hastaTick) / TICKS_POR_SEGUNDO * (opciones.clientes?.length ?? 1);
    try {
      traza = simular({
        paquete: conPropiedades(paquete, propiedades), eventos, supuestos: cambiosSupuestos, clientes, hastaTick: opciones.hastaTick,
        observar: opciones.observar, avisos: informe, variante: opciones.variante, vista: opciones.vista, guardarFotogramas: total <= MAX_FOTOGRAMAS_GUARDADOS, particulas: true,
      });
    } catch (e) {
      informarError(e instanceof ErrorEscenario ? e.message : `motor: ${e && e.message ? e.message : e}`);
      traza = null; // no se muestra la traza anterior como si fuera la actual
      avisosMotor = [];
      sucio = false;
      return null;
    }
    avisosMotor = traza.avisos;
    sistemas.clear();
    sucio = false;
    return traza;
  }
  const trazaActual = () => (sucio ? ejecutar() : traza);

  function estadoEn(t_s, cliente) {
    const tr = trazaActual();
    if (!tr) return null;
    const c = tr.clientes.find((x) => x.nombre === cliente) ?? tr.clientes[0];
    const t = Math.max(0, Number.isFinite(t_s) ? t_s : 0);
    const f = c.fotogramas;
    if (!Array.isArray(f) || !f.length) return tr.reproducirHasta(t, c.nombre);
    let lo = 0; let hi = f.length - 1; let mejor = -1;
    while (lo <= hi) {
      const m = (lo + hi) >> 1;
      if (f[m].t_s <= t + 1e-9) { mejor = m; lo = m + 1; } else hi = m - 1;
    }
    return mejor >= 0 ? f[mejor] : tr.reproducirHasta(t, c.nombre);
  }

  /** Marcas de la línea de tiempo: eventos del servidor (golpe, propiedad, cámara…) y sonidos tal como los oye el cliente. */
  function marcasTiempo(cliente) {
    const tr = trazaActual();
    if (!tr) return [];
    const marcas = [];
    for (const ev of tr.servidor.eventos) {
      if (ev.tipo === 'sonido') continue;
      const texto = ev.tipo === 'propiedad' ? `${ev.clave} = ${ev.valor}` : ev.tipo === 'variable' ? `${ev.clave} = ${ev.valor}` : ev.tipo === 'camara' ? `cámara ${ev.plano}`
        : ev.tipo === 'animacion' ? `animación ${ev.nombre}` : ev.tipo === 'equipar' ? `equipar ${ev.objeto ?? '(nada)'}` : ev.tipo;
      marcas.push({t_s: ev.tick / TICKS_POR_SEGUNDO, tipo: ev.tipo, texto});
    }
    const c = tr.clientes.find((x) => x.nombre === cliente) ?? tr.clientes[0];
    for (const ev of c?.eventos ?? []) if (ev.tipo === 'sonido') marcas.push({t_s: ev.t_s, tipo: 'sonido', texto: ev.id, id: ev.id, ...(ev.archivo ? {archivo: ev.archivo} : {})});
    return marcas.sort((a, b) => a.t_s - b.t_s || (a.tipo < b.tipo ? -1 : 1));
  }

  /** Lista de marcas del script: `{tick, t_s, tipo, texto, destinatario, convertida, motivo?}`; vacía sin script. */
  function marcasScript() {
    trazaActual();
    if (!conversion) return [];
    return conversion.marcasAnotadas.map((m) => {
      const ev = Number.isInteger(m.evento) ? conversion.eventosScript[m.evento] : undefined;
      const para = ev ? (Array.isArray(ev.para) ? ev.para.join(', ') : 'todos') : (typeof m.jugador === 'string' ? m.jugador : Array.isArray(m.jugadores) ? m.jugadores.join(', ') : m.entidad !== undefined ? `entidad ${m.entidad}` : '');
      return {tick: Number.isInteger(m.tick) ? m.tick : -1, t_s: Number.isInteger(m.tick) ? m.tick / TICKS_POR_SEGUNDO : 0, tipo: String(m.tipo), texto: textoMarca(m), destinatario: para, convertida: m.convertida === true, ...(m.motivo ? {motivo: m.motivo} : {})};
    });
  }

  /** Pista "Cámara": los planos (`set`, `clear`, `fade`) que ve el cliente, con su duración o `ease_ticks`. */
  function pistaCamara(cliente) {
    const tr = trazaActual();
    const c = tr?.clientes.find((x) => x.nombre === cliente) ?? tr?.clientes[0];
    if (!c) return [];
    return (c.eventos ?? []).filter((e) => e.tipo === 'camara').map((e) => {
      const dur = Number.isFinite(e.duracion_s) ? e.duracion_s : Number.isFinite(e.ease_ticks) ? e.ease_ticks / TICKS_POR_SEGUNDO : 0;
      return {desde_s: e.t_s, hasta_s: e.t_s + dur, plano: e.plano, accion: e.accion ?? 'set', ...(e.ease_ticks !== undefined ? {ease_ticks: e.ease_ticks} : {}), duracion_s: dur};
    });
  }

  const pistas = (cliente) => {
    const tr = trazaActual();
    const c = tr?.clientes.find((x) => x.nombre === cliente) ?? tr?.clientes[0];
    return c ? c.pistas : [];
  };

  /** URL del `.ogg` de un sonido; `archivo` (el de la marca de la traza) elige el índice, por defecto el primero. */
  const urlSonido = (id, archivo) => {
    const i = typeof archivo === 'string' ? paquete?.sonidos?.[id]?.archivos?.indexOf(archivo) : 0;
    return urlSonidoN(id, i >= 0 ? i : 0);
  };
  const urlSonidoN = (id, n) => `${API}/sonido?id=${encodeURIComponent(criatura.id)}&sonido=${encodeURIComponent(id)}&n=${n}${criatura.pack ? `&pack=${encodeURIComponent(criatura.pack)}` : ''}`;

  /** Textura vanilla (`/vanilla/`, la misma ruta que usa la página de menús) o `null` si falta o aún llega; un 404 se recuerda. */
  function texturaVanilla(ruta) {
    if (!vanilla.has(ruta)) {
      vanilla.set(ruta, 'pendiente');
      pendientes += 1;
      Promise.resolve().then(() => leerImagen(`/vanilla/${ruta.split('/').map(encodeURIComponent).join('/')}`)).catch(() => null).then((img) => {
        vanilla.set(ruta, img ?? null);
        pendientes -= 1;
        cambio();
      });
    }
    const v = vanilla.get(ruta);
    return v && v !== 'pendiente' ? v : null;
  }

  /** Sistema de partículas del cliente (uno por traza); sus avisos de ancla se guardan aparte para reemitirlos en cada dibujo. */
  function sistemaDe(cliente, paqueteConProp, S) {
    const tr = trazaActual();
    const c = tr?.clientes.find((x) => x.nombre === cliente) ?? tr?.clientes[0];
    if (!c) return null;
    if (!sistemas.has(c.nombre)) {
      const avisosAncla = [];
      const anclaDe = crearAnclas({paquete: paqueteConProp, fotogramaEn: (t) => estadoEn(t, c.nombre), posicionObservada: escenarioActual?.script?.posicion_observada ?? null,
        avisos: {aviso: (t) => avisosAncla.push(t), supuesto() {}}});
      const texturaDeParticula = (ruta) => (Object.hasOwn(paquete?.texturas ?? {}, ruta) ? texturaDe(ruta) : texturaVanilla(ruta));
      sistemas.set(c.nombre, {sistema: crearSistemaParticulas({paquete: paqueteConProp, eventos: (c.eventos ?? []).filter((e) => e.tipo === 'particula'), semilla: S.semilla_random, anclaDe, texturaDe: texturaDeParticula}), avisos: avisosAncla});
    }
    return sistemas.get(c.nombre);
  }

  /**
   * Dibuja el fotograma de `t_s`; `pendientes` > 0 si faltan texturas por llegar (se vuelve a pedir al cambiar).
   * Con `calidad: 'juego'` construye la escena como `animacion/ejecutar.mjs`; `luz` y `fondo` mandan sobre los del escenario.
   */
  function dibujar(t_s, {tam = 256, cliente, calidad = 'basica', luz} = {}) {
    const fotograma = estadoEn(t_s, cliente);
    if (!fotograma) return null;
    perfilActual = calidad === 'juego' && !errorCalidad(calidad) ? 'juego' : 'basica';
    if (perfilActual === 'juego') cargarParticulasDeEventos((trazaActual()?.clientes ?? []).flatMap((c) => c.eventos ?? [])).catch(() => {});
    const informe = crearInforme();
    const a = esObjeto(escenarioActual?.animacion) ? escenarioActual.animacion : {};
    let perfil = calidad;
    const mCalidad = errorCalidad(perfil);
    if (mCalidad) { informarError(`calidad: ${mCalidad} (recibido ${JSON.stringify(perfil)})`); perfil = 'basica'; }
    let luzJuego = luz ?? a.luz ?? 'dia';
    avisosValidacion.delete('luz'); avisosValidacion.delete('fondo');
    if (perfil === 'juego' && errorLuz(luzJuego)) { avisarValidacion('luz', `luz: ${errorLuz(luzJuego)} (recibido ${JSON.stringify(luzJuego)}), se usa dia`); luzJuego = 'dia'; }
    let fondoJuego = a.fondo ?? 'cielo';
    if (perfil === 'juego' && errorFondo(fondoJuego)) { avisarValidacion('fondo', `fondo: ${errorFondo(fondoJuego)} (recibido ${JSON.stringify(fondoJuego)}), se usa cielo`); fondoJuego = 'cielo'; }
    // Al cambiar de perfil se olvidan los avisos y supuestos de dibujo del anterior.
    const clave = perfil === 'juego' ? `juego|${JSON.stringify(luzJuego)}|${JSON.stringify(fondoJuego)}` : 'basica';
    if (clave !== claveCalidad) { claveCalidad = clave; avisosDibujo = []; supuestosDibujo = []; vacios.clear(); sistemas.clear(); }
    const S = supuestosCombinados(undefined);
    const paqueteConProp = conPropiedades(paquete, propiedades);
    const camara = camaraDeFotograma({vista: opciones.vista, fotograma, paquete: paqueteConProp, supuestos: S, rotacion: S.camara_rotacion, avisos: informe});
    let img;
    let mallasJuego;
    if (perfil === 'juego') {
      const mallas = mallasJuego = mallasDeFotograma({paquete: paqueteConProp, fotograma, texturaDe, avisos: informe, ocultarRig: camara.vista === 'mano'});
      const texturas = {suelo: texturaVanilla(TEXTURAS_JUEGO.suelo), glint: texturaVanilla(TEXTURAS_JUEGO.glint)};
      const cielo = fondoJuego === 'cielo';
      if (cielo && !texturas.suelo) informe.aviso(`sin ${TEXTURAS_JUEGO.suelo} del cliente vanilla: suelo de color plano`);
      const escena = construirEscenaJuego({mallas, luz: luzJuego, fondo: fondoJuego, texturas, t_s, avisos: informe});
      const entrada = sistemaDe(cliente, paqueteConProp, S);
      if (entrada) {
        const cuadros = entrada.sistema.cuadros(t_s, informe);
        for (const t of entrada.avisos) informe.aviso(t);
        if (cuadros.length) escena.particulas = cuadros;
      }
      img = rasterizar(mallas, camara, {ancho: tam, alto: tam, umbralAlfa: S.umbral_alfa, escena, fondo: fondoDeJuego(fondoJuego)}, informe);
    } else {
      img = dibujarFotograma({paquete: paqueteConProp, fotograma, texturaDe, camara, tam, avisos: informe, umbralAlfa: S.umbral_alfa});
    }
    const r = informe.resultado();
    if (pendientes === 0) {
      avisosDibujo = unicos([...avisosDibujo, ...r.avisos]);
      if (perfil === 'juego') supuestosDibujo = unicos([...supuestosDibujo, ...r.supuestos]);
      // Con 'juego' el cielo y el suelo cubren la imagen: la entidad se juzga en una pasada aparte, sin escena ni fondo (solo su alfa).
      if (perfil === 'juego') {
        // Una pasada por fotograma real (no por cuadro de pantalla), y ninguna cuando ya hay una imagen con entidad.
        const k = `${cliente ?? ''}\u0000${fotograma.t_s ?? t_s}`;
        if (!vacios.has(k) && ![...vacios.values()].includes(false)) {
          pasadasEntidad += 1;
          vacios.set(k, imagenVacia(rasterizar(mallasJuego, camara, {ancho: tam, alto: tam, umbralAlfa: S.umbral_alfa})));
        }
      } else vacios.set(`${cliente ?? ''}\u0000${t_s}`, imagenVacia(img));
    }
    return {...img, pendientes};
  }

  /** Avisos de imagen vacía: solo si todas las imágenes dibujadas (con las texturas ya cargadas) salieron vacías. */
  function avisosImagenVacia() {
    if (!vacios.size || ![...vacios.values()].every(Boolean)) return [];
    const salida = [AVISO_IMAGEN_VACIA];
    const prefijo = claveCriatura(criatura.id, criatura.pack);
    for (const [k, tex] of texturas) {
      if (k.startsWith(prefijo) && texturaTransparente(tex)) salida.push(avisoTexturaTransparente(k.slice(prefijo.length)));
    }
    return salida;
  }

  function avisosVisibles() {
    return unicos([...lista.avisos, ...(paquete?.avisos ?? []), ...propios, ...avisosValidacion.values(), ...(avisos?.error ? [] : errores), ...avisosScript, ...avisosSonidos, ...(claveCalidad.startsWith('juego') ? avisosParticulas : []), ...avisosMotor, ...avisosDibujo, ...avisosImagenVacia()]);
  }
  const supuestosAplicados = () => unicos([...(trazaActual()?.supuestosAplicados ?? []), ...supuestosScript, ...supuestosDibujo]);
  const propiedadesIniciales = () => {
    const d = esObjeto(paquete?.descripcion?.propiedades) ? paquete.descripcion.propiedades : {};
    return Object.entries(d).map(([clave, def]) => ({clave, tipo: def?.tipo, valor: Object.hasOwn(propiedades, clave) ? propiedades[clave] : def?.defecto}));
  };

  return {
    cargarLista, cargarCriatura, limpiarDiagnosticos, limpiarEscenario, cargarTextura, supuestos, fijarSupuesto, fijarPropiedad, disparar, limpiarEventos, hayEventosAnadidos, ejecutar, estadoEn, marcasTiempo,
    fijarOpciones, aplicarEscenario, exportarVideo, cancelarExportacion, marcasScript, pistaCamara, recargarScript: () => (escenarioActual?.conScript ? cargarScript(escenarioActual, {forzar: true}) : undefined), animacionesDisponibles, elegirAnimacion, dibujar, pistas, urlSonido, avisosVisibles, supuestosAplicados, propiedadesIniciales,
    escenario: () => escenarioActual?.nombre, lista: () => lista, escenarios: () => escenarios, paquete: () => paquete, criatura: () => criatura,
    opciones: () => ({...opciones}), duracion_s: () => opciones.hastaTick / TICKS_POR_SEGUNDO, golpeDelAddon: () => golpeDelAddon(paquete),
    texturasPendientes: () => pendientes, pasadasEntidad: () => pasadasEntidad,
  };
}
