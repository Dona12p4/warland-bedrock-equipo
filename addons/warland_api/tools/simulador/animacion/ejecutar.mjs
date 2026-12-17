// Ejecuta un escenario de animación: construye el paquete, corre la línea de tiempo y dibuja las capturas a PNG.
// Nada se escribe fuera de `dirSalida`; la traza solo lleva nombres relativos de archivo y textos sin rutas absolutas.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {construirPaquete, conSonidos, conParticulas, bytesTextura} from './paquete.mjs';
import {simular, ErrorEscenario, TICKS_POR_SEGUNDO} from './linea_tiempo.js';
import {SUPUESTOS_POR_DEFECTO} from './supuestos.js';
import {crearInforme} from '../revisor/informe.js';
import {mallasDeFotograma, camaraDeFotograma, crearAnclas, imagenVacia, texturaTransparente, avisoTexturaTransparente, AVISO_IMAGEN_VACIA} from '../dibujo/escena.js';
import {rasterizar} from '../dibujo/rasterizador.js';
import {crearSistemaParticulas} from '../dibujo/particulas.js';
import {decodificarImagen} from '../packs/imagen.mjs';
import {pngDesdeRgba} from '../muestras/png.mjs';
import {sinRutas} from '../sin_rutas.mjs';
import {propiedadesPorDefecto} from './escenario_animacion.mjs';
import {correrScript} from './corredor_scripts.mjs';
import {validarBloqueScript} from './bloque_script.mjs';
import {marcasAEventos, posicionObservadaDe, SUPUESTO_MEZCLA} from './marcas_a_eventos.js';
import {errorCalidad, errorFondo} from './escenario_animacion.mjs';
import {construirEscenaJuego, fondoDeJuego} from '../dibujo/escena_juego.js';
import {describirPerfil, CALIBRADO, PERFIL_JUEGO} from '../dibujo/perfil_juego.js';
import {cargarTexturasJuego} from '../render/texturas_juego.mjs';

export const TAM_POR_DEFECTO = 256;
const limpio = (t) => sinRutas(t, {generico: true});
const esObjeto = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const seguro = (t) => String(t).replace(/[^A-Za-z0-9_-]/g, '_');
const unico = (lista) => [...new Set(lista)];

/** Copia del paquete con las propiedades del escenario como valores por defecto (el original no se toca). */
function conPropiedades(paquete, propiedades, informe) {
  const previas = esObjeto(paquete.descripcion?.propiedades) ? paquete.descripcion.propiedades : {};
  const nuevas = {...previas};
  for (const [k, valor] of Object.entries(propiedades ?? {})) {
    if (!Object.hasOwn(previas, k)) informe.aviso(`propiedad ${k}: el escenario la fija pero la criatura no la declara`);
    nuevas[k] = {...(esObjeto(previas[k]) ? previas[k] : {tipo: typeof valor}), defecto: valor};
  }
  return {...paquete, descripcion: {...paquete.descripcion, propiedades: nuevas}};
}

export function texturaDeFuente(f, cache, informe) {
  return (ruta) => {
    if (cache.has(ruta)) return cache.get(ruta);
    let tex = null;
    try {
      tex = decodificarImagen(bytesTextura(f, ruta).bytes, 'textura.png');
    } catch (e) { informe.aviso(`textura ${ruta}: ${e.message}`); }
    cache.set(ruta, tex);
    return tex;
  };
}

/** Lista de capturas `{cliente, tick, t_s}` sin repetidos; sin `cliente` valen para todos. */
export function resolverCapturas(a, nombres, hastaTick = a.hastaTick) {
  const pedidas = a.capturas ?? [{tick: 0}, {tick: hastaTick}];
  const vistos = new Set();
  const salida = [];
  for (const c of pedidas) {
    const tick = c.tick !== undefined ? c.tick : Math.round(c.t_s * TICKS_POR_SEGUNDO);
    const t_s = c.tick !== undefined ? c.tick / TICKS_POR_SEGUNDO : c.t_s;
    for (const cliente of c.cliente !== undefined ? [c.cliente] : nombres) {
      const k = `${cliente}\0${tick}`;
      if (vistos.has(k)) continue;
      vistos.add(k);
      salida.push({cliente, tick, t_s});
    }
  }
  return salida;
}


/** Mezcla estable por tick: a igual tick, primero la mano; dentro de cada origen se conserva el orden. */
function mezclar(mano, script) {
  const clave = (e) => (Number.isFinite(e?.tick) ? e.tick : -1);
  return [...mano.map((e, i) => ({e, k: clave(e), o: 0, i})), ...script.map((e, i) => ({e, k: clave(e), o: 1, i}))]
    .sort((x, y) => x.k - y.k || x.o - y.o || x.i - y.i).map((x) => x.e);
}

/** Combina por nombre los clientes observados del script con los de `animacion.clientes` (estos mandan en los campos que traen). */
function combinarClientes(observados, manuales) {
  if (manuales === undefined) return observados;
  const salida = observados.map((o) => ({...o, ...(manuales.find((m) => m?.nombre === o.nombre) ?? {})}));
  for (const m of manuales) if (!observados.some((o) => o.nombre === m?.nombre)) salida.push(m);
  return salida;
}

/**
 * Ejecuta el bloque `script` (proceso hijo). Los fallos del corredor (BP sin JavaScript compilado, origen ilegible,
 * hijo caído) vuelven como `errores` del resultado; la validación del bloque lanza `ErrorEscenario` (código 1 en la CLI).
 */
export async function ejecutarBloque(a, entorno, semilla, archivo) {
  const script = a.script;
  const origen = entorno.origen;
  if (origen === undefined && entorno.confiarOrigen !== true) {
    throw new ErrorEscenario('script.origen: el escenario no puede elegir el origen de los scripts en este contexto (el llamador debe dar un origen ya resuelto)');
  }
  try { validarBloqueScript(origen ? {...script, origen} : script, `${archivo}: animacion`); } catch (e) { throw new ErrorEscenario(limpio(e.message)); }
  try {
    return await correrScript({script, origen, archivo, router: entorno.router ?? {}, semilla, mundoPorDefecto: entorno.mundoPorDefecto});
  } catch (e) {
    const config = script.mundo;
    const obs = config.entidades.find((x) => x.observada === true) ?? config.entidades[0];
    return {ticks: 0, marcas: [], jugadores: config.jugadores.map((j) => ({id: j.id, nombre: j.nombre ?? j.id, entra_tick: j.entra_tick ?? 0, dimension: config.dimension ?? 'minecraft:overworld'})),
      entidadObservada: obs.id, avisos: [], errores: [limpio(`script: ${e && e.message ? e.message : e}`)], recortado: false, supuestos: []};
  }
}

/**
 * @param {{escenario: object, fuentes: object, dirSalida?: string, png?: boolean, tam?: number, paquete?: object, avisosDesde?: number, calidad?: 'basica'|'juego', luz?: string|number, fondo?: string|number[]}} o
 * `conservarFotogramas` (para el vídeo): `simular` guarda los fotogramas y se cuelgan de cada cliente de la traza como propiedad NO enumerable `fotogramas` (la traza JSON no cambia); la traza también lleva, no enumerables, `paquete` y `fuentes`.
 * `calidad`, `luz` y `fondo` (opcionales) mandan sobre los del escenario; con `'juego'` el PNG se dibuja con el perfil de perfil_juego.js (tamaño por defecto `TAM_JUEGO`) y la traza lleva `calidad`.
 * `fuentes` es lo que devuelve `abrirFuentes`; `paquete` (ya construido) y `avisosDesde` (índice en `fuentes.avisos`) evitan construirlo dos veces.
 * `entornoScript` (solo con bloque `script`): `{origen?, confiarOrigen?, router?, mundoPorDefecto?}`. SEGURIDAD: `script.origen` admite rutas
 * absolutas; sin `origen` ya resuelto, ejecutar solo lo acepta del escenario si el llamador pasa `confiarOrigen: true` (la CLI, con un archivo local).
 * Cualquier llamador alcanzable desde la red debe pasar `origen` elegido de una lista fija del servidor, nunca el del escenario.
 * @returns {Promise<{traza: object, archivos: string[]}>} lanza `ErrorEscenario` (fuera de rango) o `ErrorCriatura` (criatura inexistente).
 */
export async function ejecutarAnimacion({escenario, fuentes, dirSalida, png = true, tam, paquete: construido, avisosDesde, entornoScript = {}, calidad, luz, fondo, conservarFotogramas = false}) {
  const a = escenario.animacion;
  // Perfil de dibujo: lo dado al llamar manda sobre el escenario; 'basica' (por defecto) no ejecuta nada del perfil 'juego'.
  const perfil = calidad ?? a.calidad ?? 'basica';
  const luzJuego = luz ?? a.luz ?? 'dia';
  const fondoJuego = fondo ?? a.fondo ?? 'cielo';
  const mCalidad = errorCalidad(perfil);
  if (mCalidad) throw new ErrorEscenario(`calidad: ${mCalidad} (recibido ${JSON.stringify(perfil)})`);
  const mFondo = errorFondo(fondoJuego);
  if (mFondo) throw new ErrorEscenario(`fondo: ${mFondo} (recibido ${JSON.stringify(fondoJuego)})`);
  const juego = perfil === 'juego';
  const lado = tam ?? (juego ? PERFIL_JUEGO.TAM_JUEGO : TAM_POR_DEFECTO);
  const informe = crearInforme();
  const previos = avisosDesde ?? fuentes.avisos.length;
  // con 'juego' el paquete lleva las partículas aunque el llamador ya lo construyera sin ellas (determinista)
  const base = juego
    ? construirPaquete(fuentes, construido?.id ?? a.criatura.id, {pack: construido?.pack ?? a.criatura.pack, tipo: construido?.tipo, particulas: true})
    : (construido ?? construirPaquete(fuentes, a.criatura.id, {pack: a.criatura.pack}));
  const avisosFuente = fuentes.avisos.slice(previos);
  const supuestos = {...(a.supuestos ?? {})};
  const conScript = a.script !== undefined;
  let resultadoScript;
  let conversion;
  let eventosScript = [];
  if (conScript) {
    const semilla = Number.isInteger(supuestos.semilla_random) ? supuestos.semilla_random : SUPUESTOS_POR_DEFECTO.semilla_random;
    resultadoScript = await ejecutarBloque(a, entornoScript, semilla, `${escenario.nombre}.mjs`);
    const iniciales = {...propiedadesPorDefecto(base), ...(a.propiedades ?? {})};
    conversion = marcasAEventos(resultadoScript, {observa: a.script.observa, propiedadesIniciales: iniciales, avisos: informe, particulas: juego});
    eventosScript = conversion.eventos;
  }
  const idsSonido = [...(a.eventos ?? []), ...eventosScript].filter((e) => e && e.tipo === 'sonido').map((e) => e.id);
  const conSon = conSonidos(fuentes, base, idsSonido);
  // ids de partícula de eventos (los cortos de clips y controladores ya van en el paquete por `efectosParticula`)
  const idsParticula = juego ? [...(a.eventos ?? []), ...eventosScript].filter((e) => e && e.tipo === 'particula' && typeof e.id === 'string' && !Object.hasOwn(base.efectosParticula ?? {}, e.id)).map((e) => e.id) : [];
  const paquete = conPropiedades(juego ? conParticulas(fuentes, conSon, idsParticula) : conSon, a.propiedades, informe);

  let eventos = [...(a.eventos ?? [])];
  for (const [clave, valor] of Object.entries(a.variables ?? {})) eventos.push({tick: 0, tipo: 'variable', clave, valor, origen: 'escenario'});
  if (conScript) {
    informe.supuesto(SUPUESTO_MEZCLA);
    eventos = mezclar(eventos.map((e) => (e !== null && typeof e === 'object' ? {...e, origen: e.origen ?? 'escenario'} : e)), eventosScript);
  }
  const hastaTick = a.hastaTick ?? a.script?.ticks;
  if (a.consultas !== undefined) supuestos.consultas = {...(esObjeto(supuestos.consultas) ? supuestos.consultas : {}), ...a.consultas};

  let traza;
  try {
    traza = simular({paquete, eventos, supuestos, clientes: conScript ? combinarClientes(conversion.clientes, a.clientes) : a.clientes, hastaTick, observar: a.observar, avisos: informe, ...(conservarFotogramas ? {guardarFotogramas: true} : {}), variante: a.variante ?? 0, vista: a.vista ?? 'tercera', particulas: juego});
  } catch (e) {
    if (e instanceof ErrorEscenario) throw e;
    traza = {version: 1, criatura: {id: paquete.id, tipo: paquete.tipo, addon: paquete.addon, pack: paquete.pack}, supuestos: {}, supuestosAplicados: [], hastaTick, fps: SUPUESTOS_POR_DEFECTO.fps,
      servidor: {eventos: []}, clientes: [], resumen: {desfases: [], cortes: [], margenes_corte: []}, avisos: informe.resultado().avisos, errores: [`motor: ${e.message}`]};
  }
  traza.errores = [...(resultadoScript?.errores ?? []), ...(traza.errores ?? [])];
  if (conScript) {
    traza.script = {ticks: resultadoScript.ticks, jugadores: resultadoScript.jugadores, entidadObservada: resultadoScript.entidadObservada, marcas: conversion.marcasAnotadas, recortado: resultadoScript.recortado === true};
  }
  if (conservarFotogramas) {
    const oculta = (o, k, v) => Object.defineProperty(o, k, {value: v, enumerable: false, writable: true, configurable: true});
    for (const c of traza.clientes) if (Array.isArray(c.fotogramas)) { const f = c.fotogramas; delete c.fotogramas; oculta(c, 'fotogramas', f); }
    oculta(traza, 'paquete', paquete);
    oculta(traza, 'fuentes', fuentes);
  }
  if (juego) traza.calidad = {perfil: 'juego', luz: luzJuego, fondo: fondoJuego, calibrado: CALIBRADO};
  const archivos = [];
  const dibujo = crearInforme();
  let dibujadas = 0;
  let huboCuadros = false;

  if (png && traza.clientes.length) {
    const salida = dirSalida ?? fs.mkdtempSync(path.join(os.tmpdir(), 'warland-animar-'));
    fs.mkdirSync(salida, {recursive: true});
    const cache = new Map();
    const texturaDe = texturaDeFuente(fuentes, cache, dibujo);
    const rot = Array.isArray(traza.supuestos?.camara_rotacion?.valor) ? traza.supuestos.camara_rotacion.valor : [0, 0];
    const porCliente = new Map(traza.clientes.map((c) => [c.nombre, c]));
    const usados = new Set();
    for (const c of traza.clientes) c.png = [];
    let vacias = 0;
    const sistemas = new Map(); // un sistema por cliente de la traza (compila una vez)
    const sistemaDe = (cliente) => {
      if (!sistemas.has(cliente.nombre)) {
        const fotogramaEn = (t) => traza.reproducirHasta(t, cliente.nombre);
        const anclaDe = crearAnclas({paquete, fotogramaEn, posicionObservada: posicionObservadaDe(a.script), avisos: dibujo});
        const semilla = traza.supuestos?.semilla_random?.valor ?? SUPUESTOS_POR_DEFECTO.semilla_random;
        sistemas.set(cliente.nombre, crearSistemaParticulas({paquete, eventos: (cliente.eventos ?? []).filter((e) => e.tipo === 'particula'), semilla, anclaDe, texturaDe}));
      }
      return sistemas.get(cliente.nombre);
    };
    let texturasJuego = null;
    if (juego) {
      texturasJuego = cargarTexturasJuego();
      // el aviso del brillo lo da el rasterizador solo si hay una cara encantada; el del suelo, solo si se dibuja suelo
      if (fondoJuego === 'cielo') for (const t of texturasJuego.avisos) if (/suelo de color plano/.test(t)) dibujo.aviso(t);
    }
    for (const cap of resolverCapturas(a, traza.clientes.map((c) => c.nombre), hastaTick)) {
      const cliente = porCliente.get(cap.cliente);
      if (!cliente) { dibujo.aviso(`captura: el cliente ${cap.cliente} no existe; se omite`); continue; }
      try {
        const fotograma = traza.reproducirHasta(cap.t_s, cap.cliente);
        const camara = camaraDeFotograma({vista: a.vista, fotograma, paquete, supuestos: {camara_mano: traza.supuestos?.camara_mano?.valor}, rotacion: rot, avisos: dibujo});
        const mallas = mallasDeFotograma({paquete, fotograma, texturaDe, avisos: dibujo, ocultarRig: camara.vista === 'mano'});
        const opcionesDibujo = {ancho: lado, alto: lado, umbralAlfa: traza.supuestos?.umbral_alfa?.valor};
        if (juego) {
          // un PNG suelto se dibuja en t = 0 (el brillo de encantamiento animado solo se mueve en el vídeo)
          opcionesDibujo.escena = construirEscenaJuego({mallas, luz: luzJuego, fondo: fondoJuego, texturas: texturasJuego, t_s: 0, avisos: dibujo});
          const cuadros = sistemaDe(cliente).cuadros(cap.t_s, dibujo);
          if (cuadros.length) { opcionesDibujo.escena.particulas = cuadros; huboCuadros = true; }
          opcionesDibujo.fondo = fondoDeJuego(fondoJuego);
        }
        const img = rasterizar(mallas, camara, opcionesDibujo, dibujo);
        const raiz = `${seguro(escenario.nombre)}_${seguro(cap.cliente)}_${cap.tick}`;
        let nombre = `${raiz}.png`;
        for (let n = 2; usados.has(nombre); n++) nombre = `${raiz}_${n}.png`;
        usados.add(nombre);
        dibujadas += 1;
        if (imagenVacia(img)) vacias += 1;
        fs.writeFileSync(path.join(salida, nombre), pngDesdeRgba(img.ancho, img.alto, img.rgba));
        cliente.png.push(nombre);
        archivos.push(path.join(salida, nombre));
      } catch (e) {
        traza.errores.push(`captura ${cap.cliente} tick ${cap.tick}: ${e.message}`);
      }
    }
    if (dibujadas > 0 && vacias === dibujadas) {
      dibujo.aviso(AVISO_IMAGEN_VACIA);
      for (const [ruta, tex] of cache) if (texturaTransparente(tex)) dibujo.aviso(avisoTexturaTransparente(ruta));
    }
    cache.clear();
  }

  if (juego && dibujadas === 0) {
    // sin dibujar nada (--sin-png o sin cliente) la traza igualmente declara el perfil y que no está calibrado
    const cielo = fondoJuego === 'cielo';
    for (const t of describirPerfil({cielo, suelo: cielo, niebla: cielo, mancha: true, particulas: huboCuadros})) dibujo.supuesto(t);
  }
  const d = dibujo.resultado();
  traza.avisos = unico([...(escenario.avisos ?? []), ...paquete.avisos, ...avisosFuente, ...(resultadoScript?.avisos ?? []), ...traza.avisos, ...informe.resultado().avisos, ...d.avisos]).map(limpio);
  traza.supuestosAplicados = unico([...(traza.supuestosAplicados ?? []), ...(resultadoScript?.supuestos ?? []), ...d.supuestos]).map(limpio);
  traza.errores = traza.errores.map(limpio);
  return {traza, archivos};
}
