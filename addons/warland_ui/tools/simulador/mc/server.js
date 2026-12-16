// @minecraft/server simulado mínimo (versión de API 2.12.0). Isomorfo: sin APIs de Node ni DOM.
// Lo no simulado que el código real use se añade a mano como `crearNoSimulado('server.X')`
// (la prueba estática de tests/sim_server.test.js detecta los imports ausentes antes de ejecutar).
import {sim, crearBus} from './nucleo.js';
import {crearNoSimulado, crearModuloSeguro} from './no_simulado.js';

export const ScriptEventSource = Object.freeze({Block: 'Block', Entity: 'Entity', NPCDialogue: 'NPCDialogue', Server: 'Server'});
export const GameMode = Object.freeze({Adventure: 'Adventure', Creative: 'Creative', Spectator: 'Spectator', Survival: 'Survival'});
export const EquipmentSlot = Object.freeze({Chest: 'Chest', Feet: 'Feet', Head: 'Head', Legs: 'Legs', Mainhand: 'Mainhand', Offhand: 'Offhand'});
export const CommandPermissionLevel = Object.freeze({Any: 0, GameDirectors: 1, Admin: 2, Host: 3, Owner: 4});
export const PlayerPermissionLevel = Object.freeze({Visitor: 0, Member: 1, Operator: 2, Custom: 3});

/** Eventos que el simulador realmente emite; suscribirse a otro deja un rastro "no simulado". */
const EMITIDOS = {
  'world.afterEvents': new Set(['playerLeave']),
  'world.beforeEvents': new Set(),
  'system.afterEvents': new Set(['scriptEventReceive']),
  'system.beforeEvents': new Set(['startup']),
};

/** Buses con nombre creados bajo demanda: `afterEvents.cualquierEvento.subscribe(fn)`. */
function crearGrupoDeBuses(prefijo, fabrica = () => crearBus()) {
  const buses = new Map();
  return new Proxy({}, {
    get(_t, clave) {
      if (typeof clave === 'symbol' || clave === 'then' || clave === 'toJSON') return undefined;
      if (!buses.has(clave)) {
        const bus = fabrica(clave);
        if (!EMITIDOS[prefijo].has(clave)) {
          const base = bus.subscribe;
          let avisado = false;
          bus.subscribe = (fn) => {
            if (!avisado) {
              avisado = true;
              crearNoSimulado(`${prefijo}.${clave} (suscripción sin emisor)`);
            }
            return base(fn);
          };
        }
        buses.set(clave, bus);
      }
      return buses.get(clave);
    },
  });
}

// --- Inventario y objetos ---

export class ItemStack {
  constructor(tipo, cantidad = 1) {
    this.typeId = typeof tipo === 'string' ? tipo : String(tipo && tipo.id);
    this.amount = cantidad;
    this.nameTag = undefined;
    this._lore = [];
  }
  get maxAmount() { return 64; }
  getLore() { return [...this._lore]; }
  setLore(lore) { this._lore = lore ? [...lore] : []; }
  clone() {
    const c = new ItemStack(this.typeId, this.amount);
    c.nameTag = this.nameTag;
    c._lore = [...this._lore];
    return c;
  }
}

function crearContenedor(tamano = 36) {
  const ranuras = new Array(tamano).fill(undefined);
  return {
    get size() { return tamano; },
    get emptySlotsCount() { return ranuras.filter((r) => !r).length; },
    getItem(i) { return ranuras[i]; },
    setItem(i, item) { ranuras[i] = item; },
    addItem(item) {
      const i = ranuras.findIndex((r) => !r);
      if (i < 0) return item;
      ranuras[i] = item;
      return undefined;
    },
    clearAll() { ranuras.fill(undefined); },
  };
}

// --- Jugadores ---

const jugadoresCreados = new Set();

export class Player {
  constructor({id, name, dimension, propiedades, inventario} = {}) {
    this.id = id;
    this.name = name;
    this.typeId = 'minecraft:player';
    this.dimension = crearModuloSeguro({id: dimension || 'minecraft:overworld'}, 'server.Dimension');
    this.isValid = true;
    this._props = new Map(Object.entries(propiedades || {}));
    this._inventario = {typeId: 'minecraft:inventory', container: crearContenedor()};
    for (const item of inventario || []) this._inventario.container.addItem(item);
    this.onScreenDisplay = {
      setActionBar: (texto) => { sim.registrar('actionbar', {jugador: this.name, texto: String(texto)}); },
    };
  }
  sendMessage(mensaje) {
    sim.registrar('chat', {jugador: this.name, texto: typeof mensaje === 'string' ? mensaje : JSON.stringify(mensaje)});
  }
  playSound(sonido, opciones) {
    sim.registrar('sonido', {jugador: this.name, sonido: String(sonido), opciones});
  }
  getDynamicProperty(clave) { return this._props.get(clave); }
  setDynamicProperty(clave, valor) {
    if (valor === undefined) this._props.delete(clave);
    else this._props.set(clave, valor);
  }
  getDynamicPropertyIds() { return [...this._props.keys()]; }
  getComponent(id) {
    if (id === 'minecraft:inventory') return this._inventario;
    return crearNoSimulado(`server.Player.getComponent(${id})`);
  }
}

/** Crea un jugador y lo añade al mundo simulado. */
export function crearJugador(opciones = {}) {
  const id = opciones.id ?? `jugador_${sim.players.size + 1}`;
  // Proxy: un miembro de Player que el simulador no tiene es un "no simulado" nombrado, no un TypeError/undefined mudo.
  const p = crearModuloSeguro(new Player({...opciones, id, name: opciones.name ?? id}), 'server.Player');
  sim.players.set(id, p);
  jugadoresCreados.add(p);
  return p;
}

/** El jugador sale del mundo: deja de ser válido y se emite playerLeave. */
export function quitarJugador(jugador) {
  if (!sim.players.delete(jugador.id)) return;
  jugador.isValid = false;
  mundoBase.afterEvents.playerLeave.emit({playerId: jugador.id, playerName: jugador.name});
}

sim.alReiniciar.push(() => {
  for (const p of jugadoresCreados) p.isValid = false;
  jugadoresCreados.clear();
});

// --- world ---

const mundoBase = {
  afterEvents: crearGrupoDeBuses('world.afterEvents'),
  beforeEvents: crearGrupoDeBuses('world.beforeEvents'),
  getAllPlayers() { return [...sim.players.values()]; },
  getPlayers(opciones) {
    const todos = world.getAllPlayers();
    return opciones && opciones.name !== undefined ? todos.filter((p) => p.name === opciones.name) : todos;
  },
  getDynamicProperty(clave) { return sim.world.props.get(clave); },
  setDynamicProperty(clave, valor) {
    if (valor === undefined) sim.world.props.delete(clave);
    else sim.world.props.set(clave, valor);
  },
  getDynamicPropertyIds() { return [...sim.world.props.keys()]; },
};
// Un miembro de `world` que el simulador no tiene (p. ej. getMoonPhase) es un "no simulado" explícito, no un TypeError.
export const world = crearModuloSeguro(mundoBase, 'server.world');

// --- system ---

function crearEventoStartup() {
  return {
    itemComponentRegistry: {
      registerCustomComponent(nombre, componente) { sim.registrar('registro', {registro: 'itemComponent', nombre, componente}); },
    },
    customCommandRegistry: {
      registerCommand(comando, callback) { sim.registrar('registro', {registro: 'command', nombre: comando && comando.name, callback}); },
      registerEnum(nombre, valores) { sim.registrar('registro', {registro: 'enum', nombre, valores}); },
    },
  };
}

/**
 * Bus `startup`: el evento se entrega en el tick 1 solo a quien se suscribió en el tick 0
 * (antes del arranque). Una suscripción tardía no recibe nada y queda registrada.
 */
function crearBusStartup() {
  const pendientes = new Map();
  return {
    subscribe(fn) {
      if (sim.tick === 0) {
        pendientes.set(fn, sim.programar(() => { pendientes.delete(fn); fn(crearEventoStartup()); }, 1));
      } else {
        sim.registrar('startup_tardio', {mensaje: 'suscripción a startup tras el arranque: no se entrega'});
      }
      return fn;
    },
    unsubscribe(fn) {
      if (pendientes.has(fn)) { sim.cancelar(pendientes.get(fn)); pendientes.delete(fn); }
    },
  };
}

const fabricaSistema = (nombre) => (nombre === 'startup' ? crearBusStartup() : crearBus());
const busesSistema = crearGrupoDeBuses('system.afterEvents', fabricaSistema);
const busesAntes = crearGrupoDeBuses('system.beforeEvents', fabricaSistema);

const sistemaBase = {
  afterEvents: busesSistema,
  beforeEvents: busesAntes,
  get currentTick() { return sim.reloj; },
  run(fn) { return sim.programar(fn, 1); },
  runTimeout(fn, ticks = 1) { return sim.programar(fn, ticks); },
  runInterval(fn, ticks = 1) { return sim.programar(fn, ticks, true); },
  clearRun(handle) { sim.cancelar(handle); },
  sendScriptEvent(id, message) {
    // Como en Bedrock, la entrega queda en cola para un tick posterior (FIFO por tick).
    sim.programar(() => entregarScriptEvent(id, message, {sourceType: ScriptEventSource.Server}), 1);
  },
};
export const system = crearModuloSeguro(sistemaBase, 'server.system');

function entregarScriptEvent(id, message, {sourceType, sourceEntity}) {
  sim.registrar('scriptevent', {id, message, sourceType});
  const ev = {id, message, sourceType};
  if (sourceEntity !== undefined) { ev.sourceEntity = sourceEntity; ev.initiator = sourceEntity; }
  system.afterEvents.scriptEventReceive.emit(ev);
}

/** Auxiliar de pruebas y panel: scriptevent con origen distinto de `Server`. */
export function emitirScriptEvent(id, message, {sourceType = ScriptEventSource.Server, sourceEntity} = {}) {
  entregarScriptEvent(id, message, {sourceType, sourceEntity});
}

// --- Otros ---

/** Registro de tipos de entidad: sin catálogo, cualquier identificador resuelve a `{id}`. */
export class EntityTypes {
  static get(id) { return {id}; }
  static getAll() { return []; }
}

// Clases y enumeraciones que el cuaderno solo toca fuera de su ruta de navegación (sondeo de orilla, efectos de agua):
// se exportan como "no simulado" para que un `new server.BlockVolume(...)` falle nombrando la API, no con un TypeError.
/** Export "no simulado" perezoso: no deja rastro al importar, solo cuando el código lo usa. */
const perezoso = (nombre) => new Proxy(function () {}, {
  get: (_t, clave) => (typeof clave === 'symbol' || clave === 'then' || clave === 'toJSON' ? undefined : crearNoSimulado(nombre)[clave]),
  construct: (_t, args) => new (crearNoSimulado(nombre))(...args),
  apply: (_t, _este, args) => crearNoSimulado(nombre)(...args),
});
export const BlockVolume = perezoso('server.BlockVolume');
export const MolangVariableMap = perezoso('server.MolangVariableMap');
export const MoonPhase = perezoso('server.MoonPhase');
