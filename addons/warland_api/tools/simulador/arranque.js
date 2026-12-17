// Ejecutor de escenarios. Isomorfo (Node y navegador): todo lo específico del entorno entra por `entorno`.
//   entorno = {importar(url), urlWlui, urlSim, urlAddon?}
import {sim} from './mc/nucleo.js';

const CAMPOS_IGNORADOS = [];

/** Lista de campos de escenario que se aceptan pero se ignoran (hoy solo mundo.faseLunar; `rutas` y `pantalla` los usa F2). */
export function camposIgnorados(escenario) {
  const campos = CAMPOS_IGNORADOS.filter((c) => escenario && escenario[c] !== undefined);
  if (escenario && escenario.mundo && escenario.mundo.faseLunar !== undefined) campos.push('mundo.faseLunar');
  return campos;
}

/** Añade a `sim.avisos` un aviso por cada campo ignorado. */
export function registrarCamposIgnorados(escenario) {
  const nombre = (escenario && escenario.nombre) || '(sin nombre)';
  for (const campo of camposIgnorados(escenario)) {
    const api = `escenario ${nombre}: el campo ${campo} se ignora en F1`;
    if (sim.avisos.some((a) => a.api === api)) continue;
    sim.avisos.push({api, cuenta: 1});
    sim.registrar('aviso', {mensaje: api});
  }
}

const TEXTO = (a) => (a instanceof Error ? (a.stack || a.message) : typeof a === 'string' ? a : (() => { try { return JSON.stringify(a); } catch { return String(a); } })());
const MARCA_CONSOLA = Symbol.for('warland.simulador.consola');

/**
 * Captura console.warn/error del addon y del SDK (en el juego salen en el content log) en el log del simulador
 * como `{tipo: 'consola', nivel, mensaje}`. Delega siempre en la consola original. Idempotente.
 */
export function instalarConsola() {
  const c = globalThis.console;
  if (!c || c[MARCA_CONSOLA]) return;
  c[MARCA_CONSOLA] = true;
  for (const nivel of ['warn', 'error']) {
    const original = c[nivel] ? c[nivel].bind(c) : () => {};
    c[nivel] = (...args) => {
      sim.registrar('consola', {nivel, mensaje: args.map(TEXTO).join(' ')});
      return original(...args);
    };
  }
}

function conBarra(url) {
  return url.endsWith('/') ? url : `${url}/`;
}

function unir(base, rel) {
  return conBarra(base) + String(rel).replace(/^\.?\/+/, '');
}

/** Importa `rel` bajo `base`; si falla, el error nombra el escenario, el campo y la ruta. */
function importadorDe({entorno, nombre, campo, base, descripcionBase}) {
  return async (rel) => {
    if (typeof rel !== 'string' || rel === '') {
      throw new Error(`Escenario ${nombre}: ${campo}(rel) necesita una ruta relativa (texto), recibido ${JSON.stringify(rel)}`);
    }
    if (!base) {
      throw new Error(`Escenario ${nombre}: ${campo}("${rel}") no se puede resolver: ${descripcionBase}`);
    }
    const url = unir(base, rel);
    try {
      return await entorno.importar(url);
    } catch (e) {
      const detalle = e && e.message ? e.message : String(e);
      const err = new Error(`Escenario ${nombre}: ${campo}("${rel}") falló al importar ${url}: ${detalle}`);
      err.cause = e;
      throw err;
    }
  };
}

export async function ejecutarEscenario(escenario, entorno) {
  const nombre = (escenario && escenario.nombre) || '(sin nombre)';
  if (!escenario || typeof escenario.abrir !== 'function') {
    throw new Error(`Escenario ${nombre}: abrir debe ser una función`);
  }
  if (!escenario.jugador || typeof escenario.jugador.id !== 'string') {
    throw new Error(`Escenario ${nombre}: jugador.id es obligatorio (texto)`);
  }
  if (!entorno || typeof entorno.importar !== 'function' || !entorno.urlWlui || !entorno.urlSim) {
    throw new Error(`Escenario ${nombre}: entorno incompleto (necesita importar, urlWlui y urlSim)`);
  }
  const mundo = escenario.mundo || {};
  const urlSim = conBarra(entorno.urlSim);
  const urlWlui = conBarra(entorno.urlWlui);

  sim.reiniciar();
  instalarConsola();
  // mundo.tick desplaza solo el reloj visible (currentTick y el log) ANTES del arranque: los temporizadores
  // (plazos del register del SDK) siguen en tiempo relativo, así que el coordinador no cae en modo degradado.
  if (Number.isInteger(mundo.tick) && mundo.tick > 0) sim.origen = mundo.tick;
  registrarCamposIgnorados(escenario);

  const server = await entorno.importar(unir(urlSim, 'mc/server.js'));
  const serverUi = await entorno.importar(unir(urlSim, 'mc/server-ui.js'));

  if (mundo.propiedades) {
    for (const [k, v] of Object.entries(mundo.propiedades)) server.world.setDynamicProperty(k, v);
  }

  const jugador = server.crearJugador(escenario.jugador);

  const ctx = {
    jugador,
    sim,
    emitirScriptEvent: server.emitirScriptEvent,
    importar: importadorDe({
      entorno, nombre, campo: 'ctx.importar', base: entorno.urlAddon,
      descripcionBase: 'el escenario no declara addon.scripts',
    }),
    wlui: {
      raiz: urlWlui,
      importar: importadorDe({entorno, nombre, campo: 'ctx.wlui.importar', base: urlWlui, descripcionBase: 'sin urlWlui'}),
    },
    simulador: {
      importar: importadorDe({entorno, nombre, campo: 'ctx.simulador.importar', base: urlSim, descripcionBase: 'sin urlSim'}),
    },
    formularios: serverUi,
  };

  const paso = async (etiqueta, fn) => {
    try { await fn(ctx); } catch (e) {
      const msg = e && e.message ? e.message : String(e);
      const err = new Error(`Escenario ${nombre}: ${etiqueta} lanzó: ${msg}`);
      err.cause = e;
      throw err;
    }
  };

  // El BP real de Warland API: registra coordinador, diagnóstico y banco.
  await entorno.importar(unir(urlWlui, 'src/main.js'));
  if (typeof escenario.arranque === 'function') await paso('arranque', escenario.arranque);
  await sim.avanzarAsync(1);
  await paso('abrir', escenario.abrir);
  return {jugador, ctx};
}
