// Proceso hijo: carga el BP de un addon sobre la API de Script simulada, dispara las acciones del escenario y
// devuelve el `ResultadoScript` en JSON. Se ejecuta SOLO como
//   node --import ./tools/simulador/node_registro.mjs script_hijo.mjs   (bloque en stdin, resultado en stdout)
// No escribe en disco. Solo Node.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {sim} from '../mc/nucleo.js';
import {instalarConsola} from '../arranque.js';
import {instalarRelojDeterminista, resultadoParcial} from '../mc/marcas.js';
import {registrarMundo, idDimension} from '../mc/mundo.js';
import {configurarEntidadesBp, indexarEntidadesBp} from '../mc/eventos_bp.js';
import {ejecutarAccion, emitirArranque} from '../mc/acciones.js';
import {parsearJsonBedrock} from '../packs/json_bedrock.js';
import {sustituirReferencias} from './bloque_script.mjs';

export const MARCA_RESULTADO = '\n@@RESULTADO_SCRIPT@@';
const MAX_ARCHIVOS_ENTIDADES = 2000;
const MAX_BYTES_ENTIDAD = 2 * 1024 * 1024;
const MAX_ERRORES = 50;

/** Documentos `{nombre, json}` de `entities/**.json` (con topes). */
function leerEntidades(dir, avisos) {
  const docs = [];
  const visitar = (d, prof) => {
    if (prof > 6 || docs.length >= MAX_ARCHIVOS_ENTIDADES) return;
    let items;
    try { items = fs.readdirSync(d, {withFileTypes: true}).sort((a, b) => (a.name < b.name ? -1 : 1)); } catch { return; }
    for (const it of items) {
      const f = path.join(d, it.name);
      if (it.isDirectory()) visitar(f, prof + 1);
      else if (it.isFile() && it.name.endsWith('.json')) {
        try {
          if (fs.statSync(f).size > MAX_BYTES_ENTIDAD) { avisos.push(`entities/${it.name}: demasiado grande; se ignora`); continue; }
          docs.push({nombre: it.name, json: parsearJsonBedrock(fs.readFileSync(f, 'utf8'), it.name)});
        } catch (e) { avisos.push(`entities/${it.name}: ilegible (${e.message})`); }
      }
    }
  };
  visitar(dir, 0);
  return docs;
}

function dentro(base, ruta) {
  const rel = path.relative(base, ruta);
  return rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel);
}

function resumirErrores(lista) {
  const cuenta = new Map();
  for (const m of lista) cuenta.set(m, (cuenta.get(m) ?? 0) + 1);
  const salida = [...cuenta].map(([m, n]) => (n > 1 ? `${m} (×${n})` : m));
  if (salida.length > MAX_ERRORES) return [...salida.slice(0, MAX_ERRORES), `… y ${salida.length - MAX_ERRORES} errores distintos más`];
  return salida;
}

export async function ejecutarScript({script, dirScripts, entrada, dirEntidades, semilla = 1}) {
  sim.reiniciar();
  instalarConsola();
  const avisosExtra = [];
  const error = (mensaje) => sim.registrar('error', {mensaje: String(mensaje)});
  const alRechazo = (e) => error(`promesa rechazada sin capturar: ${e && e.message ? e.message : String(e)}`);
  const alExcepcion = (e) => error(`excepción sin capturar: ${e && e.message ? e.message : String(e)}`);
  process.on('unhandledRejection', alRechazo);
  process.on('uncaughtException', alExcepcion);
  const restaurar = instalarRelojDeterminista({semilla});
  const supuestos = [
    'Date.now(), new Date() sin argumentos, Date() y performance.now() del script son deterministas: 1700000000000 ms + 50 ms por tick del servidor (performance.now(): 50 ms por tick); sin reloj de pared real',
    `Math.random() del script usa un generador sembrado (semilla ${semilla}); mismos supuestos, misma traza`,
    'startup y worldLoad se entregan al terminar de cargar el BP, en el tick 0 y en ese orden, antes de `preparar` y de las acciones (como en el juego, donde el mundo carga antes de cualquier preparación del escenario)',
    'la acción scriptevent se entrega en el mismo tick de la acción',
    'un suscriptor de beforeEvents.entityHurt puede cambiar el daño con un valor válido (finito, ≥ 0); si no es válido se usa el original',
    'Entity.remove() emite entityRemove una sola vez; matar a un jugador solo emite entityDie (no se elimina)',
    'salud: effectiveMax es la vida inicial de la entidad (no el max_health del BP)',
  ];
  let entidadObservada = '';
  const config = script.mundo;
  const jugadores = config.jugadores.map((j) => ({
    id: j.id, nombre: j.nombre ?? j.id, entra_tick: j.entra_tick ?? 0, dimension: idDimension(config.dimension),
  }));
  try {
    const observada = config.entidades.find((e) => e.observada === true) ?? config.entidades[0];
    entidadObservada = observada.id;
    if (dirEntidades) configurarEntidadesBp(indexarEntidadesBp(leerEntidades(dirEntidades, avisosExtra), avisosExtra), {semilla});
    else configurarEntidadesBp(new Map(), {semilla});
    const mundo = registrarMundo({dimension: config.dimension, jugadores: config.jugadores, entidades: config.entidades, bloques: config.bloques ?? []});

    const base = fs.realpathSync(dirScripts);
    const importarBajo = async (rel) => {
      const abs = path.resolve(base, rel);
      if (!dentro(base, abs)) throw new Error(`módulo fuera de la raíz de scripts: ${rel}`);
      let real;
      try { real = fs.realpathSync(abs); } catch { throw new Error(`módulo inexistente: ${rel}`); }
      if (!dentro(base, real)) throw new Error(`módulo fuera de la raíz de scripts: ${rel}`);
      return import(pathToFileURL(real).href);
    };
    const llamar = async (l) => {
      const mod = await importarBajo(l.modulo);
      if (typeof mod[l.funcion] !== 'function') throw new Error(`la función "${l.funcion}" no existe en ${l.modulo}`);
      await mod[l.funcion](...sustituirReferencias(l.args, mundo));
    };

    try { await importarBajo(entrada); } catch (e) { error(`no se pudo cargar el BP (${entrada}): ${e && e.message ? e.message : e}`); }
    emitirArranque({alCargar: true});
    for (const [i, l] of (script.preparar ?? []).entries()) {
      try { await llamar(l); } catch (e) { error(`preparar[${i}] ${l.modulo}#${l.funcion}: ${e && e.message ? e.message : e}`); }
    }

    const acciones = script.acciones.map((a, indice) => ({a, indice})).sort((x, y) => x.a.tick - y.a.tick || x.indice - y.indice);
    const total = script.ticks;
    for (let t = 0; t <= total; t++) {
      for (const {a, indice} of acciones) {
        if (a.tipo === 'llamada') {
          const hasta = a.hasta_tick ?? total;
          if (!(a.cada_tick ? t >= a.tick && t <= hasta : t === a.tick)) continue;
          try { await llamar(a); } catch (e) { error(`acción ${indice} (llamada ${a.modulo}#${a.funcion}): ${e && e.message ? e.message : e}`); }
        } else if (a.tick === t) {
          try { ejecutarAccion(a, mundo, avisosExtra, indice); } catch (e) { error(e && e.message ? e.message : e); }
        }
      }
      if (t < total) await sim.avanzarAsync(1);
    }
    const parcial = resultadoParcial();
    return {
      ticks: total,
      marcas: parcial.marcas,
      jugadores,
      entidadObservada,
      avisos: [...new Set([...avisosExtra, ...parcial.avisos, ...parcial.marcas.filter((m) => m.tipo === 'aviso').map((m) => m.texto)])],
      errores: resumirErrores(sim.log.filter((e) => e.tipo === 'error').map((e) => e.mensaje)),
      recortado: parcial.recortado,
      supuestos,
    };
  } finally {
    restaurar();
    process.off('unhandledRejection', alRechazo);
    process.off('uncaughtException', alExcepcion);
  }
}

async function leerStdin() {
  const trozos = [];
  for await (const t of process.stdin) trozos.push(t);
  return Buffer.concat(trozos).toString('utf8');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const salida = async (obj, codigo) => {
    await new Promise((r) => process.stdout.write(`${MARCA_RESULTADO}${JSON.stringify(obj)}\n`, r));
    process.exit(codigo);
  };
  try {
    // El script del addon no debe ensuciar la salida: console.log/info/debug se descartan (warn/error van al log).
    for (const n of ['log', 'info', 'debug']) console[n] = () => {};
    const entrada = JSON.parse(await leerStdin());
    await salida(await ejecutarScript(entrada), 0);
  } catch (e) {
    await salida({ticks: 0, marcas: [], jugadores: [], entidadObservada: '', avisos: [], errores: [`el corredor falló: ${e && e.message ? e.message : e}`], recortado: false, supuestos: []}, 0);
  }
}
