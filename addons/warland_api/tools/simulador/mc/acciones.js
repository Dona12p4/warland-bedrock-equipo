// Acciones del escenario que emiten los eventos reales de mundo (los que los scripts de los addons
// suscriben). Isomorfo (sin imports de node:*). La acción `llamada` la resuelve el corredor, no este módulo.
import {sim} from './nucleo.js';
import {crearModuloSeguro} from './no_simulado.js';
import {registrarMarca} from './marcas.js';
import {
  Block, EntitySwingSource, buscarEntidad, colocarEntidad, herirEntidad, matarEntidad, cargaEvento, vec3,
} from './mundo.js';
import {ItemStack, ScriptEventSource, emitirEventoMundo, emitirScriptEvent, entregarStartupPendiente} from './server.js';

const TIPOS = ['aparecer', 'herir', 'matar', 'golpear', 'interactuar', 'usar_objeto', 'evento_entidad', 'scriptevent'];

let arranqueEmitido = false;
sim.alReiniciar.push(() => { arranqueEmitido = false; });

function avisar(avisos, texto) {
  if (Array.isArray(avisos)) { if (!avisos.includes(texto)) avisos.push(texto); return; }
  if (avisos && typeof avisos.aviso === 'function') { avisos.aviso(texto); return; }
  if (!sim.marcas.some((m) => m.tipo === 'aviso' && m.api === 'acciones' && m.texto === texto)) registrarMarca('aviso', {api: 'acciones', texto});
}

function fallar(indice, texto) {
  const e = new Error(indice === undefined ? texto : `acción ${indice}: ${texto}`);
  if (indice !== undefined) e.indice = indice;
  return e;
}

function idTexto(valor, campo, indice) {
  if (typeof valor !== 'string' || valor === '') throw fallar(indice, `\`${campo}\` debe ser un texto no vacío`);
  return valor;
}

function buscar(mundo, id) {
  return mundo?.entidades?.get(id) ?? mundo?.jugadores?.get(id) ?? buscarEntidad(id);
}

/** Entidad existente y válida del mundo (o error con el índice de la acción). */
function entidadViva(mundo, id, campo, indice) {
  idTexto(id, campo, indice);
  const e = buscar(mundo, id);
  if (!e) throw fallar(indice, `la entidad "${id}" no existe`);
  if (e.isValid === false) throw fallar(indice, e._eliminada ? `la entidad "${id}" ya fue eliminada` : `la entidad "${id}" aún no ha aparecido`);
  return e;
}

function jugadorVivo(mundo, id, indice) {
  idTexto(id, 'jugador', indice);
  const p = mundo?.jugadores?.get(id) ?? [...sim.players.values()].find((j) => j.id === id);
  if (!p) throw fallar(indice, `el jugador "${id}" no existe (¿aún no ha entrado?)`);
  if (p.isValid === false) throw fallar(indice, `el jugador "${id}" ya salió del mundo`);
  return p;
}

/** `Ref` = `{"$entidad": id}` o `{"$jugador": id}`. */
function resolverRef(mundo, ref, campo, indice) {
  const claves = ref && typeof ref === 'object' ? Object.keys(ref) : [];
  if (claves.length !== 1 || !['$entidad', '$jugador'].includes(claves[0])) throw fallar(indice, `\`${campo}\` debe ser {"$entidad": id} o {"$jugador": id}`);
  return claves[0] === '$jugador' ? jugadorVivo(mundo, ref.$jugador, indice) : entidadViva(mundo, ref.$entidad, campo, indice);
}

const cargas = {
  aparecer(a, mundo, avisos, i) {
    idTexto(a.entidad, 'entidad', i);
    const e = buscar(mundo, a.entidad);
    if (!e) throw fallar(i, `la entidad "${a.entidad}" no existe en el mundo del escenario`);
    if (e._eliminada) throw fallar(i, `la entidad "${a.entidad}" ya fue eliminada`);
    if (e.isValid !== false) throw fallar(i, `la entidad "${a.entidad}" ya está en el mundo (¿falta \`aparece: true\` o aparece dos veces?)`);
    return () => {
      colocarEntidad(e); // entity_spawned del BP (con sus marcas) y dataDrivenEntityTrigger
      emitirEventoMundo('entitySpawn', cargaEvento({entity: e, cause: 'Spawned'}, 'EntitySpawnAfterEvent'));
      if (a.carga === true) emitirEventoMundo('entityLoad', cargaEvento({entity: e}, 'EntityLoadAfterEvent'));
    };
  },
  herir(a, mundo, avisos, i) {
    const e = entidadViva(mundo, a.entidad, 'entidad', i);
    if (typeof a.danio !== 'number' || !Number.isFinite(a.danio) || a.danio < 0) throw fallar(i, `\`danio\` debe ser un número finito ≥ 0 (recibido ${String(a.danio)})`);
    const atacante = a.atacante === undefined ? undefined : resolverRef(mundo, a.atacante, 'atacante', i);
    const causa = a.causa === undefined ? undefined : idTexto(a.causa, 'causa', i);
    return () => { herirEntidad(e, a.danio, {causa, atacante}); };
  },
  matar(a, mundo, avisos, i) {
    const e = entidadViva(mundo, a.entidad, 'entidad', i);
    const atacante = a.atacante === undefined ? undefined : resolverRef(mundo, a.atacante, 'atacante', i);
    const causa = a.causa === undefined ? undefined : idTexto(a.causa, 'causa', i);
    if (e.typeId === 'minecraft:player') avisar(avisos, 'matar sobre un jugador solo emite entityDie: el jugador no se elimina del mundo');
    return () => {
      const fuente = {cause: causa ?? 'entityAttack'};
      if (atacante !== undefined) fuente.damagingEntity = atacante;
      matarEntidad(e, cargaEvento(fuente, 'EntityDamageSource'));
    };
  },
  golpear(a, mundo, avisos, i) {
    const p = jugadorVivo(mundo, a.jugador, i);
    return () => emitirEventoMundo('playerSwingStart', cargaEvento({player: p, swingSource: EntitySwingSource.Attack}, 'PlayerSwingStartAfterEvent'));
  },
  interactuar(a, mundo, avisos, i) {
    const p = jugadorVivo(mundo, a.jugador, i);
    if ((a.entidad === undefined) === (a.bloque === undefined)) throw fallar(i, 'interactuar necesita exactamente uno de `entidad` o `bloque`');
    if (a.entidad !== undefined) {
      const objetivo = entidadViva(mundo, a.entidad, 'entidad', i);
      return () => emitirEventoMundo('playerInteractWithEntity', cargaEvento({player: p, target: objetivo}, 'PlayerInteractWithEntityAfterEvent'));
    }
    const b = a.bloque;
    if (!b || typeof b !== 'object') throw fallar(i, '`bloque` debe ser {id, posicion}');
    idTexto(b.id, 'bloque.id', i);
    let pos;
    try { pos = vec3(b.posicion, 'bloque.posicion'); } catch (e) { throw fallar(i, e.message); }
    return () => {
      const bloque = crearModuloSeguro(new Block(p.dimension, Math.floor(pos.x), Math.floor(pos.y), Math.floor(pos.z), b.id), 'server.Block');
      emitirEventoMundo('playerInteractWithBlock', cargaEvento({
        player: p, block: bloque, blockFace: 'Up', faceLocation: {x: pos.x - bloque.x, y: 1, z: pos.z - bloque.z}, isFirstEvent: true,
      }, 'PlayerInteractWithBlockAfterEvent'));
    };
  },
  usar_objeto(a, mundo, avisos, i) {
    const p = jugadorVivo(mundo, a.jugador, i);
    idTexto(a.objeto, 'objeto', i);
    return () => {
      const item = new ItemStack(a.objeto);
      const antes = {source: p, itemStack: item, cancel: false};
      emitirEventoMundo('itemUse', cargaEvento(antes, 'ItemUseBeforeEvent'), 'beforeEvents');
      if (antes.cancel === true) return;
      emitirEventoMundo('itemUse', cargaEvento({source: p, itemStack: item}, 'ItemUseAfterEvent'));
    };
  },
  evento_entidad(a, mundo, avisos, i) {
    const e = entidadViva(mundo, a.entidad, 'entidad', i);
    idTexto(a.evento, 'evento', i);
    return () => { e.triggerEvent(a.evento); };
  },
  scriptevent(a, mundo, avisos, i) {
    idTexto(a.id, 'id', i);
    if (a.mensaje !== undefined && typeof a.mensaje !== 'string') throw fallar(i, '`mensaje` debe ser un texto');
    if (a.jugador !== undefined && a.entidad !== undefined) throw fallar(i, 'scriptevent admite `jugador` o `entidad`, no ambos');
    const origen = a.jugador !== undefined ? jugadorVivo(mundo, a.jugador, i)
      : a.entidad !== undefined ? entidadViva(mundo, a.entidad, 'entidad', i) : undefined;
    return () => emitirScriptEvent(a.id, a.mensaje ?? '', origen === undefined
      ? {sourceType: ScriptEventSource.Server} : {sourceType: ScriptEventSource.Entity, sourceEntity: origen});
  },
};

/**
 * Ejecuta una acción del escenario en el tick actual. Valida antes de tocar nada: si la acción es torcida
 * (entidad inexistente o eliminada, daño no válido, `aparecer` repetido, tipo desconocido, `llamada`) lanza un
 * `Error` con el índice (`indice`, opcional) y el estado no cambia. `mundo` es lo que devuelve `registrarMundo`;
 * `avisos` recibe los supuestos (array, `{aviso(texto)}` o nada: marca `aviso`).
 */
export function ejecutarAccion(accion, mundo, avisos, indice) {
  if (!accion || typeof accion !== 'object') throw fallar(indice, 'la acción debe ser un objeto');
  if (accion.tipo === 'llamada') throw fallar(indice, 'la acción `llamada` la resuelve el corredor de scripts, no ejecutarAccion');
  if (!TIPOS.includes(accion.tipo)) throw fallar(indice, `tipo de acción desconocido: ${String(accion.tipo)}`);
  cargas[accion.tipo](accion, mundo, avisos, indice)();
}

/**
 * Arranque del mundo, una sola vez por BP cargado: `world.afterEvents.worldLoad` en el tick 1 (como el juego,
 * a quien se suscribió en el tick 0). `system.beforeEvents.startup` ya lo entrega su propio bus en ese mismo
 * tick, antes que `worldLoad`, a quien se suscribió en el tick 0.
 * Con `alCargar: true` (el corredor de scripts) ambos se entregan ya, en el tick 0, en ese orden.
 */
export function emitirArranque({alCargar = false} = {}) {
  if (arranqueEmitido) return;
  arranqueEmitido = true;
  if (alCargar) {
    // Como el juego: startup y worldLoad llegan al terminar de cargar el BP, antes de cualquier preparación o acción del escenario.
    entregarStartupPendiente();
    emitirEventoMundo('worldLoad', cargaEvento({}, 'WorldLoadAfterEvent'));
    return;
  }
  sim.programar(() => emitirEventoMundo('worldLoad', cargaEvento({}, 'WorldLoadAfterEvent')), 1);
}
